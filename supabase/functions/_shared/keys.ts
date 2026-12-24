/**
 * Supabase secret keys inside Edge Functions.
 *
 * SUPABASE_SECRET_KEYS is set by Supabase: { "default": "sb_secret_…", … }.
 * The old SUPABASE_SERVICE_ROLE_KEY leaked in December 2026 and is never accepted here.
 */
function secretKeys(): Record<string, string> {
  try {
    return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
  } catch {
    return {};
  }
}

/** The key this function uses to read and write the database. */
export function adminKey(): string {
  const keys = secretKeys();
  const key = keys.default ?? Object.values(keys)[0];
  if (!key) throw new Error('No secret key: create one in Settings, API Keys');
  return key;
}

/**
 * True when the caller sent one of the project's secret keys on the `apikey` header.
 * These functions are deployed with --no-verify-jwt, so this is the only lock on them.
 */
export function isTrusted(req: Request): boolean {
  const sent = req.headers.get('apikey') ?? '';
  return sent.length > 0 && Object.values(secretKeys()).includes(sent);
}
