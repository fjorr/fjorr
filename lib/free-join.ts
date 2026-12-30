import { safeInternalPath } from '@/lib/site-gate';

/** Where a free joiner's sign-in link points. The confirm route turns it into a membership. */
export const FREE_JOIN_NEXT = '/membership?join=free';

const ACCOUNT = '/account/membership';

/** The free-join link, remembering the page they were on their way to. */
export function freeJoinNext(nextPath?: string | null): string {
  const path = safeInternalPath(nextPath, ACCOUNT);
  return path === ACCOUNT
    ? FREE_JOIN_NEXT
    : `${FREE_JOIN_NEXT}&next=${encodeURIComponent(path)}`;
}

export function isFreeJoinNext(path: string): boolean {
  return path === FREE_JOIN_NEXT || path.startsWith(`${FREE_JOIN_NEXT}&`);
}

/** The page a free joiner was headed for, or null when they simply joined. */
export function freeJoinDestination(path: string): string | null {
  if (!isFreeJoinNext(path)) return null;
  const raw = new URLSearchParams(path.slice(path.indexOf('?') + 1)).get('next');
  const next = safeInternalPath(raw, ACCOUNT);
  // Back to the join page would go round in circles.
  return next === ACCOUNT || next.startsWith('/membership') ? null : next;
}
