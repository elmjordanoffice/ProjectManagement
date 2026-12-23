/**
 * The words of continuous flow and of converting between approaches (docs/delivery-and-agile.md
 * sections 14, 15 and 17), composed from what packages/domain computed; nothing here computes a figure.
 * A count that can be nought has a sentence of its own. Names written in English keep their own
 * direction in an Arabic line, and no line guesses anyone's gender.
 */
import { amountPhrase, countPhrase, releaseNameOf, type ApproachWord, type ReleaseForWords } from './agileWords';
import { formatDate, formatDateSpan, formatNumber, FSI, interpolate, isolate, PDI, pluralise, type Locale, type Plural } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const all = (locale: Locale) => (locale === 'ar' ? ar : en);
const words = (locale: Locale) => all(locale).flow;
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');
/** A date kept on one line, where a line of parts may wrap between them but never inside one. */
const wholeDate = (locale: Locale, date: string) => longDate(locale, date).replace(/ /g, '\u00A0');
const number = (locale: Locale, n: number) => formatNumber(locale, n);

/** A count, with the message's own sentence when it is nought (Intl's English rules never pick `zero`). */
export function countOrNone(locale: Locale, message: Plural, n: number, params: Record<string, string | number> = {}): string {
  if (n === 0 && message.zero) return interpolate(message.zero, params);
  return pluralise(locale, message, n, params);
}

/** A counted phrase of continuous flow and converting: rows, milestones, working days or weeks after a preposition, items as an object. */
export function flowPhrase(locale: Locale, kind: keyof ReturnType<typeof words>['phrases'], n: number): string {
  return pluralise(locale, words(locale).phrases[kind], n);
}

// ---------------------------------------------------------------------------------------------
// Run → Flow
// ---------------------------------------------------------------------------------------------

/** The Board view's sentence: what is in progress, then what was done in the last two weeks. */
export function flowBoardSentence(locale: Locale, f: { inProgress: number; doneRecently: number }): string {
  const b = words(locale).board;
  const first = f.inProgress === 0 ? b.nothingInProgress : pluralise(locale, b.inProgress, f.inProgress);
  return `${first} ${countOrNone(locale, b.doneRecently, f.doneRecently)}`;
}

/** Flow over time's title (section 14.2): the column that grew most in two weeks, or none, or what is missing to draw it. */
export function flowOverTimeTitle(locale: Locale, f: { drawn: boolean; growth: { column: string; from: number; to: number } | null }): string {
  const w = words(locale).overTime;
  if (!f.drawn) return w.tooLittle;
  if (!f.growth) return w.none;
  return interpolate(w.grown, {
    column: own(locale, f.growth.column),
    a: number(locale, f.growth.from),
    bItems: countPhrase(locale, 'items', f.growth.to, 'of'),
  });
}

/** Under the title while flow over time is not drawn: how many working days hold a move so far. */
export function flowOverTimeSoFar(locale: Locale, moveDays: number): string {
  return countOrNone(locale, words(locale).overTime.soFar, moveDays);
}

/** "In review 4", beside each column's part of the last bar. */
export function flowPart(locale: Locale, column: string, count: number): string {
  return interpolate(words(locale).overTime.part, { column: own(locale, column), count: number(locale, count) });
}

/** "Show as a list" for flow over time: each working day, last first, with each column's count. */
export function flowOverTimeRows(locale: Locale, days: readonly { day: string; parts: readonly { column: string; count: number }[] }[]): string[] {
  const w = words(locale).overTime;
  return [...days].reverse().map((d) => interpolate(w.listRow, { day: formatDate(locale, d.day, 'medium'), parts: d.parts.map((p) => flowPart(locale, p.column, p.count)).join(w.partsJoin) }));
}

/** The chart's text equivalent: its window, and each column's count on the last day. */
export function flowOverTimeText(locale: Locale, weeks: number, last: readonly { column: string; count: number }[]): string {
  const w = words(locale).overTime;
  return interpolate(w.textEquivalent, { weeks: flowPhrase(locale, 'weeksOf', weeks), parts: last.map((p) => flowPart(locale, p.column, p.count)).join(w.partsJoin) });
}

