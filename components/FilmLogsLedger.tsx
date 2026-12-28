import { Link } from '@/i18n/navigation';
import { getTranslations } from 'next-intl/server';
import type { FilmLogEntry } from '@/lib/film-record-actions';
import WatchedMark from '@/components/WatchedMark';

/** The film log on a public profile. */
export default async function FilmLogsLedger({
  logs,
  emptyHint,
}: {
  logs: FilmLogEntry[];
  emptyHint: string;
}) {
  const t = await getTranslations('Account');

  return (
    <section className="w-full flex flex-col gap-6 text-left">
      <h2 className="font-sans text-[12px] font-semibold uppercase tracking-wide text-page-faint">
        {t('filmLogsTitle')}
      </h2>

      {logs.length === 0 ? (
        <p className="font-sans text-[14px] text-page-faint leading-relaxed">{emptyHint}</p>
      ) : (
        <ul className="flex flex-col gap-5 list-none m-0 p-0">
          {logs.map((entry) => {
            const mark = (
              <WatchedMark
                filmName={entry.film_name}
                filmPoster={entry.film_poster}
                recordedAt={entry.recorded_at}
              />
            );
            return (
              <li key={entry.film_id}>
                {entry.film_slug ? (
                  <Link
                    href={`/film/${entry.film_slug}`}
                    className="min-w-0 inline-block hover:opacity-90 transition-opacity"
                  >
                    {mark}
                  </Link>
                ) : (
                  mark
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
