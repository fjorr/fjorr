import assert from 'node:assert/strict';
import test from 'node:test';
import { isWatchableProgress } from './watch-progress';

const at = (seconds: number, duration?: number) => ({ filmId: '1', slug: 'x', seconds, duration, updatedAt: 0 });

test('short films always start from the beginning', () => {
  assert.equal(isWatchableProgress(at(60, 127.8)), false);
  assert.equal(isWatchableProgress(at(60), 128), false);
});

test('films of ten minutes or more pick up where they were left', () => {
  assert.equal(isWatchableProgress(at(300, 600)), true);
  assert.equal(isWatchableProgress(at(10, 1800)), false);
  assert.equal(isWatchableProgress(at(1750, 1800)), false);
});
