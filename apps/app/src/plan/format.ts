/** Reading and writing the plan's dates, lengths and links the way people type them. */
import { formatDate, formatPercent, interpolate, intlTag, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { parsePredecessors, type Calendar, type PredecessorParse } from '@almodeer/schedule';
import { westernDigits } from '../lib/dates';
import type { PlanLink } from './data';
import { dayNumber, isoOf } from './scale';

export { parseDay } from '../lib/dates';

// Arabic text fields slip in direction marks the person cannot see; they carry no meaning in a number.
const INVISIBLE = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

/** "12", "12d" or "12 days" to 12; null otherwise. */
export function parseDuration(input: string): number | null {
  const m = /^(\d{1,4})\s*(d|days?|يوم|أيام|ايام)?$/i.exec(westernDigits(input.trim()));
  if (!m) return null;
  const n = Number(m[1]);
  return n <= 3650 ? n : null;
}

/**
 * A link's lag as typed: a whole number, negative for a lead ("-2"), with an optional "+". Arabic
 * digits and the typographic minus read too. Null when it is not such a number.
 */
export function parseLag(input: string): number | null {
  const text = westernDigits(input.replace(INVISIBLE, '').trim())
    .replace(/^[\u2212\u2012\u2013]/, '-')
    .replace(/^\+/, '');
  if (!text) return 0;
  const m = /^(-?)\s*(\d{1,4})$/.exec(text);
  if (!m) return null;
  const n = Number(m[2]);
  return m[1] && n > 0 ? -n : n;
}

/**
 * The length in working days that makes a task starting on `start` finish on `finish`. A finish on
 * a non-working day (a weekend or holiday) means the last working day before it, as in the grid.
 * Null when the finish comes before the start.
 */
export function durationToFinish(calendar: Pick<Calendar, 'workdaysBetween'>, start: string, finish: string): number | null {
  const length = calendar.workdaysBetween(start, isoOf(dayNumber(finish) + 1));
  return length < 1 ? null : length;
}

export type PredecessorRead =
  | Extract<PredecessorParse, { ok: true }>
  | { ok: false; error: { code: Extract<PredecessorParse, { ok: false }>['error']['code'] | 'moved'; at: string } };

/**
 * Reads typed predecessors ("3, 5SS+2d") against the rows as they were when the edit began
 * (`then`, row to task id). When a row the person typed holds another task now, the plan was
 * renumbered while they typed and which task they meant is unclear, so it answers `moved` rather
 * than guess.
 */
export function readPredecessors(text: string, then: ReadonlyMap<number, string>, now: ReadonlyMap<number, string>): PredecessorRead {
  let moved = null as string | null;
  const parsed = parsePredecessors(text, (row) => {
    if (moved === null && then.get(row) !== now.get(row)) moved = String(row);
    return then.get(row);
  });
  if (moved !== null) return { ok: false, error: { code: 'moved', at: moved } };
  return parsed;
}

/** "0".."100" to a whole percent; null otherwise. */
export function parsePercent(input: string): number | null {
  const m = /^(\d{1,3})\s*%?$/.exec(westernDigits(input.trim()));
  if (!m) return null;
  const n = Number(m[1]);
  return n <= 100 ? n : null;
}

export function day(locale: Locale, iso: string, style: 'short' | 'medium' = 'medium'): string {
  return formatDate(locale, `${iso}T00:00:00Z`, style);
}

/** "10 Jan 27": a date that fits a narrow column and still says the year. */
export function dayCompact(locale: Locale, iso: string): string {
  return new Intl.DateTimeFormat(intlTag(locale), { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
}

/** "10 Mar, 14:05": a moment on the person's own clock, such as when a comment was written. */
export function dateTime(locale: Locale, at: Date | string): string {
  return new Intl.DateTimeFormat(intlTag(locale), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(at));
}

/** The weekday's name; 0 is Sunday. */
export function weekdayName(locale: Locale, weekday: number): string {
  // 2023-01-01 was a Sunday.
  return new Intl.DateTimeFormat(intlTag(locale), { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + weekday)));
}

export function days(locale: Locale, m: Messages, count: number): string {
  return pluralise(locale, m.plan.days, count);
}

/** "Finish to start, wait 2 days" for a link, or "Finish to start, 2 days early" for a lead (a negative lag). */
export function linkLabel(locale: Locale, m: Messages, link: Pick<PlanLink, 'type' | 'lag' | 'lagUnit'>): string {
  const type = m.plan.linkTypes[link.type];
  if (link.lag === 0) return type;
  // The wording carries the direction, so the amount is always positive.
  const size = Math.abs(link.lag);
  const amount = link.lagUnit === '%' ? formatPercent(locale, size / 100) : pluralise(locale, m.plan.days, size);
  return interpolate(link.lag > 0 ? m.plan.linkWait : m.plan.linkLead, { type, amount });
}

/** "3FS+2d" style for one link, as the predecessors column writes it. */
export function linkCode(row: number, link: Pick<PlanLink, 'type' | 'lag' | 'lagUnit'>): string {
  const type = link.type === 'FS' && link.lag === 0 ? '' : link.type;
  const lag = link.lag === 0 ? '' : `${link.lag > 0 ? '+' : ''}${link.lag}${link.lagUnit === '%' ? '%' : 'd'}`;
  return `${row}${type}${lag}`;
}

/** "Layla, Omar and Sara". Uses the platform's list format where it has one. */
export function names(locale: Locale, list: string[]): string {
  const joined =
    typeof Intl.ListFormat === 'function'
      ? new Intl.ListFormat(intlTag(locale), { style: 'long', type: 'conjunction' }).format(list)
      : list.length < 2
        ? list.join('')
        : `${list.slice(0, -1).join(locale === 'ar' ? '، ' : ', ')}${locale === 'ar' ? ' و' : ' and '}${list[list.length - 1]}`;
  // Arabic joins "و" to the next word; before a name in Latin letters it reads better with a space.
  return locale === 'ar' ? joined.replace(/ و(?=[A-Za-z0-9])/g, ' و ') : joined;
}

export { interpolate };
