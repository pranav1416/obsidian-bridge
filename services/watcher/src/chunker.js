// services/watcher/src/chunker.js
// Splits markdown into chunks suitable for embedding.
// Strategy: split by ## headings, then split long sections by character limit.
// Approximation: 1 token ≈ 4 chars → 256 tokens ≈ 1024 chars.
// Overlap: re-prefix each sub-chunk with the section heading.

const CHAR_LIMIT = 1024;  // ≈ 256 tokens
const OVERLAP_CHARS = 128; // ≈ 32 tokens

/**
 * Split markdown text into embedding-ready chunks.
 * @param {string} text - Full markdown file content.
 * @returns {string[]} Array of text chunks, each ≤ CHAR_LIMIT + heading length.
 */
export function chunkMarkdown(text) {
  if (!text || !text.trim()) return [];

  // Extract frontmatter if present
  let frontmatter = '';
  let body = text;
  const fmMatch = text.match(/^---\n[\s\S]*?\n---\n/);
  if (fmMatch) {
    frontmatter = fmMatch[0];
    body = text.slice(frontmatter.length);
  }

  // Split body by ## headings (keep heading with its content)
  const sections = body.split(/(?=^## )/m).filter(s => s.trim());

  if (sections.length === 0) {
    // No headings: treat whole note as one chunk (pass original text, frontmatter included)
    return splitLongChunk('', text);
  }

  const chunks = [];
  sections.forEach((section, i) => {
    const prefix = i === 0 ? frontmatter : '';
    const content = prefix + section;
    const heading = section.match(/^## .+/m)?.[0] ?? '';
    splitLongChunk(heading, content).forEach(c => chunks.push(c));
  });

  return chunks;
}

function splitLongChunk(heading, content) {
  if (content.length <= CHAR_LIMIT) return [content];

  const chunks = [];
  let start = 0;

  while (start < content.length) {
    const end = start + CHAR_LIMIT;
    const slice = content.slice(start, end);
    const chunk = start > 0 && heading ? `${heading}\n${slice}` : slice;
    chunks.push(chunk);
    start += CHAR_LIMIT - OVERLAP_CHARS;
  }

  return chunks;
}
