/**
 * The sentences of Benefits, of one benefit and of importing their values (docs/ui/pages/roles.md sections 13 and 14), from
 * what code read and worked out. What a benefit's values show, in full, stays in benefitWords.ts, the same in the reports.
 */
import { benefitPeriod, benefitStateWord, benefitValue, benefitValueWithUnit, notStartedLine, type BenefitEveryForWords, type BenefitStateForWords, type MeasureForWords, type StartForWords } from './benefitWords';
import { secondCount } from './counts';
import type { OffDay } from './dayOff';
import { interpolate, intlTag, pluralise, type Locale } from './format';
import { headlines, type HeadlineAt, type HeadlineSaid } from './headlines';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { isolateName, joinList } from './names';
import { slipDay, slipDue, type SlipReader } from './slipWords';

export const benefitPageWords = (locale: Locale): typeof en.benefitPage => (locale === 'ar' ? ar : en).benefitPage;

type Measure = MeasureForWords;
type Every = BenefitEveryForWords | undefined;

const EACH: Record<'month' | 'quarter', RegExp> = {
  month: /[\s,،]*(?:(?:(?:a|an|per|each|every)\s+|\/\s*)month|monthly|شهريًا|شهريا|كل شهر|في الشهر)$/iu,
  quarter: /[\s,،]*(?:(?:(?:a|an|per|each|every)\s+|\/\s*)quarter|quarterly|كل ربع سنة|كل ربع|في الربع|ربع سنويًا)$/iu,
};

/** What a figure counts, without the period that stands beside it: "calls a month", measured each month, is "calls" in February. */
export function unitAlone(unit: string | undefined, every: Every): string {
  const text = unit?.trim() ?? '';
  return every === 'month' || every === 'quarter' ? text.replace(EACH[every], '') || text : text;
}

/** A figure on these pages: a whole one says no decimals, "4", and the others all that are kept, "2.50". */
export const benefitPlain = (locale: Locale, value: string | number, m: Pick<Measure, 'decimals'>): string => benefitValue(locale, value, decimalsOf(value, m));
const decimalsOf = (value: string | number, { decimals }: Pick<Measure, 'decimals'>) => (Number.isInteger(Number(value)) ? 0 : decimals);

/** "2,350 calls", "45%", "1.8 days". */
export function benefitAmount(locale: Locale, value: string | number, m: Measure): string {
  const decimals = decimalsOf(value, m);
  return benefitValueWithUnit(locale, value, { unit: unitAlone(m.unit, m.every), ...(decimals === undefined ? {} : { decimals }) });
}

/** A figure alone: "850", "12.5%". Arabic keeps the sign on its own side of the figure. */
const figureOf = (locale: Locale, value: string | number, m: Measure): string => (m.unit?.trim() === '%' ? isolateSign(locale, `${benefitPlain(locale, value, m)}%`) : benefitPlain(locale, value, m));
const isolateSign = (locale: Locale, text: string) => (locale === 'ar' ? `\u2068${text}\u2069` : text);

const inThisYear = (on: string, today: string) => on.slice(0, 4) === today.slice(0, 4);

/** The period a value is for: "February", "February 2026", "Q1 2027", "12 November". */
export function benefitWhen({ locale, today }: SlipReader, every: Every, on: string): string {
  if (every === 'quarter') return benefitPeriod(locale, every, on);
  if (every !== 'month') return slipDay({ locale, today }, on);
  return inThisYear(on, today) ? new Intl.DateTimeFormat(intlTag(locale), { month: 'long', timeZone: 'UTC' }).format(new Date(`${on}T00:00:00Z`)) : benefitPeriod(locale, every, on);
}

/** "in February", "on 12 November". */
export function benefitIn(at: SlipReader, every: Every, on: string): string {
  const w = benefitPageWords(at.locale).figure;
  return interpolate(every === 'month' || every === 'quarter' ? w.in : w.on, { figure: '', period: benefitWhen(at, every, on) }).trim();
}

/** A figure and its period: "2,350 calls in February", "4.0 days on 12 November". The figure stands apart for a page that sets it larger. */
export function benefitFigure(at: SlipReader, value: { for: string; value: string }, m: Measure): { figure: string; rest: string; said: string } {
  const { locale } = at;
  const w = benefitPageWords(locale).figure;
  const form = m.every === 'month' || m.every === 'quarter' ? w.in : w.on;
  const period = benefitWhen(at, m.every, value.for);
  const alone = unitAlone(m.unit, m.every);
  const unit = alone === '%' ? '' : isolateName(locale, alone);
  return {
    figure: figureOf(locale, value.value, m),
    rest: interpolate(form, { figure: unit, period }).trim(),
    said: interpolate(form, { figure: benefitAmount(locale, value.value, m), period }),
  };
}

