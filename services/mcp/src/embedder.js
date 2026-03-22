// services/mcp/src/embedder.js
const EMBEDDING_URL = `http://localhost:${process.env.EMBEDDING_PORT ?? 47822}/embed`;

/**
 * Embed a single text string via the embedding service.
 * @param {string} text
 * @returns {Promise<number[]>} 384-dimensional vector
 */
export async function embedText(text) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(EMBEDDING_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: [text] }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Embedding service error: ${res.status}`);
    const { embeddings } = await res.json();
    return embeddings[0];
  } finally {
    clearTimeout(timer);
  }
}
