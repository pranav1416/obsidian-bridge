// services/mcp/src/tools/search.js
import { embedText } from '../embedder.js';
import { searchVectors } from '../qdrant.js';

const DEFAULT_TOP_K = 5;
const SCORE_THRESHOLD = 0.70;

/**
 * Semantic search over the vault using Qdrant.
 * @param {string} query - Natural language search query
 * @param {number} topK - Max results (default 5)
 */
export async function searchNotes(query, topK = DEFAULT_TOP_K) {
  const vector = await embedText(query);
  const hits = await searchVectors(vector, topK, SCORE_THRESHOLD);
  const results = hits.map(hit => ({
    path: hit.payload.path,
    score: hit.score,
    excerpt: hit.payload.text,
    chunk_index: hit.payload.chunk_index,
  }));
  return { query, results };
}
