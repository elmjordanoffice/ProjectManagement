/**
 * The words of the finish forecast's chances, the outside view and a task's actual dates (docs/foresight.md
 * sections 4, 5 and 16), composed from the parts packages/domain works out (`FinishChances`,
 * `ReleaseChances`, `app.outside_view`). The same words for every reader of the forecast: they name no
 * person and no commitment.
 */
import { dayOffText, type OffDay } from './dayOff';
import { formatDate, formatNumber, interpolate, intlTag, isolate, pluralise, type Locale } from './format';
import { en } from './messages/en';
import { ar } from './messages/ar';
import type { ForecastReader } from './reportingWords';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).foresight;
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
/** A pace said in plain words, as the days of work done in every 100 owed or planned: 0.34 is "34". */
const per100 = (locale: Locale, value: number) => formatNumber(locale, Math.round(value * 100));
const daysDone = (locale: Locale, value: number) => new Intl.NumberFormat(intlTag(locale), { maximumFractionDigits: 2 }).format(value);

/** A stretch as its words read it. */
export interface StretchForWords {
  from: string;
  to: string;
  doneDays: number;
  plannedDays: number;
  pace: number;
  finish: string;
  beyond: boolean;
}

/** The chances as their words read them (packages/domain `FinishChances`). */
export interface ChancesForWords {
  case: 'chances' | 'too_early' | 'none';
  k: number;
  m: number | null;
  contract: string | null;
  /** The contract's own day, where that is a day off and `contract` the working day before it. */
  off?: OffDay | null;
  fastest: string | null;
  slowest: string | null;
  slowestBeyond: boolean;
  percent: { value: number; bound: 'about' | 'fewer_than' | 'more_than' } | null;
  firstStart: string | null;
  keptFrom: string;
  historyLate: boolean;
  stretches: readonly StretchForWords[];
  paces: { lowest: number; highest: number; last: number } | null;
  critical: { value: number } | null;
  allPace: number | null;
}

/** A stretch's date: the date, or "Beyond {date}" past five times the plan. */
function stretchDate(locale: Locale, s: Pick<StretchForWords, 'finish' | 'beyond'>): string {
  const date = longDate(locale, s.finish);
  return s.beyond ? interpolate(words(locale).list.beyond, { date }) : date;
}

/**
 * What the chances come to: how many make the contract date and when the slowest ends, then what each of them is, for
 * whoever draws them as marks of one count. While it is too early, why that is. Null when step 3c gives no likely date,
 * which then stands alone (section 5.4).
 */
export function chancesSaid(locale: Locale, c: ChancesForWords, { dates = 'long' }: { dates?: 'long' | 'short' } = {}): { said: string; each: string | null } | null {
  const w = words(locale).chances;
  // The forecast card gives its dates in full; a screen that writes every other date short, as What if
  // does ("7 Oct 2027"), asks for them short, each held on one line, so the screen keeps one form of date.
  const longDate = (l: Locale, date: string) => (dates === 'short' ? formatDate(l, date, 'medium').replace(/ /g, '\u00a0') : formatDate(l, date, 'long'));
  if (c.case === 'none') return null;
  if (c.case === 'too_early') {
    const k = pluralise(locale, words(locale).phrases.stretchesShort, c.k);
    return { said: c.historyLate ? interpolate(w.tooEarlySince, { k, date: longDate(locale, c.keptFrom) }) : interpolate(w.tooEarly, { k: locale === 'ar' ? k : formatNumber(locale, c.k) }), each: null };
  }
  const k = formatNumber(locale, c.k);
  // Slower than 0.2 at the slowest: five times the plan, with no date (section 5.2).
  const slowest = c.slowestBeyond ? w.slowestBeyond : interpolate(w.slowest, { slowest: longDate(locale, c.slowest!) });
  const contract = c.off ? dayOffText(locale, c.off, { day: (on) => longDate(locale, on), near: (on) => formatDate(locale, on, dates === 'short' ? 'short' : 'dayMonth') }) : c.contract ? longDate(locale, c.contract) : '';
  const share = c.percent ? interpolate(w.percent[c.percent.bound], { p: formatNumber(locale, c.percent.value) }) : '';
  const first =
    c.m === null || c.contract === null
      ? c.fastest
        ? interpolate(w.fastest, { fastest: longDate(locale, c.fastest) })
        : null
      : c.m === 0
        ? interpolate(w.none, { k, contract })
        : c.m === c.k
          ? interpolate(w.all, { k, contract })
          : pluralise(locale, w.some, c.m, { k, contract, share });
  return { said: [first, slowest].filter(Boolean).join(' '), each: interpolate(w.each, { k }) };
}

