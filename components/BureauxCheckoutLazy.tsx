'use client';

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { loadStripe } from '@stripe/stripe-js';

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '';

const BureauxCheckout = dynamic(() => import('@/components/BureauxCheckout'), {
  ssr: false,
  loading: Loading,
});

/** Carries the page's heading until the form, which has its own, arrives. */
function Loading() {
  const t = useTranslations('Bureaux');
  return (
    <>
      <h1 className="sr-only">{t('joinHeadline')}</h1>
      <div
        className="mx-auto h-12 w-40 rounded-full bg-page-chip animate-pulse"
        aria-hidden
      />
    </>
  );
}

type Props = {
  signedIn: boolean;
  accountEmail: string | null;
  price: string;
  nextPath?: string;
  /** Already a free member, so only supporting is offered. */
  upgrade?: boolean;
  /** Open on the paid side. */
  support?: boolean;
};

/** Code-split Stripe + checkout; warm the chunk + Stripe.js on idle. */
export default function BureauxCheckoutLazy(props: Props) {
  const paying = Boolean(props.upgrade || props.support);
  useEffect(() => {
    let idleId: number | undefined;
    let timeoutId: number | undefined;

    const warm = () => {
      void import('@/components/BureauxCheckout');
      if (paying && publishableKey) void loadStripe(publishableKey);
    };

    const ric = (
      window as Window & {
        requestIdleCallback?: (
          cb: () => void,
          opts?: { timeout: number }
        ) => number;
        cancelIdleCallback?: (id: number) => void;
      }
    ).requestIdleCallback;

    if (typeof ric === 'function') {
      idleId = ric(warm, { timeout: 2500 });
    } else {
      timeoutId = window.setTimeout(warm, 800);
    }

    return () => {
      if (idleId != null) {
        (
          window as Window & { cancelIdleCallback?: (id: number) => void }
        ).cancelIdleCallback?.(idleId);
      }
      if (timeoutId != null) window.clearTimeout(timeoutId);
    };
  }, [paying]);

  return <BureauxCheckout {...props} />;
}
