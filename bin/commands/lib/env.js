// bin/commands/lib/env.js
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

// bin/commands/lib/ is 3 levels deep from repo root — resolved internally so callers
// don't need to pass __dirname (avoids bugs when called from different depths).
const __lib_dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Detect if running from a local clone (vs npx cache).
 * Checks for services/ directory relative to this file's location in the repo.
 */
export function isLocalClone() {
  return fs.existsSync(path.resolve(__lib_dirname, '../../../services'));
}

/**
 * Returns the repo root directory.
 */
export function getRepoRoot() {
  return path.resolve(__lib_dirname, '../../..');
}

/**
 * Returns true if running inside WSL2.
 */
export async function detectWSL2() {
  try {
    const content = await fs.promises.readFile('/proc/version', 'utf8');
    return content.toLowerCase().includes('microsoft');
  } catch {
    return false;
  }
}

/**
 * Parse Node version string into { major, minor }.
 * @param {string} versionStr  e.g. "v20.11.0"
 */
export function parseNodeVersion(versionStr) {
  const match = versionStr.trim().match(/^v?(\d+)\.(\d+)\./);
  if (!match) throw new Error(`Cannot parse Node version: ${versionStr}`);
  return { major: parseInt(match[1], 10), minor: parseInt(match[2], 10) };
}

/**
 * Returns true if Node version satisfies >= 20.6.0 (required for --env-file).
 */
export function isNodeVersionOk({ major, minor }) {
  if (major > 20) return true;
  if (major === 20 && minor >= 6) return true;
  return false;
}

/**
 * Write .env file from collected values, using .env.example as template.
 * Replaces placeholder lines; preserves comments.
 */
export async function writeEnvFile(installDir, { vaultPath, apiKey, usePolling, mcpPort, embeddingPort, qdrantPort }) {
  const examplePath = path.join(installDir, '.env.example');
  let template = await fs.promises.readFile(examplePath, 'utf8');

  const replacements = {
    VAULT_PATH: vaultPath,
    MCP_API_KEY: apiKey,
    USE_POLLING: String(usePolling),
    MCP_PORT: String(mcpPort),
    EMBEDDING_PORT: String(embeddingPort),
    QDRANT_PORT: String(qdrantPort),
  };

  for (const [key, value] of Object.entries(replacements)) {
    template = template.replace(
      new RegExp(`^(${key}=).*$`, 'm'),
      `$1${value}`
    );
  }

  await fs.promises.writeFile(path.join(installDir, '.env'), template);
}

/**
 * Append env var exports to ~/.profile (idempotent — skips if already present).
 */
export async function persistEnvVars({ vaultPath, apiKey, usePolling }) {
  const profilePath = path.join(os.homedir(), '.profile');
  let existing = '';
  try { existing = await fs.promises.readFile(profilePath, 'utf8'); } catch { /* new file */ }

  const lines = [
    `export VAULT_PATH="${vaultPath}"`,
    `export MCP_API_KEY="${apiKey}"`,
    `export USE_POLLING="${usePolling}"`,
  ];

  // Use exact-line match so changed values are re-appended (last assignment wins in shell).
  const toAppend = lines.filter(line => !existing.includes(line));
  if (toAppend.length > 0) {
    await fs.promises.appendFile(profilePath, '\n' + toAppend.join('\n') + '\n');
  }
}
