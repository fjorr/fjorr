import type { SupabaseClient } from '@supabase/supabase-js';
import { emailMode, mayEmail, renderEmail, type EmailId, type EmailVars } from './render';

const API = 'https://api.postmarkapp.com';
/** The most Postmark takes at once. */
const BATCH = 500;
/** The person bounced, complained or unsubscribed, so Postmark won't email them. */
const INACTIVE = 406;
/** How many keys fit in the address of one database request. */
const KEYS = 50;

export type EmailDeps = {
  db: SupabaseClient;
  token: string | undefined;
  /** EMAIL_SENDING and EMAIL_TESTERS. */
  mode: string | undefined;
  testers?: string;
  fetch?: typeof fetch;
};

type Result = { ErrorCode: number; Message: string; MessageID?: string };

/** `refused`: Postmark answered no, so nothing went out. Without it, we can't know. */
class PostmarkError extends Error {
  constructor(message: string, readonly refused: boolean) {
    super(message);
  }
}

async function call<T>(deps: EmailDeps, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await (deps.fetch ?? fetch)(`${API}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Postmark-Server-Token': deps.token ?? '',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(body && Array.isArray(body) ? 60_000 : 10_000),
    });
  } catch (err) {
    throw new PostmarkError(`no answer from Postmark: ${(err as Error).message}`, false);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const said = data as Result | null;
    throw new PostmarkError(`Postmark ${said?.ErrorCode ?? res.status}: ${said?.Message ?? ''}`, res.status < 500);
  }
  return data as T;
}

async function record(deps: EmailDeps, keys: string[], fields: { status: string; message_id?: string; error?: string }) {
  const { error } = await deps.db
    .from('email_sends')
    .update({ error: null, ...fields, updated_at: new Date().toISOString() })
    .in('key', keys);
  if (error) console.error('email_sends update failed:', error.message);
}

/** Which of these are ours to send: never tried, or refused last time. Safe if two run at once. */
async function claim(deps: EmailDeps, id: EmailId, keys: string[]): Promise<Set<string>> {
  const fresh = await deps.db
    .from('email_sends')
    .upsert(keys.map((key) => ({ key, email: id })), { onConflict: 'key', ignoreDuplicates: true })
    .select('key');
  if (fresh.error) throw new Error(`email_sends: ${fresh.error.message}`);
  const ours = new Set((fresh.data ?? []).map((r) => String(r.key)));
  const rest = keys.filter((k) => !ours.has(k));
  if (rest.length) {
    const again = await deps.db
      .from('email_sends')
      .update({ status: 'sending', error: null, updated_at: new Date().toISOString() })
      .in('key', rest)
      .eq('status', 'failed')
      .select('key');
    if (again.error) throw new Error(`email_sends: ${again.error.message}`);
    for (const r of again.data ?? []) ours.add(String(r.key));
  }
  return ours;
}

export type SendResult = 'sent' | 'off' | 'already' | 'failed';

/** Send one email, once per key. Never throws: an email must not break joining or paying. */
export async function sendOnce(
  deps: EmailDeps,
  email: { key: string; id: EmailId; to: string; vars: EmailVars; replyTo?: string }
): Promise<SendResult> {
  const { key, id, to } = email;
  if (!deps.token || !mayEmail(emailMode(deps.mode), to, deps.testers)) return 'off';
  let ours = false;
  try {
    const message = { ...renderEmail(id, email.vars, email.replyTo), To: to };
    ours = (await claim(deps, id, [key])).has(key);
    if (!ours) return 'already';
    const res = await call<Result>(deps, '/email', message);
    await record(deps, [key], { status: 'sent', message_id: res.MessageID });
    return 'sent';
  } catch (err) {
    const message = (err as Error).message;
    console.error(`email ${id} failed:`, message);
    // Without an answer it may have gone out, so it isn't tried again.
    const refused = !(err instanceof PostmarkError) || err.refused;
    if (ours) await record(deps, [key], { status: refused ? 'failed' : 'sending', error: message.slice(0, 300) });
    return 'failed';
  }
}

/** Take everyone who unsubscribed, complained or bounced at Postmark off the list. */
export async function syncUnsubscribes(deps: EmailDeps): Promise<void> {
  const { Suppressions } = await call<{ Suppressions: { EmailAddress: string; SuppressionReason: string }[] }>(
    deps,
    '/message-streams/broadcast/suppressions/dump'
  );
  for (const [status, bounced] of [['bounced', true], ['unsubscribed', false]] as const) {
    const gone = Suppressions.filter((s) => (s.SuppressionReason === 'HardBounce') === bounced).map((s) =>
      s.EmailAddress.toLowerCase()
    );
    for (let i = 0; i < gone.length; i += KEYS) {
      const { error } = await deps.db
        .from('intel_list')
        .update({ status })
        .in('email', gone.slice(i, i + KEYS))
        .eq('status', 'subscribed');
      if (error) throw new Error(`intel_list: ${error.message}`);
    }
  }
}

/**
 * Someone who unsubscribed has asked for the newsletter again. Addresses that bounced or reported
 * us as spam stay off. Returns whether they're on the list now.
 */
export async function resubscribe(deps: EmailDeps, address: string): Promise<boolean> {
  if (!deps.token || !mayEmail(emailMode(deps.mode), address, deps.testers)) return false;
  const { Suppressions } = await call<{ Suppressions: { SuppressionReason: string }[] }>(
    deps,
    `/message-streams/broadcast/suppressions/dump?EmailAddress=${encodeURIComponent(address)}`
  );
  if (Suppressions.some((s) => s.SuppressionReason !== 'ManualSuppression')) return false;
  if (Suppressions.length) {
    const done = await call<{ Suppressions: { Status: string; Message: string | null }[] }>(
      deps,
      '/message-streams/broadcast/suppressions/delete',
      { Suppressions: [{ EmailAddress: address }] }
    );
    if (done.Suppressions[0]?.Status !== 'Deleted') {
      throw new Error(`Postmark kept the unsubscribe: ${done.Suppressions[0]?.Message ?? ''}`);
    }
  }
  const { error } = await deps.db
    .from('intel_list')
    .update({ status: 'subscribed' })
    .eq('email', address)
    .eq('status', 'unsubscribed');
  if (error) throw new Error(`intel_list: ${error.message}`);
  return true;
}

export type ListResult = { sent: number; already: number; skipped: number; failed: number; unsure: number; problem?: string };

/** Email everyone on the newsletter list who hasn't had this one. Pressing it again only reaches the rest. */
export async function sendToList(
  deps: EmailDeps,
  email: { id: EmailId; about: string; vars: EmailVars }
): Promise<ListResult> {
  const total: ListResult = { sent: 0, already: 0, skipped: 0, failed: 0, unsure: 0 };
  const mode = emailMode(deps.mode);
  if (!deps.token || mode === 'off') return { ...total, problem: 'Email sending is turned off' };
  const message = renderEmail(email.id, email.vars);
  await syncUnsubscribes(deps);

  let after = '00000000-0000-0000-0000-000000000000';
  for (;;) {
    const page = await deps.db
      .from('intel_list')
      .select('id, email')
      .eq('status', 'subscribed')
      .gt('id', after)
      .order('id')
      .limit(BATCH);
    if (page.error) throw new Error(`intel_list: ${page.error.message}`);
    const rows = (page.data ?? []) as { id: string; email: string }[];
    if (!rows.length) return total;
    after = rows[rows.length - 1].id;

    const people = rows
      .filter((r) => mayEmail(mode, r.email, deps.testers))
      .map((r) => ({ key: `${email.id}:${email.about}:${r.id}`, to: r.email }));
    if (!people.length) continue;
    // Asked for in smaller groups: the keys travel in the address of the request.
    const ours = new Set<string>();
    for (let i = 0; i < people.length; i += KEYS) {
      for (const k of await claim(deps, email.id, people.slice(i, i + KEYS).map((p) => p.key))) ours.add(k);
    }
    const now = people.filter((p) => ours.has(p.key));
    total.already += people.length - now.length;
    if (!now.length) continue;

    let results: Result[];
    try {
      results = await call<Result[]>(deps, '/email/batch', now.map((p) => ({ ...message, To: p.to })));
    } catch (err) {
      const refused = err instanceof PostmarkError && err.refused;
      const problem = (err as Error).message;
      for (let i = 0; i < now.length; i += KEYS) {
        await record(deps, now.slice(i, i + KEYS).map((p) => p.key), { status: refused ? 'failed' : 'sending', error: problem.slice(0, 300) });
      }
      total[refused ? 'failed' : 'unsure'] += now.length;
      return { ...total, problem };
    }

    const groups = { sent: [] as string[], skipped: [] as string[], failed: [] as string[] };
    let problem: string | undefined;
    now.forEach((p, i) => {
      const r = results[i];
      const how = r?.ErrorCode === 0 ? 'sent' : r?.ErrorCode === INACTIVE ? 'skipped' : 'failed';
      if (how === 'failed') problem ??= `Postmark ${r?.ErrorCode}: ${r?.Message}`;
      groups[how].push(p.key);
    });
    for (const status of ['sent', 'skipped', 'failed'] as const) {
      const keys = groups[status];
      total[status] += keys.length;
      for (let i = 0; i < keys.length; i += KEYS) {
        await record(deps, keys.slice(i, i + KEYS), { status, ...(status === 'failed' && problem ? { error: problem.slice(0, 300) } : {}) });
      }
    }
    if (problem) total.problem ??= problem;
    // The whole group refused is about the account, not the people. Stop there.
    if (groups.failed.length === now.length) return total;
  }
}

/** One copy to Fjorr's own inbox, as often as wanted. */
export async function sendTest(deps: EmailDeps, email: { id: EmailId; to: string; vars: EmailVars }) {
  if (!deps.token || emailMode(deps.mode) === 'off') throw new Error('Email sending is turned off');
  const message = renderEmail(email.id, email.vars);
  await call<Result>(deps, '/email', { ...message, Subject: `[Test] ${message.Subject}`, To: email.to });
}
