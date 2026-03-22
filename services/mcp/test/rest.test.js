// services/mcp/test/rest.test.js
import { jest } from '@jest/globals';
import request from 'supertest';

jest.unstable_mockModule('../src/tools/notes.js', () => ({
  createNote: jest.fn().mockResolvedValue({ path: 'Notes/test.md', created: true }),
  readNote: jest.fn().mockResolvedValue({ path: 'Notes/test.md', content: '# Hello' }),
  updateNote: jest.fn().mockResolvedValue({ path: 'Notes/test.md', mode: 'overwrite' }),
  listNotes: jest.fn().mockResolvedValue({ folder: 'Notes', files: ['Notes/a.md'] }),
}));

jest.unstable_mockModule('../src/tools/search.js', () => ({
  searchNotes: jest.fn().mockResolvedValue({ query: 'test', results: [] }),
}));

const { makeRestRouter } = await import('../src/rest.js');
import express from 'express';

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use('/api', makeRestRouter());
  return app;
}

test('POST /api/create_note creates a note', async () => {
  const app = makeApp();
  const res = await request(app)
    .post('/api/create_note')
    .send({ path: 'Notes/test.md', content: '# Hello' });
  expect(res.status).toBe(200);
  expect(res.body.path).toBe('Notes/test.md');
});

test('POST /api/read_note returns content', async () => {
  const app = makeApp();
  const res = await request(app)
    .post('/api/read_note')
    .send({ path: 'Notes/test.md' });
  expect(res.status).toBe(200);
  expect(res.body.content).toBe('# Hello');
});

test('POST /api/search_notes returns results', async () => {
  const app = makeApp();
  const res = await request(app)
    .post('/api/search_notes')
    .send({ query: 'test' });
  expect(res.status).toBe(200);
  expect(res.body).toHaveProperty('results');
});

test('POST /api/list_notes returns file list', async () => {
  const app = makeApp();
  const res = await request(app)
    .post('/api/list_notes')
    .send({ folder: 'Notes' });
  expect(res.status).toBe(200);
  expect(res.body.files).toEqual(['Notes/a.md']);
});

test('unknown /api route returns 404', async () => {
  const app = makeApp();
  const res = await request(app).post('/api/nonexistent').send({});
  expect(res.status).toBe(404);
});

test('POST /api/update_note updates a note', async () => {
  const app = makeApp();
  const res = await request(app)
    .post('/api/update_note')
    .send({ path: 'Notes/test.md', content: 'updated', mode: 'overwrite' });
  expect(res.status).toBe(200);
  expect(res.body.mode).toBe('overwrite');
});

test('POST /api/create_note returns 400 when path is missing', async () => {
  const app = makeApp();
  const res = await request(app)
    .post('/api/create_note')
    .send({ content: 'no path here' });
  expect(res.status).toBe(400);
  expect(res.body.error).toContain('path');
});
