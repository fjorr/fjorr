'use client';

import React, { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { usePosterReveal } from '@/components/house/usePosterReveal';

export type CatalogPosterItem = {
  id: string;
  slug: string;
  name: string;
  thumb: string | null;
  /** Artifact exhibit ground when no poster crop. */
  pageBg?: string | null;
  /** Caption year, e.g. "1972" or "1600 BC". */
  captionYear?: string | null;
  /** Rest of the caption, e.g. "3m", "Coming Soon", or "Book". */
  captionDetail?: string | null;
  /** Films read "1972 3m"; artifacts read "Book 2016". */
  yearFirst?: boolean;
  /** Shows captionDetail as a small outlined chip. */
  comingSoon?: boolean;
  /** Released film: captionDetail is a runtime. */
  playable?: boolean;
};

/** The first part of a caption: a film's year, or an artifact's label. */
const LEAD = 'font-semibold text-[#0B0B0C]';

/**
 * Poster-only catalog / search grid — tap plays / opens.
 */
export default function CatalogPosterGrid({
  items,
  onPlay,
  onScrollOffset,
  scrollable = true,
  sortedByYear = false,
  banner,
  reveal = false,
}: {
  items: CatalogPosterItem[];
  /** Sorted by year: every caption leads with the year. */
  sortedByYear?: boolean;
  /** Full-width strip under the last row of posters. */
  banner?: React.ReactNode;
  /** Fade posters in as they scroll into view. Off for search results, which must be instant. */
  reveal?: boolean;
  onPlay: (slug: string) => void;
  /** Fires with scrollTop as the results list moves (mobile search compact). */
  onScrollOffset?: (scrollTop: number) => void;
  /** When false, grow with content and let a parent scroller own overflow. */
  scrollable?: boolean;
}) {
  const t = useTranslations('Film');
  const listRef = useRef<HTMLUListElement>(null);
  usePosterReveal(listRef, items.map((item) => item.id).join(' '), reveal && items.length > 0);

  if (items.length === 0) {
    return (
      <p className="py-1.5 font-sans text-[13px] text-black/55">—</p>
    );
  }

  return (
    <div
      className={
        scrollable ? 'min-h-0 flex-1 overflow-y-auto' : 'w-full'
      }
      onScroll={
        scrollable && onScrollOffset
          ? (event) => onScrollOffset(event.currentTarget.scrollTop)
          : undefined
      }
    >
      <ul
        ref={listRef}
        className="m-0 grid list-none grid-cols-2 gap-x-3 gap-y-5 p-0 sm:grid-cols-3 sm:gap-x-3.5 md:grid-cols-4 md:gap-x-4 md:gap-y-6 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7"
        aria-label={t('browseHeadline')}
      >
        {items.map((item, position) => {
          const year = item.captionYear || null;
          const detail = item.captionDetail || null;
          const yearLeads = sortedByYear || item.yearFirst !== false;
          const parts = (yearLeads ? [year, detail] : [detail, year]).filter(Boolean);
          const caption = parts.join(', ');
          return (
          <li key={item.id} data-reveal-id={item.id}>
            <button
              type="button"
              onClick={() => onPlay(item.slug)}
              aria-label={caption ? `${item.name}, ${caption}` : item.name}
              className="group block w-full border-0 bg-transparent p-0 text-left"
            >
              <span
                className="relative block aspect-[2/3] w-full overflow-hidden rounded-[8px] bg-black/[0.06]"
                style={item.pageBg ? { backgroundColor: item.pageBg } : undefined}
              >
                {item.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    // The first row shows at once; the rest load as they come near.
                    loading={position < 4 ? 'eager' : 'lazy'}
                    fetchPriority={position < 2 ? 'high' : 'auto'}
                    decoding="async"
                    src={item.thumb}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                    draggable={false}
                  />
                ) : (
                  <span className="flex h-full items-center justify-center px-3 text-center font-sans text-[12px] font-semibold text-black/55">
                    {item.name}
                  </span>
                )}
              </span>
              {caption ? (
                <span className="mt-2 flex min-w-0 items-center gap-2 font-sans text-[12px] font-medium leading-snug tracking-tight text-black/55">
                  {(yearLeads ? ['year', 'detail'] : ['detail', 'year']).map((part) => {
                    const node =
                      part === 'year' ? (
                        year ? (
                          <span className={`truncate ${yearLeads ? LEAD : ''}`}>{year}</span>
                        ) : null
                      ) : !detail ? null : item.comingSoon ? (
                        <span className="shrink-0 rounded-full border border-black/15 px-1.5 py-[3px] text-[10px] font-semibold leading-none text-black/60">
                          {detail}
                        </span>
                      ) : item.playable ? (
                        <span className="shrink-0">{detail}</span>
                      ) : (
                        <span className={`truncate ${yearLeads ? '' : LEAD}`}>{detail}</span>
                      );
                    if (!node) return null;
                    return <React.Fragment key={part}>{node}</React.Fragment>;
                  })}
                </span>
              ) : null}
            </button>
          </li>
          );
        })}
        {banner ? <li className="col-span-full" data-reveal-id="banner">{banner}</li> : null}
      </ul>
    </div>
  );
}
