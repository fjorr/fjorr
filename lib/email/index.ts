import 'server-only';

import { createHash } from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { isFoundingMember } from '@/lib/bureaux-status';
import { emailDate, type EmailVars } from './render';
import { resubscribe, sendOnce, type EmailDeps } from './postmark';
import { membershipEmail } from './membership';

export function emailDeps(): EmailDeps {
  return {
    db: createServiceClient(),
    token: process.env.POSTMARK_SERVER_TOKEN,
    mode: process.env.EMAIL_SENDING,
    testers: process.env.EMAIL_TESTERS,
  };
}

async function member(userId: string) {
  const db = createServiceClient();
  const [row, account] = await Promise.all([
    db.from('bureaux_memberships').select('bureaux_number, joined_at').eq('user_id', userId).maybeSingle(),
    db.auth.admin.getUserById(userId),
  ]);
  const number = Number(row.data?.bureaux_number) || null;
  const joined = row.data?.joined_at ? String(row.data.joined_at) : null;
  return { number, founding: isFoundingMember(joined), email: account.data.user?.email ?? null };
}

/** Emails never get in the way of what caused them. */
async function quietly(what: string, send: () => Promise<unknown>) {
  try {
    await send();
  } catch (err) {
    console.error(`${what} email failed:`, err);
  }
}

export const emailFreeWelcome = (userId: string) =>
  quietly('free welcome', async () => {
    const m = await member(userId);
    if (!m.email || !m.number) return;
    const vars: EmailVars = { member_number: String(m.number), founding: m.founding ? 'yes' : null };
    await sendOnce(emailDeps(), { key: `free-welcome:${userId}`, id: 'free-welcome', to: m.email, vars });
  });

/** Someone was given a year: the same thanks, without a price. */
export const emailGiftWelcome = (userId: string, until: Date) =>
  quietly('gift welcome', async () => {
    const m = await member(userId);
    if (!m.email || !m.number) return;
    const vars: EmailVars = { member_number: String(m.number), founding: m.founding ? 'yes' : null };
    await sendOnce(emailDeps(), { key: `paid-welcome:gift:${userId}:${emailDate(until)}`, id: 'paid-welcome', to: m.email, vars });
  });

/** After Stripe reports a change: welcome a new supporter, or confirm a cancellation. */
export const emailMembershipChange = (
  userId: string,
  sub: Parameters<typeof membershipEmail>[0],
  periodEnd: Date | null
) =>
  quietly('membership', async () => {
    if (sub.status !== 'active') return;
    const m = await member(userId);
    const email = m.email ? membershipEmail(sub, periodEnd, m) : null;
    if (m.email && email) await sendOnce(emailDeps(), { ...email, to: m.email });
  });

/** They were on the list before, and may have left. */
export const rejoinNewsletter = (address: string) =>
  quietly('newsletter rejoin', () => resubscribe(emailDeps(), address));

export const emailNewsletterWelcome = (address: string) =>
  quietly('newsletter welcome', () =>
    sendOnce(emailDeps(), {
      key: `newsletter-welcome:${createHash('sha256').update(address).digest('hex')}`,
      id: 'newsletter-welcome',
      to: address,
      vars: {},
    })
  );
