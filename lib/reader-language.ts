/** The reader's language, then English. Never some other language they didn't choose. */
export function pickForReader<T>(
  rows: T[] | null | undefined,
  codeOf: (row: T) => string | null | undefined,
  locale: string
): T | undefined {
  const find = (code: string) =>
    rows?.find((row) => codeOf(row)?.trim().toLowerCase() === code);
  return find(locale.toLowerCase()) ?? find('en');
}
