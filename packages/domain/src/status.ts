/**
 * The status rule (docs/reports-and-sponsor.md section 9; decisions E9, E20 and E24). One written
 * rule sets the project's status from its records, the same for the project manager and the sponsor:
 * nobody chooses it, and no setting, role or step can change, hide or delay it.
 *
 * The server reads the evidence (`app.status_evidence`, the same for whoever asks), runs this rule
 * with the day and the latest snapshot, and records any change through `app.record_status`. The rule
 * works in whole days in the project's time zone and in working days on the project's calendar.
 *
 * - Reasons from a dated record (a missed date, an unpaid payment request, a duty, costs beyond the
 *   budget) count at once, from the day after their date, and clear at once when the record changes.
 * - Reasons from figures that move with every edit (the likely finish, the cost forecast) must hold
 *   10 working days in a row. They count from the first snapshot that recorded them, and a reason
 *   recorded on two snapshots is taken to have held on the days between.
 * - The confidence reason must hold 5 working days in a row, counted per day from the check-in
 *   history, so it is dated exactly. It counts only commitments owed to a party or carrying a date
 *   the contract sets, and only as a count: never a person, a task or a check-in.
 * - A reason that had to hold stops counting once it has not held for 5 working days in a row.
 */
import { moveUnfinishedWork, type Calendar, type ScheduleResult } from '@almodeer/schedule';
import { likelySchedule, type AgileEvidence } from './agile/likelySchedule';
import { isMet } from './acceptance';
import { currencyDigits } from './budget';
import { budgetForecast, type BudgetForecast } from './budgetForecast';
import type { DayOff } from './dayOff';
import { deadlinesOf, type GivenDate } from './deadlines';
import { calendarFor, finishedOf, finishForecast, leadingPlanOf, moveInputOf, unlinkedAmong, type FinishForecast, type ScheduleEvidence, type ScheduleTaskEvidence } from './forecast';
import { deliveredOf, type Delivered } from './trouble';
import { addCalendarDays } from './workCalendar';

export interface StatusRule {
  version: number;
  since: string;
}

/**
 * The rule's version and the day it came into use. A change to the rule is a new version, shown with its date.
 * Version 3: a project's first status waits until nothing is building up against it (decision E185, `FirstStatus`).
 */
export const STATUS_RULE = { version: 3, since: '2026-12-31' } as const satisfies StatusRule;

/**
 * The same for projects with sprints (docs/delivery-and-agile.md section 17.3; decision E52): the
 * same reasons and words, with the likely finish found on the likely Schedule of work in sprints.
 */
export const STATUS_RULE_SPRINTS = { version: 4, since: '2026-12-31' } as const satisfies StatusRule;

/** Each rule's versions, the newest first. */
const RULES: Record<'steps' | 'sprints', readonly StatusRule[]> = {
  steps: [STATUS_RULE, { version: 1, since: '2026-12-07' }],
  sprints: [STATUS_RULE_SPRINTS, { version: 2, since: '2026-12-13' }],
};

/** The rule a project's status is set by on a day: the one for work in sprints when it has any (`agile_setup`). An archived project is read by the version of its last day. */
export function statusRuleFor(evidence: Pick<StatusEvidence, 'agile'>, day: string): StatusRule {
  const versions = RULES[evidence.agile ? 'sprints' : 'steps'];
  return versions.find((v) => v.since <= day) ?? versions.at(-1)!;
}

