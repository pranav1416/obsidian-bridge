// services/watcher/src/index.js

import chokidar from 'chokidar';
import { readFile } from 'fs/promises';
import { chunkMarkdown } from './chunker.js';
import { upsertChunks, deleteByPath } from './indexer.js';

const VAULT_PATH = process.env.VAULT_PATH || '/mnt/c/Users/YourName/obsidian-vault';
const DEBOUNCE_MS = 2000;

console.log(`[watcher] Starting. Watching: ${VAULT_PATH}`);

const debounceMap = new Map();

function debounce(key, fn) {
  if (debounceMap.has(key)) clearTimeout(debounceMap.get(key));
  debounceMap.set(key, setTimeout(() => {
    debounceMap.delete(key);
    fn();
  }, DEBOUNCE_MS));
}

async function indexFile(filePath) {
  try {
    const content = await readFile(filePath, 'utf8');
    const chunks = chunkMarkdown(content);
    if (chunks.length === 0) return;
    await upsertChunks(filePath, chunks);
    console.log(`[watcher] Indexed ${chunks.length} chunk(s): ${filePath}`);
  } catch (err) {
    console.error(`[watcher] Error indexing ${filePath}:`, err.message);
  }
}

async function removeFile(filePath) {
  try {
    await deleteByPath(filePath);
    console.log(`[watcher] Removed from index: ${filePath}`);
  } catch (err) {
    console.error(`[watcher] Error removing ${filePath}:`, err.message);
  }
}

// usePolling is required for WSL2: inotify events are not delivered for
// files on Windows-mounted filesystems (/mnt/c/). Polling interval of 2s
// balances CPU cost against indexing latency; the debounce absorbs bursts.
// On macOS/Linux, leave USE_POLLING unset for native FSEvents/inotify.
const usePolling = process.env.USE_POLLING === 'true';
const watcher = chokidar.watch(`${VAULT_PATH}/**/*.md`, {
  ignoreInitial: false,
  persistent: true,
  usePolling,
  interval: usePolling ? 2000 : undefined,
});

watcher
  .on('add', (path) => debounce(path, () => indexFile(path)))
  .on('change', (path) => debounce(path, () => indexFile(path)))
  .on('unlink', (path) => removeFile(path))
  .on('error', (err) => console.error('[watcher] Chokidar error:', err))
  .on('ready', () => console.log('[watcher] Ready.'));
