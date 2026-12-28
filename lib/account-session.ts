import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isOwnBureauxActive } from '@/lib/bureaux';
import { ensureOwnProfile } from '@/lib/profile-actions';
import type { ScoutProfile } from '@/lib/profile';
import type { User } from '@supabase/supabase-js';

/**
 * Account = paid Bureaux member.
 * Guests → sign-in, then back to the account page they asked for.
 * Signed-in but unpaid → /membership.
 */
export async function requireOwnAccount(
  nextPath = '/account/voyages'
): Promise<{ user: User; profile: ScoutProfile }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/signin?next=${encodeURIComponent(nextPath)}`);
  }

  const profile = await ensureOwnProfile(user.id);
  if (!profile) {
    redirect(`/signin?next=${encodeURIComponent('/membership')}`);
  }

  if (!(await isOwnBureauxActive(user.id))) {
    redirect('/membership');
  }

  return { user, profile };
}
