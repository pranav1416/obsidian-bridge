// services/mcp/src/tools/notes.js
import { readFile, writeFile, appendFile, mkdir, readdir } from 'fs/promises';
import path from 'path';

const VAULT = process.env.VAULT_PATH || '/mnt/c/Users/YourName/obsidian-vault';

function resolveSafe(relativePath) {
  const resolved = path.resolve(VAULT, relativePath);
  if (!resolved.startsWith(VAULT + path.sep) && resolved !== VAULT) {
    throw new Error(`Invalid path: ${relativePath}`);
  }
  return resolved;
}

export async function createNote(relativePath, content) {
  const fullPath = resolveSafe(relativePath);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, content, 'utf8');
  return { path: relativePath, created: true };
}

export async function readNote(relativePath) {
  const fullPath = resolveSafe(relativePath);
  const content = await readFile(fullPath, 'utf8');
  return { path: relativePath, content };
}

export async function updateNote(relativePath, content, mode = 'overwrite') {
  const fullPath = resolveSafe(relativePath);
  if (mode === 'append') {
    await appendFile(fullPath, content, 'utf8');
  } else {
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, content, 'utf8');
  }
  return { path: relativePath, mode };
}

export async function listNotes(folder = '') {
  const fullPath = resolveSafe(folder || '.');
  const entries = await readdir(fullPath, { withFileTypes: true });
  const files = entries
    .filter(e => !e.isDirectory() && e.name.endsWith('.md'))
    .map(e => path.join(folder, e.name));
  return { folder, files };
}
