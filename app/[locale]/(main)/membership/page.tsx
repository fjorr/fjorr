import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import type { AppLocale } from '@/i18n/config';
import { buildAlternates } from '@/lib/seo/alternates';
import { marketingShareImages } from '@/lib/seo/og';
import { redirect } from '@/i18n/navigation';
import { createClient } from '@/lib/supabase/server';
import BureauxCheckoutLazy from '@/components/BureauxCheckoutLazy';
import BureauxJoinClaim from '@/components/BureauxJoinClaim';
import BureauxJoinedRefresh from '@/components/BureauxJoinedRefresh';
import HouseScrollFooter from '@/components/HouseScrollFooter';
import {
  getBureauxMonthlyAmountCents,
  getBureauxNumberForPayment,
  getOwnBureauxMembership,
  isBureauxMembershipActive,
  isMember,
} from '@/lib/bureaux';
import { safeInternalPath } from '@/lib/site-gate';
import { syncBureauxGiftFromCheckoutSession } from '@/lib/bureaux-gift';

function formatPrice(cents: number, locale: string) {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(cents / 100);
  } catch {
    return `$${Math.round(cents / 100)}`;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as AppLocale;
  const t = await getTranslations('Meta');
  const title = t('bureauxTitle');
  const description = t('bureauxDescription');
  const { openGraphImages, twitterImages } = marketingShareImages(title, 'membership');
  return {
    title,
    description,
    alternates: buildAlternates('/membership', locale),
    openGraph: {
      title: `${title} | Fjorr`,
      description,
      url: 'https://www.fjorr.com/membership',
      type: 'website',
      images: openGraphImages,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | Fjorr`,
      description,
      images: twitterImages,
    },
  };
}

const HEAD =
  "m-0 text-balance font-[family-name:var(--font-circular-black)] text-[clamp(2.25rem,5.5vw,3rem)] font-[900] leading-[1.05] tracking-[-0.03em] text-[#0B0B0C]";
const LEAD =
  'm-0 mt-4 max-w-[26rem] text-center font-sans text-[16px] font-medium leading-relaxed text-black/55 md:text-[17px]';

function safeNextPath(raw?: string) {
  const path = safeInternalPath(
    typeof raw === 'string' ? raw : null,
    '/account/membership'
  );
  // Back to this page would go round in circles.
  return path.startsWith('/membership') ? '/account/membership' : path;
}

export default async function BureauxPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    joined?: string;
    email?: string;
    gift?: string;
    session_id?: string;
    next?: string;
    /** `support` opens on the paid side. */
    plan?: string;
    /** Added by Stripe after payment. */
    payment_intent?: string;
    payment_intent_client_secret?: string;
    /** Design preview — claim confirmation without sending OTP. */
    preview?: string;
  }>;
}) {
  const { locale } = await params;
  const {
    joined,
    email: joinedEmailRaw,
    gift,
    session_id: giftSessionId,
    next: nextRaw,
    plan,
    payment_intent: paymentIntent,
    payment_intent_client_secret: paymentSecret,
    preview,
  } = await searchParams;
  const nextPath = safeNextPath(nextRaw);
  const joinedEmail =
    typeof joinedEmailRaw === 'string' && joinedEmailRaw.includes('@')
      ? joinedEmailRaw.trim().toLowerCase()
      : null;
  const ta = await getTranslations('Account');
  const tb = await getTranslations('Bureaux');
  const price = formatPrice(getBureauxMonthlyAmountCents(), locale);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user && gift === '1' && giftSessionId) {
    try {
      await syncBureauxGiftFromCheckoutSession(giftSessionId, user.id);
    } catch (err) {
      console.error('gift session sync failed:', err);
    }
    redirect({ href: '/account/membership?gift=1', locale });
  }

  const membership = user ? await getOwnBureauxMembership(user.id) : null;
  const active = isBureauxMembershipActive(membership);
  const justJoined = joined === '1';

  // Supporters manage billing under Account → Membership. Free members stay, to start supporting.
  if (user && active && preview !== 'claim') {
    redirect({
      href: justJoined ? '/account/membership?joined=1' : nextPath,
      locale,
    });
  }

  const claimMode = Boolean(
    preview === 'claim' || (justJoined && !user && joinedEmail)
  );
  const claimEmail =
    preview === 'claim'
      ? joinedEmail || 'you@fjorr.com'
      : justJoined && !user && joinedEmail
        ? joinedEmail
        : null;
  const claimNumber =
    preview === 'claim'
      ? 10482
      : claimEmail
        ? await getBureauxNumberForPayment(paymentIntent, paymentSecret)
        : null;

  const checkout = (
    <BureauxCheckoutLazy
      signedIn={Boolean(user)}
      accountEmail={user?.email || null}
      price={price}
      nextPath={nextPath}
      upgrade={isMember(membership)}
      support={plan === 'support'}
    />
  );

  const waitingOnWebhook = Boolean(justJoined && user && !active);

  return (
    <div className="flex min-h-[calc(100dvh-56px)] w-full flex-col bg-white text-[#0B0B0C]">
      <div className="flex w-full flex-1 items-center justify-center px-6 py-16">
        {claimMode ? (
          <BureauxJoinClaim
            email={claimEmail || 'you@fjorr.com'}
            nextPath={nextPath}
            autoSend={preview !== 'claim'}
            bureauxNumber={claimNumber}
            payment={
              paymentIntent && paymentSecret
                ? { paymentIntent, clientSecret: paymentSecret }
                : null
            }
          />
        ) : waitingOnWebhook ? (
          <div className="flex w-full max-w-[22rem] flex-col items-center text-center">
            <h1 className={HEAD}>{tb('alreadyIn')}</h1>
            <p className={LEAD}>{ta('bureauxJoining')}</p>
            <BureauxJoinedRefresh />
          </div>
        ) : (
          checkout
        )}
      </div>
      <HouseScrollFooter />
    </div>
  );
}
