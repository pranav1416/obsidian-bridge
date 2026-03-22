// services/mcp/test/search.test.js
import { jest } from '@jest/globals';

jest.unstable_mockModule('../src/embedder.js', () => ({
  embedText: jest.fn().mockResolvedValue(Array(384).fill(0.1)),
}));

jest.unstable_mockModule('../src/qdrant.js', () => ({
  searchVectors: jest.fn().mockResolvedValue([
    { score: 0.92, payload: { path: 'Notes/a.md', text: 'relevant text', chunk_index: 0 } },
    { score: 0.85, payload: { path: 'Notes/b.md', text: 'another match', chunk_index: 1 } },
  ]),
}));

const { embedText } = await import('../src/embedder.js');
const { searchVectors } = await import('../src/qdrant.js');
const { searchNotes } = await import('../src/tools/search.js');

beforeEach(() => jest.clearAllMocks());

test('searchNotes embeds query and returns formatted results', async () => {
  const result = await searchNotes('tell me about obsidian');
  expect(embedText).toHaveBeenCalledWith('tell me about obsidian');
  expect(searchVectors).toHaveBeenCalledWith(Array(384).fill(0.1), 5, 0.70);
  expect(result.results).toHaveLength(2);
  expect(result.results[0].path).toBe('Notes/a.md');
  expect(result.results[0].score).toBe(0.92);
  expect(result.results[0].excerpt).toBe('relevant text');
});

test('searchNotes accepts custom top_k', async () => {
  await searchNotes('query', 10);
  expect(searchVectors).toHaveBeenCalledWith(expect.any(Array), 10, 0.70);
});

test('searchNotes returns empty results when Qdrant returns nothing', async () => {
  searchVectors.mockResolvedValue([]);
  const result = await searchNotes('obscure query');
  expect(result.results).toEqual([]);
});
