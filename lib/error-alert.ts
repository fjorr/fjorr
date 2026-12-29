import type { SupabaseClient } from '@supabase/supabase-js';
import { firstInWindow } from '@/lib/abuse-guard';
import { FROM_ADDRESS, emailMode } from '@/lib/email/render';

/** One email per kind in this long, however many errors there are. */
const WINDOW_MS = 4 * 60 * 60 * 1000;

export type Problem = {
  kind: 'server' | 'browser';
  message: string;
  /** Next's reference for the error, the same one in the Vercel logs. */
  digest?: string;
  path: string;
  route?: string;
};

export type AlertDeps = {
  db: () => SupabaseClient;
  token: string | undefined;
  /** EMAIL_SENDING. */
  mode: string | undefined;
  fetch?: typeof fetch;
  now?: number;
};

const clip = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max);

/** Everything after the "?" can hold sign-in tokens, and messages can hold addresses. */
const bare = (path: string) => clip(path.split(/[?#]/)[0], 200);
const scrub = (s: string) =>
  clip(s, 500)
    .replace(/[^\s@"'<>()]+@[^\s@"'<>()]+\.[a-z]{2,}/gi, '[email]')
    .replace(/\b(?:sk|rk|pk|whsec|sb_secret)_\w+/g, '[key]')
    .replace(/([?&][\w-]+=)[^\s&"']+/g, '$1…');

/** Old tabs and bots calling something from an earlier version, or someone leaving mid-load. */
export const isNoise = (message: string) =>
  /Failed to find Server Action|ResponseAborted|The user aborted a request|^aborted$/i.test(message);

/** True for the first problem in the window. If the database is what broke, each server decides. */
async function first(deps: AlertDeps, kind: string, now: number): Promise<boolean> {
  const key = `error-alert:${kind}:${Math.floor(now / WINDOW_MS)}`;
  if (!firstInWindow(key, WINDOW_MS)) return false;
  try {
    const { data, error } = await deps
      .db()
      .from('email_sends')
      .upsert([{ key, email: 'error-alert' }], { onConflict: 'key', ignoreDuplicates: true })
      .select('key')
      .abortSignal(AbortSignal.timeout(4000));
    if (error) return true;
    return (data ?? []).length > 0;
  } catch {
    return true;
  }
}

/** Tell Fjorr something broke. Never throws. */
export async function alertProblem(deps: AlertDeps, problem: Problem): Promise<'sent' | 'off' | 'quiet' | 'failed'> {
  try {
    if (!deps.token || emailMode(deps.mode) === 'off') return 'off';
    if (isNoise(problem.message)) return 'quiet';
    if (!(await first(deps, problem.kind, deps.now ?? Date.now()))) return 'quiet';
    const path = bare(problem.path) || '/';
    const res = await (deps.fetch ?? fetch)('https://api.postmarkapp.com/email', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Postmark-Server-Token': deps.token,
      },
      body: JSON.stringify({
        From: `Fjorr <${FROM_ADDRESS}>`,
        To: FROM_ADDRESS,
        Subject: `Something broke on ${path}`,
        TextBody: [
          problem.kind === 'server'
            ? 'The site hit an error while answering someone.'
            : 'A page crashed in someone’s browser.',
          '',
          `Page: ${path}`,
          ...(problem.route ? [`Part of the site: ${clip(problem.route, 200)}`] : []),
          `Error: ${scrub(problem.message) || 'no message'}`,
          ...(problem.digest ? [`Reference: ${clip(problem.digest, 80)}`] : []),
          '',
          'If more go wrong in the next few hours, you won’t get another email for each. The full list is in Vercel, under Logs.',
        ].join('\n'),
        MessageStream: 'outbound',
        Tag: 'error-alert',
        TrackOpens: false,
        TrackLinks: 'None',
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Postmark ${res.status}`);
    return 'sent';
  } catch (err) {
    console.error('error alert failed:', (err as Error).message);
    return 'failed';
  }
}
