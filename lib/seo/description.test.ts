import assert from 'node:assert/strict';
import test from 'node:test';
import { searchDescription } from './description';

test('a short teaser gets sentences from the longer text', () => {
  assert.equal(
    searchDescription('No map. No proof.', 'In 1962 he promised *the moon*. ' + 'x'.repeat(200) + '.'),
    `No map. No proof. In 1962 he promised the moon. ${'x'.repeat(200)}`.slice(0, 159) + '…'
  );
  assert.equal(searchDescription('A teaser.', null), 'A teaser.');
  assert.equal(searchDescription(null, 'One. Two.'), 'One. Two.');
});

test('stays within a search result and works without spaces', () => {
  const long = '彼は月を約束した。'.repeat(40);
  assert.ok(searchDescription('地図なし。', long).length <= 160);
  const words = searchDescription('Short.', 'word '.repeat(80));
  assert.ok(words.length <= 160 && words.endsWith('word…'));
});
