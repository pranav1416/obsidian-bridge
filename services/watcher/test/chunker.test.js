// services/watcher/test/chunker.test.js

import { chunkMarkdown } from '../src/chunker.js';

test('returns empty array for empty string', () => {
  expect(chunkMarkdown('')).toEqual([]);
});

test('returns single chunk for short note', () => {
  const md = '## Introduction\nThis is a short note.';
  const chunks = chunkMarkdown(md);
  expect(chunks).toHaveLength(1);
  expect(chunks[0]).toContain('Introduction');
});

test('splits on ## headings', () => {
  const md = '## Section A\nContent A.\n\n## Section B\nContent B.';
  const chunks = chunkMarkdown(md);
  expect(chunks).toHaveLength(2);
  expect(chunks[0]).toContain('Section A');
  expect(chunks[1]).toContain('Section B');
});

test('splits long sections into sub-chunks at char limit', () => {
  const longContent = 'word '.repeat(300); // ~1500 chars
  const md = `## Long Section\n${longContent}`;
  const chunks = chunkMarkdown(md);
  expect(chunks.length).toBeGreaterThan(1);
  chunks.forEach(chunk => expect(chunk.length).toBeLessThanOrEqual(1100));
});

test('includes heading text in all sub-chunks of a long section', () => {
  const longContent = 'word '.repeat(300);
  const md = `## My Heading\n${longContent}`;
  const chunks = chunkMarkdown(md);
  chunks.forEach(chunk => expect(chunk).toContain('My Heading'));
});

test('handles note with no headings as single chunk', () => {
  const md = 'Just some text without any headings.';
  const chunks = chunkMarkdown(md);
  expect(chunks).toHaveLength(1);
  expect(chunks[0]).toBe(md);
});

test('preserves frontmatter in first chunk', () => {
  const md = '---\ntitle: Test\n---\n\n## Section\nContent';
  const chunks = chunkMarkdown(md);
  expect(chunks[0]).toContain('title: Test');
});
