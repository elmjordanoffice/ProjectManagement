/**
 * What the Contract page says of the contract's dates, its fee and its promises (docs/ui/pages/roles.md section 17).
 * The facts come from the server's own read (apps/server/src/routers/contractPage.ts); this only words them.
 */
import { formatMoneyMinor, interpolate, intlTag, isolate, pluralise, type Locale } from './format';
import { contractPageAr } from './messages/contractPageAr';
import { contractPageEn } from './messages/contractPageEn';
import { slipDay } from './slipWords';

export const contractPageWords = (locale: Locale): typeof contractPageEn => (locale === 'ar' ? contractPageAr : contractPageEn);

/** A share or a rate, of a hundred, with as many places as the contract gives it: "0.5%". */
export const ofHundred = (locale: Locale, percent: number): string => new Intl.NumberFormat(intlTag(locale), { style: 'percent', maximumFractionDigits: 4 }).format(percent / 100);

/** A sum read in passing: its minor digits stand only where they say something, so "SAR 4,800,000" and "SAR 24,000.50". */
export function sumWords(locale: Locale, minor: string, digits: number, currency: string): string {
  const whole = digits > 0 && /^-?\d+$/.test(minor) && minor.endsWith('0'.repeat(digits)) && minor.length > digits;
  return whole ? formatMoneyMinor(locale, minor.slice(0, -digits), 0, currency) : formatMoneyMinor(locale, minor, digits, currency);
}

export interface PromiseForWords {
  by: 'words' | 'waits' | 'bare' | 'always';
  /** Which of the contract's two dates holds isn't settled. */
  twice: boolean;
  mode: 'once' | 'repeats' | 'on_event' | 'ongoing' | null;
  event: string | null;
  offset: { n: number; unit: string; direction: string } | null;
  /** What it counts from, as the contract names it. */
  from: string | null;
  /** When it is due, in the contract's own words, and their language. */
  said: string | null;
  language: Locale;
}

/** A contract's own name for the day it starts. */
const START = /^(?:the\s+)?(?:(?:contract|project|agreement)\s+)?(?:start|commencement|effective)(?:\s+date)?$|^تاريخ (?:البدء|المباشرة|السريان|النفاذ)$/i;

/**
 * What a promise with no date counts from or waits for, or how it holds, in the reader's language; null where only the contract's own
 * words say it, which the page then shows as they stand. `rhythm`: how often a report is owed is still a question.
 */
export function promiseWaits(locale: Locale, p: PromiseForWords, rhythm: boolean): string | null {
  const w = contractPageWords(locale).undated;
  const unit = p.offset?.unit;
  const from = p.from && (START.test(p.from.trim()) ? w.start : isolate(p.from));
  if (p.by === 'words') {
    if (!p.offset || !from || p.offset.n === 0 || (unit !== 'working_days' && unit !== 'calendar_days')) return null;
    return pluralise(locale, (p.offset.direction === 'before' ? w.before : w.after)[unit], p.offset.n, { from });
  }
  if (p.by === 'waits') {
    if (p.twice) return w.waits.twice;
    if (p.mode === 'repeats') return rhythm ? w.waits.rhythm : w.waits.firstDay;
    if (p.mode === 'on_event' && p.offset && (unit === 'working_days' || unit === 'calendar_days')) return pluralise(locale, w.delivery[unit], p.offset.n);
    // Counted from something the contract doesn't name as a date of its own: its own words say from what.
    if (p.offset && from && p.offset.direction === 'before' && (unit === 'working_days' || unit === 'calendar_days')) return pluralise(locale, w.before[unit], p.offset.n, { from });
    return p.said ? null : w.waits.event;
  }
  if (p.by === 'always') {
    if (p.mode === 'on_event' && p.offset && p.offset.n > 0 && (unit === 'hours' || unit === 'working_days' || unit === 'calendar_days')) return pluralise(locale, w.within[unit], p.offset.n);
    return p.said ? null : w.throughout;
  }
  return null;
}

/** "Use all three": one press for every day that its own words give. */
export function useAllWords(locale: Locale, n: number): string {
  const w = contractPageWords(locale).undated.useAll;
  return n === 2 ? w.two : n === 3 ? w.three : interpolate(w.more, { count: n });
}

export interface PenaltyForWords {
  ratePercent: number | null;
  ratePer: 'day' | 'week' | 'month' | 'occurrence' | null;
  /** What the rate is a share of, in the contract's words. */
  rateBase: string | null;
  capPercent: number | null;
  /** The rate is a share of the fee, so its sums can be said once the fee is confirmed. */
  sums: { each: string | null; most: string | null; currency: string; digits: number } | null;
}

/**
 * What a delay costs, in the parts that the page stands its clauses between: "0.5% of the fee for each week after
 * 31 August", ", up to 10%", and what that comes to. Null where the contract gives no rate that code can say.
 */
export function penaltyWords(locale: Locale, today: string, p: PenaltyForWords, on: string | null): { rate: string; cap: string | null; sum: string | null } | null {
  const w = contractPageWords(locale).late;
  if (p.ratePercent === null || p.ratePer === null) return null;
  const rate = interpolate(on ? w.each[p.ratePer] : w.eachUndated[p.ratePer], {
    rate: ofHundred(locale, p.ratePercent),
    base: w.ofFee,
    date: on ? slipDay({ locale, today }, on) : '',
  });
  const money = (minor: string) => sumWords(locale, minor, p.sums!.digits, p.sums!.currency);
  const each = p.sums?.each ? interpolate(w.sums[p.ratePer], { each: money(p.sums.each) }) : null;
  return {
    rate,
    cap: p.capPercent === null ? null : interpolate(w.upTo, { cap: ofHundred(locale, p.capPercent) }),
    sum: each === null ? null : p.sums?.most ? each + interpolate(w.most, { most: money(p.sums.most) }) : `${each}.`,
  };
}
