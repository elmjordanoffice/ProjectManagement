/**
 * The fixed catalogue of custom reports in words (docs/reports-and-sponsor.md section 12.11;
 * decision E19). A request, typed or put by Deputy's `custom_report_query`, becomes a query
 * description: up to three measures, up to two dimensions, up to five filters, a period and a sort,
 * all named from this catalogue. Code validates it here and explains every refusal; the server runs
 * it from fixed, parameterised query parts under the reader's own row-level security, never as a
 * free-form query. There is no person dimension: no custom report counts by person (principle 5, E8).
 *
 * Version 2 (docs/delivery-and-agile.md section 17.5) adds the items and points done of a project
 * with sprints, by sprint, release, epic and kind of item. A report saved under version 1 names only
 * what version 1 holds, all of which versions 2 and 3 keep as it was, so it runs as it did.
 */
import { z } from 'zod';
import { isIsoDate } from './contract';
import { calendarDaysBetween } from './workCalendar';
import type { DueSource } from './trouble';
import { addCalendarDays, addMonthsClamped, weekdayOf, type Weekday } from './workCalendar';

/** The catalogue's version, saved with every saved report. */
export const CATALOGUE_VERSION = 3;

export const MEASURES = [
  'tasks',
  'tasks_overdue',
  'tasks_late',
  'working_days_late',
  'milestones_due',
  'milestones_overdue',
  'milestones_missed',
  'work_done_days',
  'commitments',
  'commitments_overdue',
  'commitments_at_risk',
  'risks_open',
  'risks_attention',
  'risks_past_review',
  'issues_open',
  'decisions',
  'decisions_overdue',
  'change_requests',
  'client_requests',
  'deliveries',
  'amount_requested',
  'amount_paid',
  'amount_overdue',
  'budget',
  'spent',
  'work_done_value',
  'documents_sent',
  'items_done',
  'points_done',
] as const;
export type Measure = (typeof MEASURES)[number];

/** The measures, dimensions and filters of work in sprints (version 2), held only by a project with sprints. */
export const SPRINT_MEASURES = ['items_done', 'points_done'] as const satisfies readonly Measure[];
export const SPRINT_DIMENSIONS = ['sprint', 'release', 'epic', 'item_kind'] as const;

export const TIME_DIMENSIONS = ['week', 'month', 'quarter'] as const;
export const DIMENSIONS = [...TIME_DIMENSIONS, 'party', 'phase', 'budget_line', 'state', 'attention', 'document_kind', ...SPRINT_DIMENSIONS] as const;
export type Dimension = (typeof DIMENSIONS)[number];

/** Every dimension but the time ones is also a filter, and `party_kind` filters every measure that accepts `party`. */
export const FILTERS = ['party', 'party_kind', 'phase', 'budget_line', 'state', 'attention', 'document_kind', ...SPRINT_DIMENSIONS] as const;
export type FilterName = (typeof FILTERS)[number];

/** The values of the `party_kind` filter: our organisation, the client, a vendor. */
export const PARTY_KIND_VALUES = ['ours', 'client', 'vendor'] as const;

/** The day a measure is dated by, for the time dimensions and the period; null when it has none. */
export type MeasureDate =
  | 'schedule_finish'
  | 'deadline'
  | 'due'
  | 'confirmed'
  | 'review'
  | 'decided'
  | 'decide_by'
  | 'created'
  | 'received'
  | 'delivered'
  | 'sent'
  | 'paid'
  | 'cost_date'
  | 'sent_or_opened'
  | 'item_done';

/** Who may read a measure; the server applies it under the reader's own access. */
export type MeasureReaders = 'schedule' | 'commitments' | 'commitments_not_sponsor' | 'risk_register' | 'issue_log' | 'decision_log' | 'managers' | 'managers_sponsor_total' | 'as_shared';

