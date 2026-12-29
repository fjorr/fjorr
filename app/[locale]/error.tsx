'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import Navbar from '@/components/Navbar';
import HouseScrollFooter from '@/components/HouseScrollFooter';
import { Link } from '@/i18n/navigation';
import { reportCrash } from '@/lib/report-crash';

/** A page crashed. Same look as "LOST?". */
export default function PageCrash({
  error,
  retry,
}: {
  /** Anything can be thrown, not only an Error. */
  error: unknown;
  retry: () => void;
}) {
  const t = useTranslations('Crash');
  const tLost = useTranslations('NotFound');

  useEffect(() => {
    console.error('[fjorr] page crashed:', error);
    reportCrash(error);
  }, [error]);

  const action =
    'inline-flex h-10 items-center border-0 bg-transparent p-0 font-sans text-[14px] font-semibold tracking-tight text-[#0B0B0C] transition-opacity hover:opacity-70';

  return (
    <div className="flex min-h-dvh flex-col bg-white text-[#0B0B0C] [--page-bg-color:#ffffff]">
      <div className="fixed inset-x-0 top-0 z-[60]">
        <Navbar variant="dark" />
      </div>
      <main
        role="alert"
        className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 pb-8 pt-[56px] text-center"
      >
        <h1 className="m-0 font-[family-name:var(--font-circular-black)] text-[40px] font-[900] leading-none tracking-[-0.03em] sm:text-[52px] md:text-[64px]">
          {t('title')}
        </h1>
        <p className="m-0 mt-5 text-balance font-sans text-[16px] font-medium leading-relaxed text-black/55 md:text-[17px]">
          {t('body')}
        </p>
        <div className="mt-6 flex items-center gap-6">
          <button type="button" onClick={retry} className={action}>
            {t('retry')}
          </button>
          <Link href="/" className={action}>
            {tLost('home')}
          </Link>
        </div>
      </main>
      <HouseScrollFooter />
    </div>
  );
}
