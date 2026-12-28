/**
 * Browser helper — signed-in identity for share/lineage links.
 */

import { loadClient } from '@/lib/supabase/lazy-client';

export type OwnShareIdentity = {
  memberNumber: number;
};

export async function fetchOwnShareIdentity(): Promise<OwnShareIdentity | null> {
  try {
    const supabase = await loadClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data } = await supabase
      .from('bureaux_memberships')
      .select('bureaux_number')
      .eq('user_id', user.id)
      .maybeSingle();

    const n = Number(data?.bureaux_number);
    if (!Number.isFinite(n) || n < 1) return null;

    return { memberNumber: n };
  } catch {
    return null;
  }
}

/** Member # to put in ?via= — null when signed out. */
export function shareViaMemberNumber(
  identity: OwnShareIdentity | null | undefined
): number | null {
  return identity?.memberNumber ?? null;
}