/** Item age's title (section 14.3): the item in progress longest, or nothing in progress. */
export function itemAgeTitle(locale: Locale, oldest: { name: string; days: number } | null): string {
  const w = words(locale).age;
  if (!oldest) return w.none;
  // In Arabic the quotation marks sit inside the name's own direction, so a name that wraps keeps them at its ends.
  return interpolate(w.title, { name: locale === 'ar' ? `${FSI}«${oldest.name}»${PDI}` : oldest.name, days: flowPhrase(locale, 'workingDaysOf', oldest.days) });
}

/** "6 working days · In progress", at an item's bar. */
export function itemAgeValue(locale: Locale, days: number, column: string): string {
  return interpolate(words(locale).age.value, { days: countPhrase(locale, 'workingDays', days), column: own(locale, column) });
}

/** The reference line's words, once ten items have finished; before, how many have. */
export function itemAgeLine(locale: Locale, line: number | null, finished: number): string {
  const w = words(locale).age;
  return line === null ? countOrNone(locale, w.noLine, finished) : interpolate(w.line, { days: flowPhrase(locale, 'workingDaysOf', line) });
}

/** The 85 of 100 line's own label, at the line: "85 of 100: 6 working days or less". */
export function itemAgeLineLabel(locale: Locale, line: number): string {
  return interpolate(words(locale).age.lineLabel, { days: flowPhrase(locale, 'workingDaysOf', line) });
}

/** "Show as a list" for item age: each item, oldest first. */
export function itemAgeRows(locale: Locale, items: readonly { name: string; days: number; column: string; olderThanMost: boolean }[]): string[] {
  const w = words(locale).age;
  return items.map((i) => {
    const row = interpolate(w.listRow, { name: own(locale, i.name), days: countPhrase(locale, 'workingDays', i.days), column: own(locale, i.column) });
    return i.olderThanMost ? `${row} · ${w.older}` : row;
  });
}

// ---------------------------------------------------------------------------------------------
// The forecast in continuous flow
// ---------------------------------------------------------------------------------------------

/** A release's forecast in continuous flow, as its words read it (packages/domain `FlowReleaseForecast`). */
export interface FlowReleaseForWords extends ReleaseForWords {
  flow: { perWeek: number | null; weeks: readonly number[]; weeksNeeded: number | null };
}

/** Under a too-early title: how many of the last six weeks hold a finished item so far. */
export function flowWeeksSoFar(locale: Locale, weeks: readonly number[]): string {
  return countOrNone(locale, words(locale).forecast.weeksSoFar, weeks.filter((w) => w > 0).length);
}

/** One line per release before step 3c's method text, in continuous flow. */
export function flowReleaseForecastLines(locale: Locale, releases: readonly FlowReleaseForWords[]): string[] {
  return releases
    .filter((r) => r.case === 'forecast' && r.flow.perWeek !== null)
    .map((r) => interpolate(words(locale).forecast.releaseLine, { release: own(locale, releaseNameOf(locale, r)), likely: longDate(locale, r.likely!), average: amountPhrase(locale, 'items', r.flow.perWeek!, 'of') }));
}

/** Version 2's paragraph of "How this status is set", in its continuous flow form (section 17.3). */
export function flowRuleParagraph(locale: Locale): { heading: string; body: string } {
  return { ...words(locale).forecast.rule };
}

/** An item of continuous flow with no deadline, as a commitment: "In progress since 3 March 2027". */
export function inProgressSince(locale: Locale, date: string): string {
  return interpolate(words(locale).commitments.since, { date: longDate(locale, date) });
}

/** "Retrospective 2", a retrospective of continuous flow. */
export function flowRetrospectiveName(locale: Locale, n: number): string {
  return interpolate(words(locale).retrospective.name, { number: number(locale, n) });
}

/** The card that offers a retrospective four weeks after the last one, or the start. */
export function flowRetrospectiveDueText(locale: Locale, since: string): string {
  return interpolate(words(locale).retrospective.due, { date: longDate(locale, since) });
}

// ---------------------------------------------------------------------------------------------
// Converting
// ---------------------------------------------------------------------------------------------

/** A row's change in the preview, as a noun phrase that agrees with no one (packages/domain `RowChange`). */
export type ChangeForWords =
  | { change: 'item'; sprint: number | null }
  | { change: 'epic' }
  | { change: 'phase_in_sprints'; sprints: number }
  | { change: 'milestone_out' }
  | { change: 'milestone_back' }
  | { change: 'task'; duration: number; startsNoEarlier: string | null; unscheduled: boolean }
  | { change: 'phase'; duration: number | null }
  | { change: 'leaves_sprint' }
  | { change: 'to_sprint'; sprint: number };

