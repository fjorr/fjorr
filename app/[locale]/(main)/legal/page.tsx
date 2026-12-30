import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { buildAlternates } from '@/lib/seo/alternates';
import HouseScrollFooter from '@/components/HouseScrollFooter';
import SheetEnter from '@/components/house/SheetEnter';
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

type Paper = { href: '/privacy' | '/terms'; title: string; print: [string, string][] };

/** A white film poster made to look like the document: its title, then its real opening words as fine print. */
function LegalPoster({ href, title, print }: Paper) {
  return (
    <Link
      href={href}
      aria-label={title}
      className="group relative flex aspect-[2/3] w-full flex-col overflow-hidden rounded-[8px] bg-white p-4 text-left text-[#0B0B0C] shadow-[0_0_0_1px_rgba(0,0,0,0.07),0_10px_30px_rgba(0,0,0,0.10)] transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[0_0_0_1px_rgba(0,0,0,0.07),0_18px_44px_rgba(0,0,0,0.15)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-6"
    >
      <span className="block [overflow-wrap:anywhere] hyphens-auto font-[family-name:var(--font-circular-black)] text-[20px] font-[900] leading-[0.98] tracking-[-0.03em] sm:text-[30px]">
        {title}
      </span>
      <span
        aria-hidden
        className="mt-4 block min-h-0 flex-1 select-none overflow-hidden font-sans text-[6px] font-medium leading-[1.6] text-black/55 [mask-image:linear-gradient(to_bottom,black_45%,transparent)] sm:mt-6 sm:text-[7.5px]"
      >
        {print.map(([heading, body]) => (
          <span key={heading} className="mb-[1em] block">
            <span className="block font-bold text-[#0B0B0C]">{heading}</span>
            {body}
          </span>
        ))}
      </span>
    </Link>
  );
}

export default async function LegalPage({ params }: LocaleParams) {
  await pageLocale(params);
  const t = await getTranslations('Footer');
  const privacy = await getTranslations('Privacy');
  const terms = await getTranslations('Terms');

  const papers: Paper[] = [
    {
      href: '/privacy',
      title: t('privacyShort'),
      print: [
        [privacy('s1Title'), `${privacy('s1p1')} ${privacy('s1p2')}`],
        [privacy('s2Title'), privacy('s2p1')],
      ],
    },
    {
      href: '/terms',
      title: t('termsShort'),
      print: [
        [terms('s1Title'), terms('s1Body')],
        [terms('s2Title'), terms('s2Body')],
        [terms('s3Title'), terms('s3Body')],
        [terms('s4Title'), terms('s4Body')],
      ],
    },
  ];

  return (
    <div className="flex min-h-[calc(100dvh-56px)] w-full flex-col bg-white text-[#0B0B0C]">
      <div className="flex w-full flex-1 flex-col items-center justify-center px-6 py-10">
        <h1 className="sr-only">{t('legalAria')}</h1>
        <ul className="m-0 grid w-full max-w-[31rem] list-none grid-cols-2 gap-4 p-0 sm:gap-6">
          {papers.map((paper, i) => (
            <li key={paper.href}>
              <SheetEnter delay={i * 80}>
                <LegalPoster {...paper} />
              </SheetEnter>
            </li>
          ))}
        </ul>
      </div>
      <HouseScrollFooter />
    </div>
  );
}
