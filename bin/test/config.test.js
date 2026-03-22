import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { writeConfig, loadConfig } from '../commands/lib/config.js';

const TMP_DIR = path.join(os.tmpdir(), 'obsidian-bridge-test-' + Date.now());
const CONFIG_PATH = path.join(TMP_DIR, 'config.json');

describe('writeConfig + loadConfig round-trip', () => {
  before(() => fs.mkdirSync(TMP_DIR, { recursive: true }));
  after(() => fs.rmSync(TMP_DIR, { recursive: true, force: true }));

  it('writes and reads back config with all fields', async () => {
    const cfg = { installDir: '/home/user/obsidian-bridge', mcpPort: 47821, embeddingPort: 47822, qdrantPort: 47823 };
    await writeConfig(cfg, CONFIG_PATH);
    const loaded = await loadConfig(CONFIG_PATH);
    assert.deepEqual(loaded, cfg);
  });

  it('loadConfig returns defaults when file is missing', async () => {
    const loaded = await loadConfig('/nonexistent/path/config.json');
    assert.equal(loaded.mcpPort, 47821);
    assert.equal(loaded.embeddingPort, 47822);
    assert.equal(loaded.qdrantPort, 47823);
    assert.equal(loaded.installDir, null);
  });

  it('loadConfig merges partial stored values with defaults', async () => {
    const partial = path.join(TMP_DIR, 'partial.json');
    await fs.promises.writeFile(partial, JSON.stringify({ mcpPort: 48000 }));
    const loaded = await loadConfig(partial);
    assert.equal(loaded.mcpPort, 48000);
    assert.equal(loaded.embeddingPort, 47822);
  });
});
