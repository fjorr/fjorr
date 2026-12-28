import 'server-only';

import { createHash } from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { isFoundingMember } from '@/lib/bureaux-status';
import { emailDate, FROM_ADDRESS, type EmailVars } from './render';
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

/** The account is already gone, so whoever deletes it passes the address along. */
export const emailAccountDeleted = (userId: string, address: string, paying: boolean) =>
  quietly('account deleted', () =>
    sendOnce(emailDeps(), {
      key: `account-deleted:${userId}`,
      id: 'account-deleted',
      to: address,
      vars: { paying: paying ? 'yes' : null },
    })
  );

/** Thank the member for the story they just sent, and tell Fjorr about it. */
export const emailNomination = (userId: string) =>
  quietly('nomination', async () => {
    const db = createServiceClient();
    const [m, story, profile] = await Promise.all([
      member(userId),
      db.from('slate_prompt').select('id, title, body').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
      db.from('profiles').select('display_name').eq('id', userId).maybeSingle(),
    ]);
    if (story.error) throw new Error(story.error.message);
    if (!m.email || !story.data) return;
    const { id, title, body } = story.data;
    const deps = emailDeps();
    await Promise.all([
      sendOnce(deps, { key: `nomination-received:${id}`, id: 'nomination-received', to: m.email, vars: { story_title: title } }),
      sendOnce(deps, {
        key: `nomination-notice:${id}`,
        id: 'nomination-notice',
        to: FROM_ADDRESS,
        replyTo: m.email,
        vars: {
          story_title: title,
          story_body: body,
          member_name: profile.data?.display_name || 'A member',
          member_email: m.email,
          member_number: m.number ? String(m.number) : null,
        },
      }),
    ]);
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