export const PROJECT_STATUSES = ['on_track', 'at_risk', 'off_track'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/**
 * The status as every screen shows it. A project whose key date's milestone is done, with nothing counting
 * against it, reads "Finished", never "On track": nothing is left to be on track for. A reason that still
 * counts (a payment overdue, a duty missed) keeps its status, beside the finish. The snapshot keeps the rule's
 * status; this is the one place its word is chosen (decision of 20 December 2026, docs/prd.md section 2.2).
 */
export type ShownStatus = ProjectStatus | 'finished';

/** The statuses a screen shows, in the order a filter offers them. */
export const SHOWN_STATUSES = [...PROJECT_STATUSES, 'finished'] as const satisfies readonly ShownStatus[];

export function shownStatus(status: ProjectStatus, finished: boolean): ShownStatus {
  return status === 'on_track' && finished ? 'finished' : status;
}

/**
 * Why a project has no status yet. The rule starts at "On track" and looks for what counts against it, so nothing found is no
 * ground for that word while
 * - the plan can't say when the project finishes: there is no plan to be on track by, or no work leads to the go-live it would
 *   be on track for (`isUnlinked` in forecast.ts);
 * - a reason is building up, and the project has never had a status that the days a reason must hold would protect (`FirstStatus`).
 *
 * Every reader, the project manager and the sponsor alike, is told that there is no status yet. A reason that counts keeps its
 * status, whatever else is so. The snapshot keeps the rule's own status, as for a finished project.
 */
export type NoStatusReason = Extract<FinishForecast['case'], 'no_schedule' | 'unlinked'> | 'building';

const noPlanYet = (forecast: FinishForecast['case']) => (forecast === 'no_schedule' || forecast === 'unlinked' ? forecast : null);

/**
 * What the snapshots up to one of them say of the project's first status (decision E185). E24 lets a reason count only after it
 * has held for days, so that one edit of the plan doesn't change the status people were told. A project that was never told one
 * has nothing to protect: until then, a reason building up keeps "On track" back.
 */
export interface FirstStatus {
  /**
   * The day from which it has had a status, if nothing begins to build up before it: the day a reason first counted, or the day
   * by which "On track" has stood as long as a figure's reason must, with nothing building up. A moment of "On track" is not
   * enough: a plan is typed in piece by piece, and is on time until its last piece. Null while neither has begun.
   */
  from: string | null;
  /** Whether that snapshot was shown as no status yet. */
  none: boolean;
}

/** What one reading adds to `before`. `noPlan`: the plan can't say when the project finishes. */
function firstAfter(before: FirstStatus | null, day: string, read: { ruleVersion: number; status: ProjectStatus; noPlan: boolean; building: boolean }, cal: Calendar): FirstStatus {
  const from = before?.from ?? null;
  const had = from !== null && from <= day;
  if (read.status !== 'on_track') return { from: had ? from : day, none: false };
  if (had) return { from, none: read.noPlan };
  if (read.noPlan) return { from: null, none: true };
  // The versions before said "On track" all the same, and what they said stands.
  if (read.building) return { from: null, none: read.ruleVersion >= STATUS_RULE.version };
  return { from: from ?? cal.dateAt(cal.index(day) + STATUS_HOLDS.figures), none: false };
}

/** The parts of a stored snapshot that say what it showed, and the day it was computed for. */
export interface ShownSnapshot {
  day: string;
  ruleVersion: number;
  status: ProjectStatus;
  finish: Pick<StoredStatus['finish'], 'earliest' | 'likely'>;
  /** A reason was building up. */
  building: boolean;
}

/** The same for each of the project's snapshots, given oldest first. One on track without any date of the finish was made while the plan couldn't say when it finishes. */
export function firstStatuses(snapshots: readonly ShownSnapshot[], cal: Calendar): FirstStatus[] {
  const out: FirstStatus[] = [];
  for (const { day, finish, ...s } of snapshots) out.push(firstAfter(out.at(-1) ?? null, day, { ...s, noPlan: finish.earliest === null && finish.likely === null }, cal));
  return out;
}

/** The reasons, the most serious first, in the order of section 9.2. */
export const STATUS_REASON_KEYS = [
  'key_date_missed',
  'spent_over_budget',
  'likely_after_contract',
  'contract_date_missed',
  'duty_missed',
  'payment_overdue',
  'cost_forecast_over',
  'owed_work_at_risk',
] as const;
export type StatusReasonKey = (typeof STATUS_REASON_KEYS)[number];

/** How long a reason must hold, in working days (decision E24). */
export const STATUS_HOLDS = {
  /** The confidence reason. */
  confidence: 5,
  /** The likely finish and the cost forecast. */
  figures: 10,
  /** A reason that had to hold stops counting once it has not held for this many working days in a row. */
  clearing: 5,
  /** Today's warning looks this many working days ahead. */
  lookAhead: 5,
} as const;

/**
 * What each reason counts and when it begins to count:
 * - `date`: at once, from the day after the record's date;
 * - `figure`: after 10 working days in a row, counted from the first snapshot that recorded it;
 * - `daily`: after 5 working days in a row, counted per day from the check-in history.
 */
export const STATUS_REASON_RULES: Readonly<Record<StatusReasonKey, { status: Exclude<ProjectStatus, 'on_track'>; counts: 'date' | 'figure' | 'daily'; holdDays: number }>> = {
  key_date_missed: { status: 'off_track', counts: 'date', holdDays: 0 },
  spent_over_budget: { status: 'off_track', counts: 'date', holdDays: 0 },
  likely_after_contract: { status: 'off_track', counts: 'figure', holdDays: STATUS_HOLDS.figures },
  contract_date_missed: { status: 'at_risk', counts: 'date', holdDays: 0 },
  duty_missed: { status: 'at_risk', counts: 'date', holdDays: 0 },
  payment_overdue: { status: 'at_risk', counts: 'date', holdDays: 0 },
  cost_forecast_over: { status: 'at_risk', counts: 'figure', holdDays: STATUS_HOLDS.figures },
  owed_work_at_risk: { status: 'at_risk', counts: 'daily', holdDays: STATUS_HOLDS.confidence },
};

const RANK: Record<ProjectStatus, number> = { on_track: 0, at_risk: 1, off_track: 2 };

/** Whether a status is worse than another. */
export const worseStatus = (a: ProjectStatus, b: ProjectStatus): boolean => RANK[a] > RANK[b];

// ---------------------------------------------------------------------------------------------
// The evidence
// ---------------------------------------------------------------------------------------------

/**
 * What the rule reads: the records `app.status_evidence` returns, the same whoever asks, with no
 * person in them. Amounts are whole minor units written as decimal strings and dates are YYYY-MM-DD,
 * so the evidence is plain JSON and its fingerprint is exact (`evidenceText`).
 */
export interface StatusEvidence {
  /** The Schedule, its baseline and progress, and the project's dates and calendar. */
  schedule: ScheduleEvidence;
  /** The milestones owed to a party whose acceptance is recorded: accepted, or counted as accepted under the contract. */
  accepted: readonly string[];
  /**
   * Our duties: the dates of step 3a's contract rules owed by us, not under "Earlier" and not marked
   * done, whatever their date (the warning looks ahead). A report rule's date is marked done when its
   * report is marked sent.
   */
  duties: readonly { id: string; on: string; label: string; clause: string | null; off?: DayOff }[];
  /** The payment requests sent, with their due date and whether they are marked paid. */
  payments: readonly { id: string; label: string; amountMinor: string; dueOn: string; paid: boolean }[];
  /** The budget's totals, with the costs entered summed by their date; null with no budget line. */
  budget: { currency: string; lines: number; plannedMinor: string; earnedMinor: string; costs: readonly { on: string; amountMinor: string }[] } | null;
  /**
   * How many commitments owed to a party or carrying a date the contract sets have their owners'
   * latest answer at risk or will miss: each entry holds from its day until the next, oldest first.
   */
  confidence: readonly { from: string; count: number }[];
  /**
   * A project with sprints: its sprints, releases and backlog rows (docs/delivery-and-agile.md
   * section 17.3). Absent on a Step by step project, so its evidence, and the fingerprint of it, stay
   * exactly as step 3c wrote them.
   */
  agile?: AgileEvidence;
}

/** Whether a commitment's answers count for the status: it is owed to a party, or carries a date the contract sets. */
export function countsForConfidence(task: Pick<ScheduleTaskEvidence, 'owedToParty' | 'deadline' | 'deadlineSource' | 'altDeadline' | 'altDeadlineSource'>): boolean {
  return task.owedToParty || (task.deadline !== null && task.deadlineSource !== null) || (task.altDeadline !== null && task.altDeadlineSource !== null);
}

// ---------------------------------------------------------------------------------------------
// The snapshot
// ---------------------------------------------------------------------------------------------

/**
 * A reason as a snapshot records it. It holds the rule's key, its count, and the day it began to
 * count or, while it builds up, the day it was first recorded. A reason from a dated record also
 * holds the ids of the tasks, duties or payment requests behind it. A figure's reason keeps the day
 * it was first recorded and, once it has stopped holding while it still counts, the first day it
 * did not hold. The confidence reason holds its key, its count and its day only: never a task,
 * entry or person id.
 */
export type StoredReason =
  | { key: 'key_date_missed' | 'contract_date_missed' | 'duty_missed' | 'payment_overdue' | 'spent_over_budget'; counting: true; count: number; since: string; ids: string[] }
  | { key: 'likely_after_contract' | 'cost_forecast_over'; counting: boolean; count: number; since: string; firstOn: string; absentSince: string | null }
  | { key: 'owed_work_at_risk'; counting: boolean; count: number; since: string };

/** What a status snapshot records, apart from its time and the evidence's fingerprint. */
export interface StoredStatus {
  ruleVersion: number;
  status: ProjectStatus;
  since: string;
  finish: { earliest: string | null; likely: string | null; latest: string | null };
  /** The reasons that count, and those still building up, in the order of section 9.2. */
  reasons: StoredReason[];
}

/** Whether a computed status differs from the latest snapshot, so a new one is appended: its status, finish or reasons changed. */
export function snapshotChanged(previous: StoredStatus | null, next: StoredStatus): boolean {
  if (!previous) return true;
  return evidenceText(previous) !== evidenceText(next);
}

/**
 * Any JSON value written as Postgres writes jsonb as text: keys ordered by length, then byte by byte,
 * with ", " between items and ": " after keys. The evidence fingerprint is the SHA-256 of this text,
 * so the server's fingerprint of the evidence it ran the rule on equals the database's
 * `sha256(app.status_evidence(project, day)::text)`. Numbers must be integers; amounts are strings.
 */
export function evidenceText(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (!Number.isInteger(value)) throw new RangeError('Evidence holds whole numbers only; write amounts as strings');
    return String(value);
  }
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'bigint') throw new RangeError('Evidence holds amounts as decimal strings');
  if (Array.isArray(value)) return `[${value.map(evidenceText).join(', ')}]`;
  const encoder = new TextEncoder();
  const keys = Object.keys(value as object)
    .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
    .map((k) => ({ k, bytes: encoder.encode(k) }))
    .sort((a, b) => {
      if (a.bytes.length !== b.bytes.length) return a.bytes.length - b.bytes.length;
      for (let i = 0; i < a.bytes.length; i++) if (a.bytes[i] !== b.bytes[i]) return a.bytes[i]! - b.bytes[i]!;
      return 0;
    });
  if (keys.length === 0) return '{}';
  return `{${keys.map(({ k }) => `${JSON.stringify(k)}: ${evidenceText((value as Record<string, unknown>)[k])}`).join(', ')}}`;
}

