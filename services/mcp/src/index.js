// services/mcp/src/index.js
import express from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';

import { bearerAuth } from './auth.js';
import { makeRestRouter } from './rest.js';
import { createNote, readNote, updateNote, listNotes } from './tools/notes.js';
import { searchNotes } from './tools/search.js';

const PORT = parseInt(process.env.MCP_PORT ?? 47821);
const TOKEN = process.env.MCP_API_KEY;

if (!TOKEN) {
  console.error('ERROR: MCP_API_KEY environment variable is required.');
  process.exit(1);
}

// --- MCP Server factory (new instance per request for stateless concurrency) ---
function makeMcpServer() {
  const mcp = new McpServer({ name: 'obsidian', version: '1.0.0' });

  mcp.tool('create_note', {
    path: z.string(),
    content: z.string(),
  }, async ({ path, content }) => {
    const result = await createNote(path, content);
    return { content: [{ type: 'text', text: JSON.stringify(result) }] };
  });

  mcp.tool('read_note', { path: z.string() }, async ({ path }) => {
    const result = await readNote(path);
    return { content: [{ type: 'text', text: result.content }] };
  });

  mcp.tool('update_note', {
    path: z.string(),
    content: z.string(),
    mode: z.enum(['overwrite', 'append']).default('overwrite'),
  }, async ({ path, content, mode }) => {
    const result = await updateNote(path, content, mode);
    return { content: [{ type: 'text', text: JSON.stringify(result) }] };
  });

  mcp.tool('list_notes', {
    folder: z.string().optional(),
  }, async ({ folder }) => {
    const result = await listNotes(folder);
    return { content: [{ type: 'text', text: JSON.stringify(result) }] };
  });

  mcp.tool('search_notes', {
    query: z.string(),
    top_k: z.number().optional(),
  }, async ({ query, top_k }) => {
    const result = await searchNotes(query, top_k);
    return { content: [{ type: 'text', text: JSON.stringify(result) }] };
  });

  return mcp;
}

// --- Express app ---
const app = express();
app.use(express.json());
app.use(bearerAuth(TOKEN));

// REST API for Custom GPT
app.use('/api', makeRestRouter());

// MCP StreamableHTTP transport (new McpServer instance per request for stateless concurrency)
app.all('/mcp', async (req, res) => {
  try {
    const mcp = makeMcpServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    await mcp.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error('[mcp-server] Transport error:', err.message);
    if (!res.headersSent) res.status(500).json({ error: 'Internal server error' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[mcp-server] Listening on 0.0.0.0:${PORT}`);
  console.log(`[mcp-server] MCP endpoint: http://localhost:${PORT}/mcp`);
  console.log(`[mcp-server] REST API:     http://localhost:${PORT}/api/*`);
});
