import assert from 'node:assert/strict';
import test from 'node:test';
import { pickForReader } from './reader-language';

const rows = (...codes: string[]) => codes.map((code) => ({ code }));
const pick = (list: { code: string }[] | null, locale: string) =>
  pickForReader(list, (row) => row.code, locale)?.code;

test('the reader gets their own language, then English', () => {
  assert.equal(pick(rows('en', 'fr', 'zh-tw'), 'fr'), 'fr');
  assert.equal(pick(rows('en', 'ZH-TW'), 'zh-tw'), 'ZH-TW');
  assert.equal(pick(rows('es', 'en'), 'de'), 'en');
});

test('a film with no English shows English readers nothing', () => {
  assert.equal(pick(rows('es', 'fr'), 'en'), undefined);
  assert.equal(pick([], 'en'), undefined);
  assert.equal(pick(null, 'en'), undefined);
});
