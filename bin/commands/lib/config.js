// bin/commands/lib/config.js
import fs from 'fs';
import os from 'os';
import path from 'path';

const DEFAULT_CONFIG_PATH = path.join(os.homedir(), '.config', 'obsidian-bridge', 'config.json');

const DEFAULTS = {
  installDir: null,
  mcpPort: 47821,
  embeddingPort: 47822,
  qdrantPort: 47823,
};

/**
 * Write install config to disk.
 * @param {{ installDir, mcpPort, embeddingPort, qdrantPort }} config
 * @param {string} [configPath] - Override path (used in tests)
 */
export async function writeConfig(config, configPath = DEFAULT_CONFIG_PATH) {
  await fs.promises.mkdir(path.dirname(configPath), { recursive: true });
  await fs.promises.writeFile(configPath, JSON.stringify(config, null, 2));
}

/**
 * Load install config from disk. Falls back to env vars then hardcoded defaults.
 * @param {string} [configPath] - Override path (used in tests)
 */
export async function loadConfig(configPath = DEFAULT_CONFIG_PATH) {
  try {
    const raw = await fs.promises.readFile(configPath, 'utf8');
    const stored = JSON.parse(raw);
    return { ...DEFAULTS, ...stored };
  } catch {
    return {
      installDir: null,
      mcpPort: parseInt(process.env.MCP_PORT) || DEFAULTS.mcpPort,
      embeddingPort: parseInt(process.env.EMBEDDING_PORT) || DEFAULTS.embeddingPort,
      qdrantPort: parseInt(process.env.QDRANT_PORT) || DEFAULTS.qdrantPort,
    };
  }
}
