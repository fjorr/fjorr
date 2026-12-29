import type { Metadata } from 'next';
import { absoluteUrl } from '@/lib/site';

/** Pages with their own 1200×630 picture in `public/share/`. No words in them, so one works in every language. */
export type SharePicture =
  | 'home'
  | 'search'
  | 'about'
  | 'the-mark'
  | 'essay'
  | 'nominate'
  | 'membership'
  | 'subscribe';

/** Open Graph and Twitter images. Without a picture, the plain Fjorr wordmark. */
export function marketingShareImages(
  alt = 'Fjorr',
  picture?: SharePicture
): {
  openGraphImages: NonNullable<NonNullable<Metadata['openGraph']>['images']>;
  twitterImages: string[];
} {
  const url = absoluteUrl(picture ? `/share/${picture}.jpg` : '/opengraph-image.png');
  return {
    openGraphImages: [{ url, width: 1200, height: 630, alt }],
    twitterImages: [url],
  };
}
