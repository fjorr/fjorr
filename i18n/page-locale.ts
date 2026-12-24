import { setRequestLocale } from 'next-intl/server';
import { parseLocale, type AppLocale } from './config';

export type LocaleParams = { params: Promise<{ locale: string }> };

/**
 * The page's language, from its address. Use this rather than getLocale() so the page can be
 * built once and kept; getLocale() without it reads the request and rebuilds on every visit.
 */
export async function pageLocale(params: Promise<{ locale: string }>): Promise<AppLocale> {
  const locale = parseLocale((await params).locale);
  setRequestLocale(locale);
  return locale;
}
