'use client';

import { useTranslations } from 'next-intl';

type Props = {
  index: number;
  total: number;
  onSelect: (index: number) => void;
  className?: string;
};

/** Poster-page dots — sit on the image, not in the footer chrome. */
export default function HousePosterDots({
  index,
  total,
  onSelect,
  className = '',
}: Props) {
  const t = useTranslations('Film');

  if (total < 2) return null;

  return (
    <div
      className={`pointer-events-auto flex max-w-[88vw] items-center justify-center md:justify-end ${className}`}
      role="tablist"
      aria-label={t('browseHeadline')}
    >
      {Array.from({ length: total }, (_, i) => {
        const active = i === index;
        return (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={`${i + 1} / ${total}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(i);
            }}
            // The dot stays small; the button around it is big enough for a thumb.
            className="group flex h-6 shrink-0 items-center justify-center px-[3px] [@media(pointer:coarse)]:min-w-6"
          >
            <span
              className={`block h-1.5 rounded-full transition-all duration-300 ${
                active ? 'w-4 bg-white' : 'w-1.5 bg-white/35 group-hover:bg-white/60'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