export interface MeasureInfo {
  date: MeasureDate | null;
  unit: 'count' | 'calendar_days' | 'days_of_work' | 'amount' | 'points';
  readers: MeasureReaders;
  /** Lateness of a task no contract dates is measured against the baseline: refused when none is saved. */
  needsBaseline: boolean;
  /** The dimensions and filters it accepts, besides the time dimensions when it has a date. */
  accepts: readonly (Exclude<Dimension, 'week' | 'month' | 'quarter'> | 'party_kind')[];
}

const PARTY = ['party', 'party_kind'] as const;

/** The catalogue, version 3: what each measure counts by, and what it may be grouped and filtered by. */
export const MEASURE_INFO: Readonly<Record<Measure, MeasureInfo>> = {
  tasks: { date: 'schedule_finish', unit: 'count', readers: 'schedule', needsBaseline: false, accepts: [...PARTY, 'phase', 'state'] },
  /** Late, as every page counts it (`isLate`): past the due date, not done and not delivered. */
  tasks_overdue: { date: 'due', unit: 'count', readers: 'schedule', needsBaseline: false, accepts: [...PARTY, 'phase', 'state'] },
  /** Wider than late, and named so: finished after the due date, or expected to (`finishingLate`). The key is the one saved reports and recorded answers hold. */
  tasks_late: { date: 'due', unit: 'count', readers: 'schedule', needsBaseline: true, accepts: [...PARTY, 'phase', 'state'] },
  /** For the tasks of `tasks_late`, in calendar days, as every lateness is; the key is kept as theirs is. */
  working_days_late: { date: 'due', unit: 'calendar_days', readers: 'schedule', needsBaseline: true, accepts: [...PARTY, 'phase', 'state'] },
  milestones_due: { date: 'deadline', unit: 'count', readers: 'schedule', needsBaseline: false, accepts: [...PARTY, 'phase', 'state'] },
  milestones_overdue: { date: 'due', unit: 'count', readers: 'schedule', needsBaseline: false, accepts: [...PARTY, 'phase', 'state'] },
  /** Milestones with a contract date, finished after it or expected to; the key is the one saved reports hold. */
  milestones_missed: { date: 'deadline', unit: 'count', readers: 'schedule', needsBaseline: false, accepts: [...PARTY, 'phase', 'state'] },
  work_done_days: { date: null, unit: 'days_of_work', readers: 'schedule', needsBaseline: false, accepts: [...PARTY, 'phase'] },
  commitments: { date: 'due', unit: 'count', readers: 'commitments', needsBaseline: false, accepts: [...PARTY, 'phase', 'state'] },
  commitments_overdue: { date: 'due', unit: 'count', readers: 'commitments', needsBaseline: false, accepts: [...PARTY, 'phase'] },
  commitments_at_risk: { date: 'due', unit: 'count', readers: 'commitments_not_sponsor', needsBaseline: false, accepts: [...PARTY, 'phase'] },
  risks_open: { date: 'confirmed', unit: 'count', readers: 'risk_register', needsBaseline: false, accepts: ['attention'] },
  risks_attention: { date: 'confirmed', unit: 'count', readers: 'risk_register', needsBaseline: false, accepts: [] },
  risks_past_review: { date: 'review', unit: 'count', readers: 'risk_register', needsBaseline: false, accepts: [] },
  issues_open: { date: 'confirmed', unit: 'count', readers: 'issue_log', needsBaseline: false, accepts: ['attention'] },
  decisions: { date: 'decided', unit: 'count', readers: 'decision_log', needsBaseline: false, accepts: [] },
  decisions_overdue: { date: 'decide_by', unit: 'count', readers: 'decision_log', needsBaseline: false, accepts: [] },
  change_requests: { date: 'created', unit: 'count', readers: 'managers', needsBaseline: false, accepts: ['state'] },
  client_requests: { date: 'received', unit: 'count', readers: 'managers', needsBaseline: false, accepts: ['state'] },
  deliveries: { date: 'delivered', unit: 'count', readers: 'managers', needsBaseline: false, accepts: [...PARTY, 'state'] },
  amount_requested: { date: 'sent', unit: 'amount', readers: 'managers', needsBaseline: false, accepts: [] },
  amount_paid: { date: 'paid', unit: 'amount', readers: 'managers', needsBaseline: false, accepts: [] },
  amount_overdue: { date: 'due', unit: 'amount', readers: 'managers', needsBaseline: false, accepts: [] },
  budget: { date: null, unit: 'amount', readers: 'managers_sponsor_total', needsBaseline: false, accepts: ['budget_line'] },
  spent: { date: 'cost_date', unit: 'amount', readers: 'managers_sponsor_total', needsBaseline: false, accepts: ['budget_line'] },
  work_done_value: { date: null, unit: 'amount', readers: 'managers_sponsor_total', needsBaseline: false, accepts: ['budget_line'] },
  documents_sent: { date: 'sent_or_opened', unit: 'count', readers: 'as_shared', needsBaseline: false, accepts: [...PARTY, 'document_kind'] },
  items_done: { date: 'item_done', unit: 'count', readers: 'schedule', needsBaseline: false, accepts: SPRINT_DIMENSIONS },
  points_done: { date: 'item_done', unit: 'points', readers: 'schedule', needsBaseline: false, accepts: SPRINT_DIMENSIONS },
};

