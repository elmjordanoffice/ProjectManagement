/**
 * "Since you last looked" (docs/reports-and-sponsor.md section 13; decision E29): what changed since
 * each person last cleared their list, for them alone and only what they may read. The server
 * composes the lines under the reader's own access; this module holds what does not need the
 * database: who gets which kind of line, the bounds of the list, which lines a space shows, and how
 * a day of the project's calendar is placed on the clock that `last_seen.seen_at` keeps.
 *
 * The list clears line by line. `last_seen` holds when the person last cleared it (`seen_at`) and
 * the lines opened since. The list's window is the newest 200 lines newer than `seen_at`, back at most
 * 30 days, opened or not; the list holds those of them not among the ids opened, newest first. `seen_at`
 * moves only when every line of the window is opened, and then to the time of its newest line, which
 * clears the earlier lines with it; a visit alone clears nothing.
 */
import { dayOnCalendar } from './reportDelivery';
import type { ProjectRole } from './roles';
import { addCalendarDays } from './workCalendar';

/** How far back the list reaches, in days (E29). */
export const SINCE_DAYS = 30;
/** How many lines the list holds at most (E29), so the ids opened never pass it either. */
export const SINCE_MAX_LINES = 200;
/** A long list shows the newest this many, then "Show more". */
export const SINCE_FIRST_SHOWN = 10;

/**
 * The spaces with a list of their own: Today's, beside "Coming up"; the sponsor's home, block 6; and
 * the homes of Plan and Run, whose visual says under its title what moved (docs/design-system.md
 * section 14.5). Each keeps its own `last_seen` row.
 */
export const SINCE_SPACES = ['today', 'plan', 'run', 'sponsor_home'] as const;
export type SinceSpace = (typeof SINCE_SPACES)[number];

/** The kinds of line of step 3c, one per row of section 13's table, with a task's changes split from a milestone marked done. */
const STEP_SINCE_KINDS = [
  'task_comment',
  'comment',
  'checkin',
  'task_changed',
  /** Their own work has other days because someone else's was given new ones (decision E183). */
  'task_moved',
  'milestone_done',
  'overdue',
  'baseline',
  'status',
  'note',
  'risk',
  'question',
  /** A decision someone made: what was decided, by whom and why, for everyone who may read it. */
  'answer',
  'report_prepared',
  'shared',
  'budget',
  'delivery',
  /** Phase 5b: a benefit's verdict, for those who read the benefit (docs/closure-and-portfolio.md section 5.10). */
  'benefit',
  /** Phase 5's join: the party's answer to a closure pack, for the managers and the sponsor it was shared with (section 4.8). */
  'pack_answer',
] as const;

/** The kinds a project with sprints adds (docs/delivery-and-agile.md section 17.6), given by `agileSinceKindsFor`. */
export const AGILE_SINCE_KINDS = [
  'sprint_started',
  'sprint_closed',
  'item_answered',
  'added_after_start',
  'release_delivered',
  'release_accepted',
  'release_likely_late',
  'client_reordered',
  'client_asked',
  /** What became of something the client's product owner asked for, for them alone. */
  'request_answered',
  'newly_shared',
  'item_stuck',
  'rule_changed',
] as const;

/** Every kind of line. */
export const SINCE_KINDS = [...STEP_SINCE_KINDS, ...AGILE_SINCE_KINDS] as const;
export type SinceKind = (typeof SINCE_KINDS)[number];
export type AgileSinceKind = (typeof AGILE_SINCE_KINDS)[number];

/**
 * Who reads the list, by what they may read: the project manager and co-manager; a team member; the
 * sponsor; a client or vendor representative; an observer; and the organisation's owners, admins and
 * portfolio leads without a project role, who read the status word only.
 */
export type SinceReader = 'manager' | 'team' | 'sponsor' | 'client_rep' | 'vendor_rep' | 'observer' | 'leader';

export function sinceReader(projectRole: ProjectRole | null): SinceReader {
  if (projectRole === null) return 'leader';
  if (projectRole === 'manager' || projectRole === 'co_manager') return 'manager';
  return projectRole;
}

