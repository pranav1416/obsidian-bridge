// services/mcp/src/rest.js
// REST API for Custom GPT integration at /api/*.
// Mirrors all MCP tools as plain HTTP POST endpoints.
import { Router } from 'express';
import { createNote, readNote, updateNote, listNotes } from './tools/notes.js';
import { searchNotes } from './tools/search.js';

function requireFields(body, fields) {
  for (const field of fields) {
    if (typeof body[field] !== 'string') {
      const err = new Error(`Missing or invalid field: ${field}`);
      err.status = 400;
      throw err;
    }
  }
}

export function makeRestRouter() {
  const router = Router();

  const wrap = (fn) => async (req, res) => {
    try {
      const result = await fn(req.body);
      res.json(result);
    } catch (err) {
      const status = err.status ?? (err.message.startsWith('Invalid path') ? 400 : 500);
      res.status(status).json({ error: err.message });
    }
  };

  router.post('/create_note', wrap((body) => {
    requireFields(body, ['path', 'content']);
    return createNote(body.path, body.content);
  }));
  router.post('/read_note', wrap((body) => {
    requireFields(body, ['path']);
    return readNote(body.path);
  }));
  router.post('/update_note', wrap((body) => {
    requireFields(body, ['path', 'content']);
    return updateNote(body.path, body.content, body.mode);
  }));
  router.post('/list_notes', wrap((body) => listNotes(body.folder)));
  router.post('/search_notes', wrap((body) => {
    requireFields(body, ['query']);
    return searchNotes(body.query, body.top_k);
  }));

  router.use((req, res) => res.status(404).json({ error: 'Not found' }));

  return router;
}
