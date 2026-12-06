/** Reading and writing the plan's dates, lengths and links the way people type them. */
import { formatDate, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { PlanLink } from './data';

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  يناير: 1, فبراير: 2, مارس: 3, أبريل: 4, ابريل: 4, مايو: 5, يونيو: 6, يوليو: 7, أغسطس: 8, اغسطس: 8, سبتمبر: 9, أكتوبر: 10, اكتوبر: 10, نوفمبر: 11, ديسمبر: 12,
};

/** Arabic-Indic and Persian digits to Western ones, so "٢٠٢٧-٠٢-٢١" reads too. */
function westernDigits(text: string): string {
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
