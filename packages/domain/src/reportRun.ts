/**
 * Running a custom report (docs/reports-and-sponsor.md section 12.11, step 4): the values each
 * filter may hold, and putting the items a measure counted together into the result. The server
 * reads each measure's items with fixed, parameterised query parts under the reader's own row-level
 * security, never a free-form query; this file only filters them by the period and the filters,
 * groups them by the dimensions and adds them up, so the same items always give the same figures.
 * There is no person dimension: nothing here groups by who did what.
 */
import { CHANGE_STATUSES } from './decisions';
import { REPORT_KINDS } from './reports';
import {
  accepts,
  MEASURE_INFO,
  PARTY_KIND_VALUES,
  periodRange,
  resultChart,
  TIME_DIMENSIONS,
  type Dimension,
  type FilterName,
  type Measure,
  type MeasureInfo,
  type ReportQuery,
} from './reportCatalogue';
import { addCalendarDays, addMonthsClamped, weekdayOf, type Weekday } from './workCalendar';

/** The kinds of document `documents_sent` groups and filters by: each report kind, then the other outgoing documents. */
export const DOCUMENT_KIND_VALUES = [...REPORT_KINDS, 'payment_request', 'change_request'] as const;
export type DocumentKindValue = (typeof DOCUMENT_KIND_VALUES)[number];
/** What a history can hold: those, and the two papers that no filter names. */
export type SentDocumentKind = DocumentKindValue | 'word_request' | 'closure_pack';

/** Whether an item needs attention, as step 3b defines it. */
export const ATTENTION_VALUES = ['yes', 'no'] as const;

/** The state of a task, a milestone or a commitment: its status on the Schedule. */
export const TASK_STATE_VALUES = ['not_started', 'in_progress', 'done'] as const;
/** The state of a delivery: delivered and waiting, defects reported, accepted, or counted as accepted. */
export const DELIVERY_STATE_VALUES = ['delivered', 'defects', 'accepted', 'deemed'] as const;

/** The values of each item's own state field (docs/architecture.md sections 3.6.1 to 3.8), by measure. */
export function stateValues(measure: Measure): readonly string[] {
  if (measure === 'change_requests' || measure === 'client_requests') return CHANGE_STATUSES;
  if (measure === 'deliveries') return DELIVERY_STATE_VALUES;
  return TASK_STATE_VALUES;
}

/** The dimensions and filters whose values are the project's own records, given by id: parties, phases, budget lines, and from version 2 sprints, releases and epics. */
export const RECORD_VALUED = ['party', 'phase', 'budget_line', 'sprint', 'release', 'epic'] as const;

/** The kinds of item a custom report may group or filter by (version 2): epics are not counted. */
export const ITEM_KIND_VALUES = ['story', 'bug', 'task'] as const;
export type RecordValued = (typeof RECORD_VALUED)[number];

/** The fixed values a filter may hold, or null for one whose values are the project's own records. */
export function fixedValues(name: FilterName, measures: readonly Measure[]): readonly string[] | null {
  switch (name) {
    case 'party_kind':
      return PARTY_KIND_VALUES;
    case 'attention':
      return ATTENTION_VALUES;
    case 'document_kind':
      return DOCUMENT_KIND_VALUES;
    case 'state':
      return [...new Set(measures.flatMap((m) => (accepts(m, 'state') ? stateValues(m) : [])))];
    case 'item_kind':
      return ITEM_KIND_VALUES;
    default:
      return null;
  }
}

/** The values of a filter that are not among those it may hold: an empty list when every value is known. */
export function unknownValues(filter: { name: FilterName; values: readonly string[] }, measures: readonly Measure[], records: Readonly<Record<RecordValued, ReadonlySet<string>>>): string[] {
  const fixed = fixedValues(filter.name, measures);
  const known = fixed ? new Set(fixed) : records[filter.name as RecordValued];
  return filter.values.filter((v) => !known.has(v));
}

// ---------------------------------------------------------------------------------------------
// The items a measure counts, and adding them up
// ---------------------------------------------------------------------------------------------

/** A sent document behind `documents_sent`, as the history lists it: when, what, to whom and who marked it sent. */
export interface SentDocument {
  /** The day it was sent, or first opened by link. */
  on: string;
  kind: SentDocumentKind;
  /** Its number among the project's documents of its kind: "Payment request 1". */
  sequence: number;
  title: string;
  /** The party it went to; null for our own side. */
  partyId: string | null;
  recipients: { name: string; party: string }[];
  sentBy: string | null;
  /** An approved report shared by a live link that was opened, but never marked sent. */
  byLink: boolean;
}

