'use client';

import Image from 'next/image';
import { useLocale } from 'next-intl';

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

type Tone = 'page' | 'onDark';

const TONE: Record<
  Tone,
  {
    shell: string;
    film: string;
    date: string;
    poster: string;
  }
> = {
  page: {
    shell: 'bg-[color-mix(in_srgb,var(--page-fg)_6%,transparent)]',
    film: 'text-page',
    date: 'text-page-faint',
    poster: 'bg-[color-mix(in_srgb,var(--page-fg)_8%,transparent)]',
  },
  onDark: {
    shell: 'bg-white/[0.06]',
    film: 'text-white',
    date: 'text-white/35',
    poster: 'bg-white/5',
  },
};

/** A watched film: poster, title and the date. */
export default function WatchedMark({
  filmName,
  filmPoster = null,
  recordedAt,
  tone = 'page',
  className = '',
}: {
  filmName: string;
  filmPoster?: string | null;
  recordedAt?: string | null;
  tone?: Tone;
  className?: string;
}) {
  const locale = useLocale();
  const date = recordedAt ? formatStampDate(recordedAt, locale) : '';
  if (!filmName.trim() || !date) return null;

  const c = TONE[tone];

  return (
    <div
      className={`inline-flex max-w-full select-none items-center gap-3 rounded-[6px] p-4 pr-8 text-left ${c.shell} ${className}`}
    >
      <div
        className={`relative h-[51px] w-[34px] shrink-0 overflow-hidden rounded-[2px] ${c.poster}`}
      >
        {filmPoster ? (
          <Image src={filmPoster} alt="" fill sizes="34px" className="object-cover" />
        ) : (
          <span
            aria-hidden
            className={`absolute inset-0 flex items-center justify-center font-sans text-[11px] font-semibold ${c.date}`}
          >
            {(filmName.trim().charAt(0) || 'F').toUpperCase()}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <p
          className={`m-0 truncate font-sans text-[15px] font-bold leading-tight tracking-tight ${c.film}`}
        >
          {filmName}
        </p>
        <p className={`m-0 font-sans text-[12px] font-medium leading-none tabular-nums ${c.date}`}>
          {date}
        </p>
      </div>
    </div>
  );
}
