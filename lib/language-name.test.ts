import assert from 'node:assert/strict';
import test from 'node:test';
import { languageName } from './language-name';

test('language names follow the reader', () => {
  assert.equal(languageName('English', 'en'), 'English');
  assert.equal(languageName('Spanish', 'fr'), 'Espagnol');
  assert.equal(languageName('English', 'de'), 'Englisch');
  assert.equal(languageName('Klingon', 'de'), 'Klingon');
});
