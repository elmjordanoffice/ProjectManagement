/** Reading and writing the plan's dates, lengths and links the way people type them. */
import { formatDate, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { westernDigits } from '../lib/dates';
import type { PlanLink } from './data';

export { parseDay } from '../lib/dates';

/** "12", "12d" or "12 days" to 12; null otherwise. */
export function parseDuration(input: string): number | null {
  const m = /^(\d{1,4})\s*(d|days?|يوم|أيام|ايام)?$/i.exec(westernDigits(input.trim()));
  if (!m) return null;
  const n = Number(m[1]);
  return n <= 3650 ? n : null;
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
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en-GB', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
}

export function days(locale: Locale, m: Messages, count: number): string {
  return pluralise(locale, m.plan.days, count);
}

/** "Finish to start, wait 2 days" for a link. */
export function linkLabel(locale: Locale, m: Messages, link: Pick<PlanLink, 'type' | 'lag' | 'lagUnit'>): string {
  const type = m.plan.linkTypes[link.type];
  if (link.lag === 0) return type;
  const amount = link.lagUnit === '%' ? `${link.lag}%` : pluralise(locale, m.plan.days, link.lag);
  return `${type}, ${m.plan.lag.toLowerCase()} ${link.lag > 0 ? '+' : ''}${amount}`;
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
      ? new Intl.ListFormat(locale === 'ar' ? 'ar' : 'en-GB', { style: 'long', type: 'conjunction' }).format(list)
      : list.length < 2
        ? list.join('')
        : `${list.slice(0, -1).join(locale === 'ar' ? '، ' : ', ')}${locale === 'ar' ? ' و' : ' and '}${list[list.length - 1]}`;
  // Arabic joins "و" to the next word; before a name in Latin letters it reads better with a space.
  return locale === 'ar' ? joined.replace(/ و(?=[A-Za-z0-9])/g, ' و ') : joined;
}

export { interpolate };