// ---------------------------------------------------------------------------------------------
// The reasons as computed
// ---------------------------------------------------------------------------------------------

/** A date the contract sets, as a reason names it. */
export interface MissedDate {
  taskId: string;
  name: string;
  due: string;
  source: string | null;
  /** The contract's second date for it, while it gives two and neither is settled: `due` is the earlier, which counts. */
  other: GivenDate | null;
  /** The contract's own day, where that is a day off and `due` the working day before it. Given to a reader who may read the clause it is read from. */
  off?: DayOff;
  /** A milestone owed to a party: met once done or accepted. */
  owedToParty: boolean;
}

interface ReasonTiming {
  status: Exclude<ProjectStatus, 'on_track'>;
  /** Counting: the day it began to count. Building up: the first day it held. */
  since: string;
  counting: boolean;
  /** For a reason still building up: the day it counts from if it still holds. */
  countsFrom: string | null;
  /** For one still building up: the working days in a row it has held, today among them, of the days it takes. */
  held: { days: number; of: number } | null;
  count: number;
}

/** A reason as the rule computed it, with what its words name. */
export type StatusReason = ReasonTiming &
  (
    | { key: 'key_date_missed' | 'contract_date_missed'; items: MissedDate[] }
    | { key: 'duty_missed'; items: { id: string; label: string; due: string; clause: string | null }[] }
    | { key: 'payment_overdue'; items: { id: string; label: string; due: string; amountMinor: bigint }[] }
    | { key: 'spent_over_budget'; spentMinor: bigint; plannedMinor: bigint; currency: string; digits: number }
    | {
        key: 'likely_after_contract';
        /** The first day it held. */
        firstOn: string;
        /** The likely finish today, or the earliest standing in for it; null at a pace below 0.2, and while `unlinked`. */
        likely: string | null;
        contract: string;
        /** Counting, but no longer after the contract date: since when, and the day it stops counting if that lasts. */
        back: { since: string; clearsOn: string } | null;
        /** Counting from before, while no work leads to the key date's milestone now: there is no likely finish to be on either side of the contract date. */
        unlinked?: true;
      }
    | { key: 'cost_forecast_over'; firstOn: string; forecastMinor: bigint | null; plannedMinor: bigint; currency: string; digits: number; back: { since: string; clearsOn: string } | null }
    | { key: 'owed_work_at_risk'; firstOn: string; back: { since: string; clearsOn: string } | null }
  );

