import type Stripe from 'stripe';

const ENDED = new Set(['canceled', 'incomplete_expired']);

/** The customer isn't in this Stripe account, so nothing there can charge them. */
function isMissing(err: unknown): boolean {
  return (err as { code?: unknown } | null)?.code === 'resource_missing';
}

/**
 * End every subscription a customer still has, right away.
 * Throws if any might still be running, so the caller can stop.
 */
export async function cancelCustomerSubscriptions(
  stripe: Pick<Stripe, 'subscriptions'>,
  customerId: string
): Promise<void> {
  try {
    const list = stripe.subscriptions.list({
      customer: customerId,
      status: 'all',
      limit: 100,
    });
    for await (const sub of list) {
      if (!ENDED.has(sub.status)) await stripe.subscriptions.cancel(sub.id);
    }
  } catch (err) {
    if (!isMissing(err)) throw err;
  }
}
