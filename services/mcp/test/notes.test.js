// services/mcp/test/notes.test.js
import { jest } from '@jest/globals';

jest.unstable_mockModule('fs/promises', () => ({
  readFile: jest.fn(),
  writeFile: jest.fn(),
  mkdir: jest.fn(),
  readdir: jest.fn(),
  appendFile: jest.fn(),
}));

const fs = await import('fs/promises');
const { createNote, readNote, updateNote, listNotes } = await import('../src/tools/notes.js');

const VAULT = process.env.VAULT_PATH || '/mnt/c/Users/YourName/obsidian-vault';

beforeEach(() => jest.clearAllMocks());

test('createNote writes content to vault path', async () => {
  fs.mkdir.mockResolvedValue();
  fs.writeFile.mockResolvedValue();
  const result = await createNote('Notes/test.md', '# Hello');
  expect(fs.mkdir).toHaveBeenCalledWith(`${VAULT}/Notes`, { recursive: true });
  expect(fs.writeFile).toHaveBeenCalledWith(`${VAULT}/Notes/test.md`, '# Hello', 'utf8');
  expect(result.path).toBe('Notes/test.md');
});

test('createNote rejects paths outside vault (path traversal)', async () => {
  await expect(createNote('../../../etc/passwd', 'bad')).rejects.toThrow('Invalid path');
});

test('readNote returns file content', async () => {
  fs.readFile.mockResolvedValue('# Content');
  const result = await readNote('Notes/test.md');
  expect(result.content).toBe('# Content');
  expect(result.path).toBe('Notes/test.md');
});

test('updateNote with mode=overwrite replaces content', async () => {
  fs.writeFile.mockResolvedValue();
  fs.mkdir.mockResolvedValue();
  await updateNote('Notes/test.md', 'new content', 'overwrite');
  expect(fs.writeFile).toHaveBeenCalledWith(`${VAULT}/Notes/test.md`, 'new content', 'utf8');
});

test('updateNote with mode=append appends content', async () => {
  fs.appendFile.mockResolvedValue();
  await updateNote('Notes/test.md', 'appended', 'append');
  expect(fs.appendFile).toHaveBeenCalledWith(`${VAULT}/Notes/test.md`, 'appended', 'utf8');
});

test('listNotes returns markdown files in folder', async () => {
  fs.readdir.mockResolvedValue([
    { name: 'a.md', isDirectory: () => false },
    { name: 'b.txt', isDirectory: () => false },
    { name: 'sub', isDirectory: () => true },
  ]);
  const result = await listNotes('Notes');
  expect(result.files).toEqual(['Notes/a.md']);
});
