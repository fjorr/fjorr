'use server';

import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { grantFreeMembership } from '@/lib/bureaux';
import {
  allowRate,
  clientIp,
  isAllowedSiteOrigin,
  isDisposableEmail,
  newsletterIdentity,
} from '@/lib/abuse-guard';

const HOUR = 60 * 60 * 1000;

export type FreeJoinResult =
  /** Signed in already, so they are a member now. */
  | { ok: true; joined: true }
  /** The browser sends the sign-in link next; opening it finishes joining. */
  | { ok: true; joined: false }
  | { ok: false; error: 'emailRequired' | 'emailRejected' | 'failed' };

/**
 * Join free. Nobody becomes a member until they open the link sent to their email,
 * and the answer is the same whether or not the email already has an account.
 */
export async function joinFree(rawEmail: string): Promise<FreeJoinResult> {
  const headerList = await headers();
  if (!isAllowedSiteOrigin(headerList.get('origin'))) {
    return { ok: false, error: 'failed' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    const number = await grantFreeMembership(user.id, user.email);
    return number ? { ok: true, joined: true } : { ok: false, error: 'failed' };
  }

  const email = String(rawEmail || '').trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'emailRequired' };
  }
  if (isDisposableEmail(email)) return { ok: false, error: 'emailRejected' };

  const ip = clientIp((name) => headerList.get(name));
  if (
    !allowRate(`join:ip:${ip}`, 8, HOUR) ||
    !allowRate(`join:email:${newsletterIdentity(email)}`, 4, HOUR)
  ) {
    return { ok: false, error: 'failed' };
  }

  const { error } = await createServiceClient().auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { join_via: 'free' },
  });
  if (error && !/already|registered|exists/i.test(error.message)) {
    console.error('joinFree failed:', error.message);
    return { ok: false, error: 'failed' };
  }
  return { ok: true, joined: false };
}
