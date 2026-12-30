import { createHash } from 'node:crypto';

// No vowels and no look-alikes, so a code never spells a word or gets misread.
const LETTERS = '23456789BCDFGHJKMNPQRSTVWXYZ';

/**
 * The code on a film log entry, e.g. "K7F-29Q". Always the same for one member and film.
 * It is not made from the real watch order, so it gives nothing away. The order stays
 * private in film_view_record (viewer_number, recorded_at) until Fjorr reveals it.
 * Don't change how it's made: members will have seen their codes.
 */
export function watchCode(userId: string, filmId: string): string {
  let n = createHash('sha256').update(`${userId}:${filmId}`).digest().readUIntBE(0, 6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += LETTERS[n % LETTERS.length];
    n = Math.floor(n / LETTERS.length);
  }
  return `${code.slice(0, 3)}-${code.slice(3)}`;
}