/** "4,200 before", in Arabic before what: go-live, or the day measuring started. */
export const benefitBefore = (locale: Locale, value: string, m: Measure, start: StartForWords | null): string => {
  const w = benefitPageWords(locale).figure;
  return interpolate(start?.kind === 'date' || start?.kind === 'milestone' ? w.before : w.beforeLive, { value: benefitPlain(locale, value, m) });
};

/** A target and when: "1,500", "by 30 April"; the day it was met, or the day that came without it. */
export function benefitGoal(at: SlipReader, of: { target: number; targetDate: string | null; metOn: string | null; closed: boolean; /** Nothing says yet whether it was reached. */ awaited?: boolean }, m: Measure): { figure: string; when: string | null; late: boolean } {
  const { locale, today } = at;
  const w = benefitPageWords(locale).figure;
  const each = m.every === 'month' || m.every === 'quarter' ? w.each[m.every] : null;
  const figure = figureOf(locale, of.target, m);
  if (of.metOn) return { figure, when: interpolate(w.met, { date: slipDay(at, of.metOn) }), late: false };
  if (!of.targetDate) return { figure, when: unitAlone(m.unit, m.every) === (m.unit ?? '').trim() ? null : each, late: false };
  const past = of.targetDate < today && !of.closed;
  return { figure, when: interpolate(past ? w.was : w.by, { date: slipDay(at, of.targetDate) }), late: past && !of.awaited };
}

/** A benefit's name where a page says it. What a person typed as a sentence keeps its full stop on the record alone. */
export const benefitName = (title: string): string => title.trim().replace(/[.。۔]+$/u, '') || title;

/** What stands in place of a bar that has no figure yet: what it waits for. */
export function benefitNothing(at: SlipReader, of: { state: BenefitStateForWords; ready: boolean; start: StartForWords | null; startedOn: string | null; firstFor: string | null; target: string | null }, every: Every): string {
  const { nothing, page } = benefitPageWords(at.locale);
  if (of.state === 'not_started') {
    if (!of.ready) return of.target ? interpolate(nothing.asWritten, { target: isolateName(at.locale, benefitName(of.target)) }) : nothing.waits;
    return of.start && 'undated' in of.start && of.start.undated ? nothing.undated : notStartedLine(at.locale, of.start);
  }
  if (of.state !== 'no_value' || !of.startedOn) return nothing.waits;
  const date = slipDay(at, of.startedOn);
  return of.firstFor ? interpolate(page.waits, { date, period: benefitWhen(at, every, of.firstFor) }) : interpolate(page.waitsAny, { date });
}

/** How a benefit stands, in a few words beside its stone. */
export function benefitStands(locale: Locale, of: { state: BenefitStateForWords; values: number; needed: number; ready: boolean; /** Part of how it is measured is set, and how often isn't. */ begun?: boolean; aimed: boolean; /** The month or the quarter whose value is waited for. */ awaits?: string | null }): string {
  const w = benefitPageWords(locale).stands;
  if (of.state === 'not_started' && !of.ready) return of.begun ? w.often : w.unset;
  if (of.state === 'too_early') return pluralise(locale, w.early, of.values, { of: locale === 'ar' ? secondCount(locale, of.needed, 'feminine') : String(of.needed) });
  if (of.state === 'awaited' && of.awaits) return interpolate(w.awaited, { period: of.awaits });
  if (of.state === 'short' && !of.aimed) return w.noTarget;
  return benefitStateWord(locale, of.state);
}

/** The page's large thing: the first that is true, the one that asks for a look before the ones that don't. */
export function benefitsHeadline(at: HeadlineAt, counts: Partial<Record<BenefitStateForWords, number>>, untold: { noTarget: number; notByLive: number }): HeadlineSaid {
  const { benefits } = headlines;
  const n = (key: BenefitStateForWords) => counts[key] ?? 0;
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  if (total === 0) return benefits.none(at);
  if (n('missed')) return benefits.missed(at, { n: n('missed') });
  if (n('awaited')) return benefits.awaited(at, { n: n('awaited') });
  if (n('short') > untold.noTarget) return benefits.short(at, { n: n('short') - untold.noTarget });
  if (n('met') + n('realised')) return n('not_realised') ? benefits.notRealised(at, { n: n('not_realised') }) : benefits.met(at, { n: n('met') + n('realised') });
  if (n('not_realised')) return benefits.notRealised(at, { n: n('not_realised') });
  if (n('too_early') || n('short')) return benefits.few(at);
  if (n('no_value')) return benefits.empty(at);
  if (n('not_started')) return untold.notByLive ? benefits.waits(at) : benefits.early(at);
  return benefits.stopped(at);
}

/** The day go-live is to come, and whose day it is: the contract's, or the plan's where the contract gives none. */
export interface LiveBy {
  on: string;
  from: 'contract' | 'plan';
  /** The contract's own day, where that is a day off and `on` the working day before it. */
  off?: OffDay;
}

