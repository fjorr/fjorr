import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filmPosterWidthPx, houseStageVerticalPx } from '../components/house/house-stage-margins';
import { HERO_CLSX_MEDIA, HERO_WIDE_MEDIA, heroPosters, isNearSlide } from './hero-frame';

function matches(media: string, width: number, height: number) {
  return media.split(', ').some((query) =>
    query.split(' and ').every((part) => {
      const [, name, value] = part.match(/\(([\w-]+): ([^)]+)\)/)!;
      if (name === 'min-width') return width >= parseFloat(value);
      if (name === 'max-width') return width <= parseFloat(value);
      const [a, b] = value.split('/').map(Number);
      return width / height >= a / b;
    })
  );
}

const chosen = (w: number, h: number) =>
  matches(HERO_WIDE_MEDIA, w, h) ? 'wide' : matches(HERO_CLSX_MEDIA, w, h) ? 'clsx' : 'tall';

function posterShape(w: number, h: number) {
  const aspect = filmPosterWidthPx(w) / Math.max(h - houseStageVerticalPx(w) * 2, 1);
  return aspect >= 1.5 ? 'wide' : aspect >= 0.75 ? 'clsx' : 'tall';
}

test('the browser picks the picture that fits the poster on real screens', () => {
  const screens = [
    [320, 568], [360, 640], [375, 548], [375, 667], [390, 664], [393, 852], [412, 823], [430, 932],
    [667, 375], [844, 390], [915, 412], [768, 1024], [820, 1180], [1024, 768], [1180, 820],
    [1024, 1366], [1366, 1024], [1280, 720], [1440, 789], [1512, 860], [1920, 1080], [2560, 1300],
  ];
  for (const [w, h] of screens) assert.equal(chosen(w, h), posterShape(w, h), `${w}x${h}`);
});

test('a missing shape borrows the nearest one', () => {
  assert.equal(heroPosters(null, null, null), null);
  assert.deepEqual(heroPosters('w', null, null), { wide: 'w', clsx: 'w', tall: 'w' });
  assert.deepEqual(heroPosters('w', 'c', null), { wide: 'w', clsx: 'c', tall: 'c' });
  assert.deepEqual(heroPosters(null, null, 't'), { wide: 't', clsx: 't', tall: 't' });
});

test('only the slides next door load early', () => {
  const near = (index: number) => [0, 1, 2, 3, 4, 5].filter((s) => isNearSlide(s, index, 6));
  assert.deepEqual(near(0), [0, 1, 5]);
  assert.deepEqual(near(3), [2, 3, 4]);
  assert.equal(isNearSlide(0, 0, 1), true);
});
