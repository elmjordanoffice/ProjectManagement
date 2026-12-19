/**
 * The words of the finish forecast's chances, the outside view and a task's actual dates (docs/foresight.md
 * sections 4, 5 and 16), composed from the parts packages/domain works out (`FinishChances`,
 * `ReleaseChances`, `app.outside_view`). The same words for every reader of the forecast: they name no
 * person and no commitment.
 */
import { formatDate, formatNumber, interpolate, intlTag, isolate, pluralise, type Locale } from './format';
import { en } from './messages/en';
import { ar } from './messages/ar';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).foresight;
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const pace = (locale: Locale, value: number) => new Intl.NumberFormat(intlTag(locale), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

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
export function stretchDate(locale: Locale, s: Pick<StretchForWords, 'finish' | 'beyond'>): string {
  const date = longDate(locale, s.finish);
  return s.beyond ? interpolate(words(locale).list.beyond, { date }) : date;
}

/**
 * The chances' line under step 3c's sentence: m of k by the contract date with the slowest date, or why
 * it is too early. Null when step 3c gives no likely date, which then stands alone (section 5.4).
 */
export function chancesLine(locale: Locale, c: ChancesForWords): string | null {
  const w = words(locale).chances;
  if (c.case === 'none') return null;
  if (c.case === 'too_early') {
    const k = pluralise(locale, words(locale).phrases.stretchesShort, c.k);
    return c.historyLate ? interpolate(w.tooEarlySince, { k, date: longDate(locale, c.keptFrom) }) : interpolate(w.tooEarly, { k: locale === 'ar' ? k : formatNumber(locale, c.k) });
  }
  const stretches = pluralise(locale, words(locale).phrases.stretches, c.k);
  const contract = c.contract ? longDate(locale, c.contract) : '';
  const m = formatNumber(locale, c.m ?? 0);
  const fastest = c.fastest ? longDate(locale, c.fastest) : '';
  // Slower than 0.2 at the slowest: the sentence ends on five times the plan, with no date (section 5.2).
  if (c.slowestBeyond) {
    const b = w.beyond;
    if (c.m === null || c.contract === null) return interpolate(b.noContract, { stretches, fastest });
    return interpolate(c.m === 0 ? b.none : b.some, { stretches, contract, m });
  }
  const slowest = longDate(locale, c.slowest!);
  if (c.m === null || c.contract === null) return interpolate(w.noContract, { stretches, fastest: fastest || slowest, slowest });
  if (c.m === 0) return interpolate(w.none, { stretches, contract, slowest });
  if (c.m === c.k) return interpolate(w.all, { stretches, contract, slowest });
  const line = interpolate(w.some, { stretches, m, contract, slowest });
  return c.percent ? `${line} ${interpolate(w.percent[c.percent.bound], { p: formatNumber(locale, c.percent.value) })}` : line;
}

/** "How the chances are worked out", in plain words (section 5.3); null unless there are stretches to speak of. */
export function chancesMethod(
  locale: Locale,
  c: ChancesForWords,
  keyName: string | null,
): { title: string; stretchesTitle: string; stretchesBody: string; replayTitle: string; replayBody: string; limits: string; criticalTitle: string; critical: string } | null {
  if (c.case === 'none' || c.k === 0 || !c.paces || !c.firstStart) return null;
  const m = words(locale).method;
  const key = keyName ? own(locale, keyName) : m.theFinish;
  return {
    title: m.title,
    stretchesTitle: interpolate(m.stretchesTitle, { stretches: capitalise(pluralise(locale, words(locale).phrases.stretches, c.k)) }),
    stretchesBody: interpolate(m.stretchesBody, { date: longDate(locale, c.firstStart), lowest: pace(locale, c.paces.lowest), highest: pace(locale, c.paces.highest), last: pace(locale, c.paces.last) }),
    replayTitle: m.replayTitle,
    replayBody:
      c.contract === null
        ? interpolate(m.replayBodyNoContract, { key })
        : interpolate(m.replayBody, { key, m: formatNumber(locale, c.stretches.filter((s) => !s.beyond && s.finish <= c.contract!).length), k: formatNumber(locale, c.k) }),
    limits: m.limits,
    criticalTitle: m.criticalTitle,
    critical: c.critical && c.allPace !== null ? interpolate(m.critical, { cp: pace(locale, c.critical.value), pace: pace(locale, c.allPace) }) : m.criticalTooLittle,
  };
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Show the {k} stretches" and each stretch's row, newest first, for the list and for screen readers. */
export function stretchRows(locale: Locale, c: ChancesForWords): { show: string; rows: { dates: string; done: string; planned: string; pace: string; date: string; line: string }[] } {
  const w = words(locale).list;
  const days = (n: number) => pluralise(locale, words(locale).phrases.daysOfWork, n);
  return {
    show: interpolate(w.show, { k: formatNumber(locale, c.stretches.length) }),
    rows: c.stretches.map((s) => {
      const from = formatDate(locale, s.from, 'medium');
      const to = formatDate(locale, s.to, 'medium');
      const row = { dates: interpolate(w.dates, { from, to }), done: days(s.doneDays), planned: days(s.plannedDays), pace: pace(locale, s.pace), date: stretchDate(locale, s) };
      return { ...row, line: interpolate(w.row, { from, to, done: row.done, planned: row.planned, pace: row.pace, date: row.date }) };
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
      ? interpolate(c.due ? w.flow : w.flowNoDue, { ...params, stretches: pluralise(locale, words(locale).phrases.stretches, c.k) })
      : interpolate(sprintWords, { ...params, last: pluralise(locale, words(locale).phrases.lastSprints, c.k) });
  return c.nothing > 0 ? `${line} ${pluralise(locale, w.nothing, c.nothing)}` : line;
}

/** The outside view as `app.outside_view` returns it: counts and a range, never a project. */
export interface OutsideView {
  approach: 'step_by_step' | 'sprints' | 'mixed' | 'flow';
  n: number;
  late?: number;
  min?: number | null;
  max?: number | null;
}

/** The outside view's line (section 5.6), for the managers. */
export function outsideLine(locale: Locale, o: OutsideView): string {
  const w = words(locale).outside;
  if (o.n < 3 || o.late === undefined) return interpolate(w.tooFew, { n: formatNumber(locale, o.n) });
  const projects = pluralise(locale, words(locale).phrases.projects, o.n, { approach: words(locale).approach[o.approach] });
  if (o.late === 0) return interpolate(w.noneLate, { projects });
  const late = formatNumber(locale, o.late);
  if (o.min === o.max) return interpolate(w.lineOne, { projects, late, days: pluralise(locale, words(locale).phrases.workingDays, o.min ?? 0) });
  return interpolate(w.line, { projects, late, min: formatNumber(locale, o.min ?? 0), max: formatNumber(locale, o.max ?? 0) });
}

/** A task's actual dates on its sheet (section 4): started and finished, or why the Schedule's dates stand. */
export function actualLines(locale: Locale, t: { actualStartOn: string | null; actualFinishOn: string | null; percentComplete: number; keptFrom: string }): string[] {
  const w = words(locale).actual;
  if (t.percentComplete > 0 && t.actualStartOn === null) return [interpolate(w.keptFrom, { date: longDate(locale, t.keptFrom) })];
  if (t.actualStartOn === null) return [w.notStarted];
  const lines = [interpolate(w.started, { date: longDate(locale, t.actualStartOn) })];
  if (t.actualFinishOn) lines.push(interpolate(w.finished, { date: longDate(locale, t.actualFinishOn) }));
  return lines;
}
