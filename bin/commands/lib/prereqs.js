// bin/commands/lib/prereqs.js
import { execa } from 'execa';
import { parseNodeVersion, isNodeVersionOk } from './env.js';

const PREREQS = [
  { cmd: 'git', args: ['--version'], name: 'git', installHint: 'Install git: https://git-scm.com' },
  { cmd: 'docker', args: ['info'], name: 'docker', installHint: 'Install Docker Desktop: https://docker.com/products/docker-desktop' },
  { cmd: 'pm2', args: ['--version'], name: 'pm2', installHint: 'Run: npm install -g pm2' },
  { cmd: 'python3', args: ['--version'], name: 'python3', installHint: 'Install Python 3.11+: https://python.org' },
];

/**
 * Check all prerequisites. Throws with actionable message if any are missing.
 */
export async function checkPrereqs() {
  const errors = [];

  // Check Node version first (we're already running Node, just check the version)
  const { major, minor } = parseNodeVersion(process.version);
  if (!isNodeVersionOk({ major, minor })) {
    errors.push(`Node.js >= 20.6.0 required (found ${process.version}). Install via nvm: nvm install 20`);
  }

  // Check each binary
  await Promise.all(PREREQS.map(async ({ cmd, args, name, installHint }) => {
    try {
      await execa(cmd, args, { stdio: 'pipe' });
    } catch {
      errors.push(`Missing: ${name}. ${installHint}`);
    }
  }));

  if (errors.length > 0) {
    throw new Error('Prerequisites not met:\n' + errors.map(e => `  • ${e}`).join('\n'));
  }
}