/**
 * The kinds each reader gets (section 13's table). The sponsor never gets a check-in, and no reader
 * gets a people prompt, workload by person or the private review: no kind here comes from them.
 * - Comments: the managers every comment on a task or on the status, a risk, a decision or a report;
 *   a team member those on their own tasks and the replies to their comments; the sponsor the
 *   replies to theirs.
 * - Changes to tasks: the managers every task; a team member their tasks and those they wait on; the
 *   sponsor milestones done and contract deadlines changed; a client or vendor representative their
 *   side's commitments whose date changed.
 * - Work that moved because other work was given new days: whoever of our own people does it, as the
 *   team or a manager. Never the sponsor, a client or a vendor, whom somebody tells.
 * - Decisions made: the managers every one; a team member and the sponsor those that name them, as the decision log's own
 *   read rule has it. No one else reads a decision.
 * - Items newly overdue: the managers every commitment; a team member their own; the sponsor
 *   milestones only.
 */
export const SINCE_KINDS_FOR: Record<SinceReader, readonly (typeof STEP_SINCE_KINDS)[number][]> = {
  manager: ['task_comment', 'comment', 'checkin', 'task_changed', 'task_moved', 'milestone_done', 'overdue', 'baseline', 'status', 'note', 'risk', 'answer', 'report_prepared', 'budget', 'benefit', 'pack_answer'],
  team: ['task_comment', 'comment', 'checkin', 'task_changed', 'task_moved', 'milestone_done', 'overdue', 'status', 'note', 'risk', 'answer', 'shared', 'benefit'],
  sponsor: ['comment', 'task_changed', 'milestone_done', 'overdue', 'baseline', 'status', 'note', 'risk', 'question', 'answer', 'shared', 'budget', 'benefit', 'pack_answer'],
  client_rep: ['task_changed', 'shared', 'delivery'],
  vendor_rep: ['task_changed', 'shared'],
  observer: ['status', 'note', 'shared'],
  leader: ['status'],
};

/** What changed in a task, by the audit trail's field names, that "Since you last looked" says. */
export const SINCE_TASK_FIELDS = ['dates', 'duration', 'constraint', 'deadline', 'links'] as const;

/** The part of a line a space decides on: its kind, and for a task's changes whether it is a milestone. */
export interface SpaceLine {
  kind: SinceKind;
  milestone?: boolean;
}

/**
 * Whether a space lists a line. Today and the sponsor's home list everything the reader gets. Plan's
 * home lists what moved on its timeline: milestones whose dates changed and milestones marked done.
 * Run's home lists what moved into the late part of its work bar: commitments newly overdue.
 */
export function inSpace(space: SinceSpace, line: SpaceLine): boolean {
  switch (space) {
    case 'today':
    case 'sponsor_home':
      return true;
    case 'plan':
      return line.kind === 'milestone_done' || (line.kind === 'task_changed' && line.milestone === true);
    case 'run':
      return line.kind === 'overdue';
  }
}

const DAY_MS = 86_400_000;

/** The calendar day an instant falls on in a time zone, as YYYY-MM-DD. */
export function dayIn(timeZone: string, at: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
}

/** How far a time zone's clock is ahead of UTC at an instant, in milliseconds. */
function zoneOffset(timeZone: string, at: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(new Date(at));
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const local = Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'), part('second'));
  return local - (at - (at % 1000));
}

/** The instant a calendar day begins in a time zone. */
export function dayStartIn(timeZone: string, day: string): Date {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  // The offset at the guess, then at the corrected instant, so a change of offset that night is followed.
  let at = midnight - zoneOffset(timeZone, midnight);
  at = midnight - zoneOffset(timeZone, at);
  return new Date(at);
}

/** Calendar days from one ISO date to another. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/**
 * The project's clock: the project's today, and the real day it stands for. Outside tests the two
 * are the same day; with today pinned (ALMODEER_TODAY), the project's calendar moves day for day with
 * the real one from the pinned day, so a day of the project and a moment `last_seen` keeps can be
 * compared.
 */
export interface ProjectClock {
  /** The project's today. */
  today: string;
  /** The project's time zone. */
  timeZone: string;
  /** Now, by the database's clock, which keeps `seen_at` and every record's time. */
  now: Date;
}

