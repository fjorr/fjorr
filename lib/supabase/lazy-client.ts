/**
 * The Supabase library is about 60 KB, and most visitors never sign in. Shared code loads it
 * from here, when it's needed, so it stays out of every page.
 */
export async function loadClient() {
  const { createClient } = await import('@/lib/supabase/client');
  return createClient();
}

/** True when this browser holds a session, or has just come back from a sign-in link. */
export function maySignIn(cookie: string, href: string): boolean {
  return /(?:^|;\s*)sb-[^=;]*auth-token/.test(cookie) || /[?&#](?:code|access_token)=/.test(href);
}
