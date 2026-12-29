import type { Metadata } from 'next';
import { File, Lock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { buildAlternates } from '@/lib/seo/alternates';
import HouseScrollFooter from '@/components/HouseScrollFooter';
import { pageLocale, type LocaleParams } from '@/i18n/page-locale';

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await pageLocale(params);
  const t = await getTranslations('Footer');
  const title = t('legalAria');
  return {
    title,
    description: `${t('privacyShort')} · ${t('termsShort')} | Fjorr`,
    alternates: buildAlternates('/legal', locale),
  };
}

const LINKS = [
  { href: '/privacy' as const, labelKey: 'privacyShort' as const, icon: Lock },
  { href: '/terms' as const, labelKey: 'termsShort' as const, icon: File },
];

export default async function LegalPage({ params }: LocaleParams) {
  await pageLocale(params);
  const t = await getTranslations('Footer');

  return (
    <div className="flex min-h-[calc(100dvh-56px)] w-full flex-col bg-white text-[#0B0B0C]">
      <div className="flex w-full flex-1 flex-col items-center justify-center px-6">
        <h1 className="sr-only">{t('legalAria')}</h1>
        <div className="flex w-full max-w-[22rem] flex-col items-center">
          <ul className="m-0 grid w-full list-none grid-cols-2 gap-2.5 p-0">
            {LINKS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="flex h-12 w-full items-center justify-between gap-3 rounded-full bg-[#F5F5F7] px-4 font-sans text-[15px] font-medium tracking-tight text-[#0B0B0C] transition-colors hover:bg-[#EBEBEF]"
                >
                  <span>{t(item.labelKey)}</span>
                  <item.icon
                    className="h-3.5 w-3.5 shrink-0 text-black/45"
                    strokeWidth={2.25}
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <HouseScrollFooter />
    </div>
  );
}
