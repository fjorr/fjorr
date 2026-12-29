/**
 * Which hero picture fits the poster: wide, classic (clsx), or tall.
 *
 * These are media queries so the browser can choose from the HTML, before any
 * script runs. Choosing in script made phones download the wide picture first.
 *
 * They stand in for the poster's own shape (window minus the margins in
 * house-stage-margins.ts): wide from 1.5, classic from 0.75, otherwise tall.
 */
export const HERO_WIDE_MEDIA =
  '(min-width: 768px) and (min-aspect-ratio: 1425/1000), (max-width: 767.98px) and (min-aspect-ratio: 5/4)';

export const HERO_CLSX_MEDIA =
  '(min-width: 768px) and (min-aspect-ratio: 771/1000), (min-width: 480px) and (max-width: 767.98px) and (min-aspect-ratio: 3/4), (max-width: 479.98px) and (min-aspect-ratio: 69/100)';

export type HeroPosters = { wide: string; clsx: string; tall: string };

/** One picture per shape, borrowing the nearest shape when one is missing. */
export function heroPosters(
  wide?: string | null,
  clsx?: string | null,
  tall?: string | null
): HeroPosters | null {
  const any = wide || clsx || tall;
  if (!any) return null;
  return {
    wide: wide || clsx || any,
    clsx: clsx || wide || any,
    tall: tall || clsx || any,
  };
}

/** The slide on screen and the one on either side, wrapping at the ends. */
export function isNearSlide(slide: number, index: number, total: number): boolean {
  const gap = Math.abs(slide - index);
  return Math.min(gap, total - gap) <= 1;
}
