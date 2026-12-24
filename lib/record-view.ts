/**
 * Client-side view recording — fires once when watch threshold is met.
 * Posts to /api/film-view with the browser access token so auth.uid() sticks.
 */

import { loadClient } from '@/lib/supabase/lazy-client';
import { clearViaCookie, readViaCookie } from '@/lib/voyage-via';

/** Fraction of runtime before a view counts toward Voyageur No. */
export const VIEW_COUNT_RATIO = 0.5;
const LOCAL_KEY = 'fjorr:view-counted';
export const FILM_RECORDED_EVENT = 'fjorr-film-recorded';

/** Personal voyage saved this page load. */
const loggedIds = new Set<string>();
/** Anonymous count already sent this page load. A later sign-in can still record. */
const anonDoneIds = new Set<string>();
const pendingIds = new Set<string>();

/** Playhead seconds required — half the runtime when duration is known. */
export function viewCountThreshold(duration?: number | null) {
  if (duration && duration > 0) {
    return duration * VIEW_COUNT_RATIO;
  }
  // No duration yet — wait for metadata (or force on ended).
  return Number.POSITIVE_INFINITY;
}

function shouldCount(
  seconds: number,
  duration?: number | null,
  force = false
): boolean {
  if (force) return true;
  if (!Number.isFinite(seconds) || seconds < 0) return false;
  return seconds >= viewCountThreshold(duration);
}

function readLocalCounted(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function markLocalCounted(filmId: string, viewerNumber: number) {
  if (typeof window === 'undefined') return;
  try {
    const map = readLocalCounted();
    map[filmId] = viewerNumber;
    localStorage.setItem(LOCAL_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

function emitRecorded(
  filmId: string,
  viewerNumber: number,
  recorded: boolean,
  firstStamp: boolean,
  filmVersion: number,
  memberNumber: number | null,
  recordedAt?: string | null
) {
  try {
    window.dispatchEvent(
      new CustomEvent(FILM_RECORDED_EVENT, {
        detail: {
          filmId,
          viewerNumber,
          recorded,
          firstStamp,
          filmVersion,
          memberNumber,
          recordedAt: recordedAt || null,
        },
      })
    );
  } catch {
    /* ignore */
  }
}

/** Record this film view if the viewer has watched enough (or force on ended). */
export function maybeRecordFilmView(
  filmId: string,
  seconds: number,
  duration?: number | null,
  force = false
) {
  const id = String(filmId || '').trim();
  if (!id || id === 'undefined' || id === 'null') return;
  if (typeof window === 'undefined') return;
  if (pendingIds.has(id) || loggedIds.has(id)) return;
  if (!shouldCount(seconds, duration, force)) return;

  pendingIds.add(id);

  void (async () => {
    try {
      const supabase = await loadClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const accessToken = session?.access_token || '';
      const signedIn = Boolean(session?.user);
      const hadLocalStamp = id in readLocalCounted();

      // An earlier anonymous count must not block a signed-in voyage.
      // Don't lock the rest of this playback if the session is still hydrating.
      if (!signedIn && (hadLocalStamp || anonDoneIds.has(id))) {
        anonDoneIds.add(id);
        return;
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

      const viaMemberNumber = readViaCookie(id);

      const res = await fetch('/api/film-view', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({
          filmId: id,
          viaMemberNumber: viaMemberNumber ?? undefined,
        }),
      });

      if (res.status === 429) {
        loggedIds.add(id);
        anonDoneIds.add(id);
        return;
      }

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        console.error('[fjorr] film-view HTTP', res.status, text);
        return;
      }

      const row = (await res.json()) as {
        viewer_number?: number;
        recorded?: boolean;
        signed_in?: boolean;
        film_version?: number;
        member_number?: number | null;
      };

      const viewerNumber = Number(row.viewer_number);
      const recorded = Boolean(row.recorded);
      const versionRaw = Number(row.film_version);
      const filmVersion =
        Number.isFinite(versionRaw) && versionRaw >= 1 ? versionRaw : 1;
      const memberRaw = Number(row.member_number);
      const memberNumber =
        Number.isFinite(memberRaw) && memberRaw >= 1 ? memberRaw : null;
      const firstStamp =
        !hadLocalStamp && Number.isFinite(viewerNumber) && viewerNumber >= 1;

      if (recorded && Number.isFinite(viewerNumber) && viewerNumber >= 1) {
        markLocalCounted(id, viewerNumber);
      }

      if (recorded) {
        loggedIds.add(id);
        anonDoneIds.delete(id);
        clearViaCookie(id);
      } else if (!signedIn && !row.signed_in) {
        anonDoneIds.add(id);
      } else {
        console.error('[fjorr] expected Voyage but recorded=false', id, row);
      }

      emitRecorded(
        id,
        viewerNumber,
        recorded,
        firstStamp,
        filmVersion,
        memberNumber,
        firstStamp ? new Date().toISOString() : null
      );
    } catch (err) {
      console.error('[fjorr] record film view failed:', err);
    } finally {
      pendingIds.delete(id);
    }
  })();
}

/** Mark a film already recorded this session. */
export function rememberRecordedFilm(filmId: string) {
  const id = String(filmId || '').trim();
  if (id) {
    loggedIds.add(id);
    anonDoneIds.delete(id);
  }
}