/**
 * A reason as a reader receives it: what its words name, and nothing the reader may not read. The
 * server composes it from a `StatusReason` for each reader (apps/server/src/status/view.ts); the
 * payment request's title and amount go to the managers only, and the budget's amounts to the readers
 * of `app.budget_summary` only. One Today's warning carries it as the project's Today does.
 */
export type StatusReasonView = { since: string; counting: boolean; countsFrom: string | null; held: { days: number; of: number } | null; count: number } & (
  | { key: 'key_date_missed' | 'contract_date_missed'; items: Omit<MissedDate, 'taskId'>[] }
  | { key: 'duty_missed'; items: { label: string; due: string; clause: string | null }[] }
  | { key: 'payment_overdue'; items: { label: string | null; due: string; amountMinor: bigint | null }[] }
  | { key: 'spent_over_budget'; spentMinor: bigint | null; plannedMinor: bigint | null; currency: string; digits: number }
  /** `off`: the contract's own day, where that is a day off and `contract` the working day before it. */
  | { key: 'likely_after_contract'; firstOn: string; likely: string | null; contract: string; off?: DayOff; back: { since: string; clearsOn: string } | null; unlinked?: true }
  | { key: 'cost_forecast_over'; firstOn: string; forecastMinor: bigint | null; plannedMinor: bigint | null; currency: string; digits: number; back: { since: string; clearsOn: string } | null }
  | { key: 'owed_work_at_risk'; firstOn: string; back: { since: string; clearsOn: string } | null }
);

export interface StatusResult {
  ruleVersion: number;
  day: string;
  status: ProjectStatus;
  /** Why there is no status to show yet; null when there is one. */
  noStatus: NoStatusReason | null;
  /** The day the status took the level it has, or the day it was first there. */
  since: string;
  /** The reasons that count, the most serious first. */
  reasons: StatusReason[];
  /** The reasons that hold but have not held long enough: the managers' "Not counting yet". */
  building: StatusReason[];
  forecast: FinishForecast;
  /** Null with no budget line. */
  budget: BudgetForecast | null;
  /** What the snapshot records. */
  stored: StoredStatus;
  /** What it says, with those before it, of the project's first status. */
  first: FirstStatus;
}

export interface StatusInput {
  /** The project's today. */
  day: string;
  evidence: StatusEvidence;
  /**
   * The latest snapshot, and what it and those before it say of the first status; null before the first. Read for a day before
   * the latest (the project's clock was set back), what it holds is left out, and what was there by that day still says whether
   * the project has had a status.
   */
  previous: { stored: StoredStatus | null; first: FirstStatus } | null;
}

// ---------------------------------------------------------------------------------------------
// Holding for days
// ---------------------------------------------------------------------------------------------

interface Held {
  counting: boolean;
  /** Counting: the day it began to count. */
  since: string | null;
  /** The first day of the run that holds now, or that led to counting. */
  firstOn: string | null;
  /** Counting and not holding: the first working day it did not hold. */
  absentSince: string | null;
  /** The day it stopped counting, when it did so on a day before today. */
  clearedOn: string | null;
}

/**
 * Walks the working days from `from` to the day before `day` with what held on each, then adds
 * whether it holds on `day` itself. A reason counts from the working day after the last of `need`
 * days in a row, and stops counting from the working day after 5 days in a row on which it did not
 * hold. A day that is not a working day belongs to the next working day.
 */
