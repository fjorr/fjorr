import { locales } from '@/i18n/config';

const KEEP = new Set(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref']);

/**
 * The address we count a visit under. Sign-in tokens, searches and share numbers live after the
 * "?", and a member's page has their number in it, so neither is sent.
 */
export function visitUrl(raw: string): string {
  const url = new URL(raw);
  for (const key of [...url.searchParams.keys()]) {
    if (!KEEP.has(key)) url.searchParams.delete(key);
  }
  url.hash = '';
  const parts = url.pathname.split('/');
  const at = (locales as readonly string[]).includes(parts[1]) ? 2 : 1;
  if (/^\d+$/.test(parts[at] ?? '')) {
    url.pathname = [...parts.slice(0, at), 'member'].join('/');
  }
  return url.toString();
}
