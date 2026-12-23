/**
 * The words of benefits after go-live (docs/closure-and-portfolio.md sections 3.2, 5.4 to 5.8), composed
 * from what packages/domain/src/benefits.ts works out: what a benefit's values show, the Benefits page's
 * sentence, a benefit's own sentence, its periods and values, and the lines of values due. The same
 * words on every screen, in the reports and on Today. They name a benefit, never judge a person.
 */
import { detachWaw, setApart } from './arabicJoin';
import { formatDate, interpolate, intlTag, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).benefits;
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);

export type BenefitEveryForWords = 'month' | 'quarter' | 'recorded';

/** What the words read of how a benefit is measured. */
export interface MeasureForWords {
  unit?: string;
  better?: 'up' | 'down';
  decimals?: 0 | 1 | 2;
  targetValue?: number;
  every?: BenefitEveryForWords;
}

/** How measuring starts, as the words say it: go-live (the key date's milestone), another milestone by name, or a date. */
/** When measuring starts; `undated`: its milestone is done, but no day it was done is recorded (review finding 4). */
export type StartForWords = { kind: 'go_live'; undated?: boolean } | { kind: 'milestone'; name: string; undated?: boolean } | { kind: 'date'; date: string };

interface ValueForWords {
  for: string;
  value: string;
}

/** What the values show (packages/domain `ValuesReading`). */
export type ReadingForWords =
  | { key: 'not_started' }
  | { key: 'no_value'; startedOn: string; firstFor: string | null }
  | { key: 'met'; on: string; value: string; target: number }
  | { key: 'missed'; latest: ValueForWords; target: number | null; targetDate: string }
  | { key: 'too_early'; count: number; startedOn: string }
  | { key: 'short'; baseline: ValueForWords | null; latest: ValueForWords; target: number | null; targetDate: string | null };

export type BenefitStateForWords = 'realised' | 'met' | 'short' | 'missed' | 'too_early' | 'no_value' | 'not_realised' | 'stopped' | 'not_started';

