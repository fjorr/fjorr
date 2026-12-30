import assert from 'node:assert/strict';
import test from 'node:test';
import { startEstimate } from './start-estimate';

test('a fast connection starts at the sharpest version', () => {
  assert.equal(startEstimate(10), 5_000_000);
});

test('a weak connection leaves some room', () => {
  assert.equal(startEstimate(1.5), 1_200_000);
});

test('an unknown speed is left to the player', () => {
  assert.equal(startEstimate(undefined), undefined);
  assert.equal(startEstimate(0), undefined);
  assert.equal(startEstimate(NaN), undefined);
});
