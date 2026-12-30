import assert from 'node:assert/strict';
import test from 'node:test';
import { FREE_JOIN_NEXT, freeJoinDestination, freeJoinNext, isFreeJoinNext } from './free-join';
import { safeInternalPath } from './site-gate';

test('someone who joined from Nominate goes back to Nominate', () => {
  const next = freeJoinNext('/nominate');
  assert.equal(isFreeJoinNext(next), true);
  // The confirm route passes the cookie through this first.
  assert.equal(freeJoinDestination(safeInternalPath(next)), '/nominate');
});

test('someone who simply joined has no page to go back to', () => {
  assert.equal(freeJoinNext(), FREE_JOIN_NEXT);
  assert.equal(freeJoinNext('/account/membership'), FREE_JOIN_NEXT);
  assert.equal(freeJoinDestination(FREE_JOIN_NEXT), null);
});

test('never leaves the site, loops, or treats other paths as joining', () => {
  assert.equal(freeJoinNext('https://evil.example'), FREE_JOIN_NEXT);
  assert.equal(freeJoinDestination(`${FREE_JOIN_NEXT}&next=%2F%2Fevil.example`), null);
  assert.equal(freeJoinDestination(`${FREE_JOIN_NEXT}&next=%2Fmembership`), null);
  assert.equal(isFreeJoinNext('/membership'), false);
  assert.equal(isFreeJoinNext('/membership?join=freely'), false);
});
