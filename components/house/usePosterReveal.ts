'use client';

import {
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react';

/** Longest a poster waits for its picture before it shows anyway. */
const PICTURE_WAIT = 900;
/** Head start each poster in a row has over the next one. */
const STAGGER = 55;
const MAX_STAGGER = 330;
/** Matches the longest transition on [data-reveal='in'] in globals.css. */
const DURATION = 700;

/** Posters already shown on this visit, so coming back doesn't replay them. */
const shown = new Set<string>();

const never = () => () => {};

function pictureReady(el: HTMLElement): Promise<unknown> {
  const img = el.querySelector('img');
  if (!img || (img.complete && img.naturalWidth > 0)) return Promise.resolve();
  return new Promise((resolve) => {
    img.addEventListener('load', resolve, { once: true });
    img.addEventListener('error', resolve, { once: true });
  });
}

/**
 * Fades each `[data-reveal-id]` child in as it scrolls into view, once.
 * Everything is visible by default: nothing hides without scripts, with reduced motion,
 * or when the server already painted it on screen. A changed list (tab, sort, search) shows at once.
 */
export function usePosterReveal(
  listRef: RefObject<HTMLElement | null>,
  listKey: string,
  enabled: boolean
) {
  const hydrating = useSyncExternalStore(never, () => false, () => true);
  const [paintedByServer] = useState(hydrating);
  const firstKey = useRef<string | null>(null);
  const finished = useRef(false);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || !enabled || finished.current) return;
    if (firstKey.current !== null && firstKey.current !== listKey) {
      finished.current = true;
      return;
    }
    firstKey.current = listKey;
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const waiting = Array.from(
      list.querySelectorAll<HTMLElement>('[data-reveal-id]')
    ).filter((el) => !shown.has(el.dataset.revealId ?? ''));
    if (waiting.length === 0) return;

    let stopped = false;
    const timers = new Set<number>();
    const later = (run: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        run();
      }, ms);
      timers.add(id);
    };
    const clear = (el: HTMLElement) => {
      delete el.dataset.reveal;
      el.style.removeProperty('--reveal-delay');
    };

    const reveal = (el: HTMLElement, delay: number) => {
      let started = false;
      const start = () => {
        if (started || stopped) return;
        started = true;
        shown.add(el.dataset.revealId ?? '');
        el.style.setProperty('--reveal-delay', `${delay}ms`);
        el.dataset.reveal = 'in';
        later(() => clear(el), delay + DURATION + 50);
      };
      void pictureReady(el).then(start);
      later(start, PICTURE_WAIT);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const columns = new Map<number, number>();
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          observer.unobserve(el);
          const column = columns.get(el.offsetTop) ?? 0;
          columns.set(el.offsetTop, column + 1);
          reveal(el, Math.min(column * STAGGER, MAX_STAGGER));
        }
      },
      { rootMargin: '0px 0px -24px 0px' }
    );

    const hide = (els: HTMLElement[]) => {
      for (const el of els) {
        el.dataset.reveal = 'wait';
        observer.observe(el);
      }
    };
    // Posters the server painted stay as they are until the first scroll, so loading isn't
    // slowed down. Then only the ones still below the screen are hidden, ready to fade in.
    const onFirstScroll = () =>
      hide(
        waiting.filter((el) => el.getBoundingClientRect().top >= window.innerHeight)
      );
    if (paintedByServer) {
      window.addEventListener('scroll', onFirstScroll, { once: true, passive: true });
    } else {
      hide(waiting);
    }

    return () => {
      stopped = true;
      window.removeEventListener('scroll', onFirstScroll);
      observer.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
      waiting.forEach(clear);
    };
  }, [enabled, listKey, listRef, paintedByServer]);
}
