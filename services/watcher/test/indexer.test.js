// services/watcher/test/indexer.test.js

import { jest } from '@jest/globals';
import { upsertChunks, deleteByPath } from '../src/indexer.js';

const FAKE_EMBEDDINGS = [Array(384).fill(0.1), Array(384).fill(0.2)];

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ embeddings: FAKE_EMBEDDINGS }),
  });
});

afterEach(() => {
  jest.resetAllMocks();
});

test('upsertChunks calls embedding service then Qdrant upsert', async () => {
  await upsertChunks('/vault/Notes/test.md', ['chunk one', 'chunk two']);

  const embedCall = global.fetch.mock.calls[0];
  expect(embedCall[0]).toBe('http://localhost:47822/embed');
  expect(JSON.parse(embedCall[1].body).texts).toEqual(['chunk one', 'chunk two']);

  const qdrantCall = global.fetch.mock.calls[1];
  expect(qdrantCall[0]).toContain('obsidian_notes/points');
  expect(qdrantCall[1].method).toBe('PUT');
  const body = JSON.parse(qdrantCall[1].body);
  expect(body.points).toHaveLength(2);
  expect(body.points[0].payload.path).toBe('/vault/Notes/test.md');
  expect(body.points[0].payload.text).toBe('chunk one');
});

test('deleteByPath calls Qdrant delete filter by path', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
  await deleteByPath('/vault/Notes/test.md');

  const call = global.fetch.mock.calls[0];
  expect(call[0]).toContain('obsidian_notes/points/delete');
  expect(call[1].method).toBe('POST');
  const body = JSON.parse(call[1].body);
  expect(body.filter.must[0].key).toBe('path');
  expect(body.filter.must[0].match.value).toBe('/vault/Notes/test.md');
});

test('upsertChunks throws if embedding service is unavailable', async () => {
  global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));
  await expect(upsertChunks('/path/file.md', ['text'])).rejects.toThrow('ECONNREFUSED');
});