/** The record an item is, so each figure opens the rows behind it. */
export interface ReportItem {
  type: 'task' | 'entry' | 'decision' | 'change_request' | 'delivery' | 'outgoing' | 'budget_line' | 'cost';
  id: string;
  label: string;
  /** For a sent document, what the history shows of it. */
  document?: SentDocument;
}

type GroupedBy = Exclude<Dimension, (typeof TIME_DIMENSIONS)[number]> | 'party_kind';

/** One item a measure counts: its value, its date, the values it is grouped and filtered by, and the record it is. */
export interface ReportFact {
  /** 1 for a count; working days; days of work; an amount in whole minor units. */
  value: number;
  /** The measure's date (MEASURE_INFO's `date`), or null when the item has none. */
  date: string | null;
  /** Each value it holds for a dimension or filter. A task owned by people of two parties holds both. */
  by: Partial<Record<GroupedBy, readonly string[]>>;
  item: ReportItem;
}

/** The items each measure counted for the reader, or `withheld` for a measure the reader may not read. */
export type MeasureFacts = Partial<Record<Measure, readonly ReportFact[] | 'withheld'>>;

export interface ReportRow {
  /** One key for each dimension: a time key ("2027-03", "2027-Q1", the first day of a week), a record's id, or a fixed value. */
  keys: string[];
  /** One value for each measure; null for a withheld measure. */
  values: (number | null)[];
  /** The items behind each value. */
  items: ReportItem[][];
}

export interface ReportResult {
  period: { from: string; to: string } | null;
  measures: { measure: Measure; unit: MeasureInfo['unit']; withheld: boolean }[];
  dimensions: Dimension[];
  rows: ReportRow[];
  /** Each measure over every row, each item counted once; null for a withheld measure. */
  totals: (number | null)[];
  totalItems: ReportItem[][];
  chart: ReturnType<typeof resultChart>;
  /** Nothing counted in the period: "Nothing to show for this period." */
  empty: boolean;
}

/** The key under which an item with no value for a dimension is grouped: a task with no owner has no party. */
export const NO_VALUE = 'none';

const isTime = (d: Dimension): d is (typeof TIME_DIMENSIONS)[number] => (TIME_DIMENSIONS as readonly string[]).includes(d);
const pad = (n: number) => String(n).padStart(2, '0');

/** The key of the week, month or quarter a day falls in. */
export function timeKey(dimension: (typeof TIME_DIMENSIONS)[number], date: string, weekStartsOn: Weekday): string {
  if (dimension === 'week') return addCalendarDays(date, -((weekdayOf(date) - weekStartsOn + 7) % 7));
  if (dimension === 'month') return date.slice(0, 7);
  return `${date.slice(0, 4)}-Q${Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1}`;
}

/** Every week, month or quarter key from one day to another, in order; at most `limit`, or null when there are more. */
export function timeKeys(dimension: (typeof TIME_DIMENSIONS)[number], from: string, to: string, weekStartsOn: Weekday, limit = 60): string[] | null {
  const keys: string[] = [];
  let at = dimension === 'week' ? timeKey('week', from, weekStartsOn) : `${from.slice(0, 7)}-01`;
  if (dimension === 'quarter') at = `${from.slice(0, 4)}-${pad(Math.floor((Number(from.slice(5, 7)) - 1) / 3) * 3 + 1)}-01`;
  while (at <= to) {
    keys.push(timeKey(dimension, at, weekStartsOn));
    if (keys.length > limit) return null;
    at = dimension === 'week' ? addCalendarDays(at, 7) : addMonthsClamped(at, dimension === 'month' ? 1 : 3);
  }
  return keys;
}

const itemKey = (i: ReportItem) => `${i.type}:${i.id}`;

/** The values a fact holds for a dimension. */
function valuesFor(fact: ReportFact, dimension: Dimension, weekStartsOn: Weekday): string[] {
  if (isTime(dimension)) return fact.date ? [timeKey(dimension, fact.date, weekStartsOn)] : [];
  const held = fact.by[dimension];
  return held && held.length > 0 ? [...new Set(held)] : [NO_VALUE];
}

/** Every combination of one value per dimension. */
function combinations(lists: string[][]): string[][] {
  return lists.reduce<string[][]>((acc, list) => acc.flatMap((keys) => list.map((v) => [...keys, v])), [[]]);
}

