/**
 * The contract's calendar (docs/living-plans.md 4). A rule says how a date follows from its
 * source; dates are computed whenever the calendar is read and never stored, so a new reading or a
 * change to the plan never leaves a stale date behind. Every date names its source, a date on a
 * non-working day is flagged and never moved, and a disputed date shows every candidate without
 * picking one.
 */
import { dayOffOf, type DayOff } from './dayOff';
import { SIDES, isIsoDate, type Side } from './contract';
import { resolveFactLink, worstState, type CurrentFact, type FactLink, type FactLinkState } from './factLink';
import { foldText } from './textFold';
import { readTiming, type DueEvent, type DueMode, type Offset, type Rhythm, type TimingReading } from './timing';
import type { Delivered } from './trouble';
import { addCalendarDays, addMonthsClamped, addWorkingDays, monthOf, type WorkCalendar } from './workCalendar';

/** A reminder starts this many working days before its date unless the manager changes it. */
export const DEFAULT_REMIND_DAYS = 5;

export const DUE_KINDS = ['duty', 'report', 'meeting'] as const;
export type DueKind = (typeof DUE_KINDS)[number];

export const DUE_RULE_SOURCES = ['fact', 'clause', 'manager'] as const;
export type DueRuleSource = (typeof DUE_RULE_SOURCES)[number];

export const DUE_RULE_STATUSES = ['active', 'stopped', 'off_calendar'] as const;
export type DueRuleStatus = (typeof DUE_RULE_STATUSES)[number];

export const DUE_MARK_STATUSES = ['done', 'not_needed'] as const;
export type DueMarkStatus = (typeof DUE_MARK_STATUSES)[number];

export const ON_SILENCE = ['nothing', 'deemed_accepted'] as const;
export type OnSilence = (typeof ON_SILENCE)[number];

/** A passage a fact or an issue cites, with the clause it belongs to. */
export interface CitedSpan {
  passageId: string;
  clause: string | null;
}

export type DueAnchor =
  | { kind: 'fact'; link: FactLink }
  /** A task of the Project plan. The id becomes null when the task is deleted: the rule then needs a new anchor. */
  | { kind: 'task_start' | 'task_finish'; taskId: string | null }
  | { kind: 'date'; on: string };

export interface DueRule {
  id: string;
  kind: DueKind;
  /** Null only when the rule keeps a fact off the calendar. */
  mode: DueMode | null;
  label: string;
  owedBy: Side;
  source: DueRuleSource;
  /** The obligation or deliverable it dates. */
  fact: FactLink | null;
  anchor: DueAnchor | null;
  offset: Offset | null;
  every: Rhythm | null;
  /** The first date of a repeating rule, typed by the manager. */
  firstOn: string | null;
  untilOn: string | null;
  event: DueEvent | null;
  onSilence: OnSilence;
  /** The clause that makes a client's silence count as accepting (clause 7.3 in the demo). */
  silence: FactLink | null;
  remindDays: number;
  status: DueRuleStatus;
  /** The project's date when the rule was confirmed: dates before it are "Earlier". */
  confirmedOn: string;
  /** Who confirmed it, named as the source of a rule the manager entered. */
  confirmedByName: string;
  /** The clause it comes from, for its source label. */
  clause: string | null;
}

/** A confirmed fact as the calendar needs it: its date, if it has one, and the passages it cites. */
export interface DueFact extends CurrentFact {
  date: string | null;
  spans: readonly CitedSpan[];
}

/** An open issue from the reading. Dates are those code found in its quotes. */
export interface OpenIssue {
  findingId: string;
  title: string;
  kind: 'contradiction' | 'ambiguity' | 'gap';
  spans: readonly CitedSpan[];
  quoteDates: readonly DateCandidate[];
}

/** One that was settled: the date its answer holds to, of those its quotes give. */
export interface SettledIssue extends OpenIssue {
  holds: DateCandidate;
}

/** The date that holds once an issue was settled: the one of its quotes' dates that the answer writes. An answer that writes none of them, or more than one, settles no date. */
export function dateThatHolds(quoted: readonly DateCandidate[], answered: readonly string[]): DateCandidate | null {
  const said = quoted.filter((d) => answered.includes(d.date));
  return new Set(said.map((d) => d.date)).size === 1 ? said[0]! : null;
}

export interface DateCandidate {
  date: string;
  clause: string | null;
  /**
   * The document the clause is in when it is not the main agreement, by the short name its title
   * gives ("Annex B" for "Annex B: delivery schedule"), so the candidate reads "Annex B, B.2".
   */
  document?: string | null;
}

/**
 * How a candidate names the document its clause is in: nothing for the main agreement, whose clauses
 * are named alone, and otherwise the short name the document's own title gives before its colon
 * ("Annex B" for "Annex B: delivery schedule"), or the whole title when it has none.
 */
export function candidateDocument(kind: string, title: string): string | null {
  if (kind === 'contract') return null;
  const short = title.split(/[:：]/)[0]!.trim();
  return short || title.trim() || null;
}

