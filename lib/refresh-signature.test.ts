import assert from 'node:assert/strict';
import test from 'node:test';
import { isSignedRefresh, signRefresh } from './refresh-signature';

const now = 1_800_000_000_000;
const at = String(now);
const good = signRefresh('key', at);

test('a fresh signature is accepted', () => assert.equal(isSignedRefresh('key', at, good, now + 60_000), true));
test('an old one is refused', () => assert.equal(isSignedRefresh('key', at, good, now + 6 * 60_000), false));
test('another key or time is refused', () => {
  assert.equal(isSignedRefresh('other', at, good, now), false);
  assert.equal(isSignedRefresh('key', String(now + 1), good, now), false);
});
test('a signature for one thing doesn’t work for another', () => {
  const send = signRefresh('key', at, 'fjorr-new-film:send:shoebox');
  assert.equal(isSignedRefresh('key', at, send, now, 'fjorr-new-film:send:shoebox'), true);
  assert.equal(isSignedRefresh('key', at, send, now, 'fjorr-new-film:send:moonshot'), false);
  assert.equal(isSignedRefresh('key', at, good, now, 'fjorr-new-film:send:shoebox'), false);
});
test('missing parts are refused', () => {
  assert.equal(isSignedRefresh(undefined, at, good, now), false);
  assert.equal(isSignedRefresh('key', null, good, now), false);
  assert.equal(isSignedRefresh('key', at, null, now), false);
  assert.equal(isSignedRefresh('key', at, 'x', now), false);
});
