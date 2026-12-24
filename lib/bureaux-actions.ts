'use server';

import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { getStripe } from '@/lib/stripe';
import {
  getOwnBureauxMembership,
  isBureauxMembershipActive,
} from '@/lib/bureaux';

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return user;
}

export type BureauxManageResult =
  | { ok: true }
  | { ok: false; error: string };

/** Cancel at period end — access continues until renew date. */
export async function cancelBureauxAtPeriodEnd(): Promise<BureauxManageResult> {
  const user = await requireUser();
  if (!user) return { ok: false, error: 'signInRequired' };

  const membership = await getOwnBureauxMembership(user.id);
  if (!membership?.stripe_subscription_id || !isBureauxMembershipActive(membership)) {
    return { ok: false, error: 'notActive' };
  }

  try {
    const stripe = getStripe();
    const sub = await stripe.subscriptions.update(
      membership.stripe_subscription_id,
      { cancel_at_period_end: true }
    );
    const periodEnd =
      (sub as { current_period_end?: number }).current_period_end ||
      sub.items?.data?.[0]?.current_period_end;
    const db = createServiceClient();
    await db
      .from('bureaux_memberships')
      .update({
        cancel_at_period_end: true,
        status: sub.status === 'active' ? 'active' : membership.status,
        current_period_end:
          typeof periodEnd === 'number' && periodEnd > 0
            ? new Date(periodEnd * 1000).toISOString()
            : membership.current_period_end,
      })
      .eq('user_id', user.id);
    return { ok: true };
  } catch (err) {
    console.error('cancelBureauxAtPeriodEnd failed:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'cancelFailed',
    };
  }
}

/** Undo cancel-at-period-end while still in the paid window. */
export async function resumeBureauxSubscription(): Promise<BureauxManageResult> {
  const user = await requireUser();
  if (!user) return { ok: false, error: 'signInRequired' };

  const membership = await getOwnBureauxMembership(user.id);
  if (!membership?.stripe_subscription_id) {
    return { ok: false, error: 'notActive' };
  }

  try {
    const stripe = getStripe();
    await stripe.subscriptions.update(membership.stripe_subscription_id, {
      cancel_at_period_end: false,
    });
    const db = createServiceClient();
    await db
      .from('bureaux_memberships')
      .update({ cancel_at_period_end: false })
      .eq('user_id', user.id);
    return { ok: true };
  } catch (err) {
    console.error('resumeBureauxSubscription failed:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'resumeFailed',
    };
  }
}

/** SetupIntent client secret to update the card on file. */
export async function createBureauxSetupSecret(): Promise<
  | { ok: true; clientSecret: string; email: string | null }
  | { ok: false; error: string }
> {
  const user = await requireUser();
  if (!user) return { ok: false, error: 'signInRequired' };

  const membership = await getOwnBureauxMembership(user.id);
  if (!membership?.stripe_customer_id || !isBureauxMembershipActive(membership)) {
    return { ok: false, error: 'notActive' };
  }

  try {
    const stripe = getStripe();
    const setup = await stripe.setupIntents.create({
      customer: membership.stripe_customer_id,
      payment_method_types: ['card'],
      usage: 'off_session',
      metadata: { supabase_user_id: user.id },
    });
    if (!setup.client_secret) {
      return { ok: false, error: 'No setup client secret' };
    }
    return {
      ok: true,
      clientSecret: setup.client_secret,
      email: user.email || null,
    };
  } catch (err) {
    console.error('createBureauxSetupSecret failed:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'setupFailed',
    };
  }
}

export type BureauxCardOnFile = {
  brand: string;
  last4: string;
};

function formatCardBrand(brand: string): string {
  const key = brand.trim().toLowerCase();
  const labels: Record<string, string> = {
    visa: 'Visa',
    mastercard: 'Mastercard',
    amex: 'Amex',
    american_express: 'Amex',
    discover: 'Discover',
    diners: 'Diners',
    jcb: 'JCB',
    unionpay: 'UnionPay',
  };
  if (labels[key]) return labels[key];
  if (!key) return 'Card';
  return key.charAt(0).toUpperCase() + key.slice(1);
}

/** Default card on file for the member’s Bureaux subscription (display only). */
export async function getOwnBureauxCardOnFile(
  membership: Awaited<ReturnType<typeof getOwnBureauxMembership>>
): Promise<BureauxCardOnFile | null> {
  if (
    !membership?.stripe_customer_id ||
    membership.comp_lifetime ||
    !isBureauxMembershipActive(membership)
  ) {
    return null;
  }

  try {
    const stripe = getStripe();
    let pmId: string | null = null;

    if (membership.stripe_subscription_id) {
      const sub = await stripe.subscriptions.retrieve(
        membership.stripe_subscription_id
      );
      const dpm = sub.default_payment_method;
      pmId = typeof dpm === 'string' ? dpm : dpm?.id || null;
    }

    if (!pmId) {
      const customer = await stripe.customers.retrieve(
        membership.stripe_customer_id
      );
      if (!customer.deleted) {
        const dpm = customer.invoice_settings?.default_payment_method;
        pmId = typeof dpm === 'string' ? dpm : dpm?.id || null;
      }
    }

    if (!pmId) {
      const list = await stripe.paymentMethods.list({
        customer: membership.stripe_customer_id,
        type: 'card',
        limit: 1,
      });
      pmId = list.data[0]?.id || null;
    }

    if (!pmId) return null;

    const pm = await stripe.paymentMethods.retrieve(pmId);
    if (pm.type !== 'card' || !pm.card?.last4) return null;

    return {
      brand: formatCardBrand(pm.card.brand || 'card'),
      last4: pm.card.last4,
    };
  } catch (err) {
    console.error('getOwnBureauxCardOnFile failed:', err);
    return null;
  }
}

/** Keep Stripe receipts aligned after a confirmed email change. */
export async function syncStripeCustomerEmail(
  userId: string,
  email: string
): Promise<void> {
  const next = email.trim().toLowerCase();
  if (!next) return;
  const membership = await getOwnBureauxMembership(userId);
  if (!membership?.stripe_customer_id) return;
  try {
    const stripe = getStripe();
    await stripe.customers.update(membership.stripe_customer_id, {
      email: next,
    });
  } catch (err) {
    console.error('syncStripeCustomerEmail failed:', err);
  }
}

/** After SetupIntent succeeds, attach card as subscription default. */
export async function setBureauxDefaultPaymentMethod(
  paymentMethodId: string
): Promise<BureauxManageResult> {
  const user = await requireUser();
  if (!user) return { ok: false, error: 'signInRequired' };

  const membership = await getOwnBureauxMembership(user.id);
  if (
    !membership?.stripe_customer_id ||
    !membership.stripe_subscription_id ||
    !paymentMethodId
  ) {
    return { ok: false, error: 'notActive' };
  }

  try {
    const stripe = getStripe();
    await stripe.customers.update(membership.stripe_customer_id, {
      invoice_settings: { default_payment_method: paymentMethodId },
    });
    await stripe.subscriptions.update(membership.stripe_subscription_id, {
      default_payment_method: paymentMethodId,
    });
    return { ok: true };
  } catch (err) {
    console.error('setBureauxDefaultPaymentMethod failed:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'updateFailed',
    };
  }
}