/** The head of Benefits in one sentence. Before go-live it gives the day that is due or planned, while that is to come. */
export function benefitsHead(at: HeadlineAt, counts: Partial<Record<BenefitStateForWords, number>>, untold: { noTarget: number; notByLive: number }, liveBy: LiveBy | null): string {
  const waits = Object.entries(counts).every(([state, n]) => state === 'not_started' || !n) && !!counts.not_started && !untold.notByLive;
  return waits && liveBy ? interpolate(benefitPageWords(at.locale).liveBy[liveBy.from], { date: slipDue(at, liveBy) }) : benefitsHeadline(at, counts, untold).lines.join(' ');
}

/** Where one benefit stands, for its page's large thing. A figure still to go is null where there is none. */
export type BenefitStanding =
  | { is: 'realised' | 'stopped' | 'met' | 'starts'; on: string }
  | { is: 'notRealised'; still: number | null }
  | { is: 'missed'; still: number | null; by: string }
  | { is: 'awaited'; still: number | null; for: string }
  | { is: 'short'; still: number; by: string | null }
  | { is: 'early'; more: 1 | 2 | 3 }
  | { is: 'live'; /** The day go-live is due or planned, while that is to come. */ by: LiveBy | null }
  | { is: 'noTarget' | 'empty' | 'after' | 'undated' | 'unset' | 'often' };

export function benefitHeadline(at: HeadlineAt, of: BenefitStanding, m: Measure): HeadlineSaid {
  const { benefit } = headlines;
  const left = (value: number) => figureOf(at.locale, value, m);
  switch (of.is) {
    case 'realised':
    case 'stopped':
    case 'met':
    case 'starts':
      return benefit[of.is](at, { on: of.on });
    case 'notRealised':
      return of.still === null ? benefit.unrealised(at) : benefit.no(at, { left: left(of.still) });
    case 'missed':
      return of.still === null ? benefit.passed(at) : benefit.missed(at, { left: left(of.still), by: of.by });
    case 'awaited':
      return of.still === null ? benefit.passed(at) : benefit.awaited(at, { left: left(of.still), when: benefitIn(at, m.every, of.for) });
    case 'short':
      return of.by === null ? benefit.open(at, { left: left(of.still) }) : benefit.short(at, { left: left(of.still), by: of.by });
    case 'early':
      return benefit.early(at, { n: of.more });
    default:
      return benefit[of.is](at);
  }
}

/** The same in one sentence, beside its name. */
export function benefitHead(at: HeadlineAt, of: BenefitStanding, m: Measure): string {
  return of.is === 'live' && of.by ? interpolate(benefitPageWords(at.locale).page.liveBy[of.by.from], { date: slipDue(at, of.by) }) : benefitHeadline(at, of, m).lines.join(' ');
}

/** A period's place in the drawing. */
export interface BenefitPlace {
  kind: 'before' | 'value' | 'empty' | 'due' | 'next' | 'target' | 'gap' | 'earlier';
  for: string;
  count?: number;
  from?: string;
}

/**
 * A place's name under its bar: "Sep", with its year where the drawing says one. The value from before says so, on a
 * second line where it has to be narrow. Places that stand for several are said by their note alone.
 */
export function benefitPlaceName(at: SlipReader, places: readonly BenefitPlace[], i: number, every: Every, split = false): string {
  const { locale, today } = at;
  const place = places[i]!;
  if (place.kind === 'gap' || place.kind === 'earlier') return '';
  const name = periodName(locale, every, place.for, today, needsYear(places, i, every));
  if (place.kind !== 'before') return name;
  const [head = '', tail = ''] = benefitPageWords(locale).drawing.before.split('{period}');
  return split ? `${name}\n${(head + tail).replace(/^[\s,،]+/u, '')}` : `${head}${name}${tail}`;
}

