const CODES = ['en', 'es', 'fr', 'it', 'de', 'pt', 'sv', 'hi', 'ko', 'ja', 'zh', 'zh-Hant', 'zh-Hans'];

/** Films store languages by their English name ("Spanish"). Say it in the reader's own language. */
export function languageName(english: string, locale: string): string {
  const key = english.trim().toLowerCase();
  const names = new Intl.DisplayNames(['en'], { type: 'language' });
  const code = CODES.find((c) => names.of(c)?.toLowerCase() === key);
  if (!code) return english;
  const own = new Intl.DisplayNames([locale], { type: 'language' }).of(code);
  return own ? own.charAt(0).toLocaleUpperCase(locale) + own.slice(1) : english;
}
