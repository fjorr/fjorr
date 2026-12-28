import type Stripe from 'stripe';
import { emailDate, emailPrice, type EmailVars } from './render';

/** Stripe repeats itself for days; anything older than this isn't news to the member. */
const FRESH_S = 4 * 24 * 3600;

type Sub = Pick<Stripe.Subscription, 'id' | 'status' | 'created' | 'canceled_at' | 'cancel_at' | 'cancel_at_period_end'> & {
  items: { data: { price: { unit_amount: number | null; currency: string } }[] };
};

export type MembershipEmail =
  | { id: 'paid-welcome'; key: string; vars: EmailVars }
  | { id: 'membership-canceled'; key: string; vars: EmailVars };

/**
 * The email a change to a subscription calls for, if any. An ended subscription gets none: the
 * member heard when they canceled, deleted their account, or their card kept failing.
 */
export function membershipEmail(
  sub: Sub,
  periodEnd: Date | null,
  member: { number: number | null; founding: boolean },
  now = Date.now()
): MembershipEmail | null {
  if (sub.status !== 'active' || !periodEnd || !member.number) return null;
  const fresh = (at: number | null) => at !== null && now / 1000 - at < FRESH_S;
  const member_number = String(member.number);

  if (sub.cancel_at_period_end || sub.cancel_at) {
    if (!fresh(sub.canceled_at)) return null;
    const ends = sub.cancel_at ? new Date(sub.cancel_at * 1000) : periodEnd;
    return {
      id: 'membership-canceled',
      // Canceling, staying and canceling again in one month is one email.
      key: `membership-canceled:${sub.id}:${ends.toISOString().slice(0, 10)}`,
      vars: { member_number, ends_on: emailDate(ends) },
    };
  }

  const price = sub.items.data[0]?.price;
  if (!fresh(sub.created) || !price?.unit_amount) return null;
  return {
    id: 'paid-welcome',
    key: `paid-welcome:${sub.id}`,
    vars: {
      member_number,
      founding: member.founding ? 'yes' : null,
      price: emailPrice(price.unit_amount, price.currency),
      renews_on: emailDate(periodEnd),
    },
  };
}