/**
 * The project's day a moment fell on: the real day it fell on where the project is, put on the project's
 * calendar by the one rule for that (dayOnCalendar). Every stored time shown as a day is read here, and
 * never by the clock of the machine that shows it (docs/architecture.md section 3.19).
 */
export function projectDayOf(clock: ProjectClock, at: Date | string): string {
  return dayOnCalendar(dayIn(clock.timeZone, new Date(at)), dayIn(clock.timeZone, clock.now), clock.today);
}

/** The moment a day of the project began, on the real clock. */
export function projectDayStart(clock: ProjectClock, day: string): Date {
  const shift = daysBetween(clock.today, dayIn(clock.timeZone, clock.now));
  return dayStartIn(clock.timeZone, addCalendarDays(day, shift));
}

/**
 * Items newly overdue since the last look (section 13): due after the day of the last look and before
 * today, and not done. An item due on the day of the last look was due that day, not overdue, when
 * the person looked; one due today is not overdue yet.
 */
export function newlyOverdue<T extends { due: string; done: boolean }>(items: readonly T[], lastLookDay: string, today: string): T[] {
  return items.filter((i) => !i.done && i.due > lastLookDay && i.due < today);
}

/** The moment an item due on a day became overdue: the start of the day after it, on the project's clock. */
export function overdueFrom(clock: ProjectClock, due: string): Date {
  return projectDayStart(clock, addCalendarDays(due, 1));
}

/** The part of a line the list is cut from: its id and its time. */
export interface TimedLine {
  id: string;
  /** When it changed, as an ISO timestamp. */
  at: string;
}

/** Newest first; lines of the same moment by id, so the order is the same every time. */
const newestFirst = (a: TimedLine, b: TimedLine) => Date.parse(b.at) - Date.parse(a.at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** The earliest moment the list reaches back to: the last clearing, but never more than 30 days ago. */
export function sinceFloor(seenAt: Date, now: Date): Date {
  return new Date(Math.max(seenAt.getTime(), now.getTime() - SINCE_DAYS * DAY_MS));
}

export interface SinceList<L extends TimedLine> {
  /** The lines listed, newest first: those of the window not opened yet. */
  lines: L[];
  /** How many lines newer than the last clearing are not listed because the list is full; they clear with the rest. */
  earlier: number;
  /** Whether the last clearing is more than 30 days ago, so older changes are not listed. */
  olderCut: boolean;
  /** The time of the newest line of the window, opened or not: where "Mark all as seen" and the last line opened move `seen_at`. */
  newest: string | null;
  /** The ids of the lines in the window, opened or not: what must all be opened before the list clears. */
  window: string[];
}

/**
 * The list as its owner sees it. Its window is the newest 200 lines newer than the last clearing and
 * inside 30 days, opened or not, so opening a line never lets an earlier one in: the list holds the
 * window's lines not yet opened, newest first, and says how many earlier lines the window leaves out.
 * Once every line of the window is opened, `seen_at` moves to the window's newest line, which clears
 * the earlier lines with the rest, so the ids opened never pass 200. With `upTo`, the window is the one
 * the person was shown when the newest line they saw was at that time: a line added since is not in it.
 */
export function sinceList<L extends TimedLine>(lines: readonly L[], seen: { seenAt: Date; opened: readonly string[]; now: Date }, upTo?: string): SinceList<L> {
  const floor = sinceFloor(seen.seenAt, seen.now).getTime();
  const until = upTo === undefined ? Infinity : Date.parse(upTo);
  const opened = new Set(seen.opened);
  const all = lines.filter((l) => Date.parse(l.at) > floor && Date.parse(l.at) <= until).sort(newestFirst);
  const window = all.slice(0, SINCE_MAX_LINES);
  return {
    lines: window.filter((l) => !opened.has(l.id)),
    earlier: all.length - window.length,
    olderCut: seen.now.getTime() - seen.seenAt.getTime() > SINCE_DAYS * DAY_MS,
    newest: window[0]?.at ?? null,
    window: window.map((l) => l.id),
  };
}
