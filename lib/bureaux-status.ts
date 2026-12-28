/** Client-safe Bureaux status helpers (no server-only imports). */

export type BureauxStatus =
  | 'none'
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'incomplete'
  | 'unpaid';

/** Active subscription, past_due grace, canceled-but-paid, or admin lifetime. */
export function isBureauxActive(
  status: BureauxStatus | string | null | undefined,
  currentPeriodEnd?: string | null,
  compLifetime?: boolean | null
) {
  if (compLifetime && (status === 'active' || status === 'past_due')) {
    return true;
  }
  if (status === 'active' || status === 'past_due') return true;
  if (status === 'canceled' && currentPeriodEnd) {
    return new Date(currentPeriodEnd).getTime() > Date.now();
  }
  return false;
}

/**
 * Everyone who joined, free or paid, has a permanent number, and it never goes away.
 * Paying (isBureauxMembershipActive) makes a member a supporter; stopping leaves them a member.
 */
export function isMember(
  membership:
    | (NonNullable<Parameters<typeof isBureauxMembershipActive>[0]> & {
        bureaux_number?: number | null;
      })
    | null
) {
  if (!membership) return false;
  return (
    Number(membership.bureaux_number) >= 1 ||
    isBureauxMembershipActive(membership)
  );
}

/** Joined before the end of 2027, anywhere in the world. Kept for good, free or paid. */
const FOUNDING_UNTIL = Date.parse('2028-01-01T12:00:00Z');

export function isFoundingMember(joinedAt: string | null | undefined) {
  return joinedAt ? Date.parse(joinedAt) < FOUNDING_UNTIL : false;
}

/** Paying supporter, or given a seat. */
export function isBureauxMembershipActive(
  membership: {
    status: BureauxStatus | string | null | undefined;
    current_period_end?: string | null;
    comp_lifetime?: boolean | null;
  } | null
) {
  if (!membership) return false;
  return isBureauxActive(
    membership.status,
    membership.current_period_end,
    membership.comp_lifetime
  );
}
