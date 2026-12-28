import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type Stripe from 'stripe';
import { cancelCustomerSubscriptions } from './bureaux-cancel';

function fakeStripe(
  statuses: Record<string, string>,
  fail: { list?: unknown; cancel?: unknown } = {}
) {
  const canceled: string[] = [];
  const subscriptions = {
    async *list() {
      if (fail.list) throw fail.list;
      for (const [id, status] of Object.entries(statuses)) yield { id, status };
    },
    async cancel(id: string) {
      if (fail.cancel) throw fail.cancel;
      canceled.push(id);
    },
  };
  return {
    canceled,
    stripe: { subscriptions } as unknown as Pick<Stripe, 'subscriptions'>,
  };
}

describe('cancelCustomerSubscriptions', () => {
  it('ends everything that could still charge', async () => {
    const { stripe, canceled } = fakeStripe({
      a: 'active',
      b: 'past_due',
      c: 'incomplete',
      d: 'canceled',
      e: 'incomplete_expired',
    });
    await cancelCustomerSubscriptions(stripe, 'cus_1');
    assert.deepEqual(canceled, ['a', 'b', 'c']);
  });

  it('accepts a customer Stripe does not know', async () => {
    const { stripe } = fakeStripe({}, { list: { code: 'resource_missing' } });
    await cancelCustomerSubscriptions(stripe, 'cus_1');
  });

  it('throws when Stripe fails, so the account is kept', async () => {
    const down = new Error('Stripe is down');
    await assert.rejects(
      cancelCustomerSubscriptions(fakeStripe({}, { list: down }).stripe, 'cus_1'),
      down
    );
    await assert.rejects(
      cancelCustomerSubscriptions(
        fakeStripe({ a: 'active' }, { cancel: down }).stripe,
        'cus_1'
      ),
      down
    );
  });
});