/** The same in one line, where nothing is drawn. */
export function chancesLine(locale: Locale, c: ChancesForWords, dates?: { dates?: 'long' | 'short' }): string | null {
  const line = chancesSaid(locale, c, dates);
  return line && [line.said, line.each].filter(Boolean).join(' ');
}

/**
 * "How the chances are worked out", in plain words (section 5.3); null unless there are stretches to
 * speak of. While it is too early (section 5.4) it says how many stretches there are and how many are
 * needed, and no date or count by the contract date: that is what the gate holds back. A pace is said
 * as the days of work done in every 100 owed, never as a bare decimal. Only the managers' copy says that
 * the owners' check-ins are left out: the sponsor is given none, so theirs does not speak of them.
 */
export function chancesMethod(
  locale: Locale,
  c: ChancesForWords,
  keyName: string | null,
  reader: ForecastReader,
): { title: string; stretchesTitle: string; stretchesBody: string; replayTitle: string; replayBody: string; limits: string; criticalTitle: string; critical: string } | null {
  if (c.case === 'none' || c.k === 0 || !c.paces || !c.firstStart) return null;
  const m = words(locale).method;
  const key = keyName ? own(locale, keyName) : m.theFinish;
  const k = formatNumber(locale, c.k);
  const byContract = c.contract === null ? 0 : c.stretches.filter((s) => !s.beyond && s.finish <= c.contract!).length;
  const replayBody =
    c.case === 'too_early'
      ? interpolate(m.replayBodyTooEarly, { key, k })
      : c.contract === null
        ? interpolate(m.replayBodyNoContract, { key })
        : byContract === 0
          ? interpolate(m.replayBodyNone, { key, k })
          : byContract === c.k
            ? interpolate(m.replayBodyAll, { key, k })
            : interpolate(m.replayBody, { key, m: formatNumber(locale, byContract), k });
  return {
    title: m.title,
    stretchesTitle: interpolate(m.stretchesTitle, { stretches: capitalise(pluralise(locale, words(locale).phrases.stretches, c.k)) }),
    stretchesBody: interpolate(m.stretchesBody, { date: longDate(locale, c.firstStart), lowest: per100(locale, c.paces.lowest), highest: per100(locale, c.paces.highest), last: per100(locale, c.paces.last) }),
    replayTitle: m.replayTitle,
    replayBody,
    limits: reader === 'manager' ? `${m.checkIns} ${m.limits}` : m.limits,
    criticalTitle: m.criticalTitle,
    critical: c.critical && c.allPace !== null ? interpolate(m.critical, { cp: per100(locale, c.critical.value), pace: per100(locale, c.allPace) }) : m.criticalTooLittle,
  };
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * "Show the {k} stretches" and each stretch's row, newest first, for the list and for screen readers:
 * its dates, the work done of the work owed in plain words, and the date it gives. While it is too early
 * a stretch gives no date (section 5.4). Dates read in full, as the chances' sentence gives them.
 */
export function stretchRows(locale: Locale, c: ChancesForWords): { show: string; rows: { dates: string; share: string; date: string | null; line: string }[] } {
  const w = words(locale).list;
  const dated = c.case === 'chances';
  return {
    show: interpolate(w.show, { k: formatNumber(locale, c.stretches.length) }),
    rows: c.stretches.map((s) => {
      const from = longDate(locale, s.from);
      const to = longDate(locale, s.to);
      const share = interpolate(w.share, { done: daysDone(locale, s.doneDays), planned: pluralise(locale, words(locale).phrases.daysOwed, s.plannedDays), per100: per100(locale, s.pace) });
      const date = dated ? stretchDate(locale, s) : null;
      return { dates: interpolate(w.dates, { from, to }), share, date, line: date ? interpolate(w.row, { from, to, share, date }) : interpolate(w.rowTooEarly, { from, to, share }) };
    }),
  };
}

/** A release's chances as their words read them (packages/domain `ReleaseChances`). */
export interface ReleaseChancesForWords {
  case: 'chances' | 'too_early' | 'delivered';
  cadence: 'sprints' | 'flow';
  k: number;
  m: number | null;
  due: string | null;
  slowest: string | null;
  /** The slowest sprint finished less than a fifth of their average: said as more than five times as many sprints, with no date. */
  slowestBeyond?: boolean;
  nothing: number;
}

/** A release's chances: five closed sprints, or eight flow stretches holding a finished item, or why it is too early (section 5.5). Null once delivered. */
export function releaseChancesLine(locale: Locale, c: ReleaseChancesForWords, release: string): string | null {
  const w = words(locale).releases;
  if (c.case === 'delivered') return null;
  if (c.case === 'too_early') {
    if (c.cadence === 'flow') return interpolate(w.tooEarlyFlow, { k: locale === 'ar' ? pluralise(locale, words(locale).phrases.stretchesShort, c.k) : formatNumber(locale, c.k) });
    return c.k === 0 ? w.tooEarlySprintsNone : interpolate(w.tooEarlySprints, { closed: pluralise(locale, words(locale).phrases.sprintsClosed, c.k) });
  }
  const slowest = c.slowest ? longDate(locale, c.slowest) : '';
  const name = own(locale, release);
  const params = { release: name, slowest, m: formatNumber(locale, c.m ?? 0), due: c.due ? longDate(locale, c.due) : '' };
  const sprintWords = c.slowestBeyond ? (c.due ? w.sprintsBeyond : w.sprintsNoDueBeyond) : c.due ? w.sprints : w.sprintsNoDue;
  const line =
    c.cadence === 'flow'
      ? interpolate(c.due ? w.flow : w.flowNoDue, { ...params, k: formatNumber(locale, c.k) })
      : interpolate(sprintWords, { ...params, last: pluralise(locale, words(locale).phrases.lastSprints, c.k) });
  return c.nothing > 0 ? `${line} ${pluralise(locale, w.nothing, c.nothing)}` : line;
}

/** The same chances in short, for a page that draws them: the count and the slowest, and what is assumed, which is one for every release of a project. */
export interface ReleaseChancesSaid {
  /** "3 of 5 make 29 April. Slowest: 6 May." Null while it is too early, when `basis` says what is missing. */
  count: string | null;
  basis: string;
}

/** A release's chances in short. `day` writes a date as the page around it does, and `dueDay` is the day it is due, where the page says more than that date. Null once delivered. */
export function releaseChancesSaid(locale: Locale, c: ReleaseChancesForWords, day: (date: string) => string, dueDay?: string): ReleaseChancesSaid | null {
  const w = words(locale).releases;
  if (c.case === 'delivered') return null;
  if (c.case === 'too_early') return { count: null, basis: releaseChancesLine(locale, c, '')! };
  const k = formatNumber(locale, c.k);
  const due = c.due ? (dueDay ?? day(c.due)) : '';
  return {
    count: [
      !c.due || c.m === null ? null : c.m === 0 ? interpolate(w.countNone, { k, due }) : pluralise(locale, w.count, c.m, { k, due }),
      c.slowestBeyond ? w.slowestBeyond : c.slowest ? interpolate(w.slowest, { date: day(c.slowest) }) : null,
      c.nothing > 0 ? pluralise(locale, w.nothing, c.nothing) : null,
    ]
      .filter((part) => part !== null)
      .join(' '),
    basis: c.cadence === 'flow' ? interpolate(w.ifFlow, { k }) : interpolate(w.ifSprints, { last: pluralise(locale, words(locale).phrases.lastSprints, c.k) }),
  };
}

/** The outside view as `app.outside_view` returns it: counts and a range, never a project. The project it is read on is not counted. */
export interface OutsideView {
  approach: 'step_by_step' | 'sprints' | 'mixed' | 'flow';
  n: number;
  late?: number;
  min?: number | null;
  max?: number | null;
}

/**
 * The outside view's card (section 5.6): its title states the answer (docs/design-system.md section
 * 14.5), and with too few projects its sentence says how many are needed and how many there are, of
 * those run the same way: only they are compared.
 */
export function outsideCard(locale: Locale, o: OutsideView): { title: string; body: string | null; basis: string } {
  const w = words(locale).outside;
  const approach = words(locale).approachRun[o.approach];
  if (o.n < 3 || o.late === undefined) return { title: w.tooFewTitle, body: o.n === 0 ? interpolate(w.tooFewNone, { approach }) : pluralise(locale, w.tooFewBody, o.n, { approach }), basis: w.basis };
  return { title: outsideLine(locale, o), body: null, basis: w.basis };
}

/** The outside view's line (section 5.6), for the managers. */
export function outsideLine(locale: Locale, o: OutsideView): string {
  const w = words(locale).outside;
  if (o.n < 3 || o.late === undefined) {
    const few = outsideCard(locale, o);
    return `${few.title}: ${few.body}`;
  }
  const projects = pluralise(locale, words(locale).phrases.projects, o.n, { approach: words(locale).approach[o.approach] });
  if (o.late === 0) return interpolate(w.noneLate, { projects });
  const late = formatNumber(locale, o.late);
  // How late a project was is counted in calendar days, as lateness is everywhere (migration 0118).
  const days = pluralise(locale, words(locale).phrases.days, o.max ?? 0);
  if (o.min === o.max) return interpolate(w.lineOne, { projects, late, days });
  return interpolate(w.line, { projects, late, min: formatNumber(locale, o.min ?? 0), days });
}
