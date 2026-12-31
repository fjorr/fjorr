import { formatTimestamp } from './film-note-time';

/** A film's exact length, like 2:08. Null when it isn't known. */
export function filmLength(seconds: number | string | null | undefined): string | null {
  const total = Math.round(Number(seconds));
  return Number.isFinite(total) && total > 0 ? formatTimestamp(total) : null;
}