/** The first place, and the first of each year after it, once the drawing covers more than one year's worth of names. */
function needsYear(places: readonly BenefitPlace[], i: number, every: Every): boolean {
  if (every !== 'month') return false;
  const named = places.filter(({ kind }) => kind !== 'gap' && kind !== 'earlier');
  const [first, last] = [named[0]!.for, named.at(-1)!.for];
  const months = (Number(last.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(last.slice(5, 7)) - Number(first.slice(5, 7));
  if (months < 12) return false;
  const at = named.indexOf(places[i]!);
  return at === 0 || named[at - 1]!.for.slice(0, 4) !== named[at]!.for.slice(0, 4);
}

function periodName(locale: Locale, every: Every, on: string, today: string, year: boolean): string {
  if (every === 'quarter') return benefitPeriod(locale, every, on);
  if (every !== 'month') return slipDay({ locale, today }, on, true);
  if (year) return benefitPeriod(locale, every, on, 'short');
  const name = new Intl.DateTimeFormat(intlTag(locale), { month: 'short', timeZone: 'UTC' }).format(new Date(`${on}T00:00:00Z`));
  return locale === 'en' ? name.replace(/^Sept$/, 'Sep') : name;
}

/** What stands where a place has no bar; null where nothing needs saying. */
export function benefitPlaceNote(at: SlipReader, place: BenefitPlace, every: Every): string | null {
  const w = benefitPageWords(at.locale).drawing;
  if (place.kind === 'due') return w.missing;
  if (place.kind === 'next') return interpolate(w.next, { date: slipDay(at, place.from!) });
  if (place.kind === 'gap') return pluralise(at.locale, w.gap[every === 'quarter' ? 'quarter' : 'month'], place.count!);
  return place.kind === 'earlier' ? pluralise(at.locale, w.earlier, place.count!) : null;
}

/** What the drawing marks between two periods: "Live 3 November", or the day measuring started. */
export const benefitStarted = (at: SlipReader, startedOn: string, start: StartForWords | null): string => {
  const w = benefitPageWords(at.locale).drawing;
  return start?.kind === 'go_live' && start.on ? interpolate(w.live, { date: slipDay(at, start.on) }) : interpolate(w.from, { date: slipDay(at, startedOn) });
};

/** A benefit's drawing in one sentence: each value with its period, then the target. */
export function benefitValuesSaid(at: SlipReader, places: readonly (BenefitPlace & { value?: string })[], of: { target: number | null; targetDate: string | null }, m: Measure): string {
  const { locale } = at;
  const w = benefitPageWords(locale).drawing;
  const said = places.flatMap((place) => {
    if (place.value === undefined) return [];
    const period = place.kind === 'before' ? interpolate(w.before, { period: benefitWhen(at, m.every, place.for) }) : benefitWhen(at, m.every, place.for);
    return [interpolate(w.said, { period, value: benefitAmount(locale, place.value, m) })];
  });
  if (of.target !== null) said.push(interpolate(of.targetDate ? w.saidTargetBy : w.saidTarget, { value: benefitAmount(locale, of.target, m), date: of.targetDate ? slipDay(at, of.targetDate) : '' }));
  return said.join(locale === 'ar' ? '؛ ' : '; ');
}

/** Where a value came from, as somebody wrote it, or the file it was read from. */
export function benefitCame(at: SlipReader, of: { on: string; imported: boolean; from: string | null }): string {
  const w = benefitPageWords(at.locale).history;
  const [plain, withSource] = of.imported ? [w.imported, w.importedFrom] : [w.recorded, w.recordedFrom];
  return interpolate(of.from ? withSource : plain, { date: slipDay(at, of.on), from: isolateName(at.locale, of.from ?? '') });
}

/** How often, and since when: "Each month since go-live". */
export function benefitOften(at: SlipReader, every: Every, start: StartForWords | null, startedOn: string | null): string | null {
  const w = benefitPageWords(at.locale).measure.often;
  if (every === undefined) return null;
  if (!start) return w[every];
  const from =
    start.kind === 'go_live' ? (startedOn ? w.live : w.afterLive)
    : start.kind === 'milestone' ? (startedOn ? interpolate(w.since, { date: slipDay(at, startedOn) }) : interpolate(w.after, { milestone: isolateName(at.locale, start.name) }))
    : interpolate(startedOn ? w.since : w.start, { date: slipDay(at, start.date) });
  return `${w[every]}${every === 'recorded' ? (at.locale === 'ar' ? '، ' : ', ') : ' '}${from}`;
}

/** When measuring starts, where how often isn't said yet: "When go-live is done", "1 May". */
export function benefitStarts(at: SlipReader, start: StartForWords): string {
  const w = benefitPageWords(at.locale).measure.form;
  return start.kind === 'go_live' ? w.onLive : start.kind === 'milestone' ? interpolate(w.on, { milestone: isolateName(at.locale, start.name) }) : slipDay(at, start.date);
}

/** In the order the page has them. */
const PARTS = ['unit', 'better', 'valuesFrom', 'measureFrom', 'targetValue'] as const;

/** What is set of how a benefit is measured while how often is asked for: "Set so far: what is counted and the target."; null where nothing worth a name is. */
export function benefitSoFar(locale: Locale, measure: Partial<Record<(typeof PARTS)[number], unknown>>): string | null {
  const w = benefitPageWords(locale).measure;
  const what = joinList(locale, PARTS.filter((part) => measure[part] !== undefined).map((part) => w.parts[part]));
  return what ? interpolate(w.soFar, { what }) : null;
}

/** "3 benefits", where their names don't fit. */
export function benefitCount(locale: Locale, n: number): string {
  return pluralise(locale, benefitPageWords(locale).next.several, n);
}
