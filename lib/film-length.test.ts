import assert from 'node:assert/strict';
import test from 'node:test';
import { filmLength } from './film-length';

test('shows the exact length, not rounded up to a minute', () => {
  assert.equal(filmLength(128), '2:08');
  assert.equal(filmLength('111'), '1:51');
  assert.equal(filmLength(59.6), '1:00');
  assert.equal(filmLength(45), '0:45');
  assert.equal(filmLength(3725), '1:02:05');
});

test('shows nothing when the length is not known', () => {
  for (const none of [null, undefined, 0, '', 'x', -3]) assert.equal(filmLength(none), null);
});
