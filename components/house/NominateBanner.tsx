import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

/** Cut-out figure standing on the banner's bottom edge. */
const IMAGE = '/nominate-strongman.webp';

/** Wide, short invitation to nominate, under the last row of posters. */
export default function NominateBanner() {
  const t = useTranslations('Slate');

  return (
    <Link
      href="/nominate"
      className="group relative flex w-full items-stretch gap-4 overflow-hidden rounded-[8px] bg-[#F5F5F7] pl-7 text-left text-[#0B0B0C] max-sm:flex-row-reverse sm:min-h-[168px] sm:gap-8 sm:px-12 lg:px-20"
    >
      <span className="relative block w-[29%] shrink-0 self-stretch max-sm:mr-7 sm:w-[116px]" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={IMAGE}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          className="absolute inset-x-0 bottom-0 h-[90%] w-full object-contain object-bottom"
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start justify-center gap-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
        <span className="block min-w-0">
          <span className="block text-balance font-[family-name:var(--font-circular-black)] text-[24px] font-[900] leading-[1.05] tracking-[-0.03em] md:text-[32px]">
            {t('bannerHeadline')}
          </span>
          <span className="mt-2 block text-pretty font-sans text-[14px] font-medium leading-snug text-black/55 md:text-[16px]">
            {t('bannerBody')}
          </span>
        </span>
        <span className="inline-flex min-h-10 shrink-0 items-center rounded-full bg-[#0B0B0C] px-5 py-2 font-sans text-[14px] font-semibold leading-tight tracking-tight text-white transition-opacity group-hover:opacity-85">
          {t('proposeHeadline')}
        </span>
      </span>
    </Link>
  );
}
