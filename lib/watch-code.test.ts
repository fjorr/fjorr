import assert from 'node:assert/strict';
import test from 'node:test';
import { watchCode } from './watch-code';

test('a watch keeps the same code, and its form is fixed', () => {
  assert.equal(watchCode('user-1', 'film-1'), 'X6D-V6D');
  assert.match(watchCode('user-1', 'film-1'), /^[2-9B-DF-HJKMNP-TV-Z]{3}-[2-9B-DF-HJKMNP-TV-Z]{3}$/);
});

test('members and films get different codes', () => {
  const codes = new Set<string>();
  for (let u = 0; u < 100; u++) for (let f = 0; f < 10; f++) codes.add(watchCode(`u${u}`, `f${f}`));
  assert.equal(codes.size, 1000);
});
