import { loadClient } from '@/lib/supabase/lazy-client';
import { isBureauxMembershipActive, isFoundingMember, isMember } from '@/lib/bureaux-status';

export type OwnBureauxNav = {
  /** Joined, free or paid. */
  member: boolean;
  /** Paying, or given a seat. */
  supporter: boolean;
  founding: boolean;
  bureauxNumber: number | null;
  displayName: string | null;
};

/** Browser check — own row is readable via RLS. */
export async function fetchOwnBureauxNav(): Promise<OwnBureauxNav> {
  const empty: OwnBureauxNav = {
    member: false,
    supporter: false,
    founding: false,
    bureauxNumber: null,
    displayName: null,
  };
  const supabase = await loadClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return empty;

  const [{ data, error }, { data: profile }] = await Promise.all([
    supabase
      .from('bureaux_memberships')
      .select('status, current_period_end, comp_lifetime, bureaux_number, joined_at')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('profiles')
      .select('display_name')
      .eq('id', user.id)
      .maybeSingle(),
  ]);

  if (error || !data) return empty;

  if (!isMember(data)) return empty;

  const n = Number(data.bureaux_number);
  const displayName = String(profile?.display_name || '').trim() || null;
  return {
    member: true,
    supporter: isBureauxMembershipActive(data),
    founding: isFoundingMember(data.joined_at),
    bureauxNumber: Number.isFinite(n) && n >= 1 ? n : null,
    displayName,
  };
}

/** Supporters only — free members get false. */
export async function fetchOwnBureauxActive(): Promise<boolean> {
  const nav = await fetchOwnBureauxNav();
  return nav.supporter;
}