/** Whether a measure may be grouped or filtered by a dimension or filter. */
export function accepts(measure: Measure, by: Dimension | FilterName): boolean {
  const info = MEASURE_INFO[measure];
  if ((TIME_DIMENSIONS as readonly string[]).includes(by)) return info.date !== null;
  return (info.accepts as readonly string[]).includes(by);
}

// ---------------------------------------------------------------------------------------------
// Periods
// ---------------------------------------------------------------------------------------------

export const PERIOD_UNITS = ['week', 'month', 'quarter', 'year'] as const;
export type PeriodUnit = (typeof PERIOD_UNITS)[number];

const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');

export const PeriodSchema = z.discriminatedUnion('kind', [
  /** This or last week, month, quarter or year. */
  z.strictObject({ kind: z.literal('relative'), which: z.enum(['this', 'last']), unit: z.enum(PERIOD_UNITS) }),
  /** A named month, quarter or year: "March 2027", "Q1 2027", "2027". */
  z.strictObject({ kind: z.literal('month'), year: z.number().int().min(2000).max(2100), month: z.number().int().min(1).max(12) }),
  z.strictObject({ kind: z.literal('quarter'), year: z.number().int().min(2000).max(2100), quarter: z.number().int().min(1).max(4) }),
  z.strictObject({ kind: z.literal('year'), year: z.number().int().min(2000).max(2100) }),
  /** From and to dates, typed in the form. */
  z.strictObject({ kind: z.literal('range'), from: isoDate, to: isoDate }),
]);
export type Period = z.infer<typeof PeriodSchema>;

const pad = (n: number) => String(n).padStart(2, '0');
const monthStart = (year: number, month: number) => `${year}-${pad(month)}-01`;
const lastDayBefore = (date: string) => addCalendarDays(date, -1);