/** A candidate date as a row shows it: flagged, like any date, when it falls on a non-working day. */
export interface CandidateDate extends DateCandidate {
  nonWorking: boolean;
}

/** Something that happened which an event rule counts from: a delivery, or a client request. */
export interface RecordedEvent {
  ruleId: string;
  on: string;
  subject: { kind: 'acceptance' | 'request'; id: string; label: string };
  /** The follow-up is finished: the delivery was answered, or the request assessed. */
  closed: boolean;
}

export interface DueMark {
  ruleId: string;
  occursOn: string;
  status: DueMarkStatus;
  note: string | null;
}

/** `written` is the place the plan's deadline was taken from, in the words it was entered with: "Annex B, B.5". */
export type SourceLabel =
  | { kind: 'clause'; clause: string | null }
  | { kind: 'written'; source: string }
  | { kind: 'plan'; taskName: string }
  | { kind: 'manager'; personName: string };

/** The clause number in a source written as "Clause 4.3"; null for an annex or a letter, which is named whole. */
export const clauseIn = (source: string | null): string | null => /^clause\s+(\S+)$/i.exec(source?.trim() ?? '')?.[1] ?? null;

/**
 * A date the calendar shows that no rule computes: a contract date the Project plan carries, or a
 * milestone it owes a party, or a payment due date from a payment request marked sent. They are marked
 * done in the plan or paid on their payment request, not on the calendar.
 */
export interface ExtraDate {
  source: 'plan' | 'payment';
  /** The task or the payment request. */
  id: string;
  on: string;
  /** Both dates while the contract gives two for it, the earliest as `on`. */
  candidates?: readonly DateCandidate[] | null;
  /** The open issues that hold them. */
  issueIds?: readonly string[];
  /** The day off its clause gives, where the plan carries the working day before it. */
  off?: DayOff | null;
  label: string;
  /** Null when the plan names no one who owes it. */
  owedBy: Side | null;
  sourceLabel: SourceLabel;
  done: boolean;
  /** The day it was done or paid; null while it is not, and when no day is recorded. */
  doneOn: string | null;
  /** There while it is a milestone delivered and waiting for its party (`deliveredOf` in trouble.ts): it is not late then, and nobody is reminded of it. */
  delivered?: Delivered | null;
  remindDays: number;
}

export interface DueContext {
  today: string;
  calendar: WorkCalendar;
  /** Repeating rules without an end run to here. */
  projectFinish: string;
  facts: readonly DueFact[];
  tasks: ReadonlyMap<string, { name: string; start: string; finish: string }>;
  issues: readonly OpenIssue[];
  /** Those that an answer settled on one of their dates: a fact that gives another has given way to it. */
  settled: readonly SettledIssue[];
  events: readonly RecordedEvent[];
  marks: readonly DueMark[];
  extra: readonly ExtraDate[];
}

/**
 * - upcoming: its reminder has not started;
 * - window: its reminder has started and the date has not passed;
 * - passed: the date passed after the rule was confirmed, and it is not marked;
 * - earlier: the date fell before the rule was confirmed, so it takes no reminder and is never late;
 * - marked: done or not needed, or, for a milestone of the plan, delivered and waiting for its party (`delivered`, E168).
 */
export type OccurrenceState = 'upcoming' | 'window' | 'passed' | 'earlier' | 'marked';

export interface Occurrence {
  ruleId: string | null;
  /** What a date belongs to, when it is not the rule itself: a delivery, a request, a plan task or a payment request. */
  subject: { kind: 'acceptance' | 'request' | 'task' | 'payment'; id: string; label: string } | null;
  /** The date, or the earliest candidate when it is disputed; null when it cannot be computed. */
  on: string | null;
  /** Every date the open issue's quotes give, with its clause, when the date is disputed. */
  candidates: readonly CandidateDate[] | null;
  nonWorking: boolean;
  /** The contract's day and the working day our work is due by, where that day is off. Whether another's is due earlier too the contract would have to say. */
  off: DayOff | null;
  remindFrom: string | null;
  state: OccurrenceState;
  /** `on`: the day it was done, where the plan or the payment records one; never the day it was due. */
  mark: { status: DueMarkStatus; note: string | null; on: string | null } | null;
  /** There for a milestone of the plan delivered and waiting for its party: it has no mark, and is neither late nor reminded of. */
  delivered?: Delivered;
  linkState: FactLinkState;
  /** The open issues the date relies on: those whose quotes hold dates first, then the rest. */
  issueIds: readonly string[];
}

export const CALENDAR_GROUPS = ['passed', 'coming_up', 'later', 'earlier', 'when_it_happens', 'always', 'needs_a_date'] as const;
export type CalendarGroup = (typeof CALENDAR_GROUPS)[number];

/**
 * Why a row needs a date:
 * - rule: a confirmed obligation or deliverable has no rule yet;
 * - source: a fact the rule relies on is no longer among the confirmed facts;
 * - anchor: the rule has no anchor, or its task was deleted;
 * - date: what it counts from has no date.
 */
