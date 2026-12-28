import { TEMPLATES } from './templates';

export type EmailId = keyof typeof TEMPLATES;
export type EmailVars = Record<string, string | null | undefined>;

/** Every email comes from here, and replies come back here. */
export const FROM_ADDRESS = 'hello@fjorr.com';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Fills in a template. {{#x}}…{{/x}} is left out when x is missing; anything else missing is a
 * mistake, and nothing is sent. {{{ pm:unsubscribe }}} is left for Postmark.
 */
function fill(template: string, vars: EmailVars, clean: (s: string) => string): string {
  return template
    .replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, key: string, inner: string) =>
      vars[key] ? inner.replaceAll('{{.}}', `{{${key}}}`).replaceAll('{{../', '{{') : ''
    )
    .replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
      const value = vars[key];
      if (!value) throw new Error(`email is missing ${key}`);
      return clean(value);
    });
}

export function renderEmail(id: EmailId, vars: EmailVars, replyTo?: string) {
  const t = TEMPLATES[id];
  return {
    From: `Fjorr <${FROM_ADDRESS}>`,
    ...(replyTo ? { ReplyTo: replyTo } : {}),
    Subject: fill(t.subject, vars, (s) => s.replace(/\s+/g, ' ')),
    HtmlBody: fill(t.html, vars, escapeHtml),
    TextBody: fill(t.text, vars, (s) => s),
    MessageStream: t.stream,
    Tag: id,
    TrackOpens: false,
    TrackLinks: 'None',
  };
}

export type EmailMode = 'off' | 'test' | 'live';

/** EMAIL_SENDING: "live" emails everyone, "test" only Fjorr's own addresses, anything else nobody. */
export function emailMode(value: string | undefined): EmailMode {
  return value === 'live' || value === 'test' ? value : 'off';
}

export function mayEmail(mode: EmailMode, to: string, testers = ''): boolean {
  if (mode === 'live') return true;
  if (mode === 'off') return false;
  const address = to.trim().toLowerCase();
  return (
    address.endsWith('@fjorr.com') ||
    testers.toLowerCase().split(',').some((t) => t.trim() === address)
  );
}

/** "January 31, 2027" */
export function emailDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(date);
}

/** "$4", "$4.50" */
export function emailPrice(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100);
}

type FilmRow = {
  slug: string;
  name: string | null;
  teaser: string | null;
  description: string | null;
  runtime: number | null;
  blok_ogrf: string | null;
  status: string | null;
  release_date: string | null;
};

/** What the new film email says, or why it can't go out yet. */
export function newFilmVars(film: FilmRow, now = Date.now()): { vars: EmailVars } | { problem: string } {
  if (film.status !== 'live' || (film.release_date && Date.parse(film.release_date) > now)) {
    return { problem: 'The film isn’t live yet' };
  }
  const description = (film.description ?? '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
  if (!description) return { problem: 'The film needs a description first' };
  if (!film.name || !film.teaser || !film.runtime || !film.blok_ogrf) {
    return { problem: 'The film needs a name, teaser, length and share image first' };
  }
  return {
    vars: {
      film_name: film.name,
      film_teaser: film.teaser,
      film_description: description,
      film_runtime: `${Math.floor(film.runtime / 60)}:${String(Math.round(film.runtime % 60)).padStart(2, '0')}`,
      film_image: film.blok_ogrf,
      film_url: `https://www.fjorr.com/film/${film.slug}`,
    },
  };
}
