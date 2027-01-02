import { unstable_cache } from 'next/cache';
import { getEarlyPosters } from '@/lib/content/early-posters';
import { createPublicClient } from '@/lib/supabase/public';
import type { AppLocale } from '@/i18n/config';
import { defaultLocale } from '@/i18n/config';
import { localizeFilmsWithThemes } from '@/lib/content/film-i18n';

export type { HomeMix } from '@/lib/home-mix';

export const HOME_FILM_REVALIDATE_SECONDS = 60;

export const getFeaturedFilms = unstable_cache(
  async (locale: AppLocale = defaultLocale) => {
    const supabase = createPublicClient();

    // Single join: featured collection → mapped films (no UUID waterfall).
    const { data: mappedCollectionRows, error } = await supabase
      .from('collection_map')
      .select(`
      sort_order,
      collection!inner ( slug ),
      film (
        id,
        name,
        slug,
        mux_playback_id,
        teaser,
        story_date,
        location,
        hero_wide,
        hero_clsx,
        hero_tall,
        blok_tall,
        blok_wide,
        blok_ogrf,
        title_art_code,
        title_art_hex,
        title_art_scale,
        runtime,
        release_date,
        rating ( name ),
        theme ( id, name, slug ),
        sponsor_id,
        creator:sponsor_id ( name )
      )
    `)
      .eq('collection.slug', 'featured')
      .order('sort_order', { ascending: true });

    if (error) {
      console.error('Feature collection query failed:', error.message);
      return [];
    }

    const films = (mappedCollectionRows || [])
      .map((row: any) => {
        const f = row.film;
        if (!f) return null;

        return {
          ...f,
          sponsor: resolveSponsorName(f),
        };
      })
      .filter(Boolean);

    return localizeFilmsWithThemes(supabase, films, locale);
  },
  ['home-featured-i18n-v7'],
  { revalidate: HOME_FILM_REVALIDATE_SECONDS, tags: ['film', 'home'] }
);

const HOUSE_FILM_SELECT = `
  id,
  name,
  slug,
  mux_playback_id,
  teaser,
  story_date,
  location,
  hero_wide,
  hero_clsx,
  hero_tall,
  blok_tall,
  blok_wide,
  blok_ogrf,
  title_art_code,
  title_art_hex,
  title_art_scale,
  runtime,
  release_date,
  sponsor_id,
  rating ( name ),
  theme ( id, name, slug ),
  creator:sponsor_id ( name )
`;

const MERCEDES_SPONSOR_ID = '0afb5b63-1e90-4a37-824d-33cc41afde3d';

function resolveSponsorName(row: any) {
  const sponsorObj = row?.creator || row?.sponsor;
  const fromJoin =
    typeof sponsorObj === 'object' && sponsorObj !== null
      ? sponsorObj.name
      : typeof sponsorObj === 'string'
        ? sponsorObj
        : null;
  if (fromJoin) return fromJoin;
  if (row?.sponsor_id === MERCEDES_SPONSOR_ID) return 'Mercedes-Benz';
  return null;
}

function mapHouseFilmRow(row: any) {
  if (!row) return null;
  return {
    ...row,
    sponsor: resolveSponsorName(row),
  };
}

const CAROUSEL_SIZE = 10;

/** Ten films: featured first, then early releases, then every coming-soon title, then released to fill. */
export const getHouseCarouselFilms = unstable_cache(
  async (locale: AppLocale = defaultLocale) => {
    const supabase = createPublicClient();
    const now = new Date().toISOString();

    const [featured, early, catalog] = await Promise.all([
      getFeaturedFilms(locale),
      getEarlyPosters(locale),
      supabase
        .from('film')
        .select(HOUSE_FILM_SELECT)
        .order('release_date', { ascending: true })
        .limit(40),
    ]);

    if (catalog.error) {
      console.error('House catalog failed:', catalog.error.message);
    }

    const rows = (catalog.data || []).map(mapHouseFilmRow).filter(Boolean);
    const localized = await localizeFilmsWithThemes(supabase, rows, locale);
    const isFuture = (film: any) =>
      Boolean(film?.release_date) &&
      new Date(film.release_date).getTime() > Date.parse(now);

    const coming = localized
      .filter(isFuture)
      .map((film) => ({ ...film, comingSoon: true }));
    const released = localized.filter((film) => !isFuture(film));

    const seen = new Set<string>();
    const take = (list: any[], into: any[]) => {
      for (const film of list) {
        if (into.length >= CAROUSEL_SIZE) break;
        const id = film?.id ? String(film.id) : '';
        if (!id || seen.has(id)) continue;
        seen.add(id);
        into.push(film);
      }
    };

    const films: any[] = [];
    // A featured film can still be unreleased: say so, or its slide offers to play it.
    take(featured.map((film) => (isFuture(film) ? { ...film, comingSoon: true } : film)), films);
    take(early, films);
    take(coming, films);
    take(released, films);
    return films.slice(0, CAROUSEL_SIZE);
  },
  ['house-carousel-i18n-v4'],
  { revalidate: HOME_FILM_REVALIDATE_SECONDS, tags: ['film', 'home'] }
);

/** Every film for the search page, so it arrives with them: released first, then A to Z. */
export const getSearchFilms = unstable_cache(
  async (locale: AppLocale = defaultLocale) => {
    const supabase = createPublicClient();
    const { data, error } = await supabase.from('film').select(HOUSE_FILM_SELECT);
    if (error) {
      console.error('Search films failed:', error.message);
      return [];
    }
    const films = await localizeFilmsWithThemes(
      supabase,
      (data || []).map(mapHouseFilmRow).filter(Boolean),
      locale
    );
    const now = Date.now();
    return films
      .map((film) => ({
        id: String(film.id),
        slug: String(film.slug),
        name: String(film.name ?? ''),
        teaser: film.teaser ?? null,
        runtime: film.runtime ?? null,
        release_date: film.release_date ?? null,
        comingSoon: Boolean(film.release_date) && new Date(film.release_date).getTime() > now,
        theme: text(film.theme),
        rating: text(film.rating),
        story_date: film.story_date ?? null,
        blok_tall: film.blok_tall ?? null,
        hero_clsx: film.hero_clsx ?? null,
        hero_tall: film.hero_tall ?? null,
        hero_wide: film.hero_wide ?? null,
        mux_playback_id: film.mux_playback_id ?? null,
      }))
      .sort(
        (a, b) => Number(a.comingSoon) - Number(b.comingSoon) || a.name.localeCompare(b.name)
      );
  },
  ['search-films-v1'],
  { revalidate: HOME_FILM_REVALIDATE_SECONDS, tags: ['film', 'home'] }
);

function text(value: unknown): string | null {
  const one = (Array.isArray(value) ? value[0] : value) as string | { name?: string } | null;
  return typeof one === 'string' ? one : one?.name ?? null;
}