/** The first and last day of a period, on a day, with weeks starting on the project's first working day. */
export function periodRange(period: Period, today: string, weekStartsOn: Weekday): { from: string; to: string } {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  switch (period.kind) {
    case 'range':
      return { from: period.from, to: period.to };
    case 'month':
      return { from: monthStart(period.year, period.month), to: lastDayBefore(addMonthsClamped(monthStart(period.year, period.month), 1)) };
    case 'quarter': {
      const from = monthStart(period.year, period.quarter * 3 - 2);
      return { from, to: lastDayBefore(addMonthsClamped(from, 3)) };
    }
    case 'year':
      return { from: `${period.year}-01-01`, to: `${period.year}-12-31` };
    case 'relative': {
      const back = period.which === 'last' ? 1 : 0;
      switch (period.unit) {
        case 'week': {
          const from = addCalendarDays(today, -((weekdayOf(today) - weekStartsOn + 7) % 7) - 7 * back);
          return { from, to: addCalendarDays(from, 6) };
        }
        case 'month': {
          const from = addMonthsClamped(monthStart(year, month), -back);
          return { from, to: lastDayBefore(addMonthsClamped(from, 1)) };
        }
        case 'quarter': {
          const from = addMonthsClamped(monthStart(year, Math.floor((month - 1) / 3) * 3 + 1), -3 * back);
          return { from, to: lastDayBefore(addMonthsClamped(from, 3)) };
        }
        case 'year':
          return { from: `${year - back}-01-01`, to: `${year - back}-12-31` };
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The query description, and validating it
// ---------------------------------------------------------------------------------------------

export const QUERY_LIMITS = { measures: 3, dimensions: 2, filters: 5 } as const;

/** A query description as Deputy or the form gives it: names as written, checked against the catalogue below. */
export const ReportQueryDraftSchema = z.strictObject({
  measures: z.array(z.string().max(60)).min(1).max(10),
  dimensions: z.array(z.string().max(60)).max(10),
  filters: z.array(z.strictObject({ name: z.string().max(60), values: z.array(z.string().max(200)).min(1).max(50) })).max(10),
  period: PeriodSchema.nullable(),
  sort: z.strictObject({ by: z.enum(['value', 'name', 'date']), direction: z.enum(['asc', 'desc']) }).nullable(),
});
export type ReportQueryDraft = z.infer<typeof ReportQueryDraftSchema>;

/** A query that passed the catalogue's checks. */
export interface ReportQuery {
  measures: Measure[];
  dimensions: Dimension[];
  filters: { name: FilterName; values: string[] }[];
  period: Period | null;
  sort: ReportQueryDraft['sort'];
}

/** What Almodeer holds no record of, named in a refusal. */
export const NOT_HELD = ['hours', 'overtime', 'salaries', 'margins'] as const;
export type NotHeld = (typeof NOT_HELD)[number];

/** The kinds of refusal Deputy may give in place of a description (`ReportQueryOutput`). */
export const DEPUTY_REFUSALS = ['person', 'not_held', 'free_text', 'no_period'] as const;

/**
 * Why a report cannot be made, each explained in code's words, never Deputy's:
 * - person: anything by person;
 * - not_held: hours, overtime, salaries or margins;
 * - free_text: a search for words;
 * - no_period: a dated measure with no period;
 * - pair: a measure and a dimension or filter that do not go together, or a dateless measure by time;
 * - no_baseline: lateness with no baseline saved;
 * - unknown: a name outside the catalogue;
 * - too_many: more measures, dimensions or filters than a report holds;
 * - no_sprints: items, points, sprints, releases or epics on a project whose work does not run in sprints.
 */
export type Refusal =
  | { kind: 'person' }
  | { kind: 'not_held'; thing: NotHeld }
  | { kind: 'free_text' }
  | { kind: 'no_period' }
  | { kind: 'pair'; measure: Measure; by: Dimension | FilterName }
  | { kind: 'no_baseline' }
  | { kind: 'unknown'; name: string }
  | { kind: 'too_many'; what: 'measures' | 'dimensions' | 'filters' }
  | { kind: 'no_sprints' };

const isOne = <T extends string>(list: readonly T[], name: string): name is T => (list as readonly string[]).includes(name);

/**
 * Checks a description against the catalogue: every name exists; every measure accepts every
 * dimension and filter; a time dimension needs every measure to have a date; a dated measure needs a
 * period; a measure that needs a baseline is refused when none is saved; the measures and dimensions of
 * work in sprints are refused on a project without sprints. Every refusal is listed.
 */
export function validateQuery(draft: ReportQueryDraft, context: { baselineSaved: boolean; sprints?: boolean }): { ok: true; query: ReportQuery } | { ok: false; refusals: Refusal[] } {
  const refusals: Refusal[] = [];
  if (draft.measures.length > QUERY_LIMITS.measures) refusals.push({ kind: 'too_many', what: 'measures' });
  if (draft.dimensions.length > QUERY_LIMITS.dimensions) refusals.push({ kind: 'too_many', what: 'dimensions' });
  if (draft.filters.length > QUERY_LIMITS.filters) refusals.push({ kind: 'too_many', what: 'filters' });
  const measures: Measure[] = [];
  const dimensions: Dimension[] = [];
  const filters: ReportQuery['filters'] = [];
  for (const m of draft.measures) if (isOne(MEASURES, m)) measures.push(m);
  else refusals.push({ kind: 'unknown', name: m });
  for (const d of draft.dimensions) if (isOne(DIMENSIONS, d)) dimensions.push(d);
  else refusals.push({ kind: 'unknown', name: d });
  for (const f of draft.filters) if (isOne(FILTERS, f.name)) filters.push({ name: f.name, values: f.values });
  else refusals.push({ kind: 'unknown', name: f.name });
  for (const m of measures) {
    for (const by of [...dimensions, ...filters.map((f) => f.name)]) if (!accepts(m, by)) refusals.push({ kind: 'pair', measure: m, by });
  }
  if (measures.some((m) => MEASURE_INFO[m].needsBaseline) && !context.baselineSaved) refusals.push({ kind: 'no_baseline' });
  const ofSprints = [...measures.filter((m) => isOne(SPRINT_MEASURES, m)), ...[...dimensions, ...filters.map((f) => f.name)].filter((d) => isOne(SPRINT_DIMENSIONS, d))];
  if (ofSprints.length > 0 && !context.sprints) refusals.push({ kind: 'no_sprints' });
  if (draft.period === null && measures.some((m) => MEASURE_INFO[m].date !== null)) refusals.push({ kind: 'no_period' });
  if (refusals.length > 0) return { ok: false, refusals };
  return { ok: true, query: { measures, dimensions, filters, period: draft.period, sort: draft.sort } };
}

/** The chart a result is drawn with: bars over time for a time dimension, sorted bars for one other dimension, a table alone otherwise. */
export function resultChart(query: Pick<ReportQuery, 'dimensions'>): 'time_bars' | 'sorted_bars' | 'table' {
  if (query.dimensions.length !== 1) return 'table';
  return isOne(TIME_DIMENSIONS, query.dimensions[0]!) ? 'time_bars' : 'sorted_bars';
}

/**
 * Whether a named month, quarter or year was written in the request, as Deputy's answer must show
 * (section 14): its year appears in the words, in Western or Arabic-Indic digits.
 */
export function periodNamedIn(period: Period, request: string): boolean {
  if (period.kind === 'relative' || period.kind === 'range') return true;
  const western = request.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  return new RegExp(`(^|\\D)${period.year}(\\D|$)`).test(western);
}

// ---------------------------------------------------------------------------------------------
// Finishing late, as tasks_late, working_days_late and milestones_missed count it
// ---------------------------------------------------------------------------------------------

/**
 * Tasks that finished after their due date or are expected to, by the one rule for due (trouble.ts): the
 * contract's deadline, else the finish in the saved baseline. It is wider than late, which is past due and not
 * done, so what counts it never says "late" alone. A done task's finish is the day it was done, never its planned
 * day, a milestone delivered and waiting for its party finished on the day it was delivered, and an unfinished
 * task's its finish with unfinished work moved after today (section 6.1). Each with
 * the calendar days from its due date to that finish, the number its status and Health give. Summaries are
 * left out, a task neither the contract nor the baseline dates has nothing to be late against, and one
 * done on no recorded day cannot be measured.
 */
export function finishingLate(
  tasks: readonly { id: string; summary: boolean; status: 'not_started' | 'in_progress' | 'done'; doneOn: string | null; deliveredOn?: string | null; due: string | null; dueSource: DueSource | null }[],
  moved: ReadonlyMap<string, string>,
): { taskId: string; due: string; finish: string; daysLate: number }[] {
  return tasks.flatMap((t) => {
    const finish = t.status === 'done' ? t.doneOn : (t.deliveredOn ?? moved.get(t.id));
    if (t.summary || !t.due || t.dueSource === 'plan' || !finish || finish <= t.due) return [];
    return [{ taskId: t.id, due: t.due, finish, daysLate: calendarDaysBetween(t.due, finish) }];
  });
}
