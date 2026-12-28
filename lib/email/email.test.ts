import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { membershipEmail } from './membership';
import { resubscribe, sendOnce, sendToList, type EmailDeps } from './postmark';
import { emailPrice, mayEmail, newFilmVars, renderEmail } from './render';

type Row = Record<string, unknown>;

/** Just enough of the database for these: filters, claims and updates. */
function fakeDb(tables: Record<string, Row[]>) {
  const from = (name: string) => {
    const rows = (tables[name] ??= []);
    const tests: ((r: Row) => boolean)[] = [];
    let change: Row | null = null;
    let added: Row[] | null = null;
    let max = Infinity;
    const q = {
      select: () => q,
      order: () => q,
      limit: (n: number) => ((max = n), q),
      eq: (k: string, v: unknown) => (tests.push((r) => r[k] === v), q),
      gt: (k: string, v: string) => (tests.push((r) => String(r[k]) > v), q),
      in: (k: string, v: unknown[]) => (tests.push((r) => v.includes(r[k])), q),
      update: (c: Row) => ((change = c), q),
      upsert: (all: Row[]) => {
        added = all.filter((n) => !rows.some((r) => r.key === n.key)).map((n) => ({ status: 'sending', ...n }));
        rows.push(...added);
        return q;
      },
      then: (done: (v: { data: Row[]; error: null }) => void) => {
        const hit = added ?? rows.filter((r) => tests.every((t) => t(r))).slice(0, max);
        const data = hit.map((r) => ({ ...r }));
        if (change) hit.forEach((r) => Object.assign(r, change));
        done({ data, error: null });
      },
    };
    return q;
  };
  return { from } as unknown as EmailDeps['db'];
}

type Message = { To: string; Subject: string; MessageStream: string; HtmlBody: string };

function setup(o: { mode?: string; list?: Row[]; gone?: Row[]; answer?: (m: Message) => { ErrorCode: number; Message: string }; status?: number; dead?: boolean } = {}) {
  const tables: Record<string, Row[]> = { email_sends: [], intel_list: o.list ?? [] };
  const out: Message[] = [];
  const say = (m: Message) => o.answer?.(m) ?? { ErrorCode: 0, Message: 'OK', MessageID: 'm' };
  const deps: EmailDeps = {
    db: fakeDb(tables),
    token: 'token',
    mode: o.mode ?? 'live',
    fetch: (async (url: string, init: RequestInit) => {
      if (String(url).endsWith('/dump')) return Response.json({ Suppressions: o.gone ?? [] });
      if (String(url).includes('/dump?')) return Response.json({ Suppressions: o.gone ?? [] });
      const body = JSON.parse(String(init.body));
      if (String(url).endsWith('/suppressions/delete')) {
        o.gone = [];
        return Response.json({ Suppressions: [{ Status: 'Deleted', Message: null }] });
      }
      if (o.dead) throw new Error('timeout');
      if (o.status) return Response.json({ ErrorCode: 412, Message: 'pending approval' }, { status: o.status });
      out.push(...[body].flat());
      return Response.json(Array.isArray(body) ? body.map(say) : say(body));
    }) as unknown as typeof fetch,
  };
  return { deps, out, tables, o };
}

const free = { key: 'free-welcome:u1', id: 'free-welcome' as const, to: 'a@gmail.com', vars: { member_number: '10482', founding: 'yes' } };
const film = { slug: 'shoebox', name: 'Shoebox', teaser: 'A <b>shoe</b>', description: 'About *Shoebox* & more.\n\nAgain.', runtime: 127, blok_ogrf: 'https://media.fjorr.com/x.jpg', status: 'live', release_date: '2026-03-04T00:00:00Z' };
const vars = (newFilmVars(film) as { vars: Row }).vars as Record<string, string>;
const person = (n: number, status = 'subscribed') => ({ id: `00000000-0000-0000-0001-${String(n).padStart(12, '0')}`, email: `p${n}@gmail.com`, status });

