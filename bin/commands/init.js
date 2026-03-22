// bin/commands/init.js
import path from 'path';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';

import chalk from 'chalk';
import ora from 'ora';
import { input } from '@inquirer/prompts';
import { execa } from 'execa';

import { isLocalClone, getRepoRoot, detectWSL2, writeEnvFile, persistEnvVars } from './lib/env.js';
import { writeConfig } from './lib/config.js';
import { checkPrereqs } from './lib/prereqs.js';

// Default ports
const DEFAULTS = { mcpPort: 47821, embeddingPort: 47822, qdrantPort: 47823 };

export async function runInit() {
  console.log(chalk.bold('\nobsidian-bridge installer\n'));

  // Step 1: Check prerequisites upfront
  const prereqSpinner = ora('Checking prerequisites...').start();
  try {
    await checkPrereqs();
    prereqSpinner.succeed('All prerequisites met');
  } catch (err) {
    prereqSpinner.fail('Missing prerequisites');
    console.error(chalk.red('\n' + err.message));
    process.exit(1);
  }

  // Steps 1-4: Detect local clone or prompt for install dir + clone
  // isLocalClone() and getRepoRoot() use their own __dirname internally (bin/commands/lib/).
  const localClone = isLocalClone();
  let installDir;

  if (localClone) {
    installDir = getRepoRoot();
    console.log(chalk.dim(`Using local clone: ${installDir}`));
  } else {
    const defaultDir = path.join(os.homedir(), 'obsidian-bridge');
    const rawDir = await input({
      message: 'Install directory:',
      default: defaultDir,
    });
    installDir = path.resolve(rawDir.replace(/^~/, os.homedir()));

    const cloneSpinner = ora(`Cloning into ${installDir}...`).start();
    try {
      await execa('git', ['clone', 'https://github.com/axel-h/obsidian-bridge.git', installDir]);
      cloneSpinner.succeed('Repository cloned');
    } catch (err) {
      cloneSpinner.fail('Clone failed');
      console.error(chalk.red(err.stderr || err.message));
      process.exit(1);
    }
  }

  // Step 5: Prompt for vault path
  const vaultPath = await input({
    message: 'Path to your Obsidian vault:',
    validate: (val) => {
      const resolved = val.replace(/^~/, os.homedir());
      return fs.existsSync(resolved) ? true : `Directory not found: ${resolved}`;
    },
    transformer: (val) => val.replace(/^~/, os.homedir()),
  });
  const resolvedVaultPath = vaultPath.replace(/^~/, os.homedir());

  // Step 6: Detect WSL2
  const isWSL2 = await detectWSL2();
  if (isWSL2) {
    console.log(chalk.yellow('WSL2 detected — enabling polling mode for Windows filesystem compatibility'));
  }

  // Step 7: Generate API key
  const apiKey = crypto.randomBytes(32).toString('hex');

  // Step 8: Write .env
  const envSpinner = ora('Writing .env...').start();
  try {
    await writeEnvFile(installDir, {
      vaultPath: resolvedVaultPath,
      apiKey,
      usePolling: isWSL2,
      mcpPort: DEFAULTS.mcpPort,
      embeddingPort: DEFAULTS.embeddingPort,
      qdrantPort: DEFAULTS.qdrantPort,
    });
    envSpinner.succeed('.env written');
  } catch (err) {
    envSpinner.fail('Failed to write .env');
    console.error(chalk.red(err.message));
    process.exit(1);
  }

  // Step 9: Persist env vars to ~/.profile
  const profileSpinner = ora('Persisting env vars to ~/.profile...').start();
  try {
    await persistEnvVars({ vaultPath: resolvedVaultPath, apiKey, usePolling: isWSL2 });
    profileSpinner.succeed('Env vars written to ~/.profile');
  } catch (err) {
    profileSpinner.warn(`Could not write to ~/.profile: ${err.message}`);
  }

  // Step 10: npm install (watcher + mcp in parallel)
  const npmSpinner = ora('Installing Node.js dependencies...').start();
  try {
    await Promise.all([
      execa('npm', ['install'], { cwd: path.join(installDir, 'services', 'watcher') }),
      execa('npm', ['install'], { cwd: path.join(installDir, 'services', 'mcp') }),
    ]);
    npmSpinner.succeed('Node.js dependencies installed');
  } catch (err) {
    npmSpinner.fail('npm install failed');
    console.error(chalk.red(err.stderr || err.message));
    process.exit(1);
  }

  // Step 11: Python venv + pip install
  const pySpinner = ora('Setting up Python virtual environment...').start();
  const embeddingDir = path.join(installDir, 'services', 'embedding');
  try {
    await execa('python3', ['-m', 'venv', '.venv'], { cwd: embeddingDir });
    const pip = path.join(embeddingDir, '.venv', 'bin', 'pip');
    await execa(pip, ['install', '-r', 'requirements.txt'], { cwd: embeddingDir });
    pySpinner.succeed('Python environment ready');
  } catch (err) {
    pySpinner.fail('Python setup failed');
    console.error(chalk.red(err.stderr || err.message));
    process.exit(1);
  }

  // Step 12: docker compose up
  const dockerSpinner = ora('Starting Qdrant (Docker)...').start();
  try {
    await execa('docker', ['compose', 'up', '-d'], { cwd: installDir });
    dockerSpinner.succeed('Qdrant container started');
  } catch (err) {
    dockerSpinner.fail('docker compose up failed — is Docker running?');
    console.error(chalk.red(err.stderr || err.message));
    process.exit(1);
  }

  // Step 13: Wait for Qdrant readiness
  const qdrantSpinner = ora('Waiting for Qdrant to be ready...').start();
  const qdrantPort = DEFAULTS.qdrantPort;
  const POLL_INTERVAL = 2000;
  const TIMEOUT = 30000;
  const start = Date.now();
  let ready = false;
  while (Date.now() - start < TIMEOUT) {
    try {
      const res = await fetch(`http://localhost:${qdrantPort}/`);
      if (res.ok) { ready = true; break; }
    } catch { /* not ready yet */ }
    await new Promise(r => setTimeout(r, POLL_INTERVAL));
  }
  if (!ready) {
    qdrantSpinner.fail('Qdrant did not become ready within 30s');
    console.error(chalk.red('Check Docker logs with: docker compose logs qdrant'));
    process.exit(1);
  }
  qdrantSpinner.succeed('Qdrant is ready');

  // Step 14: Init Qdrant collection
  const collectionSpinner = ora('Creating Qdrant collection...').start();
  try {
    await execa('node', ['--env-file', '.env', 'scripts/init-collection.js'], { cwd: installDir });
    collectionSpinner.succeed('Qdrant collection ready');
  } catch (err) {
    collectionSpinner.fail('Failed to create Qdrant collection');
    console.error(chalk.red(err.stderr || err.message));
    process.exit(1);
  }

  // Step 15+16: pm2 start + save
  const pm2Spinner = ora('Starting services with pm2...').start();
  try {
    await execa('pm2', ['start', 'ecosystem.config.cjs'], { cwd: installDir });
    await execa('pm2', ['save']);
    pm2Spinner.succeed('Services started and saved');
  } catch (err) {
    pm2Spinner.fail('pm2 failed');
    console.error(chalk.red(err.stderr || err.message));
    process.exit(1);
  }

  // Step 17: Write install config
  await writeConfig({
    installDir,
    mcpPort: DEFAULTS.mcpPort,
    embeddingPort: DEFAULTS.embeddingPort,
    qdrantPort: DEFAULTS.qdrantPort,
  });

  // Step 18: Print next steps
  console.log(chalk.green.bold('\n✓ obsidian-bridge installed successfully!\n'));
  console.log(chalk.bold('Next steps:'));
  console.log('');
  console.log('1. Enable pm2 startup on boot (run the sudo command it prints):');
  console.log(chalk.cyan('   pm2 startup'));
  console.log('   pm2 save');
  console.log('');
  console.log('2. Add to Claude Code:');
  console.log(chalk.cyan(`   claude mcp add obsidian --transport http http://localhost:${DEFAULTS.mcpPort}/mcp`));
  console.log('');
  console.log('3. For remote access (ChatGPT), set up Tailscale Serve:');
  console.log(chalk.cyan(`   tailscale serve --bg https / http://localhost:${DEFAULTS.mcpPort}`));
  console.log('');
  console.log('4. Reload your shell profile so env vars take effect in new terminals:');
  console.log(chalk.cyan('   source ~/.profile'));
  console.log('');
  console.log(`Your API key: ${chalk.yellow(apiKey)}`);
  console.log(chalk.dim('(Also saved in .env and ~/.profile)'));
}
