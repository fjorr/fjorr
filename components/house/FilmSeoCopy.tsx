import { getTranslations } from 'next-intl/server';
import FilmCopy from '@/components/house/FilmCopy';

type FilmSeoCopyProps = {
  locale: string;
  name: string;
  teaser?: string | null;
  description?: string | null;
  directorNote?: string | null;
  transcriptText?: string | null;
  directorName?: string | null;
};

/**
 * Server-rendered copy for search engines and assistive tech.
 * Mirrors Info-sheet content; house stage remains the visual primary.
 */
export default async function FilmSeoCopy({
  locale,
  name,
  teaser,
  description,
  directorNote,
  transcriptText,
  directorName,
}: FilmSeoCopyProps) {
  const t = await getTranslations({ locale, namespace: 'Film' });
  const body = description || null;
  const hasTranscript = Boolean(transcriptText?.trim());

  return (
    <article className="sr-only" aria-label={`${name} — ${t('about')}`}>
      <h1>{name}</h1>
      {teaser ? <p>{teaser}</p> : null}
      {body ? (
        <section>
          <h2>{t('about')}</h2>
          <FilmCopy text={body} />
        </section>
      ) : null}
      {directorNote ? (
        <section>
          <h2>
            {t('directorNoteLabel')}
            {directorName ? ` — ${directorName}` : ''}
          </h2>
          <FilmCopy text={directorNote} />
        </section>
      ) : null}
      {hasTranscript ? (
        <section>
          <h2>{t('transcript')}</h2>
          <pre>{transcriptText}</pre>
        </section>
      ) : null}
    </article>
  );
}