function hold(cal: Calendar, from: string, day: string, holdsOn: (d: string) => boolean, today: boolean, need: number): Held {
  let mode: 'idle' | 'building' | 'counting' = 'idle';
  let run = 0;
  let first: string | null = null;
  let since: string | null = null;
  let absent = 0;
  let absentSince: string | null = null;
  let clearedOn: string | null = null;
  const end = cal.index(day);
  for (let i = cal.index(from); i < end; i++) {
    const w = cal.dateAt(i);
    const h = holdsOn(w);
    if (mode === 'counting') {
      if (h) {
        absent = 0;
        absentSince = null;
      } else {
        absent++;
        absentSince ??= w;
        if (absent >= STATUS_HOLDS.clearing) {
          mode = 'idle';
          clearedOn = cal.dateAt(i + 1);
          first = since = absentSince = null;
          absent = 0;
        }
      }
    } else if (h) {
      if (mode === 'idle') {
        mode = 'building';
        first = w;
        run = 0;
      }
      run++;
      if (run >= need) {
        mode = 'counting';
        since = cal.dateAt(cal.index(first!) + need);
      }
    } else {
      mode = 'idle';
      first = null;
    }
  }
  if (mode === 'counting') return { counting: true, since, firstOn: first, absentSince: today ? null : (absentSince ?? day), clearedOn };
  if (!today) return { counting: false, since: null, firstOn: null, absentSince: null, clearedOn };
  return { counting: false, since: null, firstOn: mode === 'building' ? first : day, absentSince: null, clearedOn };
}

/** The day a reason still building up counts from, if it still holds. */
const countsFrom = (cal: Calendar, firstOn: string, need: number) => cal.dateAt(cal.index(firstOn) + need);

/** A counting reason no longer holding: since when, and the day it stops counting if that lasts. */
const backOf = (cal: Calendar, held: Held) => (held.counting && held.absentSince ? { since: held.absentSince, clearsOn: cal.dateAt(cal.index(held.absentSince) + STATUS_HOLDS.clearing) } : null);

/**
 * A figure's reason, from the latest snapshot: one recorded as holding is taken to have held from
 * its first day until today; one recorded as no longer holding, not since its first such day.
 */
function figureHeld(cal: Calendar, key: 'likely_after_contract' | 'cost_forecast_over', previous: StoredStatus | null, day: string, today: boolean): Held {
  const stored = previous?.reasons.find((r): r is Extract<StoredReason, { key: typeof key }> => r.key === key);
  if (!stored) return hold(cal, day, day, () => false, today, STATUS_HOLDS.figures);
  const absent = stored.absentSince;
  return hold(cal, stored.firstOn, day, (d) => absent === null || cal.index(d) < cal.index(absent), today, STATUS_HOLDS.figures);
}

/** The confidence reason, counted per day from the evidence's counts. */
function confidenceHeld(cal: Calendar, counts: StatusEvidence['confidence'], day: string): { held: Held; count: number } {
  const sorted = [...counts].sort((a, b) => a.from.localeCompare(b.from));
  const countOn = (d: string) => sorted.filter((c) => c.from <= d).at(-1)?.count ?? 0;
  const first = sorted.find((c) => c.count > 0 && c.from <= day);
  if (!first) return { held: { counting: false, since: null, firstOn: null, absentSince: null, clearedOn: null }, count: 0 };
  const held = hold(cal, first.from, day, (d) => countOn(d) > 0, countOn(day) > 0, STATUS_HOLDS.confidence);
  // A reason still counting on a day it does not hold keeps the count it last had.
  const last = held.absentSince ? sorted.filter((c) => c.from < held.absentSince! && c.count > 0).at(-1)?.count ?? 0 : countOn(day);
  return { held, count: last };
}

// ---------------------------------------------------------------------------------------------
// Dates the contract sets
// ---------------------------------------------------------------------------------------------

/** A date the contract sets on a task of the Schedule, with where its work stands. */
export interface ContractDate {
  taskId: string;
  name: string;
  /** The earlier of the two dates while both are open with the client: the one that counts. */
  due: string;
  source: string | null;
  /** The contract's own day, where that is a day off and `due` the working day before it. There only where whoever gathers the dates has read the clauses for it. */
  off?: DayOff;
  /** The second date the contract gives for it, and where, until the two are settled; null otherwise. */
  other: { date: string; source: string | null } | null;
  owedToParty: boolean;
  /** The key date: the milestone due on the project's finish date, which has its own reason. */
  key: boolean;
  done: boolean;
  /** Its acceptance is recorded: accepted, or counted as accepted under the contract. */
  accepted: boolean;
  /** Done, or for a milestone owed to a party, done or accepted. */
  met: boolean;
  /** Delivered, and waiting for its party (`isDelivered` in trouble.ts): its date is neither missed nor going to be. */
  delivered?: Delivered;
  /** Its finish with unfinished work moved after today; null for a milestone while no work leads to it (`unlinkedAmong` in forecast.ts), when the plan says nothing of it. */
  expected: string | null;
}

/** What says whether a task carries a contract date: its deadline and where the contract sets it, and a second one still open. */
export interface DatedTask {
  deadline: string | null;
  deadlineSource: string | null;
  altDeadline?: string | null;
  altDeadlineSource?: string | null;
  /** It has tasks under it. */
  summary: boolean;
}