export type NeedsReason = 'rule' | 'source' | 'anchor' | 'date';

export interface CalendarRow {
  group: CalendarGroup;
  /** The month of its date (YYYY-MM), for "Later"; null when it has no date. */
  month: string | null;
  source: 'fact' | 'rule' | 'plan' | 'review' | 'payment';
  occurrence: Occurrence | null;
  rule: DueRule | null;
  fact: FactLink | null;
  label: string;
  /** Null when no one is named as owing it. */
  owedBy: Side | null;
  sourceLabel: SourceLabel;
  /** The Project plan task the date follows, or that carries the same date of the contract. */
  planTask: { id: string; name: string; edge: 'start' | 'finish' } | null;
  /** The plan's own dated task that has no row of its own, since this one gives the same day of the same clause. */
  standsFor: { id: string; name: string } | null;
  needs: NeedsReason | null;
  /**
   * The worst state of the facts the row relies on, for every row, dated or not: "changed" shows
   * "Check again" on an "Always applies" or "When it happens" row as on a dated one.
   */
  linkState: FactLinkState;
  /** The open issues the row relies on, for every row, dated or not. */
  issueIds: readonly string[];
}

export interface CalendarView {
  groups: Record<CalendarGroup, CalendarRow[]>;
}

export interface UnplacedFact {
  fact: FactLink;
  kind: 'obligation' | 'deliverable';
  owedBy: Side;
  clause: string | null;
}

// ---------------------------------------------------------------------------------------------
// Computing one date
// ---------------------------------------------------------------------------------------------

const NO_OFFSET: Offset = { n: 0, unit: 'calendar_days', direction: 'after' };

/** A date moved by an offset. Working days do not count the anchor day; months clamp to the month's end. */
export function addOffset(date: string, offset: Offset, cal: WorkCalendar): string {
  const n = offset.direction === 'before' ? -offset.n : offset.n;
  switch (offset.unit) {
    case 'calendar_days':
      return addCalendarDays(date, n);
    case 'working_days':
      return addWorkingDays(date, n, cal);
    case 'weeks':
      return addCalendarDays(date, 7 * n);
    case 'months':
      return addMonthsClamped(date, n);
    case 'hours':
      throw new RangeError('An offset in hours is a duration, never a date');
  }
}

/** The day a date's reminder starts: working days before it, counted back from the working day before a non-working date. */
export function remindFrom(on: string, remindDays: number, cal: WorkCalendar): string {
  const base = cal.isWorkday(on) ? on : cal.previousWorkday(on);
  return addWorkingDays(base, -remindDays, cal);
}

/** The last day of the client's review of a delivery, from the delivery rule. */
export function reviewDue(deliveredOn: string, rule: DueRule, cal: WorkCalendar): string {
  if (!rule.offset || rule.offset.unit === 'hours') throw new RangeError('A review rule needs an offset in days, weeks or months');
  return addOffset(deliveredOn, rule.offset, cal);
}

function byCandidateDate(a: DateCandidate, b: DateCandidate): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return (a.document ?? '').localeCompare(b.document ?? '') || (a.clause ?? '').localeCompare(b.clause ?? '');
}

interface Dispute {
  /** Those whose quotes hold dates first, then the rest, each in id order, whatever order the issues came in. */
  issueIds: string[];
  /** Every date in their quotes, once each, in date order. */
  dates: DateCandidate[];
}

/** A fact as a dispute sees it: the passages it cites and its own date. */
type CitedFact = Pick<DueFact, 'spans' | 'date'>;

/**
 * Whether an open contradiction or ambiguity concerns a fact. A citation names no part of its
 * passage finer than the passage, and one passage can hold several dates (Annex B.2 holds three
 * milestones), so an issue whose quotes hold dates concerns a dated fact only when the fact's own
 * date is among them.
 */
function concerns(issue: OpenIssue, fact: CitedFact): boolean {
  if (issue.kind === 'gap' || !issue.spans.some((s) => fact.spans.some((f) => f.passageId === s.passageId))) return false;
  return fact.date === null || issue.quoteDates.length === 0 || issue.quoteDates.some((d) => d.date === fact.date);
}

/**
 * Every open contradiction or ambiguity that concerns one of these facts, and the dates in all of
 * their quotes. All of them count, so no date drops out because of the order the issues came in.
 */
function disputeOf(facts: readonly CitedFact[], issues: readonly OpenIssue[]): Dispute {
  const citing = issues.filter((i) => facts.some((f) => concerns(i, f)));
  const unique = new Map<string, DateCandidate>();
  for (const issue of citing) for (const d of issue.quoteDates) unique.set(`${d.date}|${d.document ?? ''}|${d.clause ?? ''}`, d);
  const ids = (withDates: boolean) =>
    [...new Set(citing.filter((i) => i.quoteDates.length > 0 === withDates).map((i) => i.findingId))].sort();
  return { issueIds: [...ids(true), ...ids(false)], dates: [...unique.values()].sort(byCandidateDate) };
}

