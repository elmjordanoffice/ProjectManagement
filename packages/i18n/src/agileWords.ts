/**
 * The words of new projects and work in sprints (docs/delivery-and-agile.md sections 4 to 13 and 17),
 * composed from what packages/domain computed. Each function takes the domain's result as it is (the
 * types below are the parts the words read); nothing here computes a figure. A figure counted in
 * points says points, and one counted in items says items (decision E48). In an Arabic sentence,
 * names and other words written in English keep their own direction.
 */
import { detachWaw } from './arabicJoin';
import { formatDate, formatNumber, interpolate, intlTag, isolate, pluralise, type Locale, type Plural } from './format';
import { keptDroppedText } from './keptWords';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { contractSource } from './reportingWords';

const all = (locale: Locale) => (locale === 'ar' ? ar : en);
const words = (locale: Locale) => all(locale).agile;
const project = (locale: Locale) => all(locale).projects;
/** A name of the project's own, set apart from an Arabic sentence. */
const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
const longDate = (locale: Locale, date: string) => formatDate(locale, date, 'long');
const shortDate = (locale: Locale, date: string) => formatDate(locale, date, 'short');

export type CountUnitWord = 'points' | 'items';
export type ApproachWord = 'step_by_step' | 'sprints' | 'mixed' | 'flow';

/** A counted phrase: "9 points", «9 نقاط»; `of` takes the form after a preposition or as an object, «من أصل بندين». */
export function countPhrase(locale: Locale, kind: 'items' | 'points' | 'sprints' | 'stories' | 'bugs' | 'releases' | 'answers' | 'workingDays' | 'weeks', n: number, form: 'subject' | 'of' = 'subject'): string {
  const p = words(locale).phrases;
  const key = form === 'of' && (kind === 'items' || kind === 'points' || kind === 'sprints' || kind === 'answers') ? (`${kind}Of` as const) : kind;
  return pluralise(locale, p[key], n);
}

/** An amount in the unit it was counted in: "9 points", "3 items". */
export function amountPhrase(locale: Locale, unit: CountUnitWord, n: number, form: 'subject' | 'of' = 'subject'): string {
  return countPhrase(locale, unit, n, form);
}

const number = (locale: Locale, n: number) => formatNumber(locale, n);

// ---------------------------------------------------------------------------------------------
// The approach and new projects
// ---------------------------------------------------------------------------------------------

/** "Step by step", «خطوة بخطوة». */
export function approachName(locale: Locale, approach: ApproachWord | 'later'): string {
  return project(locale).approaches[approach];
}

/** The line under an approach (section 5.1). */
export function approachLine(locale: Locale, approach: ApproachWord | 'later'): string {
  return project(locale).approachLines[approach];
}

/** A built-in template's name and line (section 4.3). */
export function templateWords(locale: Locale, template: 'blank' | ApproachWord): { name: string; line: string } {
  return project(locale).templates[template];
}

/** The definition of done's lines a template sets, in the project's language. */
export function doneLineText(locale: Locale, line: 'meets_criteria'): string {
  return project(locale).doneLines[line];
}

/** "Deputy suggests: Mixed.", then "Kept 1, dropped 1" when a sentence was dropped. */
export function suggestionWords(locale: Locale, s: { approach: ApproachWord; kept: number; dropped: number } | null): { title: string; head: string | null; checks: string | null } {
  const w = project(locale).suggestion;
  if (!s) return { title: w.title, head: null, checks: null };
  if (s.kept === 0) return { title: w.title, head: w.nothingKept, checks: keptDroppedText(locale, 0, s.dropped) };
  return {
    title: w.title,
    head: interpolate(w.suggests, { approach: approachName(locale, s.approach) }),
    checks: s.dropped > 0 ? keptDroppedText(locale, s.kept, s.dropped) : null,
  };
}

/** The navigation words an approach adds (section 3): the sub-pages and their views. */
export function agileNavWords(locale: Locale): { pages: typeof en.agile.pages; backlogViews: typeof en.agile.backlogViews; sprintViews: typeof en.agile.sprintViews } {
  const w = words(locale);
  return { pages: w.pages, backlogViews: w.backlogViews, sprintViews: w.sprintViews };
}

/** "Sprint 4", «الدورة 4». */
export function sprintName(locale: Locale, n: number): string {
  return interpolate(words(locale).sprint.name, { number: number(locale, n) });
}

/** "Release 1", «الإصدار 1». */
export function releaseName(locale: Locale, n: number): string {
  return interpolate(words(locale).release.name, { number: number(locale, n) });
}

// ---------------------------------------------------------------------------------------------
// The backlog
// ---------------------------------------------------------------------------------------------

/** The parts of Plan → Backlog's sentence its words read (packages/domain `BacklogSentence`). */
export type BacklogSentenceForWords = { case: 'empty' } | { case: 'all_done' } | { case: 'open'; open: number; total: number; release: { name: string; likely: string } | null };

/** "3 of 4 items are not done yet. Release 1 is likely done by 22 April 2027 at the pace so far." */
export function backlogSentenceText(locale: Locale, s: BacklogSentenceForWords, canAdd: boolean): string {
  const w = words(locale).backlog;
  if (s.case === 'empty') return canAdd ? w.emptyAdd : w.empty;
  if (s.case === 'all_done') return w.allDone;
  const params = { open: number(locale, s.open), total: countPhrase(locale, 'items', s.total, 'of') };
  return s.release ? interpolate(w.openWithRelease, { ...params, release: own(locale, s.release.name), likely: longDate(locale, s.release.likely) }) : interpolate(w.open, params);
}

/** The Epics view's answer (section 6.2), over each epic's bar: "1 of 3 epics are done." */
export function epicsSentenceText(locale: Locale, e: { total: number; done: number }): string {
  return interpolate(words(locale).backlog.epicsDone, { done: number(locale, e.done), total: pluralise(locale, words(locale).phrases.epicsOf, e.total) });
}

