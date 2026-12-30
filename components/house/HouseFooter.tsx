'use client';

import React, { type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { localeLabels, type AppLocale } from '@/i18n/config';
import { Icon } from '@/components/ui/Icons';
import { useHouseOverlayOptional } from '@/components/HouseOverlayProvider';

type Props = {
  left?: ReactNode;
  /** Poster dots — joins the centered utility cluster when present. */
  center?: ReactNode;
  langOpen?: boolean;
  shortcutsOpen?: boolean;
  legalOpen?: boolean;
  onLanguage?: () => void;
  onShortcuts?: () => void;
  onLegal?: () => void;
  /** Loading shell: muted chrome, no click. */
  staticLanguage?: boolean;
  /**
   * Same as Navbar: `light` = white type on dark surfaces,
   * `dark` = black type on light surfaces (house default).
   */
  variant?: 'light' | 'dark';
};

/** Shared house footer: centered utilities (+ optional left/center slots). */
export default function HouseFooter({
  left,
  center,
  langOpen = false,
  shortcutsOpen = false,
  onLanguage,
  onShortcuts,
  staticLanguage = false,
  variant = 'dark',
}: Props) {
  const tNav = useTranslations('Nav');
  const tFilm = useTranslations('Film');
  const tFooter = useTranslations('Footer');
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const overlay = useHouseOverlayOptional();
  const onSubscribe =
    pathname === '/subscribe' || pathname.startsWith('/subscribe/');
  const onAbout = pathname === '/about' || pathname.startsWith('/about/');
  const onNominate = pathname === '/nominate' || pathname.startsWith('/nominate/');
  const subscribeActive = onSubscribe && !langOpen && !shortcutsOpen;
  const onLegalPages =
    pathname === '/legal' ||
    pathname.startsWith('/legal/') ||
    pathname === '/privacy' ||
    pathname.startsWith('/privacy/') ||
    pathname === '/terms' ||
    pathname.startsWith('/terms/');
  const label = localeLabels[locale];
  const onDark = variant === 'light';

  // A link to the page you're already on goes nowhere, so close the open sheet to show it.
  const closeSheetIfHere = (href: string) => () => {
    if (pathname === href && overlay?.active) overlay.close();
  };

  const handleSubscribeClick = (
    event: React.MouseEvent<HTMLAnchorElement>
  ) => {
    // Same-route Link is a no-op — close the open sheet so the link works.
    if (onSubscribe) event.preventDefault();
    if (overlay?.active) overlay.close();
  };

  const idleText = onDark
    ? 'text-white/50 hover:text-white/80'
    : 'text-black/55 hover:text-black/80';
  const activeText = onDark ? 'text-white' : 'text-[#0B0B0C]';
  const mutedStatic = onDark ? 'text-white/50' : 'text-black/55';
  const iconIdle = onDark
    ? 'text-white/45 hover:text-white/70'
    : 'text-black/55 hover:text-black/70';
  const iconActive = onDark ? 'text-white' : 'text-black';
  const iconStatic = onDark ? 'text-white/45' : 'text-black/55';

  const textLinkClass = (active: boolean) =>
    `inline-flex shrink-0 items-center bg-transparent p-0 font-sans text-[14px] font-medium leading-tight tracking-normal transition-colors ${
      active ? activeText : idleText
    }`;

  const languageClass = `inline-flex shrink-0 items-center bg-transparent p-0 font-sans text-[14px] font-medium leading-tight tracking-normal transition-colors ${
    langOpen ? activeText : idleText
  }`;

  const iconBtn = (active: boolean) =>
    `flex h-6 w-6 items-center justify-center transition-colors ${
      active ? iconActive : iconIdle
    }`;

  const languageControl = staticLanguage ? (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap font-sans text-[14px] font-medium leading-tight ${mutedStatic}`}
      aria-hidden
    >
      {label}
    </span>
  ) : onLanguage ? (
    <button
      type="button"
      aria-label={`${tNav('language')}: ${label}`}
      aria-expanded={langOpen}
      onClick={onLanguage}
      className={languageClass}
    >
      <span className="whitespace-nowrap leading-tight">{label}</span>
    </button>
  ) : null;

  const wordClass = `inline-flex shrink-0 items-center whitespace-nowrap font-sans text-[14px] font-medium leading-tight ${mutedStatic}`;

  const paperIcon = <Icon name="doc" className="!h-3.5 !w-3.5" />;

  const cluster = (
    <div className="flex min-w-0 max-w-full items-center gap-2.5 overflow-hidden max-[340px]:gap-1 sm:gap-3">
      {staticLanguage ? (
        <>
          <span className={wordClass} aria-hidden>
            {tNav('about')}
          </span>
          <span className={wordClass} aria-hidden>
            {tNav('nominate')}
          </span>
          <span className={wordClass} aria-hidden>
            {tFooter('letters')}
          </span>
          <span className={`${wordClass} max-sm:hidden`} aria-hidden>
            {tFooter('legalAria')}
          </span>
          {languageControl}
          <span
            className={`flex h-6 w-6 items-center justify-center [@media(pointer:coarse)]:hidden ${iconStatic}`}
            aria-hidden
          >
            <Icon name="command" className="!h-3.5 !w-3.5" />
          </span>
          <span
            className={`flex h-6 w-6 items-center justify-center sm:hidden ${iconStatic}`}
            aria-hidden
          >
            {paperIcon}
          </span>
        </>
      ) : (
        <>
          <Link
            href="/about"
            onClick={closeSheetIfHere('/about')}
            aria-current={onAbout ? 'page' : undefined}
            className={textLinkClass(onAbout)}
          >
            {tNav('about')}
          </Link>
          <Link
            href="/nominate"
            onClick={closeSheetIfHere('/nominate')}
            aria-current={onNominate ? 'page' : undefined}
            className={textLinkClass(onNominate)}
          >
            {tNav('nominate')}
          </Link>
          <Link
            href="/subscribe"
            aria-label={`${tFooter('letters')}: ${tFooter('subscribeAria')}`}
            aria-current={onSubscribe ? 'page' : undefined}
            onClick={handleSubscribeClick}
            className={textLinkClass(subscribeActive)}
          >
            {tFooter('letters')}
          </Link>
          {/* A word where there is room, the paper icon on phones: "Rechtliches" would not fit. */}
          <Link
            href="/legal"
            onClick={closeSheetIfHere('/legal')}
            aria-current={onLegalPages ? 'page' : undefined}
            className={`${textLinkClass(onLegalPages)} max-sm:hidden`}
          >
            {tFooter('legalAria')}
          </Link>
          {languageControl}
          {onShortcuts ? (
            <button
              type="button"
              aria-label={tFilm('keysHint')}
              aria-expanded={shortcutsOpen}
              onClick={onShortcuts}
              // Keyboard shortcuts mean nothing on a phone.
              className={`${iconBtn(shortcutsOpen)} [@media(pointer:coarse)]:hidden`}
            >
              <Icon name="command" className="!h-3.5 !w-3.5" />
            </button>
          ) : null}
          <Link
            href="/legal"
            onClick={closeSheetIfHere('/legal')}
            aria-label={tFooter('legalAria')}
            aria-current={onLegalPages ? 'page' : undefined}
            className={`${iconBtn(onLegalPages)} sm:hidden`}
          >
            {paperIcon}
          </Link>
        </>
      )}
    </div>
  );

  return (
    <div className="relative z-50 w-full shrink-0">
      <div className="relative flex h-[54px] w-full items-center justify-center gap-3 overflow-hidden px-6 max-[379px]:px-2">
        {left ? (
          <div className="relative z-[1] flex min-w-0 items-center">{left}</div>
        ) : null}
        {center ? (
          <div className="relative z-[1] max-w-[40vw] overflow-hidden sm:max-w-none">
            {center}
          </div>
        ) : null}
        <div className="relative z-[1] flex min-w-0 items-center justify-center">
          {cluster}
        </div>
      </div>
    </div>
  );
}