/**
 * The dates the contract gives for a task, the earlier first: one, or two until they are settled. A task
 * carries a contract date when either of them names where the contract sets it, and then both are the
 * contract's, since the second is only ever kept as the contract's second date for the same thing. `key`:
 * the key date is the contract's finish date, whether or not its milestone names a clause.
 */
export function contractDatesOf(t: DatedTask, key = false): GivenDate[] {
  if (t.summary) return [];
  const given = t.deadlineSource || key || t.altDeadlineSource;
  return given ? deadlinesOf({ ...t, altDeadline: t.altDeadline ? { date: t.altDeadline, source: t.altDeadlineSource ?? null } : null }) : [];
}

/**
 * The dates the contract sets (`isContractDate`), each with its second date while two are open as an
 * issue. The earlier one counts, as the reminder does. `forecast` names the key date.
 */
export function contractDates(evidence: Pick<StatusEvidence, 'schedule' | 'accepted' | 'agile'>, forecast: Pick<FinishForecast, 'key'>, moved: { before: { tasks: readonly { id: string; percentComplete: number }[] }; after: { tasks: readonly { id: string; finish: string }[] } }): ContractDate[] {
  const accepted = new Set(evidence.accepted);
  const percent = new Map(moved.before.tasks.map((t) => [t.id, t.percentComplete]));
  const expected = new Map(moved.after.tasks.map((t) => [t.id, t.finish]));
  const parents = new Set(evidence.schedule.tasks.map((t) => t.parentId));
  const out: ContractDate[] = [];
  for (const t of evidence.schedule.tasks) {
    const key = forecast.key?.taskId === t.id;
    const [first, second] = contractDatesOf({ ...t, summary: parents.has(t.id) }, key);
    if (!first || !expected.has(t.id)) continue;
    const done = (percent.get(t.id) ?? t.percentComplete) >= 100;
    const isAccepted = t.owedToParty && accepted.has(t.id);
    const met = isMet({ status: done ? 'done' : t.status, owedToParty: t.owedToParty }, isAccepted);
    const delivered = met ? null : deliveredOf({ ...t, dates: second ? [first.date, second.date] : [first.date] });
    out.push({
      taskId: t.id,
      name: t.name,
      due: first.date,
      source: first.source,
      other: second ?? null,
      owedToParty: t.owedToParty,
      key,
      done,
      accepted: isAccepted,
      met,
      ...(delivered ? { delivered } : {}),
      expected: expected.get(t.id)!,
    });
  }
  const unlinked = unlinkedAmong(
    out.filter((d) => !d.met && !d.delivered).map((d) => d.taskId),
    evidence.schedule,
    leadingPlanOf(evidence.schedule, evidence.agile),
  );
  return out.map((d) => (unlinked.has(d.taskId) ? { ...d, expected: null } : d));
}

// ---------------------------------------------------------------------------------------------
// The rule
// ---------------------------------------------------------------------------------------------

const minDate = (dates: readonly string[]) => [...dates].sort()[0]!;
const maxDate = (dates: readonly string[]) => [...dates].sort().at(-1)!;
const order = (r: { key: StatusReasonKey }) => STATUS_REASON_KEYS.indexOf(r.key);

/** The budget's forecast from the evidence's totals; null with no budget line. */
function budgetOf(evidence: StatusEvidence): { forecast: BudgetForecast; currency: string; digits: number; passedOn: string | null } | null {
  const b = evidence.budget;
  if (!b || b.lines === 0) return null;
  const digits = currencyDigits(b.currency);
  const costs = [...b.costs].sort((x, y) => x.on.localeCompare(y.on));
  const plannedMinor = BigInt(b.plannedMinor);
  const spentMinor = costs.reduce((a, c) => a + BigInt(c.amountMinor), 0n);
  const forecast = budgetForecast({ lines: b.lines, plannedMinor, spentMinor, earnedMinor: BigInt(b.earnedMinor), costs: costs.length, costsTo: costs.at(-1)?.on ?? null, digits });
  // The day the costs entered, summed by their date, first pass the whole budget.
  let running = 0n;
  let passedOn: string | null = null;
  for (const c of costs) {
    running += BigInt(c.amountMinor);
    if (running > plannedMinor) {
      passedOn = c.on;
      break;
    }
  }
  return { forecast, currency: b.currency, digits, passedOn };
}

/** The project's status on a day, from the evidence and the latest snapshot. */
export function projectStatus(input: StatusInput): StatusResult {
  return statusOn(input, calendarFor(input.evidence.schedule)).result;
}