/**
 * The board's answer (section 9.3), over its columns: how much of the sprint is done, a column over
 * its limit, and what is stuck. "4 of 9 items are done. In review is over its limit: 4 of 3. 1 item is
 * stuck." With no item: "No item in this sprint yet."
 */
export function boardSentenceText(
  locale: Locale,
  b: { total: number; done: number; stuck: number; over: { column: string; count: number; limit: number } | null },
  flow = false,
): string {
  const w = words(locale);
  // Continuous flow's board sits under Run → Flow's own answer, which says what is in progress and done:
  // the board adds only a column over its limit and what is stuck, or nothing (section 14.1).
  if (!flow && b.total === 0) return w.burndown.noItems;
  const parts = flow ? [] : [interpolate(w.board.doneOf, { done: number(locale, b.done), total: countPhrase(locale, 'items', b.total, 'of') })];
  if (b.over) parts.push(interpolate(w.board.overLimit, { column: b.over.column, count: number(locale, b.over.count), limit: number(locale, b.over.limit) }));
  if (b.stuck > 0) parts.push(pluralise(locale, w.standup.summary.stuck, b.stuck));
  return parts.join(' ');
}

/**
 * The Releases view's answer (section 8.4): every release not yet delivered in one sentence, the first
 * against its milestone's due date, those after it by their likely dates, "At the pace so far, Release 1 is
 * likely done by 22 Apr, before its due date; Release 2 by 3 Jun." A release with no likely date yet says why, as its
 * chart's title does; with every release delivered, so it says.
 */
export function releasesSentenceText(locale: Locale, releases: readonly { name: string; case: ReleaseForWords['case']; likely: string | null; due: string | null }[]): string {
  const w = words(locale).release;
  const open = releases.filter((r) => r.case !== 'delivered');
  if (open.length === 0) return w.together.allDelivered;
  const dated = open.filter((r) => r.case === 'forecast' && r.likely);
  if (dated.length === 0) return open[0]!.case === 'nothing_done' ? w.title.nothingDone : w.title.tooEarly;
  const parts = dated.map((r, i) => {
    const params = { release: own(locale, r.name), likely: shortDate(locale, r.likely!) };
    const after = r.due !== null && r.likely! > r.due;
    if (i > 0) return interpolate(after ? w.together.nextAfter : w.together.next, params);
    if (r.due === null) return interpolate(w.together.noMilestone, params);
    return interpolate(after ? w.together.after : r.likely === r.due ? w.together.on : w.together.before, params);
  });
  return `${parts.join(w.together.join)}${w.together.end}`;
}

/** "Counted in items: 2 items have no estimate.", beside a figure that counts items on a project that counts points. */
export function countedInItemsText(locale: Locale, unestimated: number): string {
  return pluralise(locale, words(locale).backlog.countedInItems, unestimated);
}

/** "60 of 96 points", beside a release bar. */
export function doneOfText(locale: Locale, unit: CountUnitWord, done: number, scope: number): string {
  return interpolate(words(locale).backlog.doneOf, { done: number(locale, done), scope: amountPhrase(locale, unit, scope, 'of') });
}

/** "Estimated 5 points by the team": an estimate is the team's. */
export function estimatedText(locale: Locale, points: number): string {
  return interpolate(words(locale).backlog.estimatedPoints, { points: countPhrase(locale, 'points', points, 'of') });
}

// ---------------------------------------------------------------------------------------------
// The burndown
// ---------------------------------------------------------------------------------------------

/** The parts of the burndown its words read (packages/domain `Burndown`). */
export interface BurndownForWords {
  case: 'not_started' | 'no_items' | 'running' | 'last_day' | 'nothing_left' | 'past_end' | 'closed';
  number: number;
  unit: CountUnitWord;
  start: number;
  now: number | null;
  addedTotal: number;
  added: readonly { day: string; amount: number }[];
  ideal: number | null;
  daysToGo: number | null;
  done: number | null;
  scope: number | null;
}

/** The burndown's title, which is Run → Sprint's sentence: "9 points left with 2 working days to go." `endsOn` is the sprint's last day. */
export function burndownTitle(locale: Locale, b: BurndownForWords, endsOn: string): string {
  const w = words(locale).burndown;
  const t = w.title;
  const left = (n: number) => amountPhrase(locale, b.unit, n);
  switch (b.case) {
    case 'not_started':
      return w.notStarted;
    case 'no_items':
      return w.noItems;
    case 'running':
      return interpolate(t.running, { left: left(b.now ?? 0), days: countPhrase(locale, 'workingDays', b.daysToGo ?? 0) });
    case 'last_day':
      return interpolate(t.lastDay, { left: left(b.now ?? 0) });
    case 'nothing_left':
      return interpolate(t.nothingLeft, { days: countPhrase(locale, 'workingDays', b.daysToGo ?? 0) });
    case 'past_end':
      return interpolate(t.pastEnd, { number: number(locale, b.number), date: longDate(locale, endsOn), left: left(b.now ?? 0) });
    case 'closed':
      return interpolate(t.closed, { number: number(locale, b.number), done: number(locale, b.done ?? 0), scope: amountPhrase(locale, b.unit, b.scope ?? 0, 'of') });
  }
}

/** The line under the title: "A straight line from the start would leave 3.8 by now. 2 points were added after the start." Null when not running. */
export function burndownUnderLine(locale: Locale, b: BurndownForWords): string | null {
  if (b.ideal === null) return null;
  const w = words(locale).burndown;
  const first = interpolate(w.straightLine, { ideal: number(locale, b.ideal) });
  if (b.addedTotal === 0) return first;
  return `${first} ${pluralise(locale, w.addedAfter, b.addedTotal, { added: amountPhrase(locale, b.unit, b.addedTotal) })}`;
}

