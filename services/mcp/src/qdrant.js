// services/mcp/src/qdrant.js
const QDRANT_URL = `http://localhost:${process.env.QDRANT_PORT ?? 47823}`;
const COLLECTION = 'obsidian_notes';

/**
 * Search for similar vectors in Qdrant.
 * @param {number[]} vector - Query vector (384-dim)
 * @param {number} topK - Max results to return
 * @param {number} scoreThreshold - Minimum cosine similarity (0-1)
 */
export async function searchVectors(vector, topK = 5, scoreThreshold = 0.70) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(`${QDRANT_URL}/collections/${COLLECTION}/points/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vector,
        limit: topK,
        score_threshold: scoreThreshold,
        with_payload: true,
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Qdrant search error: ${res.status}`);
    const { result } = await res.json();
    return result;
  } finally {
    clearTimeout(timer);
  }
}
