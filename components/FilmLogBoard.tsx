'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import SheetEnter from '@/components/house/SheetEnter';
import type { FilmLogEntry } from '@/lib/film-record-actions';

function formatStampDate(iso: string, locale: string) {
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

/** The film's own poster with a small check on it, and the day and secret code of the watch below. */
function LogPoster({ entry, position }: { entry: FilmLogEntry; position: number }) {
  const locale = useLocale();
  const t = useTranslations('Film');
  const date = formatStampDate(entry.recorded_at, locale);

  const code = entry.watch_code ? `№ ${entry.watch_code}` : null;

  const body = (
    <>
      <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-[8px] bg-black/[0.06]">
        {entry.film_poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={entry.film_poster}
            alt=""
            loading={position < 6 ? 'eager' : 'lazy'}
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        ) : (
          <span className="flex h-full items-center justify-center px-3 text-center font-sans text-[12px] font-semibold text-black/55">
            {entry.film_name}
          </span>
        )}
        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#0B0B0C] shadow-[0_1px_6px_rgba(0,0,0,0.18)]">
          <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
        </span>
      </span>
      <span className="mt-2 flex flex-wrap items-center gap-x-2 font-sans text-[12px] font-medium leading-snug tracking-tight text-black/55">
        {date ? <span className="font-semibold text-[#0B0B0C]">{date}</span> : null}
        {code ? <span className="whitespace-nowrap">{code}</span> : null}
      </span>
    </>
  );

  const label = [entry.film_name, date && t('watchedOn', { date }), code].filter(Boolean).join(', ');
  if (!entry.film_slug) {
    return (
      <div role="img" aria-label={label} className="group block">
        {body}
      </div>
    );
  }

  return (
    <Link href={`/film/${entry.film_slug}`} aria-label={label} className="group block">
      {body}
    </Link>
  );
}

/** Shared with the loader, so the words are there from the start. */
export function FilmLogHeader() {
  const t = useTranslations('Account');
  return (
    <header className="flex w-full flex-col items-center gap-3 text-center">
      <h1 className="m-0 select-none font-[family-name:var(--font-circular-black)] text-3xl font-[900] leading-[1.05] tracking-[-0.03em] text-[#0B0B0C] sm:text-4xl">
        {t('filmLogsTitle')}
      </h1>
      <p className="m-0 max-w-[28rem] font-sans text-[16px] font-medium leading-relaxed text-black/55">
        {t('filmLogsLead')}
      </p>
    </header>
  );
}

/** Same grid for the posters and their placeholders. */
export const FILM_LOG_GRID =
  'm-0 grid w-full list-none grid-cols-2 gap-x-3 gap-y-5 p-0 md:grid-cols-4 md:gap-x-4 md:gap-y-6 xl:grid-cols-6';

export default function FilmLogBoard({
  logs,
  title,
  emptyCtaLabel,
}: {
  logs: FilmLogEntry[];
  title: string;
  emptyCtaLabel: string;
}) {
  const t = useTranslations('Account');

  if (logs.length === 0) {
    return (
      <div className="flex w-full flex-col items-center gap-10">
        <FilmLogHeader />
        <div className="flex flex-col items-center gap-6 py-6 text-center">
          <p className="m-0 max-w-[28ch] font-sans text-[16px] font-medium leading-relaxed text-black/55">
            {t('filmLogsEmpty')}
          </p>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-full bg-[#0B0B0C] px-5 font-sans text-[14px] font-semibold text-white transition-opacity hover:opacity-85"
          >
            {emptyCtaLabel}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col items-center gap-8">
      <FilmLogHeader />
      <SheetEnter className="w-full">
        <ul
          className={FILM_LOG_GRID}
          aria-label={title}
        >
          {logs.map((entry, position) => (
            <li key={entry.film_id}>
              <LogPoster entry={entry} position={position} />
            </li>
          ))}
        </ul>
      </SheetEnter>
    </div>
  );
}
