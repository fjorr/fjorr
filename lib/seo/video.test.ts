import assert from 'node:assert/strict';
import test from 'node:test';
import { filmVideoSitemapFields } from './video';

test('the sitemap never carries a plain & or <', () => {
  const video = filmVideoSitemapFields({
    name: 'Salt & Sand',
    description: 'Less < more.',
    slug: 'salt-and-sand',
    muxPlaybackId: 'abc',
  });
  assert.equal(video.title, 'Salt &amp; Sand');
  assert.equal(video.description, 'Less &lt; more.');
  assert.equal(video.thumbnail_loc, 'https://image.mux.com/abc/thumbnail.jpg?time=1&amp;width=1280');
});
