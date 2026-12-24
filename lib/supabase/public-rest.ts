/** Plain requests for public catalog data, so browsing and search don't need the Supabase library. */
const BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1`;
const KEY = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!;

async function request(path: string, init?: RequestInit) {
  const res = await fetch(`${BASE}/${path}`, {
    ...init,
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`answered ${res.status}`);
  return res.json();
}

/** Empty when the request fails: callers show what they already have. */
async function rowsOrNone<T>(name: string, rows: Promise<T[]>): Promise<T[]> {
  try {
    return await rows;
  } catch (error) {
    console.error(`${name} failed:`, error);
    return [];
  }
}

/** Filters use PostgREST's form, e.g. `{ locale: 'eq.en' }`. */
export function publicRows<T>(
  table: string,
  columns: string,
  filters: Record<string, string>
): Promise<T[]> {
  const query = new URLSearchParams({ select: columns, ...filters });
  return rowsOrNone<T>(table, request(`${table}?${query}`));
}

export function publicRpc<T>(name: string, args: Record<string, unknown>): Promise<T[]> {
  const call = request(`rpc/${name}`, { method: 'POST', body: JSON.stringify(args) });
  return rowsOrNone<T>(name, call);
}
