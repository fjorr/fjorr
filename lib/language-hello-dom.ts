import { parseLocale, type AppLocale } from '@/i18n/config';

/** Native greeting — confirmation beat speaks in the language you just chose. */
export const LANGUAGE_HELLO: Record<AppLocale, string> = {
  en: 'Hello',
  es: 'Hola',
  fr: 'Bonjour',
  it: 'Ciao',
  de: 'Hallo',
  pt: 'Olá',
  sv: 'Hej',
  hi: 'नमस्ते',
  ko: '안녕하세요',
  ja: 'こんにちは',
  'zh-tw': '你好',
};

const ROOT_ID = 'fjorr-lang-hello';
const STORAGE_KEY = 'fjorr-lang-hello';

/** Until the cover is solid white. Matches .lang-hello in globals.css. */
export const HELLO_COVER_MS = 220;
/** How long the greeting stays up in all, counted from the choice. */
export const HELLO_HOLD_MS = 1250;
/** Matches the full .lang-hello-exit sequence in globals.css. */
const HELLO_EXIT_MS = 680;

export type LanguageHelloPending = {
  locale: AppLocale;
  at: number;
};

export function peekLanguageHello(): LanguageHelloPending | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { locale?: string; at?: number };
    if (!parsed?.locale || !parsed.at || Date.now() - parsed.at > 5000) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return { locale: parseLocale(parsed.locale), at: parsed.at };
  } catch {
    return null;
  }
}

/**
 * Imperative Hello cover — lives on document.body outside the [locale] React
 * tree so router.replace(locale) remounts don’t wipe it mid-fade.
 * Full viewport so page chrome and scroll content never peek through.
 */
export function showLanguageHello(locale: AppLocale) {
  if (typeof document === 'undefined') return;

  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ locale, at: Date.now() })
    );
  } catch {
    /* private mode */
  }

  paintHello(locale, 0);
}

/** `elapsed` keeps a repainted cover in step instead of starting its entrance again. */
function paintHello(locale: AppLocale, elapsed: number) {
  let root = document.getElementById(ROOT_ID);
  if (!root) {
    root = document.createElement('div');
    root.id = ROOT_ID;
    document.body.appendChild(root);
  }

  root.setAttribute('role', 'status');
  root.setAttribute('aria-live', 'polite');
  root.setAttribute('aria-label', LANGUAGE_HELLO[locale]);
  // Styled in globals.css: Tailwind does not read lib/, so utility classes here can go missing.
  root.className = 'lang-hello';
  root.style.cssText = '';
  root.style.setProperty('--lang-hello-elapsed', `${-elapsed}ms`);

  root.innerHTML = '';
  const word = document.createElement('span');
  word.className = 'lang-hello-word font-futura';
  word.textContent = LANGUAGE_HELLO[locale];
  root.appendChild(word);
}

/** Resolves once the pictures on screen have loaded, or after `limit` ms. */
export function whenPageSettles(limit = 900): Promise<void> {
  const waiting = Array.from(document.images).filter((img) => {
    if (img.complete) return false;
    const box = img.getBoundingClientRect();
    return (
      box.width > 0 &&
      box.bottom > 0 &&
      box.top < window.innerHeight &&
      box.right > 0 &&
      box.left < window.innerWidth
    );
  });
  if (!waiting.length) return Promise.resolve();
  const loaded = Promise.all(waiting.map((img) => img.decode().catch(() => {})));
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, limit));
  return Promise.race([loaded.then(() => {}), timeout]);
}

/** The word lifts away, the cover fades, then it is removed. Resolves when it is gone. */
export function fadeLanguageHello(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve();
      return;
    }

    const root = document.getElementById(ROOT_ID);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* private mode */
    }

    if (!root) {
      resolve();
      return;
    }

    if (root.classList.contains('lang-hello-exit')) {
      resolve();
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      root.removeEventListener('animationend', onEnd);
      root.remove();
      resolve();
    };

    const onEnd = (event: AnimationEvent) => {
      if (event.target !== root) return;
      finish();
    };

    root.classList.add('lang-hello-exit');

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      finish();
      return;
    }

    root.addEventListener('animationend', onEnd);
    window.setTimeout(finish, HELLO_EXIT_MS + 100);
  });
}

export function clearLanguageHello() {
  if (typeof document === 'undefined') return;
  document.getElementById(ROOT_ID)?.remove();
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode */
  }
}

/** Ensure cover exists after remount; preserves original `at` timestamp. */
export function resumeLanguageHello(): AppLocale | null {
  const pending = peekLanguageHello();
  if (!pending) return null;
  if (!document.getElementById(ROOT_ID)) {
    paintHello(pending.locale, Date.now() - pending.at);
  }
  return pending.locale;
}
