import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { previewLevelCap } from './preview-level';
import { maySignIn } from './supabase/lazy-client';

const LEVELS = [270, 360, 480, 720, 1080, 2160];

test('a preview gets the smallest version that fills its box', () => {
  assert.equal(LEVELS[previewLevelCap(LEVELS, 1430, 804)], 720); // a laptop
  assert.equal(LEVELS[previewLevelCap(LEVELS, 1910, 1000)], 1080); // a large screen
  assert.equal(LEVELS[previewLevelCap(LEVELS, 342, 738)], 720); // tall phone box, sides cropped
  assert.equal(previewLevelCap([270, 480], 1430, 804), -1); // nothing big enough: no limit
  assert.equal(previewLevelCap(LEVELS, 0, 0), -1);
});

test('only a browser that may hold a session loads the sign-in library', () => {
  assert.equal(maySignIn('fjorr-locale=en', 'https://www.fjorr.com/'), false);
  assert.equal(maySignIn('a=1; sb-abc-auth-token.0=x', 'https://www.fjorr.com/'), true);
  assert.equal(maySignIn('', 'https://www.fjorr.com/?code=1'), true);
  assert.equal(maySignIn('', 'https://www.fjorr.com/?zipcode=1'), false);
});

test('search engines may read the files that draw pages, and the player', () => {
  const robots = readFileSync('public/robots.txt', 'utf8');
  assert.doesNotMatch(robots, /Disallow: \/(_next|embed)/);
});
