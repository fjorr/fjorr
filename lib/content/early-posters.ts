import { unstable_cache } from 'next/cache';
import { createPublicClient } from '@/lib/supabase/public';
import type { AppLocale } from '@/i18n/config';
import { defaultLocale } from '@/i18n/config';

/**
 * Posters of films only supporters can watch so far. Never carries the video:
 * the database leaves it out (early_film_posters).
 */
export const getEarlyPosters = unstable_cache(
  async (locale: AppLocale = defaultLocale) => {
    const { data, error } = await createPublicClient().rpc('early_film_posters', {
      p_locale: locale,
    });
    if (error) {
      console.error('Early posters failed:', error.message);
      return [];
    }
    return ((data || []) as Array<Record<string, any>>).map((film) => ({
      ...film,
      id: String(film.id),
      slug: String(film.slug),
      mux_playback_id: null,
      comingSoon: true,
      early: true,
    })) as Array<Record<string, any>>;
  },
  ['early-posters-v1'],
  { revalidate: 60, tags: ['film', 'home'] }
);
