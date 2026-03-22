import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { statusIcon, buildRows } from '../commands/status.js';

describe('statusIcon', () => {
  it('returns green checkmark for true', () => {
    assert.match(statusIcon(true), /✓/);
  });
  it('returns red cross for false', () => {
    assert.match(statusIcon(false), /✗/);
  });
});

describe('buildRows', () => {
  it('marks watcher row with null http (no endpoint)', () => {
    const rows = buildRows({
      embeddingResult: { ok: true, status: 200 },
      qdrantResult: { ok: false, status: 'unreachable' },
      mcpResult: { ok: true, status: 200 },
      pm2Status: { 'embedding-svc': 'online', watcher: 'online', 'mcp-server': 'stopped' },
      ports: { mcpPort: 47821, embeddingPort: 47822, qdrantPort: 47823 },
      apiKey: 'testkey',
    });
    const watcherRow = rows.find(r => r.name === 'watcher');
    assert.equal(watcherRow.http, null);
    const qdrantRow = rows.find(r => r.name === 'qdrant');
    assert.equal(qdrantRow.pm2, null);
  });
});