/** "+2 added 3 Mar", beside an addition's step. */
export function burndownAddedLabel(locale: Locale, amount: number, day: string): string {
  return interpolate(words(locale).burndown.added, { amount: number(locale, amount), date: shortDate(locale, day) });
}

/** The text equivalent: "Sprint 4: started with 19 points; 2 points added on 3 March 2027; 9 points left on 10 March 2027; 2 working days to go." */
export function burndownTextEquivalent(locale: Locale, b: BurndownForWords, today: string): string {
  const w = words(locale).burndown;
  const parts = [interpolate(w.textStart, { number: number(locale, b.number), start: amountPhrase(locale, b.unit, b.start, 'of') })];
  for (const a of b.added) parts.push(interpolate(w.textAdded, { added: amountPhrase(locale, b.unit, a.amount), date: longDate(locale, a.day) }));
  if (b.now !== null) parts.push(interpolate(w.textLeft, { left: amountPhrase(locale, b.unit, b.now), today: longDate(locale, today) }));
  if (b.daysToGo !== null) parts.push(interpolate(w.textDays, { days: countPhrase(locale, 'workingDays', b.daysToGo) }));
  return `${parts.join(w.textJoin)}.`;
}

// ---------------------------------------------------------------------------------------------
// Done per sprint
// ---------------------------------------------------------------------------------------------

/** The parts of done per sprint its words read (packages/domain `Velocity`). */
export interface VelocityForWords {
  case: 'none' | 'too_few' | 'measured';
  unit: CountUnitWord;
  closed: number;
  lastThree: readonly number[];
  average: number | null;
}

/** "The last three sprints finished 13, 18 and 17 points: 16 on average." */
export function velocityTitle(locale: Locale, v: VelocityForWords): string {
  const w = words(locale).velocity;
  if (v.case === 'none') return w.none;
  if (v.case === 'too_few') return pluralise(locale, w.tooFew, v.closed);
  const [a, b, c] = v.lastThree;
  return interpolate(w.title, { a: number(locale, a!), b: number(locale, b!), c: amountPhrase(locale, v.unit, c!, 'of'), average: number(locale, v.average!) });
}

/** "Average of the last three: 16", beside the reference line. */
export function velocityAverageLabel(locale: Locale, average: number): string {
  return interpolate(words(locale).velocity.average, { average: number(locale, average) });
}

// ---------------------------------------------------------------------------------------------
// Releases
// ---------------------------------------------------------------------------------------------

/** The parts of a release's forecast its words read (packages/domain `ReleaseForecast`). */
export interface ReleaseForWords {
  /** Its own name, empty when it has none: then it reads "Release {number}". */
  name: string;
  number: number;
  case: 'forecast' | 'too_early' | 'nothing_done' | 'delivered';
  unit: CountUnitWord;
  scope: number;
  done: number;
  leftWithBefore: number;
  perSprint: number | null;
  lastThree: readonly number[];
  sprintsNeeded: number | null;
  likely: string | null;
  plannedOn: string | null;
  deliveredOn: string | null;
  /** In continuous flow: the items finished per week it rests on (packages/domain `FlowReleaseForecast`). */
  flow?: { perWeek: number | null; weeks: readonly number[]; weeksNeeded: number | null };
}

/** The release chart's title (section 12.3), against its milestone's due date when it has one. */
export function releaseTitle(locale: Locale, r: ReleaseForWords, due: string | null): string {
  const t = words(locale).release.title;
  const release = own(locale, releaseNameOf(locale, r));
  if (r.case === 'delivered') return interpolate(t.delivered, { release, date: longDate(locale, r.deliveredOn!) });
  // In continuous flow (section 14.4) the forecast waits for four weeks with finished items, not three sprints.
  if (r.case === 'too_early') return r.flow ? all(locale).flow.forecast.tooEarly : t.tooEarly;
  if (r.case === 'nothing_done') return t.nothingDone;
  const likely = longDate(locale, r.likely!);
  if (!due) return interpolate(t.noMilestone, { release, likely });
  const side = r.likely! < due ? 'before' : r.likely === due ? 'on' : 'after';
  return interpolate(t[side], { release, likely, due: longDate(locale, due) });
}

/** "60 of 96 points are done. It was planned for 8 April 2027." */
export function releaseUnderLine(locale: Locale, r: ReleaseForWords): string {
  return interpolate(words(locale).release.under, {
    done: number(locale, r.done),
    scope: amountPhrase(locale, r.unit, r.scope, 'of'),
    planned: r.plannedOn ? longDate(locale, r.plannedOn) : '',
  });
}

