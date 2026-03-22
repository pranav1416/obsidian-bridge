// services/watcher/src/indexer.js

import crypto from 'crypto';

const EMBEDDING_URL = `http://localhost:${process.env.EMBEDDING_PORT ?? 47822}/embed`;
const QDRANT_URL = `http://localhost:${process.env.QDRANT_PORT ?? 47823}`;
const COLLECTION = 'obsidian_notes';

function makeId(str) {
  const hash = crypto.createHash('md5').update(str).digest('hex');
  return `${hash.slice(0,8)}-${hash.slice(8,12)}-${hash.slice(12,16)}-${hash.slice(16,20)}-${hash.slice(20,32)}`;
}

/**
 * Embed chunks via the embedding service, then upsert into Qdrant.
 * @param {string} filePath - Path of the note (used as payload and ID key).
 * @param {string[]} chunks - Text chunks to embed and store.
 */
export async function upsertChunks(filePath, chunks) {
  if (chunks.length === 0) return;

  const embedRes = await fetch(EMBEDDING_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texts: chunks }),
  });
  if (!embedRes.ok) throw new Error(`Embedding service error: ${embedRes.status}`);
  const { embeddings } = await embedRes.json();
  if (!Array.isArray(embeddings) || embeddings.length !== chunks.length) {
    throw new Error(`Embedding service returned unexpected shape: expected ${chunks.length} vectors`);
  }

  const points = chunks.map((text, i) => ({
    id: makeId(`${filePath}#${i}`),
    vector: embeddings[i],
    payload: {
      path: filePath,
      chunk_index: i,
      text,
    },
  }));

  const upsertRes = await fetch(`${QDRANT_URL}/collections/${COLLECTION}/points`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ points }),
  });
  if (!upsertRes.ok) throw new Error(`Qdrant upsert error: ${upsertRes.status}`);
}

/**
 * Remove all Qdrant points associated with a given file path.
 * @param {string} filePath - Path to delete vectors for.
 */
export async function deleteByPath(filePath) {
  const res = await fetch(`${QDRANT_URL}/collections/${COLLECTION}/points/delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filter: {
        must: [{ key: 'path', match: { value: filePath } }],
      },
    }),
  });
  if (!res.ok) throw new Error(`Qdrant delete error: ${res.status}`);
}
