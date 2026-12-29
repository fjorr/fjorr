import assert from 'node:assert/strict';
import { it } from 'node:test';
import { visitUrl } from './visit-url';

const at = (path: string) => visitUrl(`https://www.fjorr.com${path}`).replace('https://www.fjorr.com', '');

it('leaves out sign-in tokens, searches and share numbers', () => {
  assert.equal(at('/auth/confirm?token_hash=abc&type=email#x'), '/auth/confirm');
  assert.equal(at('/search?q=my+name'), '/search');
  assert.equal(at('/film/balls?via=12&t=30'), '/film/balls');
});

it('keeps where a visit came from', () => {
  assert.equal(at('/?utm_source=letter&via=3'), '/?utm_source=letter');
});

it('hides member numbers in every language, and nothing else', () => {
  assert.equal(at('/12'), '/member');
  assert.equal(at('/fr/12/thor'), '/fr/member');
  assert.equal(at('/film/1917'), '/film/1917');
  assert.equal(at('/fr/membership'), '/fr/membership');
});