/** What happens to one row: "To the backlog, in Sprint 2", "A task of 10 working days, starting no earlier than 14 March 2027". */
export function changeText(locale: Locale, c: ChangeForWords): string {
  const w = words(locale).convert.change;
  const days = (n: number) => countPhrase(locale, 'workingDays', n);
  switch (c.change) {
    case 'item':
      return c.sprint === null ? w.item : interpolate(w.itemInSprint, { number: number(locale, c.sprint) });
    case 'epic':
      return w.epic;
    case 'phase_in_sprints':
      return interpolate(w.phaseInSprints, { sprints: countPhrase(locale, 'sprints', c.sprints) });
    case 'milestone_out':
      return w.milestoneOut;
    case 'milestone_back':
      return w.milestoneBack;
    case 'task':
      if (c.unscheduled) return interpolate(w.taskUnscheduled, { days: days(c.duration) });
      return c.startsNoEarlier ? interpolate(w.task, { days: days(c.duration), date: longDate(locale, c.startsNoEarlier) }) : interpolate(w.taskPlain, { days: days(c.duration) });
    case 'phase':
      return c.duration === null ? w.phase : interpolate(w.phaseDays, { days: days(c.duration) });
    case 'leaves_sprint':
      return w.leavesSprint;
    case 'to_sprint':
      return interpolate(w.toSprint, { number: number(locale, c.sprint) });
  }
}

/** "3 sprints are laid out: Sprint 1, 14 March 2027 to 25 March 2027, …", or the new first sprint on the way back from continuous flow. */
export function sprintsAddedText(locale: Locale, sprints: readonly { number: number; startsOn: string; endsOn: string }[], fromFlow = false): string | null {
  if (sprints.length === 0) return null;
  const w = words(locale).convert;
  const dates = (s: (typeof sprints)[number]) => formatDateSpan(locale, s.startsOn, s.endsOn);
  // From continuous flow, the one sprint laid out starts today and takes the items in progress.
  if (fromFlow && sprints.length === 1) return interpolate(w.sprintFromToday, { number: number(locale, sprints[0]!.number), dates: dates(sprints[0]!) });
  const span = (s: (typeof sprints)[number]) => interpolate(w.sprintSpan, { number: number(locale, s.number), dates: dates(s) });
  return pluralise(locale, w.sprintsAdded, sprints.length, { list: sprints.map(span).join(locale === 'ar' ? '؛ ' : '; ') });
}

/** Converting from continuous flow to sprints: the items not in progress, which stay in the backlog as they are; null with none. */
export function stayInBacklogText(locale: Locale, n: number): string | null {
  return n === 0 ? null : pluralise(locale, words(locale).convert.stayInBacklog, n);
}

/** A sprint the conversion ends: the active one closes today, a planned one ends before it starts. */
export function sprintEndedText(locale: Locale, s: { number: number; becomes: 'closed' | 'cancelled' }): string {
  const w = words(locale).convert;
  return interpolate(s.becomes === 'closed' ? w.closes : w.ends, { number: number(locale, s.number) });
}

/** The preview's foot: how many rows change, and that nothing is deleted. */
export function conversionSummary(locale: Locale, rows: number): string {
  return countOrNone(locale, words(locale).convert.summary, rows);
}

/** Milestones at the top that stay where they are; null with none. */
export function milestonesStayText(locale: Locale, n: number): string | null {
  return n === 0 ? null : pluralise(locale, words(locale).convert.milestonesStay, n);
}

