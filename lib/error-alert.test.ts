import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { resetAbuseGuards } from './abuse-guard';
import { alertProblem, type AlertDeps, type Problem } from './error-alert';

const problem: Problem = { kind: 'server', message: 'TypeError: no film', path: '/film/x?token_hash=secret' };

function setup(database: 'works' | 'errors' | 'missing' = 'works', keys = new Set<string>()) {
  const sent: Record<string, string>[] = [];
  const deps: AlertDeps = {
    token: 'token',
    mode: 'live',
    db: () => {
      if (database === 'missing') throw new Error('no database settings');
      return {
        from: () => ({
          upsert: ([row]: { key: string }[]) => ({
            select: () => ({
              abortSignal: async () => {
                if (database === 'errors') return { data: null, error: { message: 'down' } };
                const fresh = !keys.has(row.key);
                keys.add(row.key);
                return { data: fresh ? [{ key: row.key }] : [], error: null };
              },
            }),
          }),
        }),
      } as unknown as SupabaseClient;
    },
    fetch: (async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return new Response('{}', { status: 200 });
    }) as typeof fetch,
  };
  return { deps, sent };
}

describe('error alerts', () => {
  beforeEach(resetAbuseGuards);

  it('sends one email, not one per error', async () => {
    const { deps, sent } = setup();
    assert.equal(await alertProblem(deps, problem), 'sent');
    assert.equal(await alertProblem(deps, problem), 'quiet');
    assert.equal(sent.length, 1);
    assert.equal(sent[0].To, 'hello@fjorr.com');
  });

  it('counts across servers', async () => {
    const keys = new Set<string>();
    assert.equal(await alertProblem(setup('works', keys).deps, problem), 'sent');
    resetAbuseGuards();
    assert.equal(await alertProblem(setup('works', keys).deps, problem), 'quiet');
  });

  it('still sends when the database is what broke', async () => {
    assert.equal(await alertProblem(setup('errors').deps, problem), 'sent');
    resetAbuseGuards();
    assert.equal(await alertProblem(setup('missing').deps, problem), 'sent');
  });

  it('leaves out tokens, addresses and keys', async () => {
    const { deps, sent } = setup();
    await alertProblem(deps, { ...problem, message: 'bad ann@example.org sk_live_abc123 https://x.co/?code=999&a=1' });
    const all = JSON.stringify(sent[0]);
    for (const secret of ['secret', 'ann@', 'abc123', '999']) assert.ok(!all.includes(secret), secret);
    assert.ok(all.includes('/film/x'));
  });

  it('stays quiet for noise, and when email is off', async () => {
    const { deps } = setup();
    assert.equal(await alertProblem(deps, { ...problem, message: 'Error: Failed to find Server Action "x"' }), 'quiet');
    assert.equal(await alertProblem({ ...deps, mode: undefined }, problem), 'off');
  });
});
