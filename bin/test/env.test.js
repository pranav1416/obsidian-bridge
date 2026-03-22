import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseNodeVersion, isNodeVersionOk } from '../commands/lib/env.js';

describe('parseNodeVersion', () => {
  it('parses standard version string', () => {
    assert.deepEqual(parseNodeVersion('v20.11.0'), { major: 20, minor: 11 });
  });
  it('parses without leading v', () => {
    assert.deepEqual(parseNodeVersion('22.0.0'), { major: 22, minor: 0 });
  });
  it('throws on garbage input', () => {
    assert.throws(() => parseNodeVersion('not-a-version'), /Cannot parse/);
  });
});

describe('isNodeVersionOk', () => {
  it('rejects Node 20.5', () => assert.equal(isNodeVersionOk({ major: 20, minor: 5 }), false));
  it('accepts Node 20.6', () => assert.equal(isNodeVersionOk({ major: 20, minor: 6 }), true));
  it('accepts Node 20.11', () => assert.equal(isNodeVersionOk({ major: 20, minor: 11 }), true));
  it('accepts Node 21.0', () => assert.equal(isNodeVersionOk({ major: 21, minor: 0 }), true));
  it('accepts Node 22.0', () => assert.equal(isNodeVersionOk({ major: 22, minor: 0 }), true));
  it('rejects Node 19.9', () => assert.equal(isNodeVersionOk({ major: 19, minor: 9 }), false));
});
