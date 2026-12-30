import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isOwnBureauxActive, isOwnMember } from '@/lib/bureaux';
import { ensureOwnProfile } from '@/lib/profile-actions';
import type { ScoutProfile } from '@/lib/profile';
import type { User } from '@supabase/supabase-js';

/**
 * Account = any member, free or paid.
 * Guests → sign-in, then back to the account page they asked for.
 * Signed-in but never joined → /membership.
 */
export async function requireOwnAccount(
  nextPath = '/account/film-log'
): Promise<{ user: User; profile: ScoutProfile }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/signin?next=${encodeURIComponent(nextPath)}`);
  }

  const [profile, member] = await Promise.all([
    ensureOwnProfile(user.id),
    isOwnMember(user.id),
  ]);
  if (!profile) {
    redirect(`/signin?next=${encodeURIComponent('/membership')}`);
  }

  if (!member) {
    redirect('/membership');
  }

  return { user, profile };
}

/** Account pages only supporters get. Free members go to the support page. */
export async function requireSupporter(nextPath: string) {
  const account = await requireOwnAccount(nextPath);
  if (!(await isOwnBureauxActive(account.user.id))) redirect('/membership');
  return account;
}