/** What settled that another date of the contract holds, and not the one this fact gives. */
export const gaveWay = <S extends SettledIssue>(fact: CitedFact, settled: readonly S[]): S | null =>
  fact.date === null ? null : (settled.find((i) => concerns(i, fact) && i.quoteDates.some((d) => d.date === fact.date) && i.holds.date !== fact.date) ?? null);

/** The fact a link names, when it is still among the confirmed facts. */
function factsOf(link: FactLink | null, facts: readonly DueFact[]): DueFact[] {
  const fact = link ? resolveFactLink(link, facts).fact : null;
  return fact ? [fact] : [];
}

/** The open issues a rule relies on: those concerning its own fact, its anchor's fact or its silence clause. */
function ruleIssueIds(rule: DueRule, ctx: DueContext): string[] {
  const anchor = rule.anchor?.kind === 'fact' ? rule.anchor.link : null;
  return disputeOf([rule.fact, anchor, rule.silence].flatMap((l) => factsOf(l, ctx.facts)), ctx.issues).issueIds;
}

/** The state of every fact link a rule relies on, the worst first. */
export function ruleLinkState(rule: DueRule, facts: readonly CurrentFact[]): FactLinkState {
  const links = [rule.fact, rule.anchor?.kind === 'fact' ? rule.anchor.link : null, rule.silence].filter((l): l is FactLink => l !== null);
  return worstState(links.map((l) => resolveFactLink(l, facts).state));
}

/**
 * The date a rule counts from. A fact anchor that open issues dispute gives the dates in all of
 * their quotes as candidates. A deleted task, a missing anchor or a fact that is gone gives no
 * date.
 */
