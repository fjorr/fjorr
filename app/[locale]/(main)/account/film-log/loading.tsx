'use client';

import { FILM_LOG_GRID, FilmLogHeader } from '@/components/FilmLogBoard';

/** One row at every width: two posters, then four, then six. */
const SHOW = ['', '', 'hidden md:block', 'hidden md:block', 'hidden xl:block', 'hidden xl:block'];

/** Film log loading — the real title and intro, then one row of poster placeholders. */
export default function FilmLogLoading() {
  return (
    <div className="flex min-h-[calc(100dvh-56px)] w-full flex-col bg-[#F5F5F7] text-[#0B0B0C]">
      <main className="mx-auto w-full min-w-0 flex-1 px-5 py-8 sm:px-8 md:px-10 md:py-10">
        <div className="flex w-full flex-col items-center gap-8">
          <FilmLogHeader />
          <ul className={FILM_LOG_GRID} aria-hidden>
            {SHOW.map((show, i) => (
              <li key={i} className={show}>
                <div className="aspect-[2/3] w-full rounded-[8px] bg-black/[0.06]" />
                <div className="mt-2 h-[16.5px] w-24 rounded bg-black/[0.05]" />
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}