function list(locale: Locale, items: readonly string[]): string {
  const m = words(locale).release.method;
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(m.listJoin)}${m.listLast}${items.at(-1)}`;
}

/** "How this forecast is worked out" for a release with a likely date; null otherwise. */
export function releaseMethod(locale: Locale, r: ReleaseForWords): { title: string; lines: { lead: string; body: string }[]; closing: string } | null {
  if (r.flow) return flowMethod(locale, r, r.flow);
  if (r.case !== 'forecast' || r.perSprint === null) return null;
  const m = words(locale).release.method;
  const u = m[r.unit];
  const left = amountPhrase(locale, r.unit, r.leftWithBefore);
  return {
    title: m.title,
    lines: [
      { lead: interpolate(u.perSprint, { average: amountPhrase(locale, r.unit, r.perSprint) }), body: interpolate(u.perSprintBody, { list: list(locale, r.lastThree.map((n) => number(locale, n))) }) },
      { lead: interpolate(u.left, { left }), body: interpolate(u.leftBody, { release: own(locale, releaseNameOf(locale, r)) }) },
      {
        lead: u.atPace,
        body: interpolate(u.atPaceBody, { left, sprints: countPhrase(locale, 'sprints', r.sprintsNeeded ?? 0, 'of'), likely: longDate(locale, r.likely!), planned: r.plannedOn ? longDate(locale, r.plannedOn) : '' }),
      },
    ],
    closing: u.closing,
  };
}

/** "How this forecast is worked out" in continuous flow (section 14.4): items finished per week in place of points per sprint. */
function flowMethod(locale: Locale, r: ReleaseForWords, f: NonNullable<ReleaseForWords['flow']>): { title: string; lines: { lead: string; body: string }[]; closing: string } | null {
  if (r.case !== 'forecast' || f.perWeek === null) return null;
  const m = all(locale).flow.forecast.method;
  const left = amountPhrase(locale, 'items', r.leftWithBefore);
  return {
    title: words(locale).release.method.title,
    lines: [
      { lead: interpolate(m.perWeek, { average: amountPhrase(locale, 'items', f.perWeek) }), body: interpolate(m.perWeekBody, { list: list(locale, f.weeks.map((n) => number(locale, n))) }) },
      { lead: interpolate(m.left, { left }), body: interpolate(m.leftBody, { release: own(locale, releaseNameOf(locale, r)) }) },
      { lead: m.atPace, body: interpolate(m.atPaceBody, { left, weeks: pluralise(locale, all(locale).flow.phrases.weeksOf, f.weeksNeeded ?? 0), likely: longDate(locale, r.likely!), planned: r.plannedOn ? longDate(locale, r.plannedOn) : '' }) },
    ],
    closing: m.closing,
  };
}

/** "Mark Release 1 delivered". */
export const markDeliveredText = (locale: Locale, releaseNumber: number): string => interpolate(words(locale).release.markDelivered, { number: number(locale, releaseNumber) });

/** "9 items are not finished and 4 wait for the product owner.", a zero part left out; null when neither holds. */
export function releaseLeftText(locale: Locale, left: { notDone: number; waiting: number }): string | null {
  const w = words(locale).release.left;
  const notDone = left.notDone > 0 ? pluralise(locale, w.notDone, left.notDone) : null;
  if (notDone && left.waiting > 0) return detachWaw(interpolate(w.both, { notDone, waiting: pluralise(locale, w.alsoWaiting, left.waiting) }));
  const part = notDone ?? (left.waiting > 0 ? pluralise(locale, w.waiting, left.waiting) : null);
  return part ? interpolate(w.one, { part }) : null;
}

/** "3 unfinished items from Sprint 4, 9 points, may come over when it closes." */
export function comingOverText(locale: Locale, c: { from: number; items: number; unit: CountUnitWord; amount: number }): string {
  const w = words(locale).sprint;
  const params = { number: number(locale, c.from) };
  return c.unit === 'points' ? pluralise(locale, w.comingOverPoints, c.items, { ...params, points: amountPhrase(locale, 'points', c.amount, 'of') }) : pluralise(locale, w.comingOver, c.items, params);
}

// ---------------------------------------------------------------------------------------------
// The board
// ---------------------------------------------------------------------------------------------

/** A column's header beside its name: "Over its limit: 4 of 3", "At its limit: 3 of 3", "2 of 3"; null with no limit. */
export function columnLimitText(locale: Locale, count: number, limit: number | null): string | null {
  if (limit === null) return null;
  const l = words(locale).board.limit;
  const state = count > limit ? 'over' : count === limit ? 'at' : 'under';
  return interpolate(l[state], { count: number(locale, count), limit: number(locale, limit) });
}

/** The question asked once when an item moves into a full column: "In review already holds 3, its limit. Move it anyway?" */
export function moveQuestion(locale: Locale, column: string, limit: number): string {
  return interpolate(words(locale).board.ask, { column: own(locale, column), limit: locale === 'ar' ? countPhrase(locale, 'items', limit, 'of') : number(locale, limit) });
}

/** A default column's name, by its key. */
export function defaultColumnName(locale: Locale, key: 'to_do' | 'in_progress' | 'in_review' | 'done'): string {
  return words(locale).board.columns[key];
}

// ---------------------------------------------------------------------------------------------
// The stand-up, the review and the retrospective
// ---------------------------------------------------------------------------------------------

/** The parts of the stand-up's summary its words read (packages/domain `StandupSummary`): counts, never names. */
export interface StandupForWords {
  case: 'not_running' | 'none_in' | 'some_in' | 'all_in';
  asked: number;
  answered: number;
  toCome: number;
  stuck: number;
}

/**
 * "3 of 4 answers are in. 1 answer is still to come. 1 item is stuck." It never names who has not
 * answered (D6). Until an answer is in it says nothing of what is stuck, since only answers can say:
 * "No answer is in yet. 4 answers are still to come." «لم تصل بعد أي إجابة من أصل 4 إجابات.»
 */
export function standupSummaryText(locale: Locale, s: StandupForWords): string {
  const w = words(locale).standup.summary;
  if (s.case === 'not_running') return w.notRunning;
  const parts: string[] = [];
  if (s.case === 'all_in') parts.push(pluralise(locale, w.allIn, s.asked));
  else if (s.case === 'none_in') parts.push(pluralise(locale, w.noneIn, s.asked));
  else {
    parts.push(interpolate(w.someIn, { answered: number(locale, s.answered), asked: countPhrase(locale, 'answers', s.asked, 'of') }));
    parts.push(pluralise(locale, w.toCome, s.toCome));
  }
  if (s.stuck > 0) parts.push(pluralise(locale, w.stuck, s.stuck));
  else if (s.case !== 'none_in') parts.push(w.nothingStuck);
  return parts.join(' ');
}

/** "as told to Yousef Karim", beside an answer recorded for someone. */
export function asToldText(locale: Locale, lead: string): string {
  return interpolate(words(locale).standup.asTold, { lead: own(locale, lead) });
}

/** The parts of the review's sentence its words read (packages/domain `ReviewFigures`). */
export interface ReviewForWords {
  number: number;
  unit: CountUnitWord;
  done: number;
  scope: number;
  accepted: number;
  returned: number;
  case: 'answered' | 'none_answered';
}

/** "Sprint 4: 12 of 21 points done; 2 items accepted, 1 item returned." */
export function reviewSentenceText(locale: Locale, r: ReviewForWords): string {
  const w = words(locale).review;
  const base = { number: number(locale, r.number), done: number(locale, r.done), scope: amountPhrase(locale, r.unit, r.scope, 'of') };
  if (r.case === 'none_answered') return interpolate(w.noneAnswered, base);
  const accepted = countPhrase(locale, 'items', r.accepted);
  return r.returned === 0 ? interpolate(w.noneReturned, { ...base, accepted }) : interpolate(w.answered, { ...base, accepted, returned: countPhrase(locale, 'items', r.returned) });
}

/** "2 helped, 1 held us back, 1 to try.": counts, never a score. */
export function retroSentenceText(locale: Locale, counts: { helped: number; held_back: number; try: number }): string {
  return interpolate(words(locale).retro.sentence, { helped: number(locale, counts.helped), heldBack: number(locale, counts.held_back), try: number(locale, counts.try) });
}

/** "4 items wait for your acceptance." */
export function waitingForAcceptanceText(locale: Locale, count: number): string {
  return pluralise(locale, words(locale).acceptance.waiting, count);
}

// ---------------------------------------------------------------------------------------------
// The Scrum moments
// ---------------------------------------------------------------------------------------------

/** A Today card of the sprint (packages/domain `SprintCard`). */
export type SprintCardForWords =
  | { kind: 'choose_approach' }
  | { kind: 'standup' }
  | { kind: 'standup_summary'; asked: number; answered: number; stuck: number }
  | { kind: 'plan_sprint'; number: number; on: string }
  | { kind: 'review_and_retrospective'; number: number; on: string }
  | { kind: 'close_sprint'; number: number }
  | { kind: 'items_to_accept'; count: number };

export function sprintCardText(locale: Locale, card: SprintCardForWords): string {
  const c = words(locale).moments.cards;
  switch (card.kind) {
    case 'choose_approach':
      return c.chooseApproach;
    case 'standup':
      return c.standup;
    case 'standup_summary': {
      const kase = card.answered === 0 ? 'none_in' : card.answered >= card.asked ? 'all_in' : 'some_in';
      return standupSummaryText(locale, { case: kase, asked: card.asked, answered: card.answered, toCome: Math.max(0, card.asked - card.answered), stuck: card.stuck });
    }
    case 'plan_sprint':
      return interpolate(c.planSprint, { number: number(locale, card.number), date: longDate(locale, card.on) });
    case 'review_and_retrospective':
      return interpolate(c.reviewAndRetrospective, { number: number(locale, card.number), date: longDate(locale, card.on) });
    case 'close_sprint':
      return interpolate(c.closeSprint, { number: number(locale, card.number) });
    case 'items_to_accept':
      return waitingForAcceptanceText(locale, card.count);
  }
}

/** A moment's warning (packages/domain `MomentWarning`), with its options' words. */
export type MomentWarningForWords =
  | { key: 'planning_unestimated'; number: number; on: string; unestimated: number; options: readonly ('estimate' | 'plan_without')[] }
  | { key: 'review_left'; number: number; on: string; left: number; unit: CountUnitWord; options: readonly ('move_now' | 'at_close')[] }
  | { key: 'close_overdue'; number: number; on: string; options: readonly 'close'[] }
  | { key: 'release_left'; release: string; on: string; left: number; unit: CountUnitWord; options: readonly 'deliver_sheet'[] };

export function momentWarningText(locale: Locale, w: MomentWarningForWords): { text: string; options: string[] } {
  const m = words(locale).moments;
  const options = w.options.map((o) => m.options[o]);
  switch (w.key) {
    case 'planning_unestimated':
      return { text: pluralise(locale, m.warnings.planning, w.unestimated, { number: number(locale, w.number), date: longDate(locale, w.on) }), options };
    case 'review_left':
      return { text: interpolate(m.warnings.review, { number: number(locale, w.number), date: longDate(locale, w.on), left: amountPhrase(locale, w.unit, w.left) }), options };
    case 'close_overdue':
      return { text: interpolate(m.warnings.close, { number: number(locale, w.number), date: longDate(locale, w.on) }), options };
    case 'release_left':
      return { text: pluralise(locale, m.warnings.release, w.left, { release: own(locale, w.release), date: longDate(locale, w.on), left: amountPhrase(locale, w.unit, w.left) }), options };
  }
}

/** A "Coming up" line: "Sprint 4 review · 11 Mar 2027". */
export function comingUpText(locale: Locale, m: { kind: 'review' | 'planning'; number: number; on: string } | { kind: 'release'; release: string; on: string }): string {
  const c = words(locale).moments.comingUp;
  const date = formatDate(locale, m.on, 'medium');
  return m.kind === 'release' ? interpolate(c.release, { release: own(locale, m.release), date }) : interpolate(c[m.kind], { number: number(locale, m.number), date });
}

// ---------------------------------------------------------------------------------------------
// The status rule, the forecast and the sponsor's home
// ---------------------------------------------------------------------------------------------

/** Version 2's paragraph in "How this status is set" (section 17.3). */
export function sprintRuleParagraph(locale: Locale): { heading: string; body: string } {
  const r = words(locale).status.rule;
  return { heading: r.heading, body: r.points };
}

/** One line per release before step 3c's method text: "Releases: Release 1 is likely done by 22 April 2027 at the average of the last three sprints, 16 points." */
export function releaseForecastLines(locale: Locale, releases: readonly ReleaseForWords[]): string[] {
  return releases
    .filter((r) => r.case === 'forecast' && r.perSprint !== null)
    .map((r) => interpolate(words(locale).status.releaseLine, { release: own(locale, releaseNameOf(locale, r)), likely: longDate(locale, r.likely!), average: amountPhrase(locale, r.unit, r.perSprint!, 'of') }));
}

/** On a Mixed project, in place of step 3c's "At the pace so far" sentence. */
export function mixedPaceLine(locale: Locale, pace: number): string {
  return interpolate(words(locale).status.mixedPace, { pace: new Intl.NumberFormat(intlTag(locale), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(pace) });
}

/** "Too early to forecast." with each reason the forecast gives (packages/domain `AgileForecast.tooEarly`). */
export function tooEarlyLines(locale: Locale, reasons: readonly ('releases' | 'pace')[]): { title: string; reasons: string[] } {
  const t = words(locale).status.tooEarly;
  return { title: t.title, reasons: reasons.map((r) => t[r]) };
}

/** Block 2 of the sponsor's home for a milestone a release delivers: "First release accepted · Release 1, 60 of 96 points · likely 22 Apr · due 29 Apr". */
export function releaseMilestoneLine(locale: Locale, m: { milestone: string; release: string; unit: CountUnitWord; done: number; scope: number; likely: string | null; due: string }): string {
  return interpolate(words(locale).status.releaseMilestone, {
    milestone: own(locale, m.milestone),
    release: own(locale, m.release),
    done: number(locale, m.done),
    scope: amountPhrase(locale, m.unit, m.scope, 'of'),
    likely: m.likely ? shortDate(locale, m.likely) : '',
    due: shortDate(locale, m.due),
  });
}

// ---------------------------------------------------------------------------------------------
// The rings, reports, "Since you last looked" and readiness
// ---------------------------------------------------------------------------------------------

/** The parts of a ring check of work in sprints its reason reads (packages/domain `RingCheck`, `AGILE_RING_CHECKS`). */
export interface AgileCheckForWords {
  key: keyof typeof en.agile.rings.checks;
  state: 'fine' | 'attention' | 'late' | 'no_data';
  count: number;
  items: readonly {
    name: string;
    likely?: string | null;
    due?: string | null;
    source?: string | null;
    count?: number;
    limit?: number;
    number?: number;
    lacks?: readonly ('owner' | 'response' | 'review_date' | 'review' | 'retrospective')[];
  }[];
}

/** A check's reason: what it counts, then the items it names. Null for a check that is fine or has no data. */
export function agileCheckReason(locale: Locale, check: AgileCheckForWords): { heading: string; items: string[]; line: string } | null {
  if (check.state === 'fine' || check.state === 'no_data') return null;
  const c = words(locale).rings.checks;
  const r = all(locale).reporting.rings;
  const due = (i: AgileCheckForWords['items'][number]) => (i.source ? `${longDate(locale, i.due!)} (${contractSource(locale, i.source)})` : longDate(locale, i.due!));
  const items = check.items.map((i): string => {
    switch (check.key) {
      case 'releases_after_due':
        return i.likely ? interpolate(c.releases_after_due.item, { name: own(locale, i.name), likely: longDate(locale, i.likely), due: due(i) }) : interpolate(c.releases_after_due.nothingDone, { name: own(locale, i.name), due: due(i) });
      case 'columns_over_limit': {
        // A column the template made carries its preset, named in the reader's language until the team renames it.
        const preset = (['to_do', 'in_progress', 'in_review', 'done'] as const).find((p) => p === i.name);
        return interpolate(c.columns_over_limit.item, { name: preset ? defaultColumnName(locale, preset) : own(locale, i.name), count: number(locale, i.count ?? 0), limit: number(locale, i.limit ?? 0) });
      }
      case 'sprints_unrecorded': {
        const lacks = (i.lacks ?? []).filter((l) => l === 'review' || l === 'retrospective');
        const form = lacks.length === 2 ? 'both' : lacks[0] === 'review' ? 'review' : 'retrospective';
        return interpolate(c.sprints_unrecorded[form], { number: number(locale, i.number ?? 0) });
      }
      case 'items_unanswered':
      case 'items_without_criteria':
        return interpolate(c[check.key].item, { name: own(locale, i.name) });
    }
  });
  const heading = pluralise(locale, c[check.key].heading as Plural, check.count);
  return { heading, items, line: interpolate(r.line, { heading, items: items.join(r.itemJoin) }) };
}

/** An agile block's name in a report, and why a flagged part is flagged for a client. */
export function agileBlockWords(locale: Locale): { blocks: typeof en.agile.reports.blocks; flagged: typeof en.agile.reports.flagged } {
  return words(locale).reports;
}

/** The parts of a "Since you last looked" line of work in sprints its words read (packages/domain `AGILE_SINCE_KINDS`), one of `SinceLineForWords`. */
export type AgileSinceLineForWords =
  | { kind: 'sprint_started'; number: number; goal: string | null }
  | { kind: 'sprint_closed'; number: number; unit: CountUnitWord; done: number; scope: number }
  | { kind: 'item_answered'; item: string; outcome: 'accepted' | 'returned'; reason: string | null }
  | { kind: 'added_after_start'; number: number; count: number }
  | { kind: 'release_delivered' | 'release_accepted'; release: string }
  | { kind: 'release_likely_late'; release: string; likely: string; due: string }
  | { kind: 'client_reordered'; count: number }
  | { kind: 'client_asked'; text: string }
  | { kind: 'newly_shared'; what: 'item' | 'epic' | 'release'; name: string }
  | { kind: 'item_stuck'; item: string }
  | { kind: 'rule_changed'; on: string; version: number };

/** A release as a line names it: its own name, or by its number alone "Release {n}" in the reader's language. */
const releaseLabel = (locale: Locale, release: string) => (/^\d+$/.test(release) ? releaseName(locale, Number(release)) : own(locale, release));

/** What a line says changed; who changed it sits in the muted line beneath (sinceWords `sinceDetail`). */
export function agileSinceLineText(locale: Locale, line: AgileSinceLineForWords): string {
  const s = words(locale).since;
  switch (line.kind) {
    case 'sprint_started':
      return line.goal ? interpolate(s.sprintStartedGoal, { number: number(locale, line.number), goal: own(locale, line.goal) }) : interpolate(s.sprintStarted, { number: number(locale, line.number) });
    case 'sprint_closed':
      return interpolate(s.sprintClosed, { number: number(locale, line.number), done: number(locale, line.done), scope: amountPhrase(locale, line.unit, line.scope, 'of') });
    case 'item_answered':
      return line.outcome === 'accepted' ? interpolate(s.itemAccepted, { item: line.item }) : interpolate(s.itemReturned, { item: line.item, reason: line.reason ? own(locale, line.reason) : '' }).trim();
    case 'added_after_start':
      return pluralise(locale, s.addedAfterStart, line.count, { number: number(locale, line.number) });
    case 'release_delivered':
      return interpolate(s.releaseDelivered, { release: releaseLabel(locale, line.release) });
    case 'release_accepted':
      return interpolate(s.releaseAccepted, { release: releaseLabel(locale, line.release) });
    case 'release_likely_late':
      return interpolate(s.releaseLikelyLate, { release: releaseLabel(locale, line.release), likely: longDate(locale, line.likely), due: longDate(locale, line.due) });
    case 'client_reordered':
      return pluralise(locale, s.clientReordered, line.count);
    case 'client_asked':
      return interpolate(s.clientAsked, { text: own(locale, line.text) });
    case 'newly_shared':
      return interpolate(s.newlyShared[line.what], { name: line.what === 'release' ? releaseLabel(locale, line.name) : own(locale, line.name) });
    case 'item_stuck':
      return interpolate(s.itemStuck, { item: line.item });
    case 'rule_changed':
      return interpolate(s.ruleChanged, { date: longDate(locale, line.on), version: number(locale, line.version) });
  }
}

/** An agile readiness key's name. */
export function agileReadinessName(locale: Locale, key: keyof typeof en.agile.readiness.keys): string {
  return words(locale).readiness.keys[key];
}

/** An agile readiness item's reason (packages/domain `AgileReadinessItem`). */
export function agileReadinessReasonText(locale: Locale, item: { reason: keyof typeof en.agile.readiness.reasons; count: number | null; release: string | null }): string {
  const message = words(locale).readiness.reasons[item.reason] as string | Plural;
  const params = { release: item.release ?? '' };
  return typeof message === 'string' ? interpolate(message, params) : pluralise(locale, message, item.count ?? 0, params);
}

// ---------------------------------------------------------------------------------------------
// The charts' marks and their lists (section 12), for the app's drawing and a report's files
// ---------------------------------------------------------------------------------------------

const rituals = (locale: Locale) => all(locale).rituals;

/** The burndown's words as plain data a report can hold: each addition's label, the values shown, and each day's name both ways. */
export interface BurndownMarkWords {
  added: { day: string; amount: number; text: string }[];
  values: { value: number; text: string }[];
  today: string;
  late: string;
  /**
   * Each day of the axis: its date ("28 Feb") and the number of its date alone ("1"). A report made
   * before the numbers were drawn holds the weekday's initial in their place, which is no longer drawn.
   */
  days: { day: string; date: string; number?: string; initial?: string }[];
}

export function burndownMarkWords(locale: Locale, b: { days: readonly string[]; after?: readonly string[]; start: number; now: number | null; left?: readonly { day: string; left: number }[]; added: readonly { day: string; amount: number }[] }): BurndownMarkWords {
  const shown = [b.start, ...(b.now === null ? [] : [b.now]), ...(b.left && b.left.length > 0 ? [b.left.at(-1)!.left] : [])];
  return {
    added: b.added.map((a) => ({ day: a.day, amount: a.amount, text: burndownAddedLabel(locale, a.amount, a.day) })),
    values: [...new Set(shown)].map((value) => ({ value, text: number(locale, value) })),
    today: all(locale).visuals.today,
    late: words(locale).burndown.late,
    days: [...b.days, ...(b.after ?? [])].map((day) => ({ day, date: shortDate(locale, day), number: number(locale, Number(day.slice(8, 10))) })),
  };
}

/**
 * The burndown's words as packages/charts draws them: a day named by its date in full ("28 Feb"), or by
 * its date's number alone ("1") where the layout leaves the month to the first day and today.
 */
export function burndownWordsOf(w: BurndownMarkWords) {
  return {
    added: (amount: number, day: string) => w.added.find((a) => a.day === day && a.amount === amount)?.text ?? '',
    value: (value: number) => w.values.find((v) => v.value === value)?.text ?? String(value),
    today: w.today,
    late: w.late,
    day: (day: string, full: boolean) => {
      const d = w.days.find((x) => x.day === day);
      return d ? (full ? d.date : (d.number ?? d.date)) : '';
    },
  };
}

/** Each working day's work left, in reading order: the burndown as a list. */
export function burndownListRows(locale: Locale, b: { unit: CountUnitWord; left: readonly { day: string; left: number }[]; now: number | null }, today: string): string[] {
  const c = rituals(locale).charts;
  const row = (day: string, left: number) => interpolate(c.dayLeft, { date: longDate(locale, day), left: amountPhrase(locale, b.unit, left) });
  return [...b.left.map((l) => row(l.day, l.left)), ...(b.now === null ? [] : [row(today, b.now)])];
}

/** Done per sprint's words as plain data: the average's label, the values shown, each sprint's name and dates, and the words that name the bars. */
export interface VelocityMarkWords {
  average: string | null;
  values: { value: number; text: string }[];
  sprints: { number: number; name: string; dates: string }[];
  /**
   * "Planned 16" and "Done 13" over the first sprint's bars, and "Planned · Done" under them on a
   * phone; absent from a report made before they were drawn.
   */
  named?: { planned: { value: number; text: string }[]; done: { value: number; text: string }[]; key: string };
}

export function velocityMarkWords(locale: Locale, v: { average: number | null; sprints: readonly { number: number; startsOn: string; endsOn: string; planned: number | null; done: number }[] }): VelocityMarkWords {
  const c = rituals(locale).charts;
  const values = [...new Set(v.sprints.flatMap((s) => [s.done, ...(s.planned === null ? [] : [s.planned])]))];
  const planned = [...new Set(v.sprints.flatMap((s) => (s.planned === null ? [] : [s.planned])))];
  const done = [...new Set(v.sprints.map((s) => s.done))];
  return {
    average: v.average === null ? null : velocityAverageLabel(locale, v.average),
    values: values.map((value) => ({ value, text: number(locale, value) })),
    sprints: v.sprints.map((s) => ({ number: s.number, name: sprintName(locale, s.number), dates: interpolate(c.sprintDates, { from: shortDate(locale, s.startsOn), to: shortDate(locale, s.endsOn) }) })),
    named: {
      planned: planned.map((value) => ({ value, text: interpolate(c.plannedValue, { value: number(locale, value) }) })),
      done: done.map((value) => ({ value, text: interpolate(c.doneValue, { value: number(locale, value) }) })),
      key: c.plannedDone,
    },
  };
}

/** Done per sprint's words as packages/charts draws them: a bar's value, naming its bar where the layout asks. */
export function velocityWordsOf(w: VelocityMarkWords) {
  const plain = (value: number) => w.values.find((x) => x.value === value)?.text ?? String(value);
  return {
    average: w.average,
    value: (value: number, bar?: 'planned' | 'done', named?: boolean) => (named && bar ? (w.named?.[bar].find((x) => x.value === value)?.text ?? plain(value)) : plain(value)),
    sprint: (n: number) => w.sprints.find((s) => s.number === n)?.name ?? String(n),
    dates: (n: number) => w.sprints.find((s) => s.number === n)?.dates ?? '',
    key: w.named?.key ?? null,
  };
}

/** Each closed sprint's planned and done, in reading order: done per sprint as a list. */
export function velocityListRows(locale: Locale, v: { unit: CountUnitWord; sprints: readonly { number: number; planned: number | null; done: number }[] }): string[] {
  const c = rituals(locale).charts;
  return v.sprints.map((s) =>
    s.planned === null
      ? interpolate(c.sprintDoneOnly, { sprint: sprintName(locale, s.number), done: amountPhrase(locale, v.unit, s.done) })
      : interpolate(c.sprintDone, { sprint: sprintName(locale, s.number), planned: number(locale, s.planned), done: amountPhrase(locale, v.unit, s.done) }),
  );
}

/** A release's name as a reader reads it: its own, or "Release {n}" in their language. */
export function releaseNameOf(locale: Locale, r: { name: string; number: number }): string {
  return r.name || releaseName(locale, r.number);
}

/**
 * The release progress chart's words: its likely and planned dates, its milestone's due date with its
 * clause, "Likely after its due date", "Today", its scope at the scope line's end ("96 points"), what
 * was done by today ("60"), and the name of each sprint on its axis.
 */
export function burnupMarkWords(
  locale: Locale,
  r: Pick<ReleaseForWords, 'case' | 'likely' | 'plannedOn'> & Partial<Pick<ReleaseForWords, 'unit' | 'scope' | 'done'>>,
  due: { date: string; source: string | null } | null,
  sprints: readonly number[] = [],
) {
  const c = rituals(locale).charts;
  return {
    likely: r.case === 'forecast' && r.likely ? interpolate(c.likelyOn, { date: shortDate(locale, r.likely) }) : null,
    planned: r.plannedOn ? interpolate(c.plannedOn, { date: shortDate(locale, r.plannedOn) }) : null,
    due: due ? (due.source ? interpolate(c.due, { date: formatDate(locale, due.date, 'medium'), source: contractSource(locale, due.source) }) : interpolate(c.dueOnly, { date: formatDate(locale, due.date, 'medium') })) : null,
    late: words(locale).backlog.afterDue,
    today: all(locale).visuals.today,
    scope: r.unit !== undefined && r.scope !== undefined ? amountPhrase(locale, r.unit, r.scope) : null,
    done: r.done !== undefined ? number(locale, r.done) : null,
    sprints: sprints.map((n) => ({ number: n, name: sprintName(locale, n) })),
  };
}

/** A release's figures in reading order: done of scope, then its planned and likely dates. */
export function releaseListRows(locale: Locale, r: ReleaseForWords): string[] {
  const c = rituals(locale).charts;
  return [
    interpolate(c.releaseDone, { release: own(locale, releaseNameOf(locale, r)), done: number(locale, r.done), scope: amountPhrase(locale, r.unit, r.scope, 'of') }),
    ...(r.plannedOn ? [interpolate(c.plannedOn, { date: longDate(locale, r.plannedOn) })] : []),
    ...(r.case === 'forecast' && r.likely ? [interpolate(c.likelyAtPace, { date: longDate(locale, r.likely) })] : []),
  ];
}