export function anchorDate(
  rule: DueRule,
  ctx: DueContext,
): { on: string | null; candidates: readonly DateCandidate[] | null; linkState: FactLinkState; issueIds: readonly string[] } {
  const anchor = rule.anchor;
  const none = { candidates: null, linkState: 'current' as const, issueIds: [] };
  if (!anchor) return { on: null, ...none };
  switch (anchor.kind) {
    case 'date':
      return { on: anchor.on, ...none };
    case 'task_start':
    case 'task_finish': {
      const task = anchor.taskId === null ? undefined : ctx.tasks.get(anchor.taskId);
      if (!task) return { on: null, ...none };
      return { on: anchor.kind === 'task_start' ? task.start : task.finish, ...none };
    }
    case 'fact': {
      const { state, fact } = resolveFactLink(anchor.link, ctx.facts);
      if (!fact) return { on: null, candidates: null, linkState: state, issueIds: [] };
      const dispute = disputeOf([fact], ctx.issues);
      const candidates = dispute.dates.length > 0 ? dispute.dates : null;
      return { on: candidates ? candidates[0]!.date : (gaveWay(fact, ctx.settled)?.holds.date ?? fact.date), candidates, linkState: state, issueIds: dispute.issueIds };
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Occurrences
// ---------------------------------------------------------------------------------------------

/** No rule repeats more often than weekly, so ten years of occurrences is a safe bound. */
const MAX_REPEATS = 520;

function stateOf(on: string, confirmedOn: string | null, marked: boolean, reminder: string, today: string): OccurrenceState {
  if (marked) return 'marked';
  if (confirmedOn !== null && on < confirmedOn) return 'earlier';
  if (on < today) return 'passed';
  return reminder <= today ? 'window' : 'upcoming';
}

function dated(
  ctx: DueContext,
  input: {
    ruleId: string | null;
    subject: Occurrence['subject'];
    on: string;
    candidates: readonly DateCandidate[] | null;
    remindDays: number;
    confirmedOn: string | null;
    mark: Occurrence['mark'];
    delivered?: Delivered;
    owedBy: Side | null;
    /** As the plan's clause gives it, before the day itself is asked. */
    off?: DayOff | null;
    linkState: FactLinkState;
    issueIds: readonly string[];
  },
): Occurrence {
  const { on, confirmedOn } = input;
  const reminder = remindFrom(on, input.remindDays, ctx.calendar);
  const earlier = confirmedOn !== null && on < confirmedOn;
  return {
    ruleId: input.ruleId,
    subject: input.subject,
    on,
    candidates: input.candidates && input.candidates.map((c) => ({ ...c, nonWorking: !ctx.calendar.isWorkday(c.date) })),
    nonWorking: !ctx.calendar.isWorkday(on),
    off: input.candidates ? null : (input.off ?? (input.owedBy === 'supplier' || input.owedBy === 'both' ? dayOffOf(on, ctx.calendar) : null)),
    remindFrom: earlier ? null : reminder,
    state: stateOf(on, confirmedOn, input.mark !== null || input.delivered !== undefined, reminder, ctx.today),
    mark: input.mark,
    ...(input.delivered ? { delivered: input.delivered } : {}),
    linkState: input.linkState,
    issueIds: input.issueIds,
  };
}

function undated(rule: DueRule, linkState: FactLinkState, issueIds: readonly string[]): Occurrence {
  return { ruleId: rule.id, subject: null, on: null, candidates: null, nonWorking: false, off: null, remindFrom: null, state: 'upcoming', mark: null, linkState, issueIds };
}

function markFor(ctx: DueContext, ruleId: string, on: string): Occurrence['mark'] {
  const mark = ctx.marks.find((m) => m.ruleId === ruleId && m.occursOn === on);
  return mark ? { status: mark.status, note: mark.note, on: null } : null;
}

/**
 * The dates of an active rule within a window. A rule that cannot be dated (its source is gone,
 * its anchor is missing, or it has no first date or no step) gives one occurrence with no date. An event rule
 * gives one date per recorded event, except in hours, which are a duration and never a date.
 */
export function occurrences(rule: DueRule, ctx: DueContext, window: { from: string; to: string }): Occurrence[] {
  if (rule.status !== 'active' || rule.mode === null || rule.mode === 'ongoing') return [];
  const linkState = ruleLinkState(rule, ctx.facts);
  const issueIds = ruleIssueIds(rule, ctx);
  if (linkState === 'gone') return [undated(rule, linkState, issueIds)];
  const inWindow = (on: string) => on >= window.from && on <= window.to;
  const base = { ruleId: rule.id, remindDays: rule.remindDays, confirmedOn: rule.confirmedOn, linkState, issueIds, owedBy: rule.kind === 'meeting' ? null : rule.owedBy };

  switch (rule.mode) {
    case 'once': {
      const anchor = anchorDate(rule, ctx);
      if (anchor.on === null) return [undated(rule, linkState, issueIds)];
      const offset = rule.offset ?? NO_OFFSET;
      const candidates = anchor.candidates ? anchor.candidates.map((c) => ({ ...c, date: addOffset(c.date, offset, ctx.calendar) })).sort(byCandidateDate) : null;
      const on = candidates ? candidates[0]!.date : addOffset(anchor.on, offset, ctx.calendar);
      if (!inWindow(on)) return [];
      return [dated(ctx, { ...base, subject: null, on, candidates, mark: markFor(ctx, rule.id, on) })];
    }
    case 'repeats': {
      // A step below one week or month would repeat the same date: the rule cannot be dated.
      if (!rule.firstOn || !rule.every || !Number.isInteger(rule.every.n) || rule.every.n < 1) return [undated(rule, linkState, issueIds)];
      // The first date the manager typed always shows, even past the project's finish; the repeats stop there.
      const end = rule.untilOn ?? (ctx.projectFinish > rule.firstOn ? ctx.projectFinish : rule.firstOn);
      const until = end < window.to ? end : window.to;
      const out: Occurrence[] = [];
      for (let k = 0; k < MAX_REPEATS; k++) {
        // Always counted from the first date, so month-end clamping never drifts.
        const on = rule.every.unit === 'weeks' ? addCalendarDays(rule.firstOn, 7 * rule.every.n * k) : addMonthsClamped(rule.firstOn, rule.every.n * k);
        if (on > until) break;
        if (on >= window.from) out.push(dated(ctx, { ...base, subject: null, on, candidates: null, mark: markFor(ctx, rule.id, on) }));
      }
      return out;
    }
    case 'on_event': {
      if (rule.offset?.unit === 'hours') return [];
      return ctx.events
        .filter((e) => e.ruleId === rule.id)
        .map((e) => ({ e, on: rule.offset ? addOffset(e.on, rule.offset, ctx.calendar) : e.on }))
        .filter(({ on }) => inWindow(on))
        .sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0))
        .map(({ e, on }) =>
          dated(ctx, { ...base, subject: e.subject, on, candidates: null, mark: e.closed ? { status: 'done', note: null, on: null } : markFor(ctx, rule.id, on) }),
        );
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The calendar view
// ---------------------------------------------------------------------------------------------

/** A window for occurrences() that holds every date a rule gives. */
export const ALL_DATES: Readonly<{ from: string; to: string }> = { from: '0001-01-01', to: '9999-12-31' };

function sourceLabelOf(rule: DueRule): SourceLabel {
  return rule.source === 'manager' ? { kind: 'manager', personName: rule.confirmedByName } : { kind: 'clause', clause: rule.clause };
}

function planTaskOf(rule: DueRule, ctx: DueContext): CalendarRow['planTask'] {
  const anchor = rule.anchor;
  if (!anchor || (anchor.kind !== 'task_start' && anchor.kind !== 'task_finish') || anchor.taskId === null) return null;
  const task = ctx.tasks.get(anchor.taskId);
  return task ? { id: anchor.taskId, name: task.name, edge: anchor.kind === 'task_start' ? 'start' : 'finish' } : null;
}

function needsOf(rule: DueRule, ctx: DueContext, occurrence: Occurrence): NeedsReason {
  if (occurrence.linkState === 'gone') return 'source';
  if (rule.mode === 'once' && (!rule.anchor || ((rule.anchor.kind === 'task_start' || rule.anchor.kind === 'task_finish') && !planTaskOf(rule, ctx)))) return 'anchor';
  return 'date';
}

/**
 * Where a dated row sits: by its state, and otherwise in its own group ("Later", or "When it happens"
 * for events). A date gone by is never among those coming up.
 */
function place(occurrence: Occurrence, own: 'later' | 'when_it_happens', today: string): CalendarGroup {
  switch (occurrence.state) {
    case 'earlier':
      return 'earlier';
    case 'passed':
      return 'passed';
    case 'window':
      return 'coming_up';
    case 'marked':
      return occurrence.on !== null && occurrence.on < today ? 'earlier' : own;
    case 'upcoming':
      return own;
  }
}

function byDate(a: CalendarRow, b: CalendarRow): number {
  const x = a.occurrence?.on ?? '';
  const y = b.occurrence?.on ?? '';
  if (x !== y) return x < y ? -1 : 1;
  return a.label.localeCompare(b.label);
}

/** The rows that are dated, in the order a page reads them. */
const DATED_GROUPS = ['passed', 'coming_up', 'later', 'earlier'] as const;

/**
 * Whether a confirmed rule's row already says what the plan says of the same clause: one date of the
 * contract, read in two places. Where they differ, in the day, or because one is done or late and the
 * other is not, both rows stand.
 */
function saysSameAs(row: CalendarRow, x: ExtraDate, occurrence: Occurrence): boolean {
  if (x.source !== 'plan' || x.sourceLabel.kind !== 'written' || row.source !== 'rule' || row.sourceLabel.kind !== 'clause') return false;
  const clause = clauseIn(x.sourceLabel.source);
  return clause !== null && row.sourceLabel.clause === clause && row.occurrence?.on === occurrence.on && row.occurrence?.state === occurrence.state;
}

/**
 * The whole calendar, in the groups of docs/living-plans.md 4.1. Rules stopped or kept off the
 * calendar are left out; facts with no rule yet are listed under "Needs a date". A contract date the
 * plan carries that a confirmed rule also gives, in the same state, stands once: the rule's row, with
 * the plan's task to open from it. It stands for one task of the plan: a second one on the same clause
 * and day keeps its own row, and of two, the one named as the rule is goes with it.
 */
export function calendarView(rules: readonly DueRule[], unplaced: readonly UnplacedFact[], ctx: DueContext): CalendarView {
  const groups: Record<CalendarGroup, CalendarRow[]> = { passed: [], coming_up: [], later: [], earlier: [], when_it_happens: [], always: [], needs_a_date: [] };
  for (const u of unplaced) {
    groups.needs_a_date.push({
      group: 'needs_a_date', month: null, source: 'fact', occurrence: null, rule: null, fact: u.fact, label: u.fact.label, owedBy: u.owedBy,
      sourceLabel: { kind: 'clause', clause: u.clause }, planTask: null, standsFor: null, needs: 'rule',
      linkState: resolveFactLink(u.fact, ctx.facts).state, issueIds: disputeOf(factsOf(u.fact, ctx.facts), ctx.issues).issueIds,
    });
  }
  const push = (rule: DueRule, group: CalendarGroup, occurrence: Occurrence | null, needs: NeedsReason | null, source: CalendarRow['source'] = 'rule') => {
    groups[group].push({
      group, month: occurrence?.on ? monthOf(occurrence.on) : null, source, occurrence, rule, fact: rule.fact, label: rule.label, owedBy: rule.owedBy,
      sourceLabel: sourceLabelOf(rule), planTask: planTaskOf(rule, ctx), standsFor: null, needs,
      linkState: ruleLinkState(rule, ctx.facts), issueIds: ruleIssueIds(rule, ctx),
    });
  };

  for (const rule of rules) {
    if (rule.status !== 'active' || rule.mode === null) continue;
    const linkState = ruleLinkState(rule, ctx.facts);
    if (linkState === 'gone') {
      push(rule, 'needs_a_date', undated(rule, linkState, ruleIssueIds(rule, ctx)), 'source');
      continue;
    }
    if (rule.mode === 'ongoing') {
      push(rule, 'always', null, null);
      continue;
    }
    const dates = occurrences(rule, ctx, ALL_DATES);
    if (rule.mode === 'on_event') {
      push(rule, 'when_it_happens', null, null);
      for (const o of dates) push(rule, place(o, 'when_it_happens', ctx.today), o, null, o.subject?.kind === 'acceptance' ? 'review' : 'rule');
      continue;
    }
    const undatedOne = dates.find((o) => o.on === null);
    if (undatedOne || dates.length === 0) {
      push(rule, 'needs_a_date', undatedOne ?? undated(rule, linkState, ruleIssueIds(rule, ctx)), undatedOne ? needsOf(rule, ctx, undatedOne) : 'date');
      continue;
    }
    for (const o of dates) push(rule, place(o, 'later', ctx.today), o, null);
  }

  const extra = ctx.extra.map((x) => ({
    x,
    occurrence: dated(ctx, {
      ruleId: null, subject: { kind: x.source === 'plan' ? 'task' : 'payment', id: x.id, label: x.label }, on: x.on, candidates: x.candidates ?? null,
      remindDays: x.remindDays, confirmedOn: null, mark: x.done ? { status: 'done', note: null, on: x.doneOn } : null, linkState: 'current', issueIds: x.issueIds ?? [], owedBy: x.owedBy, off: x.off,
      ...(!x.done && x.delivered ? { delivered: x.delivered } : {}),
    }),
  }));
  const ruleRows = DATED_GROUPS.flatMap((g) => groups[g]);
  const named = (r: CalendarRow, x: ExtraDate) => titleKey(r.label) === titleKey(x.label);
  const sameRow = ({ x, occurrence }: (typeof extra)[number]) => {
    const same = ruleRows.filter((r) => saysSameAs(r, x, occurrence) && (r.planTask === null || r.planTask.id === x.id));
    return same.find((r) => r.planTask?.id === x.id) ?? same.find((r) => named(r, x)) ?? same[0];
  };
  const takesByName = (e: (typeof extra)[number]) => ruleRows.some((r) => saysSameAs(r, e.x, e.occurrence) && (r.planTask?.id === e.x.id || named(r, e.x)));
  for (const { x, occurrence } of [...extra.filter(takesByName), ...extra.filter((e) => !takesByName(e))]) {
    const same = sameRow({ x, occurrence });
    if (same) {
      same.planTask ??= { id: x.id, name: x.label, edge: 'finish' };
      same.standsFor = { id: x.id, name: x.label };
      if (same.occurrence?.mark?.status === 'done' && x.doneOn) same.occurrence = { ...same.occurrence, mark: { ...same.occurrence.mark, on: x.doneOn } };
      continue;
    }
    const group = place(occurrence, 'later', ctx.today);
    groups[group].push({
      group, month: monthOf(x.on), source: x.source, occurrence, rule: null, fact: null, label: x.label, owedBy: x.owedBy, sourceLabel: x.sourceLabel,
      planTask: null, standsFor: null, needs: null, linkState: 'current', issueIds: x.issueIds ?? [],
    });
  }

  for (const g of DATED_GROUPS) groups[g].sort(byDate);
  // With no reminder started, what comes up is the next date there is, whichever group it waited in.
  if (groups.coming_up.length === 0) {
    const next = [...groups.later, ...groups.when_it_happens].filter((r) => r.occurrence?.state === 'upcoming').sort(byDate)[0];
    if (next) {
      const own = next.group;
      groups[own] = groups[own].filter((r) => r !== next);
      groups.coming_up = [{ ...next, group: 'coming_up' }];
    }
  }
  return { groups };
}

/**
 * What a home page shows of the calendar: the dates gone by and not marked, then those coming up, up
 * to `limit` of each and the earliest first. Each row's group says which it is.
 */
export function comingUp(view: CalendarView, limit = 5): CalendarRow[] {
  return [...view.groups.passed.slice(0, limit), ...view.groups.coming_up.slice(0, limit)];
}

// ---------------------------------------------------------------------------------------------
// Proposing a rule from a fact
// ---------------------------------------------------------------------------------------------

/**
 * Why nothing is proposed:
 * - word_digit_mismatch: a number's words and digits disagree, as in "ten (11)";
 * - notice_period_differs: the fact's notice period gives another number of days than its due rule.
 */
export type ProposalConflict = 'word_digit_mismatch' | 'notice_period_differs';

export interface RuleProposal {
  rule: Partial<DueRule>;
  basis: string[];
  unread: string[];
  conflict: ProposalConflict | null;
  /** Set when the anchor phrase is, word for word, the title of exactly one dated fact. */
  anchorMatched: 'exact_title' | null;
  /**
   * The fact's notice period in days, and how it fits the proposal: it matches the offset, it
   * differs from it, or nothing proposed uses it (the manager then chooses its unit and what it
   * counts from). Null when the fact gives none.
   */
  notice: { days: number; fits: 'matches' | 'differs' | 'unused' } | null;
}

/**
 * A title for exact matching: folded, with "the" and the Arabic article dropped, so "the Start
 * Date" matches "Start Date". Nothing looser: anchors are never matched by similar words.
 */
function titleKey(title: string): string {
  return foldText(title)
    .text.replace(/^[\s.,;:"'()]+|[\s.,;:"'()]+$/g, '')
    .split(' ')
    .filter((w) => w !== 'the')
    .map((w) => (w.startsWith('ال') && w.length > 3 ? w.slice(2) : w))
    .join(' ');
}

function textField(fields: Record<string, unknown>, key: string): string | null {
  const value = fields[key];
  return typeof value === 'string' && value.trim() ? value : null;
}

/** The length of an offset in days, when it can be compared with a notice period in days. */
function offsetDays(offset: Offset): number | null {
  if (offset.unit === 'calendar_days' || offset.unit === 'working_days') return offset.n;
  return offset.unit === 'weeks' ? offset.n * 7 : null;
}

/**
 * Reads one field in the contract's language, or in the other language when the field is written
 * in it: the reading's fields are not always in the contract's language. A field that holds
 * phrases of both languages is read in the contract's, and the other phrases are reported unread.
 */
function readField(text: string, language: 'en' | 'ar'): TimingReading {
  const read = (r: TimingReading) => r.conflict !== null || Object.keys(r.proposal).length > 0;
  const own = readTiming(text, language);
  if (read(own)) return own;
  const other = readTiming(text, language === 'en' ? 'ar' : 'en');
  return read(other) ? other : own;
}

/**
 * Proposes a rule for a confirmed obligation or deliverable, read by the closed grammar from its
 * due rule and recurrence, and checked against its notice period. A date on the fact itself dates
 * it directly. The anchor is filled only when the phrase names another fact's title exactly;
 * anything else, and anything not read, is left for the manager and reported as unread.
 */
export function proposeRule(
  fact: { link: FactLink; kind: 'obligation' | 'deliverable'; fields: Record<string, unknown> },
  language: 'en' | 'ar',
  anchors: readonly { link: FactLink; title: string; date: string | null }[],
): RuleProposal {
  const owed = fact.fields.owedBy;
  const owedBy: Side = fact.kind === 'deliverable' ? 'supplier' : typeof owed === 'string' && (SIDES as readonly string[]).includes(owed) ? (owed as Side) : 'other';
  const rule: Partial<DueRule> = {
    kind: 'duty', label: fact.link.label, owedBy, source: 'fact', fact: fact.link, onSilence: 'nothing', silence: null,
    remindDays: DEFAULT_REMIND_DAYS, status: 'active',
  };
  const noticeDays = fact.kind === 'obligation' && typeof fact.fields.noticeDays === 'number' ? fact.fields.noticeDays : null;
  const unusedNotice: RuleProposal['notice'] = noticeDays === null ? null : { days: noticeDays, fits: 'unused' };
  const nothing = (unread: string[], conflict: ProposalConflict | null, notice = unusedNotice): RuleProposal => ({
    rule, basis: [], unread, conflict, anchorMatched: null, notice,
  });

  const dueDate = textField(fact.fields, 'dueDate');
  const dueRule = textField(fact.fields, 'dueRule');
  if (fact.kind === 'deliverable' && dueDate && isIsoDate(dueDate)) {
    // The date on the fact dates it; a due rule beside it is not combined with it but shown, unread, for the manager.
    return {
      rule: { ...rule, mode: 'once', anchor: { kind: 'fact', link: fact.link }, offset: NO_OFFSET },
      basis: [dueDate], unread: dueRule ? [dueRule.trim()] : [], conflict: null, anchorMatched: null, notice: null,
    };
  }

  const texts = (fact.kind === 'obligation' ? [textField(fact.fields, 'recurrence'), dueRule] : [dueRule]).filter((t): t is string => t !== null);
  const readings: TimingReading[] = texts.map((t) => readField(t, language));
  const unread = readings.flatMap((r) => r.unread);
  if (readings.some((r) => r.conflict)) return nothing(unread, 'word_digit_mismatch');

  const primary = readings.find((r) => Object.keys(r.proposal).length > 0);
  // A second reading that also proposes something cannot be combined with the first: it is left for the manager.
  for (const r of readings) if (r !== primary && Object.keys(r.proposal).length > 0) unread.push(...r.basis);
  if (!primary) return nothing(unread, null);

  const p = primary.proposal;
  let notice = unusedNotice;
  if (noticeDays !== null && p.offset) {
    // Two numbers for one period: neither is trusted over the other, so nothing is proposed.
    if (offsetDays(p.offset) !== noticeDays) return nothing(texts.map((t) => t.trim()), 'notice_period_differs', { days: noticeDays, fits: 'differs' });
    notice = { days: noticeDays, fits: 'matches' };
  }

  const proposed: Partial<DueRule> = { ...rule };
  if (p.mode) proposed.mode = p.mode;
  if (p.offset) proposed.offset = p.offset;
  if (p.every) proposed.every = p.every;
  if (p.event) proposed.event = p.event;
  let anchorMatched: RuleProposal['anchorMatched'] = null;
  if (p.anchorPhrase) {
    const key = titleKey(p.anchorPhrase);
    const matches = anchors.filter((a) => titleKey(a.title) === key);
    if (matches.length === 1) {
      proposed.anchor = { kind: 'fact', link: matches[0]!.link };
      anchorMatched = 'exact_title';
    } else {
      // The words name no single fact exactly ("testing starts"): the manager chooses the anchor.
      unread.push(p.anchorPhrase);
    }
  }
  return { rule: proposed, basis: primary.basis, unread, conflict: null, anchorMatched, notice };
}
