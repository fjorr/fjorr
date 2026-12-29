'use client';

import { useEffect } from 'react';
import './globals.css';
import { fontVariables } from '@/lib/fonts';
import { reportCrash } from '@/lib/report-crash';

/** The whole site shell crashed, so this page leans on nothing else, translations included. */
export default function SiteCrash({
  error,
}: {
  /** Anything can be thrown, not only an Error. */
  error: unknown;
}) {
  useEffect(() => {
    console.error('[fjorr] site crashed:', error);
    reportCrash(error);
  }, [error]);

  const action =
    'inline-flex h-10 items-center border-0 bg-transparent p-0 font-sans text-[14px] font-semibold tracking-tight text-[#0B0B0C] transition-opacity hover:opacity-70';

  return (
    <html lang="en" className={fontVariables}>
      <body className="m-0 bg-white font-sans text-[#0B0B0C] antialiased">
        <title>Fjorr</title>
        <main
          role="alert"
          className="flex min-h-dvh flex-col items-center justify-center px-6 text-center"
        >
          <h1 className="m-0 font-[family-name:var(--font-circular-black)] text-[40px] font-[900] leading-none tracking-[-0.03em] sm:text-[52px] md:text-[64px]">
            CUT!
          </h1>
          <p className="m-0 mt-5 font-sans text-[16px] font-medium leading-relaxed text-black/55 md:text-[17px]">
            Something broke on our end.
          </p>
          <div className="mt-6 flex items-center gap-6">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className={action}
            >
              Try again
            </button>
            {/* A full load, not a Link: the app itself is what broke. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className={action}>
              Home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
