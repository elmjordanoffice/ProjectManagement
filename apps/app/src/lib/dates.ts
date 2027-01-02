/**
 * Reading dates the way people type them, in English or Arabic, with Western or Arabic-Indic
 * digits. Code parses; nothing is guessed: text that is not one calendar day is refused.
 */

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  يناير: 1, فبراير: 2, مارس: 3, أبريل: 4, ابريل: 4, مايو: 5, يونيو: 6, يوليو: 7, أغسطس: 8, اغسطس: 8, سبتمبر: 9, أكتوبر: 10, اكتوبر: 10, نوفمبر: 11, ديسمبر: 12,
};

/** Arabic-Indic and Persian digits to Western ones, so "٢٠٢٧-٠٢-٢١" reads too. */
export function westernDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10));
}

function valid(y: number, m: number, d: number): string | null {
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date.toISOString().slice(0, 10);
}

/** "2027-02-21", "21 Feb 2027", "21/2/2027" or "21 فبراير 2027" to "2027-02-21"; null when it is not a date. */
export function parseDay(input: string): string | null {
  const text = westernDigits(input.trim().toLowerCase()).replace(/[,،.]/g, ' ').replace(/\s+/g, ' ');
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (m) return valid(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text);
  if (m) return valid(Number(m[3]), Number(m[2]), Number(m[1]));
  m = /^(\d{1,2}) (\S+) (\d{4})$/.exec(text);
  if (m) {
    const month = MONTHS[m[2]!] ?? MONTHS[m[2]!.slice(0, 3)];
    return month ? valid(Number(m[3]), month, Number(m[1])) : null;
  }
  m = /^(\S+) (\d{1,2}) (\d{4})$/.exec(text);
  if (m) {
    const month = MONTHS[m[1]!] ?? MONTHS[m[1]!.slice(0, 3)];
    return month ? valid(Number(m[3]), month, Number(m[2])) : null;
  }
  return null;
}

/** The one whole date that some words have in them, with its year: "moves by two weeks, to 14 September 2027". Null where they have none, or two. */
export function dayIn(words: string): string | null {
  const found = westernDigits(words).match(/\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{1,2} \p{L}+ \d{4}|\p{L}+ \d{1,2},? \d{4}/gu) ?? [];
  const days = new Set(found.map(parseDay).filter((day) => day !== null));
  return days.size === 1 ? [...days][0]! : null;
}

export type DayProblem = 'missing' | 'unreadable' | 'future' | 'early';

/**
 * A day the person entered for something that happened, checked as the server checks it: read from
 * what they typed, no later than today, and not before an earlier step (`from`, that day allowed) or
 * strictly after one (`after`). An empty field is never taken to mean today, so a form that records a
 * day saves nothing until the person enters one.
 */
export function enteredDay(
  text: string,
  bounds: { today?: string; from?: string | null; after?: string | null } = {},
): { ok: true; day: string } | { ok: false; problem: DayProblem } {
  if (!text.trim()) return { ok: false, problem: 'missing' };
  const day = parseDay(text);
  if (!day) return { ok: false, problem: 'unreadable' };
  if (bounds.today && day > bounds.today) return { ok: false, problem: 'future' };
  if ((bounds.from && day < bounds.from) || (bounds.after && day <= bounds.after)) return { ok: false, problem: 'early' };
  return { ok: true, day };
}

/** A date that may be left empty, as it was typed: its day, null for none, and undefined where what stands there is no day. */
export function dayOrNone(typed: string | null): string | null | undefined {
  const read = enteredDay(typed ?? '');
  return read.ok ? read.day : read.problem === 'missing' ? null : undefined;
}

/** What was changed of a record, its date under `key` as the day that was typed. The day the record has already, in other words, is no change. */
export function changedDay<D extends object, K extends keyof D>(changed: Partial<D>, key: K, stands: D): Partial<D> {
  if (!(key in changed)) return changed;
  const day = dayOrNone(changed[key] as string | null);
  if (day === undefined) return changed;
  const { [key]: _typed, ...rest } = changed;
  return (day === ((stands[key] as string | null) || null) ? rest : { ...changed, [key]: day }) as Partial<D>;
}
