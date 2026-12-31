'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import CinemaTheater from '@/components/CinemaTheater';
import EmbedBar from '@/components/EmbedBar';
import { resolveTitleArtColor, sanitizeTitleArtSvg } from '@/lib/sanitize-svg';
import { absoluteUrl } from '@/lib/site';
import { filmLength } from '@/lib/film-length';

type EmbedFilmPlayerProps = {
  film: {
    id: string;
    name: string;
    slug: string;
    teaser?: string | null;
    mux_playback_id?: string | null;
    last_line?: string | null;
    story_date?: string | null;
    location?: string | null;
    blok_tall?: string | null;
    hero_wide?: string | null;
    hero_clsx?: string | null;
    release_date?: string | null;
    runtime?: number | null;
    title_art_code?: string | null;
    title_art_hex?: string | null;
    language_subtitle?: {
      code: string;
      name: string;
      vtt_url: string;
    }[];
  };
  startAt?: number;
};

/** The film on someone else's page: its poster until the reader presses Watch, then the Fjorr player. */
export default function EmbedFilmPlayer({ film, startAt = 0 }: EmbedFilmPlayerProps) {
  const t = useTranslations('Film');
  const tTheater = useTranslations('Theater');
  const [playing, setPlaying] = useState(false);
  const titleArt = useMemo(
    () => sanitizeTitleArtSvg(film.title_art_code),
    [film.title_art_code]
  );
  const poster = film.hero_wide || film.hero_clsx || film.blok_tall || null;
  const isComingSoon = film.release_date
    ? new Date(film.release_date).getTime() > Date.now()
    : false;
  const canPlay = !isComingSoon && Boolean(film.mux_playback_id);
  const watchUrl = `${absoluteUrl(`/film/${film.slug}`)}?utm_source=embed&utm_medium=iframe&utm_campaign=${encodeURIComponent(film.slug)}`;

  if (playing && canPlay) {
    return (
      <div className="relative h-full w-full overflow-hidden bg-black">
        <CinemaTheater
          mode="embed"
          startAt={startAt > 0 ? startAt : undefined}
          onClose={() => setPlaying(false)}
          film={{
            id: film.id,
            name: film.name,
            slug: film.slug,
            mux_playback_id: film.mux_playback_id,
            last_line: film.last_line,
            story_date: film.story_date || '',
            location: film.location || '',
            language_subtitle: film.language_subtitle,
          }}
        />
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-black font-sans text-white">
      {poster ? (
        <Image src={poster} alt="" fill sizes="100vw" className="object-cover" priority />
      ) : null}
      <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/75 to-transparent" />
      {/* The whole picture starts the film; the button below is the one keyboards and screen readers use. */}
      {canPlay ? (
        <div
          aria-hidden
          onClick={() => setPlaying(true)}
          className="absolute inset-0 cursor-pointer"
        />
      ) : null}
      <EmbedBar href={watchUrl} label={tTheater('watchOnFjorr')} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-start gap-3 p-4 sm:gap-4 sm:p-6">
        {titleArt ? (
          <>
            <h1 className="sr-only">{film.name}</h1>
            <div
              aria-hidden
              className="w-[42%] max-w-[280px] [&>svg]:block [&>svg]:h-auto [&>svg]:max-h-[30vh] [&>svg]:w-full"
              style={{ color: resolveTitleArtColor(film.title_art_hex) }}
              dangerouslySetInnerHTML={{ __html: titleArt }}
            />
          </>
        ) : (
          <h1 className="m-0 font-[family-name:var(--font-circular-black)] text-[clamp(1.5rem,5vw,2.5rem)] font-[900] leading-none tracking-[-0.03em]">
            {film.name}
          </h1>
        )}
        {canPlay ? (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="pointer-events-auto inline-flex h-9 items-center rounded-full bg-white px-4 text-[14px] font-semibold tracking-tight text-[#0B0B0C] transition-opacity hover:opacity-90 sm:h-10 sm:px-5"
          >
            <span className="font-bold">{t('watchPlain')}</span>
            {filmLength(film.runtime) ? (
              <span className="ml-1">{filmLength(film.runtime)}</span>
            ) : null}
          </button>
        ) : (
          <span className="inline-flex items-center rounded-full border border-white/25 bg-white/12 px-4 py-2 text-[14px] font-semibold text-white/85 backdrop-blur-md">
            {t('comingSoonOnFjorr')}
          </span>
        )}
      </div>
    </div>
  );
}
