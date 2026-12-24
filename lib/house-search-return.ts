/** Leave search to open a result, then offer the way back to the same results. */

export const SEARCH_RETURN_KEY = 'fjorr-search-return';

export type SearchReturn = {
  path: string;
  query: string;
};

export function setSearchReturn(value: SearchReturn) {
  try {
    sessionStorage.setItem(SEARCH_RETURN_KEY, JSON.stringify(value));
  } catch {
    /* ignore */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('fjorr_search_return'));
  }
}

export function peekSearchReturn(): SearchReturn | null {
  try {
    const raw = sessionStorage.getItem(SEARCH_RETURN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SearchReturn;
    if (typeof parsed?.path !== 'string') return null;
    return {
      path: parsed.path,
      query: typeof parsed.query === 'string' ? parsed.query : '',
    };
  } catch {
    return null;
  }
}

export function clearSearchReturn() {
  try {
    sessionStorage.removeItem(SEARCH_RETURN_KEY);
  } catch {
    /* ignore */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('fjorr_search_return'));
  }
}