/** The rule on a day, with the Schedule as it stands, which the days after it can be worked out from without scheduling it again. */
function statusOn(input: StatusInput, cal: Calendar, scheduled?: ScheduleResult): { result: StatusResult; scheduled?: ScheduleResult } {
  const { day, evidence } = input;
  const previous = input.previous?.stored ?? null;
  const rule = statusRuleFor(evidence, day);
  let forecast: FinishForecast;
  let expected: Parameters<typeof contractDates>[2];
  if (evidence.agile) {
    const likely = likelySchedule(evidence.schedule, evidence.agile, day);
    forecast = finishedOf(evidence.schedule, likely.forecast, cal);
    expected = likely.expected;
  } else {
    const moved = moveUnfinishedWork({ ...moveInputOf(evidence.schedule, day, cal), before: scheduled });
    forecast = finishForecast(evidence.schedule, day, { moved, calendar: cal });
    expected = moved;
    // A project with no start is scheduled from the day itself, so its dates are that day's alone.
    scheduled = evidence.schedule.startsOn ? moved.before : undefined;
  }
  const budget = budgetOf(evidence);
  const dates = contractDates(evidence, forecast, expected);
  const dayAfter = (d: string) => addCalendarDays(d, 1);
  const all: StatusReason[] = [];
  const timing = (key: StatusReasonKey, since: string, count: number): ReasonTiming => ({ status: STATUS_REASON_RULES[key].status, since, counting: true, countsFrom: null, held: null, count });

  // At once, from the day after the date. A milestone delivered and waiting for its party met its date, or did not, on the day it was delivered.
  const missedDate = ({ taskId, name, due, source, other, owedToParty }: ContractDate): MissedDate => ({ taskId, name, due, source, other, owedToParty });
  const missedKey = dates.filter((d) => d.key && !d.done && !d.delivered && d.due < day).map(missedDate);
  if (missedKey.length > 0) all.push({ key: 'key_date_missed', items: missedKey, ...timing('key_date_missed', dayAfter(minDate(missedKey.map((d) => d.due))), missedKey.length) });
  const missed = dates.filter((d) => !d.key && !d.met && !d.delivered && d.due < day).map(missedDate);
  if (missed.length > 0) all.push({ key: 'contract_date_missed', items: missed, ...timing('contract_date_missed', dayAfter(minDate(missed.map((d) => d.due))), missed.length) });
  const duties = evidence.duties.filter((d) => d.on < day).map((d) => ({ id: d.id, label: d.label, due: d.on, clause: d.clause }));
  if (duties.length > 0) all.push({ key: 'duty_missed', items: duties, ...timing('duty_missed', dayAfter(minDate(duties.map((d) => d.due))), duties.length) });
  const overdue = evidence.payments.filter((p) => !p.paid && p.dueOn < day).map((p) => ({ id: p.id, label: p.label, due: p.dueOn, amountMinor: BigInt(p.amountMinor) }));
  if (overdue.length > 0) all.push({ key: 'payment_overdue', items: overdue, ...timing('payment_overdue', dayAfter(minDate(overdue.map((p) => p.due))), overdue.length) });
  if (budget?.forecast.spentOver) {
    const since = budget.passedOn && budget.passedOn < day ? budget.passedOn : day;
    all.push({ key: 'spent_over_budget', spentMinor: budget.forecast.spentMinor, plannedMinor: budget.forecast.plannedMinor, currency: budget.currency, digits: budget.digits, ...timing('spent_over_budget', since, 1) });
  }

  // Held for days.
  const held = new Map<StatusReasonKey, Held>();
  const timed = (key: StatusReasonKey, h: Held, count: number): ReasonTiming | null => {
    held.set(key, h);
    const status = STATUS_REASON_RULES[key].status;
    if (h.counting) return { status, since: h.since!, counting: true, countsFrom: null, held: null, count };
    if (!h.firstOn) return null;
    const of = STATUS_REASON_RULES[key].holdDays;
    const days = cal.index(day) - cal.index(h.firstOn) + (cal.isWorkday(day) ? 1 : 0);
    return { status, since: h.firstOn, counting: false, countsFrom: countsFrom(cal, h.firstOn, of), held: { days, of }, count };
  };
  if (forecast.contract) {
    // A finished project's finish is a fact, not a likely date: the key date's own reason has already counted it. So is the day a key date still waiting for its party was delivered.
    const t = timed('likely_after_contract', figureHeld(cal, 'likely_after_contract', previous, day, forecast.case !== 'finished' && !forecast.delivered && forecast.against?.side === 'after'), 1);
    if (t) all.push({ key: 'likely_after_contract', firstOn: held.get('likely_after_contract')!.firstOn!, likely: forecast.delivered?.on ?? forecast.finish, contract: forecast.contract.date, back: backOf(cal, held.get('likely_after_contract')!), ...(forecast.case === 'unlinked' ? { unlinked: true as const } : {}), ...t });
  }
  if (budget) {
    const t = timed('cost_forecast_over', figureHeld(cal, 'cost_forecast_over', previous, day, budget.forecast.forecastOver), 1);
    if (t) {
      all.push({
        key: 'cost_forecast_over',
        firstOn: held.get('cost_forecast_over')!.firstOn!,
        forecastMinor: budget.forecast.atRateMinor,
        plannedMinor: budget.forecast.plannedMinor,
        currency: budget.currency,
        digits: budget.digits,
        back: backOf(cal, held.get('cost_forecast_over')!),
        ...t,
      });
    }
  }
  const confidence = confidenceHeld(cal, evidence.confidence, day);
  const tc = timed('owed_work_at_risk', confidence.held, confidence.count);
  if (tc) all.push({ key: 'owed_work_at_risk', firstOn: confidence.held.firstOn!, back: backOf(cal, confidence.held), ...tc });

  all.sort((a, b) => order(a) - order(b));
  const reasons = all.filter((r) => r.counting);
  const building = all.filter((r) => !r.counting);
  const status: ProjectStatus = reasons.reduce<ProjectStatus>((worst, r) => (worseStatus(r.status, worst) ? r.status : worst), 'on_track');

  const noPlan = noPlanYet(forecast.case);
  const first = firstAfter(input.previous?.first ?? null, day, { ruleVersion: rule.version, status, noPlan: noPlan !== null, building: building.length > 0 }, cal);
  const noStatus = first.none ? (noPlan ?? 'building') : null;

  // "Since": the day the status took the level it has now, or was first there.
  const atLevel = reasons.filter((r) => r.status === status).map((r) => r.since);
  let since: string;
  // A first status is there from the day it is shown; one that was there before keeps its day.
  if (previous && previous.status === status) since = input.previous!.first.none && !noStatus && first.from! > day ? day : previous.since;
  else if (previous && worseStatus(previous.status, status)) {
    // Getting better: from the day the worse status ended, which a cleared held reason dates and anything else dates today.
    const ended = previous.reasons
      .filter((r) => r.counting && worseStatus(STATUS_REASON_RULES[r.key].status, status))
      .map((r) => held.get(r.key)?.clearedOn ?? day);
    const end = ended.length > 0 ? maxDate(ended) : day;
    since = atLevel.length > 0 ? maxDate([end, minDate(atLevel)]) : end;
  } else since = atLevel.length > 0 ? minDate(atLevel) : day;

  const stored: StoredStatus = {
    ruleVersion: rule.version,
    status,
    since,
    finish: { earliest: forecast.earliest, likely: forecast.likely, latest: forecast.latest },
    reasons: all.map(storedOf),
  };
  return { result: { ruleVersion: rule.version, day, status, noStatus, since, reasons, building, forecast, budget: budget?.forecast ?? null, stored, first }, scheduled };
}

