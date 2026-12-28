import { createHmac, timingSafeEqual } from 'node:crypto';

const FRESH_MS = 5 * 60_000;

/** `purpose` keeps a signature for one thing from being used for another. */
export function signRefresh(key: string, at: string, purpose = 'fjorr-refresh'): string {
  return createHmac('sha256', key).update(`${purpose}:${at}`).digest('hex');
}

/** Signed with the project's secret key within the last five minutes. The key itself is never sent. */
export function isSignedRefresh(key: string | undefined, at: string | null, signature: string | null, now = Date.now(), purpose?: string): boolean {
  if (!key || !at || !signature || !/^\d{13}$/.test(at) || Math.abs(now - Number(at)) > FRESH_MS) return false;
  const want = Buffer.from(signRefresh(key, at, purpose));
  const got = Buffer.from(signature);
  return want.length === got.length && timingSafeEqual(want, got);
}