describe('writing an email', () => {
  it('shows founding only to founding members', () => {
    assert.match(renderEmail('free-welcome', free.vars).HtmlBody, /Founding member[\s\S]*10482/);
    assert.doesNotMatch(renderEmail('free-welcome', { member_number: '1' }).HtmlBody, /Founding member/);
  });
  it('leaves the price out of a given membership', () => {
    const paid = renderEmail('paid-welcome', { member_number: '1', price: '$4', renews_on: 'January 31, 2027' });
    assert.match(paid.TextBody, /\$4 a month\. Renews automatically on January 31, 2027/);
    assert.doesNotMatch(renderEmail('paid-welcome', { member_number: '1' }).TextBody, /a month/);
  });
  it('leaves nothing unfilled, and refuses when something is missing', () => {
    for (const m of [renderEmail('new-film', vars), renderEmail('newsletter-welcome', {})]) {
      assert.doesNotMatch(m.HtmlBody.replaceAll('{{{ pm:unsubscribe }}}', ''), /\{\{/);
      assert.match(m.HtmlBody, /href="\{\{\{ pm:unsubscribe \}\}\}"/);
      assert.match(m.TextBody, /\{\{\{ pm:unsubscribe \}\}\}/);
      assert.equal(m.MessageStream, 'broadcast');
    }
    assert.throws(() => renderEmail('new-film', { ...vars, film_description: '' }));
  });
  it('makes a film’s words safe', () => {
    const m = renderEmail('new-film', vars);
    assert.match(m.HtmlBody, /A &lt;b&gt;shoe/);
    assert.match(m.HtmlBody, /About Shoebox &amp; more\. Again\./);
    assert.match(m.TextBody, /About Shoebox & more\. Again\./);
  });
  it('tells Fjorr about a story, and replies go to the member', () => {
    const story = { story_title: 'A <i>title</i>', story_body: 'Body', member_name: 'Sam', member_email: 'sam@example.com' };
    const m = renderEmail('nomination-notice', { ...story, member_number: '10482' }, 'sam@example.com');
    assert.equal(m.ReplyTo, 'sam@example.com');
    assert.equal(m.Subject, 'New story: A <i>title</i>');
    assert.match(m.HtmlBody, /A &lt;i&gt;title/);
    assert.match(m.TextBody, /From Sam, sam@example\.com, No\. 10482\./);
    assert.match(renderEmail('nomination-notice', story).TextBody, /sam@example\.com\. Reply/);
    assert.equal('ReplyTo' in renderEmail('nomination-received', story), false);
  });
  it('mentions billing only to someone who was paying', () => {
    assert.match(renderEmail('account-deleted', { paying: 'yes' }).TextBody, /won’t be charged again\. You’re off/);
    assert.match(renderEmail('account-deleted', {}).TextBody, /nominations\. You’re off/);
  });
  it('waits until the film is out and described', () => {
    assert.ok('problem' in newFilmVars({ ...film, description: ' ' }));
    assert.ok('problem' in newFilmVars({ ...film, status: 'early' }));
    assert.ok('problem' in newFilmVars({ ...film, release_date: '2099-01-01T00:00:00Z' }));
  });
  it('writes prices plainly', () => assert.deepEqual([emailPrice(400, 'usd'), emailPrice(450, 'usd')], ['$4', '$4.50']));
});

describe('who may be emailed', () => {
  it('is nobody unless turned on, and only Fjorr while testing', () => {
    assert.equal(mayEmail('off', 'thor@fjorr.com'), false);
    assert.equal(mayEmail('test', 'x@fjorr.com'), true);
    assert.equal(mayEmail('test', 'x@notfjorr.com'), false);
    assert.equal(mayEmail('test', 'Me@gmail.com', 'me@gmail.com'), true);
    assert.equal(mayEmail('live', 'x@gmail.com'), true);
  });
  it('leaves no record when it holds back', async () => {
    const s = setup({ mode: 'test' });
    assert.equal(await sendOnce(s.deps, free), 'off');
    assert.deepEqual([s.out.length, s.tables.email_sends.length], [0, 0]);
  });
});

describe('sendOnce', () => {
  it('sends once, even when asked twice at the same moment', async () => {
    const s = setup();
    const got = await Promise.all([sendOnce(s.deps, free), sendOnce(s.deps, free)]);
    assert.deepEqual(got.sort(), ['already', 'sent']);
    assert.equal(s.out.length, 1);
  });
  it('tries again after a refusal, but not after silence', async () => {
    const s = setup({ status: 422 });
    assert.equal(await sendOnce(s.deps, free), 'failed');
    s.o.status = undefined;
    assert.equal(await sendOnce(s.deps, free), 'sent');
    const quiet = setup({ dead: true });
    assert.equal(await sendOnce(quiet.deps, free), 'failed');
    quiet.o.dead = false;
    assert.equal(await sendOnce(quiet.deps, free), 'already');
  });
});

describe('sendToList', () => {
  const mail = { id: 'new-film' as const, about: 'f1', vars };
  it('reaches everyone once across groups of 500', async () => {
    const s = setup({ list: Array.from({ length: 1203 }, (_, i) => person(i + 1)) });
    assert.equal((await sendToList(s.deps, mail)).sent, 1203);
    assert.equal(new Set(s.out.map((m) => m.To)).size, 1203);
    const again = await sendToList(s.deps, mail);
    assert.deepEqual([again.sent, again.already, s.out.length], [0, 1203, 1203]);
  });
  it('skips people who left, and marks them', async () => {
    const s = setup({
      list: [person(1), person(2), person(3), person(4, 'unsubscribed')],
      gone: [
        { EmailAddress: 'P1@gmail.com', SuppressionReason: 'ManualSuppression' },
        { EmailAddress: 'p2@gmail.com', SuppressionReason: 'HardBounce' },
      ],
    });
    await sendToList(s.deps, mail);
    assert.deepEqual(s.out.map((m) => m.To), ['p3@gmail.com']);
    assert.deepEqual(s.tables.intel_list.map((r) => r.status), ['unsubscribed', 'bounced', 'subscribed', 'unsubscribed']);
  });
  it('counts refusals apart and only retries those', async () => {
    const s = setup({ list: [1, 2, 3].map((n) => person(n)), answer: (m) => (m.To.startsWith('p2') ? { ErrorCode: 300, Message: 'bad' } : { ErrorCode: 0, Message: 'OK' }) });
    const first = await sendToList(s.deps, mail);
    assert.deepEqual([first.sent, first.failed], [2, 1]);
    s.o.answer = undefined;
    assert.equal((await sendToList(s.deps, mail)).sent, 1);
  });
  it('stops when the account is refused, and says so', async () => {
    const s = setup({ list: [person(1)], status: 422 });
    const r = await sendToList(s.deps, mail);
    assert.equal(r.failed, 1);
    assert.match(r.problem ?? '', /412/);
  });
});

describe('resubscribe', () => {
  const back = async (reason: string | null, status: string, mode = 'live') => {
    const s = setup({ mode, list: [person(1, status)], gone: reason ? [{ EmailAddress: 'p1@gmail.com', SuppressionReason: reason }] : [] });
    const on = await resubscribe(s.deps, 'p1@gmail.com');
    return [on, s.tables.intel_list[0].status, s.o.gone?.length];
  };
  it('brings back someone who unsubscribed', async () => {
    assert.deepEqual(await back('ManualSuppression', 'unsubscribed'), [true, 'subscribed', 0]);
    assert.deepEqual(await back('ManualSuppression', 'subscribed'), [true, 'subscribed', 0]);
  });
  it('leaves bounces, complaints and real people during testing alone', async () => {
    assert.deepEqual(await back('SpamComplaint', 'unsubscribed'), [false, 'unsubscribed', 1]);
    assert.deepEqual(await back('HardBounce', 'bounced'), [false, 'bounced', 1]);
    assert.deepEqual(await back(null, 'bounced'), [true, 'bounced', 0]);
    assert.deepEqual(await back('ManualSuppression', 'unsubscribed', 'test'), [false, 'unsubscribed', 1]);
  });
});

describe('membershipEmail', () => {
  const now = Date.parse('2027-01-02T00:00:00Z');
  const s = now / 1000;
  const end = new Date('2027-02-02T00:00:00Z');
  const sub = { id: 'sub_1', status: 'active' as const, created: s - 60, canceled_at: null, cancel_at: null, cancel_at_period_end: false, items: { data: [{ price: { unit_amount: 400, currency: 'usd' } }] } };
  const m = { number: 10482, founding: true };
  it('welcomes a new supporter, not a renewal', () => {
    assert.deepEqual(membershipEmail(sub, end, m, now)?.vars, { member_number: '10482', founding: 'yes', price: '$4', renews_on: 'February 2, 2027' });
    assert.equal(membershipEmail({ ...sub, created: s - 40 * 86400 }, end, m, now), null);
    assert.equal(membershipEmail({ ...sub, status: 'incomplete' }, end, m, now), null);
  });
  it('confirms a cancellation once, not when it finally ends', () => {
    const off = { ...sub, created: s - 40 * 86400, cancel_at_period_end: true, canceled_at: s - 5 };
    assert.equal(membershipEmail(off, end, m, now)?.id, 'membership-canceled');
    assert.equal(membershipEmail({ ...off, canceled_at: s - 20 * 86400 }, end, m, now), null);
    assert.equal(membershipEmail({ ...off, status: 'canceled' }, end, m, now), null);
  });
});