/**
 * Puts the items each measure counted together into the result: only items dated in the period (a
 * measure with no date ignores it) and holding one of each filter's values, grouped by the
 * dimensions, each group's value the sum of its items'. An item in two groups (a task owned by two
 * parties) counts in each, and once in the totals. With one time dimension, every week, month or
 * quarter of the period has its row, so a quiet month shows as nought. Rows are sorted as the query
 * asks; by default by time for a time dimension, else by the first measure's value, most first, then
 * by name.
 */
export function runReport(
  query: ReportQuery,
  facts: MeasureFacts,
  context: { today: string; weekStartsOn: Weekday; names?: ReadonlyMap<string, string> },
): ReportResult {
  const period = query.period ? periodRange(query.period, context.today, context.weekStartsOn) : null;
  const measures = query.measures.map((measure) => ({ measure, unit: MEASURE_INFO[measure].unit, withheld: facts[measure] === 'withheld' }));
  const kept = query.measures.map((measure) => {
    const list = facts[measure];
    if (list === 'withheld' || list === undefined) return [];
    const dated = MEASURE_INFO[measure].date !== null;
    return list.filter((f) => {
      if (dated && period && (f.date === null || f.date < period.from || f.date > period.to)) return false;
      return query.filters.every((filter) => (f.by[filter.name] ?? []).some((v) => filter.values.includes(v)));
    });
  });

  const groups = new Map<string, ReportRow>();
  const rowFor = (keys: string[]) => {
    const id = JSON.stringify(keys);
    let row = groups.get(id);
    if (!row) {
      row = { keys, values: measures.map((m) => (m.withheld ? null : 0)), items: measures.map(() => []) };
      groups.set(id, row);
    }
    return row;
  };
  const time = query.dimensions.length === 1 && isTime(query.dimensions[0]!) ? query.dimensions[0] : null;
  if (time && period) for (const key of timeKeys(time, period.from, period.to, context.weekStartsOn) ?? []) rowFor([key]);
  kept.forEach((list, m) => {
    for (const fact of list) {
      for (const keys of combinations(query.dimensions.map((d) => valuesFor(fact, d, context.weekStartsOn)))) {
        const row = rowFor(keys);
        row.values[m] = (row.values[m] ?? 0) + fact.value;
        row.items[m]!.push(fact.item);
      }
    }
  });

  const totals = kept.map((list, m) => {
    if (measures[m]!.withheld) return null;
    const seen = new Set<string>();
    let sum = 0;
    for (const f of list) {
      if (seen.has(itemKey(f.item))) continue;
      seen.add(itemKey(f.item));
      sum += f.value;
    }
    return sum;
  });
  const totalItems = kept.map((list) => {
    const seen = new Map<string, ReportItem>();
    for (const f of list) if (!seen.has(itemKey(f.item))) seen.set(itemKey(f.item), f.item);
    return [...seen.values()];
  });

  const name = (key: string) => context.names?.get(key) ?? key;
  const first = measures.findIndex((m) => !m.withheld);
  const sort = query.sort ?? (query.dimensions.some(isTime) ? { by: 'date' as const, direction: 'asc' as const } : { by: 'value' as const, direction: 'desc' as const });
  const byName = (a: ReportRow, b: ReportRow) => {
    for (let i = 0; i < a.keys.length; i++) {
      const d = a.keys[i]!.localeCompare(b.keys[i]!) === 0 ? 0 : name(a.keys[i]!).localeCompare(name(b.keys[i]!));
      if (d !== 0) return d;
    }
    return 0;
  };
  const byDate = (a: ReportRow, b: ReportRow) => {
    for (let i = 0; i < a.keys.length; i++) {
      if (!isTime(query.dimensions[i]!)) continue;
      const d = a.keys[i]!.localeCompare(b.keys[i]!);
      if (d !== 0) return d;
    }
    return 0;
  };
  const sign = sort.direction === 'asc' ? 1 : -1;
  const rows = [...groups.values()].sort((a, b) => {
    if (sort.by === 'value' && first >= 0) {
      const d = ((a.values[first] ?? 0) - (b.values[first] ?? 0)) * sign;
      if (d !== 0) return d;
      return byName(a, b);
    }
    if (sort.by === 'date') {
      const d = byDate(a, b);
      return d !== 0 ? d * sign : byName(a, b);
    }
    return byName(a, b) * sign;
  });

  return {
    period,
    measures,
    dimensions: query.dimensions,
    rows,
    totals,
    totalItems,
    chart: resultChart(query),
    empty: kept.every((list) => list.length === 0),
  };
}