function list(locale: Locale, items: readonly string[]): string {
  const m = all(locale).agile.release.method;
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(m.listJoin)}${m.listLast}${items.at(-1)}`;
}

/** The approaches the project converts to from where it is, listed: "Mixed, Sprints and Continuous flow". */
export function approachesList(locale: Locale, approaches: readonly ApproachWord[]): string {
  return list(
    locale,
    approaches.map((a) => all(locale).projects.approaches[a]),
  );
}

const APPROACHES: readonly ApproachWord[] = ['step_by_step', 'sprints', 'mixed', 'flow'];

/**
 * A sprint's reason for ending, in the reader's words when a conversion wrote it: the reason is stored in
 * the converting person's language, and a reader of the other one reads the same reason in theirs. A
 * reason a person typed is shown as they typed it.
 */
function inReadersWords(locale: Locale, reason: string): string {
  const to = APPROACHES.find((a) => (['en', 'ar'] as const).some((l) => endedReason(l, a) === reason));
  return to ? endedReason(locale, to) : reason;
}

/** The reason a sprint the conversion ends carries, in the converting person's language. */
export function endedReason(locale: Locale, to: ApproachWord): string {
  return interpolate(words(locale).convert.endedReason, { approach: all(locale).projects.approaches[to] });
}

/**
 * A conversion in Project settings: "From Step by step to Mixed, on 10 March 2027 by Layla Haddad", and
 * under it what it changed, "1 row changed · 3 sprints laid out", with no count of nought.
 */
export function conversionLine(
  locale: Locale,
  c: { from: ApproachWord; to: ApproachWord; on: string; by: string; rows: number; sprintsAdded?: number; sprintsEnded?: number },
): { line: string; rows: string } {
  const h = words(locale).convert.history;
  const name = (a: ApproachWord) => all(locale).projects.approaches[a];
  const counts = [
    c.rows > 0 ? pluralise(locale, h.rows, c.rows) : null,
    c.sprintsAdded ? pluralise(locale, h.added, c.sprintsAdded) : null,
    c.sprintsEnded ? pluralise(locale, h.ended, c.sprintsEnded) : null,
  ].filter((x): x is string => x !== null);
  return {
    line: interpolate(h.line, { from: name(c.from), to: name(c.to), date: wholeDate(locale, c.on), name: own(locale, c.by.replace(/ +/g, locale === 'ar' ? '\u00A0' : ' ')) }),
    rows: counts.join(' · '),
  };
}

/** How the work runs, when a conversion made it so: "Converted on 10 March 2027 by Layla Haddad". */
export function convertedLine(locale: Locale, c: { on: string; by: string }): string {
  return interpolate(words(locale).convert.history.converted, { date: wholeDate(locale, c.on), name: own(locale, c.by.replace(/ +/g, locale === 'ar' ? '\u00A0' : ' ')) });
}

// ---------------------------------------------------------------------------------------------
// The sprint records kept read-only
// ---------------------------------------------------------------------------------------------

/** "Sprint 3 · 14–25 February 2027". */
export function recordSprintLine(locale: Locale, s: { number: number; startsOn: string; endsOn: string }): string {
  return interpolate(words(locale).records.sprint, { number: number(locale, s.number), dates: formatDateSpan(locale, s.startsOn, s.endsOn) });
}

/** What a kept sprint did: done of what it planned, how it ended, and the product owner's answers. */
export function recordSprintFacts(
  locale: Locale,
  s: {
    state: 'planned' | 'active' | 'closed' | 'cancelled';
    unit: 'points' | 'items';
    planned: number | null;
    done: number | null;
    cancelReason: string | null;
    /** Whether the sprint ever started; a sprint ended before it started says "Not started". */
    started?: boolean;
    /** The day it was ended. */
    cancelledOn?: string | null;
    accepted: number;
    returned: number;
  },
): string[] {
  const w = words(locale).records;
  const out: string[] = [];
  if (s.state === 'cancelled') {
    // A conversion's reason is said with the day of the conversion; a reason a person typed is shown as typed.
    const to = APPROACHES.find((a) => (['en', 'ar'] as const).some((l) => endedReason(l, a) === s.cancelReason));
    const started = s.started ?? true;
    if (to && s.cancelledOn) {
      out.push(interpolate(started ? w.endedConverted : w.notStartedConverted, { approach: all(locale).projects.approaches[to], date: longDate(locale, s.cancelledOn) }));
    } else {
      out.push(interpolate(started ? w.cancelled : w.notStartedReason, { reason: own(locale, inReadersWords(locale, s.cancelReason ?? '')) }));
    }
  } else if (s.state === 'planned') out.push(w.notStarted);
  if (s.done !== null) {
    out.push(
      s.planned !== null
        ? interpolate(w.done, { done: number(locale, s.done), planned: amountPhrase(locale, s.unit, s.planned, 'of') })
        : interpolate(w.doneOnly, { done: amountPhrase(locale, s.unit, s.done) }),
    );
  }
  if (s.accepted + s.returned > 0) out.push(interpolate(w.answers, { accepted: number(locale, s.accepted), returned: number(locale, s.returned) }));
  return out;
}