/** A value with the benefit's decimals and the reader's grouping: "4,200", "2.0". Written from its digits, never rounded. */
export function benefitValue(locale: Locale, value: string | number, decimals: number = 0): string {
  const text = typeof value === 'number' ? String(value) : value;
  const digits = Math.max(decimals, text.includes('.') ? text.split('.')[1]!.replace(/0+$/, '').length : 0);
  return new Intl.NumberFormat(intlTag(locale), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(text as Intl.StringNumericLiteral);
}

/** A value with its unit: "2.0 days", "45%". */
export function benefitValueWithUnit(locale: Locale, value: string | number, m: Pick<MeasureForWords, 'unit' | 'decimals'>): string {
  const v = benefitValue(locale, value, m.decimals ?? 0);
  if (!m.unit) return v;
  if (m.unit.trim() === '%') return `${v}%`;
  return interpolate(words(locale).withUnit, { value: v, unit: own(locale, m.unit) });
}

/** A period by its last day: "February 2027" for a month, "Q1 2027" for a quarter, the date when recorded. `short` writes "Feb 2027". */
export function benefitPeriod(locale: Locale, every: BenefitEveryForWords | undefined, end: string, style: 'long' | 'short' = 'long'): string {
  if (every === 'quarter') {
    const d = new Date(`${end}T00:00:00Z`);
    return interpolate(words(locale).periods.quarter, { q: String(Math.floor(d.getUTCMonth() / 3) + 1), year: String(d.getUTCFullYear()) });
  }
  if (every === 'month') {
    const text = new Intl.DateTimeFormat(intlTag(locale), { month: style === 'short' ? 'short' : 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${end}T00:00:00Z`));
    return locale === 'en' ? text.replace(/\bSept\b/, 'Sep') : text;
  }
  return formatDate(locale, end, style === 'short' ? 'medium' : 'long');
}

/** "since go-live", "since «Training done»", "since 1 February 2027". */
function sinceWords(locale: Locale, start: StartForWords): string {
  const l = words(locale).lines;
  if (start.kind === 'go_live') return l.sinceGoLive;
  if (start.kind === 'milestone') return interpolate(l.sinceMilestone, { milestone: start.name });
  return interpolate(l.sinceDate, { date: longDate(locale, start.date) });
}

/** Before measuring starts: "Measuring starts after go-live." (or after its milestone, or on its date). */
export function notStartedLine(locale: Locale, start: StartForWords | null): string {
  const l = words(locale).lines;
  if (start === null) return l.notStartedNoMeasure;
  if (start.kind === 'go_live') return start.undated ? l.notStartedUndated : l.notStarted;
  if (start.kind === 'milestone') return interpolate(start.undated ? l.notStartedUndatedMilestone : l.notStartedMilestone, { milestone: start.name });
  return interpolate(l.notStartedDate, { date: longDate(locale, start.date) });
}

/** What a benefit's values show, in the words of section 5.4. Nothing is forecast. */
export function benefitStateLine(locale: Locale, reading: ReadingForWords, m: MeasureForWords, start: StartForWords | null, targetDate: string | null = null): string {
  const l = words(locale).lines;
  const d = m.decimals ?? 0;
  const value = (v: string | number) => benefitValue(locale, v, d);
  const target = (t: number | null) => (t === null ? null : targetDate ? interpolate(l.targetBy, { target: value(t), date: longDate(locale, targetDate) }) : interpolate(l.target, { target: value(t) }));
  switch (reading.key) {
    case 'not_started':
      return notStartedLine(locale, start);
    case 'no_value':
      return reading.firstFor
        ? interpolate(l.noValue, { date: longDate(locale, reading.startedOn), period: benefitPeriod(locale, m.every, reading.firstFor) })
        : interpolate(l.noValueRecorded, { date: longDate(locale, reading.startedOn) });
    case 'met':
      return interpolate(l.met, { date: longDate(locale, reading.on), value: benefitValueWithUnit(locale, reading.value, m), target: value(reading.target) });
    case 'too_early':
      return pluralise(locale, l.tooEarly, reading.count, { date: longDate(locale, reading.startedOn) });
    case 'missed':
      return reading.target === null
        ? interpolate(l.missedNoTarget, { date: longDate(locale, reading.targetDate), latest: value(reading.latest.value), period: benefitPeriod(locale, m.every, reading.latest.for) })
        : interpolate(l.missed, { date: longDate(locale, reading.targetDate), latest: benefitValueWithUnit(locale, reading.latest.value, m), target: value(reading.target) });
    case 'short': {
      const latest = value(reading.latest.value);
      let movement: string;
      if (!reading.baseline) movement = interpolate(l.noBaseline, { latest, period: benefitPeriod(locale, m.every, reading.latest.for) });
      else {
        const from = Number(reading.baseline.value);
        const to = Number(reading.latest.value);
        const since = sinceWords(locale, start ?? { kind: 'go_live' });
        if (from === to) {
          const s = start ?? { kind: 'go_live' as const };
          movement = interpolate(l.same, { latest, start: s.kind === 'date' ? longDate(locale, s.date) : s.kind === 'milestone' ? own(locale, s.name) : l.startGoLive });
        } else movement = interpolate(to < from ? l.down : l.up, { baseline: value(reading.baseline.value), latest, since });
      }
      const t = target(reading.target);
      return t ? interpolate(l.shortJoin, { movement, target: t }) : interpolate(l.shortAlone, { movement });
    }
  }
}

/**
 * The Benefits page's sentence once measuring has started: "3 benefits: 1 realised, 1 short of its
 * target, 1 too early to say." Each part only when it has one, in the fixed order of section 5.6.
 */
export function benefitsStatesSentence(locale: Locale, counts: readonly { key: BenefitStateForWords; count: number }[]): string {
  const w = words(locale);
  const total = counts.reduce((n, c) => n + c.count, 0);
  const parts = counts.filter((c) => c.count > 0).map((c) => pluralise(locale, w.states[c.key], c.count));
  return detachWaw(pluralise(locale, w.sentence, total, { states: parts.join(w.separator) }));
}

/** A state as one short word, for a row's tag. */
export const benefitStateWord = (locale: Locale, key: BenefitStateForWords) => words(locale).stateWords[key];

export interface BenefitSentenceInput {
  /** Step 3b's measure words, or the benefit's title when there are none. */
  measure: string;
  baseline: ValueForWords | null;
  latest: ValueForWords | null;
  targetDate: string | null;
  m: MeasureForWords;
  start: StartForWords | null;
}

/**
 * A benefit's own sentence (section 3.2): "Calls to Qamar's clinics asking for lab results, a month:
 * 4,200 before go-live, 2,350 for February 2027; the target is 1,500 by 30 April 2027."
 */
export function benefitSentence(locale: Locale, b: BenefitSentenceInput): string {
  const w = words(locale).benefitSentence;
  const l = words(locale).lines;
  const d = b.m.decimals ?? 0;
  // The measure's words set apart in an Arabic line: kept whole, or in «…» when too long to (setApart).
  const measure = b.measure.trim().replace(/[.。۔]+$/u, '');
  const head = locale === 'ar' ? setApart(measure) : measure;
  const parts: string[] = [];
  if (b.baseline) {
    const value = benefitValue(locale, b.baseline.value, d);
    const s = b.start ?? { kind: 'go_live' as const };
    parts.push(
      s.kind === 'go_live'
        ? interpolate(w.baselineGoLive, { value })
        : s.kind === 'milestone'
          ? interpolate(w.baselineMilestone, { value, milestone: s.name })
          : interpolate(w.baselineDate, { value, date: longDate(locale, s.date) }),
    );
  }
  if (b.latest) parts.push(interpolate(w.latest, { value: benefitValue(locale, b.latest.value, d), period: benefitPeriod(locale, b.m.every, b.latest.for) }));
  const body = parts.length ? parts.join(w.partsJoin) : w.nothing;
  const t = b.m.targetValue;
  const target =
    t === undefined ? null : b.targetDate ? interpolate(l.targetBy, { target: benefitValue(locale, t, d), date: longDate(locale, b.targetDate) }) : interpolate(l.target, { target: benefitValue(locale, t, d) });
  return detachWaw(target ? interpolate(w.full, { measure: head, parts: body, target }) : interpolate(w.noTarget, { measure: head, parts: body }));
}

/** Today's line for a value due: "{benefit}: the value for {period} is due." */
export function benefitDueLine(locale: Locale, title: string, every: BenefitEveryForWords | undefined, period: string): string {
  return interpolate(words(locale).due.line, { benefit: own(locale, title.replace(/[.]+$/, '')), period: benefitPeriod(locale, every, period) });
}

/** The sponsor's caption for a value due: "Record a value · Due since 1 April 2027". */
export function benefitDueCaption(locale: Locale, since: string): string {
  return interpolate(words(locale).due.caption, { date: longDate(locale, since) });
}

/** An archived project's Today with values due: "This project was archived on {date}. 1 benefit value is due." */
export function archivedDueLine(locale: Locale, archivedOn: string, due: number): string {
  return pluralise(locale, words(locale).due.archived, due, { date: longDate(locale, archivedOn) });
}

/**
 * The benefit progress visual's title: the answer for the benefit most worth a look (section 5.6). The
 * one that missed its date; else the one with a value due longest; else how many have met their target.
 */
export function benefitProgressTitle(
  locale: Locale,
  t: { missed: string | null; due: { label: string; every: BenefitEveryForWords | undefined; period: string } | null; met: number; total: number },
): string {
  const p = words(locale).progress;
  if (t.missed) return interpolate(p.titleMissed, { label: t.missed });
  if (t.due) return interpolate(p.titleDue, { label: t.due.label, period: benefitPeriod(locale, t.due.every, t.due.period) });
  // The whole counted with its own noun, «من أصل 3 منافع», so the Arabic keeps its verb beside its object.
  const total = pluralise(locale, p.total, t.total);
  if (t.met === 0) return interpolate(p.titleNoneMet, { total });
  return pluralise(locale, p.titleMet, t.met, { total });
}

/** How measuring starts, as the measure's field reads: "When Go-live is done", "On 1 February 2027". */
export function measureFromWords(locale: Locale, start: StartForWords): string {
  const m = words(locale).measure;
  if (start.kind === 'go_live') return m.fromGoLive;
  if (start.kind === 'milestone') return interpolate(m.fromMilestone, { milestone: start.name });
  return interpolate(m.fromDate, { date: longDate(locale, start.date) });
}
