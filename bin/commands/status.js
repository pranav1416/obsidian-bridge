// bin/commands/status.js
import path from 'path';
import os from 'os';
import chalk from 'chalk';
import { execa } from 'execa';
import { loadConfig } from './lib/config.js';

const CHECK_TIMEOUT = 5000; // 5s per service check

export function statusIcon(ok) {
  return ok ? chalk.green('✓') : chalk.red('✗');
}

export function buildRows({ embeddingResult, qdrantResult, mcpResult, pm2Status, ports, apiKey }) {
  const { mcpPort, embeddingPort, qdrantPort } = ports;
  return [
    { name: 'embedding-svc', http: embeddingResult, pm2: pm2Status['embedding-svc'], port: embeddingPort, note: '' },
    { name: 'qdrant',        http: qdrantResult,    pm2: null,                        port: qdrantPort,   note: '(Docker)' },
    { name: 'mcp-server',    http: mcpResult,        pm2: pm2Status['mcp-server'],     port: mcpPort,      note: apiKey ? '' : chalk.yellow('MCP_API_KEY not set') },
    { name: 'watcher',       http: null,             pm2: pm2Status['watcher'],        port: null,         note: chalk.dim('(no HTTP endpoint)') },
  ];
}

async function httpCheck(url, opts = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT);
  try {
    const res = await fetch(url, { signal: controller.signal, ...opts });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, status: err.name === 'AbortError' ? 'timeout' : 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

async function checkPm2Processes() {
  try {
    const { stdout } = await execa('pm2', ['jlist']);
    const processes = JSON.parse(stdout);
    const names = ['embedding-svc', 'watcher', 'mcp-server'];
    return Object.fromEntries(
      names.map(name => {
        const proc = processes.find(p => p.name === name);
        return [name, proc?.pm2_env?.status ?? 'not found'];
      })
    );
  } catch {
    return { 'embedding-svc': 'pm2 error', watcher: 'pm2 error', 'mcp-server': 'pm2 error' };
  }
}

export async function runStatus() {
  // Parse --dir flag
  const dirFlag = process.argv.indexOf('--dir');
  const dirOverride = dirFlag !== -1 ? process.argv[dirFlag + 1] : null;

  const config = await loadConfig();
  if (dirOverride) config.installDir = path.resolve(dirOverride.replace(/^~/, os.homedir()));

  const apiKey = process.env.MCP_API_KEY ?? '';
  const { mcpPort, embeddingPort, qdrantPort } = config;

  console.log(chalk.bold('\nobsidian-bridge status\n'));

  // Run all checks in parallel
  const [embeddingResult, qdrantResult, mcpResult, pm2Status] = await Promise.all([
    httpCheck(`http://localhost:${embeddingPort}/health`),
    httpCheck(`http://localhost:${qdrantPort}/`),
    httpCheck(`http://localhost:${mcpPort}/api/list_notes`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }),
    checkPm2Processes(),
  ]);

  const rows = buildRows({
    embeddingResult, qdrantResult, mcpResult, pm2Status,
    ports: { mcpPort, embeddingPort, qdrantPort },
    apiKey,
  });

  // Print table
  const colW = [16, 10, 10, 8];
  const header = [
    'SERVICE'.padEnd(colW[0]),
    'HTTP'.padEnd(colW[1]),
    'PM2'.padEnd(colW[2]),
    'PORT'.padEnd(colW[3]),
  ].join('  ');
  console.log(chalk.bold(header));
  console.log('─'.repeat(header.length));

  for (const row of rows) {
    const httpCol = row.http === null
      ? chalk.dim('n/a'.padEnd(colW[1]))
      : (statusIcon(row.http.ok) + ' ' + String(row.http.status)).padEnd(colW[1] + 2);

    const pm2Col = row.pm2 === null
      ? chalk.dim('n/a'.padEnd(colW[2]))
      : (row.pm2 === 'online' ? chalk.green(row.pm2) : chalk.red(row.pm2)).padEnd(colW[2] + 9);

    const portCol = row.port ? String(row.port).padEnd(colW[3]) : chalk.dim('─'.padEnd(colW[3]));

    console.log(
      row.name.padEnd(colW[0]) + '  ' +
      httpCol + '  ' +
      pm2Col + '  ' +
      portCol +
      (row.note ? '  ' + row.note : '')
    );
  }

  console.log('');

  const allOk = embeddingResult.ok && qdrantResult.ok && mcpResult.ok &&
    pm2Status['embedding-svc'] === 'online' &&
    pm2Status['watcher'] === 'online' &&
    pm2Status['mcp-server'] === 'online';

  if (allOk) {
    console.log(chalk.green('All services healthy.'));
  } else {
    console.log(chalk.yellow('Some services are not healthy. Run `pm2 logs` to investigate.'));
    process.exitCode = 1;
  }
}