/** A reason as the snapshot records it: the confidence reason with its count and day only. */
function storedOf(r: StatusReason): StoredReason {
  switch (r.key) {
    case 'key_date_missed':
    case 'contract_date_missed':
      return { key: r.key, counting: true, count: r.count, since: r.since, ids: r.items.map((i) => i.taskId) };
    case 'duty_missed':
    case 'payment_overdue':
      return { key: r.key, counting: true, count: r.count, since: r.since, ids: r.items.map((i) => i.id) };
    case 'spent_over_budget':
      return { key: r.key, counting: true, count: r.count, since: r.since, ids: [] };
    case 'likely_after_contract':
    case 'cost_forecast_over':
      return { key: r.key, counting: r.counting, count: r.count, since: r.since, firstOn: r.firstOn, absentSince: r.back?.since ?? null };
    case 'owed_work_at_risk':
      return { key: r.key, counting: r.counting, count: r.count, since: r.since };
  }
}

// ---------------------------------------------------------------------------------------------
// Today's warning
// ---------------------------------------------------------------------------------------------

export interface StatusChangeAhead {
  /** The first day the status would change. */
  on: string;
  status: ProjectStatus;
  /** For a change for the worse: the reasons of the new status that make it so, whose conditions the warning names. */
  reasons: StatusReason[];
}

/**
 * What a project whose first status is kept back (`FirstStatus`) will be told if all that builds up stays so: its reasons by the
 * day they count from, the soonest first, each day with the status it brings.
 */
export function firstStatusAhead(building: readonly StatusReason[]): StatusChangeAhead[] {
  const out: StatusChangeAhead[] = [];
  for (const on of [...new Set(building.map((r) => r.countsFrom!))].sort()) {
    const reasons = building.filter((r) => r.countsFrom === on);
    const status = reasons.reduce<ProjectStatus>((worst, r) => (worseStatus(r.status, worst) ? r.status : worst), out.at(-1)?.status ?? 'on_track');
    out.push({ on, status, reasons });
  }
  return out;
}

/**
 * Runs the rule for each of the next five working days, with the records as they are now and only
 * the day moving, as though the status were read on each. Nothing is recorded. `worse` is the
 * warning; `better` is the plain line under the status. `today` is the rule's result for the day itself, when
 * the caller has already run it on the same evidence.
 */
export function foreseeStatus(input: StatusInput, days: number = STATUS_HOLDS.lookAhead, today: StatusResult = projectStatus(input)): { today: StatusResult; worse: StatusChangeAhead | null; better: StatusChangeAhead | null } {
  const cal = calendarFor(input.evidence.schedule);
  let worse: StatusChangeAhead | null = null;
  let better: StatusChangeAhead | null = null;
  let previous = today;
  let day = input.day;
  let scheduled: ScheduleResult | undefined;
  for (let k = 0; k < days; k++) {
    day = cal.nextWorkday(day);
    const run = statusOn({ day, evidence: input.evidence, previous }, cal, scheduled);
    const next = run.result;
    scheduled = run.scheduled;
    previous = next;
    if (!worse && worseStatus(next.status, today.status)) worse = { on: day, status: next.status, reasons: next.reasons.filter((r) => r.status === next.status) };
    // Nothing is better about a status that would then be none.
    if (!better && worseStatus(today.status, next.status) && !next.noStatus) better = { on: day, status: next.status, reasons: [] };
  }
  return { today, worse, better };
}
