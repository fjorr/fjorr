import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';
import AccountDeleteAccount from '@/components/AccountDeleteAccount';
import AccountShell from '@/components/AccountShell';
import BureauxAccountActions from '@/components/BureauxAccountActions';
import BureauxCancelMembership from '@/components/BureauxCancelMembership';
import BureauxCardPill from '@/components/BureauxCardPill';
import { Link } from '@/i18n/navigation';
import { isFoundingMember } from '@/lib/bureaux-status';
import { requireOwnAccount } from '@/lib/account-session';
import {
  ensureBureauxNumber,
  getBureauxMonthlyAmountCents,
  getOwnBureauxLineage,
  getOwnBureauxMembership,
  isBureauxMembershipActive,
} from '@/lib/bureaux';
import { getOwnBureauxCardOnFile } from '@/lib/bureaux-actions';
import { formatPrice } from '@/lib/format-price';

function formatDate(iso: string | null, locale: string) {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return null;
  }
}

function InfoPill({
  label,
  value,
  numeric = false,
}: {
  label: string;
  value: ReactNode;
  numeric?: boolean;
}) {
  return (
    <div className="flex h-12 w-full items-center justify-between gap-3 rounded-full bg-[#F5F5F7] pl-8 pr-8">
      <span className="shrink-0 font-sans text-[16px] font-medium text-black/60">
        {label}
      </span>
      <span
        className={`min-w-0 truncate text-right font-sans text-[16px] font-medium text-[#0B0B0C] ${
          numeric ? 'tabular-nums' : ''
        }`}
      >
        {value}
      </span>
    </div>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Meta');
  return {
    title: t('accountBureauxTitle'),
    robots: { index: false, follow: false },
  };
}

export default async function AccountBureauxPage({
  searchParams,
}: {
  searchParams: Promise<{ joined?: string }>;
}) {
  const { user, profile } = await requireOwnAccount('/account/membership');
  const { joined } = await searchParams;
  const locale = await getLocale();
  const t = await getTranslations('Account');
  const tj = await getTranslations('Join');
  const tb = await getTranslations('Bureaux');
  const justJoined = joined === '1';

  let membership = await getOwnBureauxMembership(user.id);
  const active = isBureauxMembershipActive(membership);
  if (active && membership && !membership.bureaux_number) {
    const n = await ensureBureauxNumber(user.id);
    if (n) {
      membership = {
        ...membership,
        bureaux_number: n,
        joined_at: membership.joined_at ?? new Date().toISOString(),
      };
    }
  }

  const [lineage, card] = await Promise.all([
    active ? getOwnBureauxLineage(user.id) : Promise.resolve(null),
    active && !membership?.comp_lifetime
      ? getOwnBureauxCardOnFile(membership)
      : Promise.resolve(null),
  ]);

  const renews = formatDate(membership?.current_period_end || null, locale);

  return (
    <AccountShell profile={profile} narrow centered>
      <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-10 text-center">
        {justJoined || joined === 'free' ? (
          <p role="status" className="font-sans text-[14px] text-page-muted leading-relaxed">
            {justJoined ? t('bureauxJoined') : tj('welcome')}
          </p>
        ) : null}

        <h1 className="m-0 select-none font-[family-name:var(--font-circular-black)] text-3xl font-[900] leading-[1.05] tracking-[-0.03em] text-[#0B0B0C] sm:text-4xl">
          {t('bureauxTitle')}
        </h1>

        {isFoundingMember(membership?.joined_at) ? (
          <p className="-mt-6 m-0 font-sans text-[15px] font-medium tracking-tight text-page-muted">
            {t('foundingMember')}
          </p>
        ) : null}

        <div className="flex w-full flex-col gap-3">
          <BureauxAccountActions
            currentName={profile.display_name?.trim() || ''}
            currentEmail={user.email || ''}
          />
          <InfoPill label={t('bureauxStatus')} value={active ? tj('supporter') : tj('freeMember')} />
          {membership?.bureaux_number != null ? (
            <InfoPill
              label={t('bureauxNo')}
              value={membership.bureaux_number}
              numeric
            />
          ) : null}
          {membership?.comp_lifetime ? (
            <InfoPill
              label={t('bureauxLifetime')}
              value={t('bureauxLifetimeYes')}
            />
          ) : active && renews ? (
            <InfoPill
              label={
                membership?.cancel_at_period_end
                  ? t('bureauxEnds')
                  : t('bureauxRenews')
              }
              value={renews}
              numeric
            />
          ) : null}
          {active && !membership?.comp_lifetime ? (
            <BureauxCardPill
              label={t('bureauxCard')}
              value={
                card
                  ? t('bureauxCardValue', {
                      brand: card.brand,
                      last4: card.last4,
                    })
                  : '—'
              }
              returnPath="/account/membership"
            />
          ) : null}
          {lineage?.sponsoredByNumber != null ? (
            <InfoPill
              label={t('bureauxBroughtBy')}
              value={`№ ${lineage.sponsoredByNumber}`}
              numeric
            />
          ) : null}
          {lineage && lineage.broughtInCount > 0 ? (
            <InfoPill
              label={t('bureauxBroughtIn')}
              value={lineage.broughtInCount}
              numeric
            />
          ) : null}
        </div>

        {!active ? (
          <div className="flex w-full flex-col items-center gap-4">
            <div>
              <h2 className="m-0 text-balance font-[family-name:var(--font-circular-black)] text-[1.5rem] font-[900] leading-[1.05] tracking-[-0.03em] text-[#0B0B0C]">
                {tj('becomeSupporter')}
              </h2>
              <p className="m-0 mt-2 font-sans text-[17px] font-bold leading-snug text-[#0B0B0C]">
                {tb('joinPriceAside', {
                  price: formatPrice(getBureauxMonthlyAmountCents(), locale),
                })}
              </p>
            </div>
            <p className="m-0 text-balance font-sans text-[15px] font-medium leading-relaxed text-black/55">
              {tj('supportLead')}
            </p>
            <Link
              href="/membership"
              className="inline-flex h-12 items-center rounded-full bg-[#0B0B0C] px-7 font-sans text-[15px] font-bold tracking-tight text-white transition-opacity hover:opacity-90"
            >
              {tj('supportCta')}
            </Link>
          </div>
        ) : null}

        <div className="flex w-full flex-col items-center gap-2">
          {active && !membership?.comp_lifetime ? (
            <BureauxCancelMembership
              cancelAtPeriodEnd={Boolean(membership?.cancel_at_period_end)}
            />
          ) : null}
          <AccountDeleteAccount />
        </div>
      </div>
    </AccountShell>
  );
}
