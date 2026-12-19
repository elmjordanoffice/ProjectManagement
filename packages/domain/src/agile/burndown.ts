/**
 * The sprint burndown (docs/delivery-and-agile.md section 12.1): "Will the sprint land?" At the end
 * of each working day of the sprint, what of its items is not done, from the items' history; for
 * today, what is not done now. An item added after the start steps the line up on its day. The
 * straight line from the points at the start to nought at the end of the last day is a reference,
 * not a plan anyone made, so a line above it is never called behind. A closed sprint is kept as it
 * stood at its close, before its unfinished items moved on.
 *
 * Counted in points only when every item it counts has an estimate, at the start, at the end of each
 * day drawn and now or at the close; otherwise in items (E48).
 */
import type { Calendar } from '@almodeer/schedule';
import { inOrder, inSprint, statesAt, statesAtEndOf, statesBefore, statesNow, type ItemStateRow } from './history';
import { amountOf, countUnit, oneDecimal, type CountUnit, type EstimateMode } from './model';
import { workingDaysToGo, type SprintRow } from './sprints';

/** The sprint's moments the burndown reads: when it was started and closed. */
export interface BurndownSprint extends Pick<SprintRow, 'id' | 'number' | 'startsOn' | 'endsOn' | 'state'> {
  /** When it was started and closed, as recorded; null until then. */
  startedAt: string | null;
  closedAt: string | null;
  /** The project's day it was closed on. */
  closedOn: string | null;
}

/**
 * - not_started: the sprint has not started, so nothing is drawn;
 * - no_items: it holds no item;
 * - running: it runs, with work left and more than its last day to go;
 * - last_day: today is its last day, with work left;
 * - nothing_left: every item in it is done while it runs;
 * - past_end: its last day has passed and it is not closed;
 * - closed: kept as it stood at its close.
 */
export type BurndownCase = 'not_started' | 'no_items' | 'running' | 'last_day' | 'nothing_left' | 'past_end' | 'closed';

export interface Burndown {
  case: BurndownCase;
  number: number;
  unit: CountUnit;
  /** Items it counts with no estimate, when it counts items on a project that counts points. */
  unestimated: number;
  /** The sprint's working days, first to last: the axis counts working days, so a weekend is no gap. */
  days: string[];
  /** What was left at the end of each working day so far: up to yesterday while it runs, up to its close once closed. */
  left: { day: string; left: number }[];
  /** What it held at its start. */
  start: number;
  /** What is left now, while it runs or once past its last day; null before it starts and once closed. */
  now: number | null;
  /** Additions after the start, by day: each a step up labelled "+{n} added {date}". */
  added: { day: string; amount: number }[];
  addedTotal: number;
  /** What a straight line from the start to nought at the end of the last day would leave by today's start; null when not running. */
  ideal: number | null;
  /** Working days from today to the last day, both counted; null when not running. */
  daysToGo: number | null;
  /** Closed: what was done of what it held at its close. */
  done: number | null;
  scope: number | null;
  /** Past its last day and not closed, with work left: the line past the last day is red, "Late". */
  late: boolean;
}

/** The sprint's working days, first to last. */
export function sprintDays(sprint: Pick<SprintRow, 'startsOn' | 'endsOn'>, calendar: Calendar): string[] {
  const out: string[] = [];
  for (let d = calendar.isWorkday(sprint.startsOn) ? sprint.startsOn : calendar.nextWorkday(sprint.startsOn); d <= sprint.endsOn; d = calendar.nextWorkday(d)) out.push(d);
  return out;
}

/** The burndown of a sprint on a day, from the items' history (`item_state`). */
export function burndown(sprint: BurndownSprint, rows: readonly ItemStateRow[], today: string, mode: EstimateMode, calendar: Calendar): Burndown {
  const days = sprintDays(sprint, calendar);
  const touched = new Set(rows.filter((r) => r.sprintId === sprint.id).map((r) => r.itemId));
  // The unit covers the states it counts, and only those: the sprint at its start, at the end of each
  // day drawn, and now, or at its close once closed. So an item unestimated only while the sprint was
  // planned, or only after its close, leaves it in points, as app.start_sprint and app.close_sprint
  // record it (recordedTotals); one unestimated on a day it draws turns it to items.
  const started = sprint.startedAt !== null && sprint.state !== 'planned' && sprint.state !== 'cancelled';
  const closedAt = sprint.state === 'closed' ? sprint.closedAt : null;
  const lastDay = closedAt ? (sprint.closedOn ?? sprint.endsOn) : today;
  const counted = [
    ...(started ? inSprint(statesAt(rows, sprint.startedAt!), sprint.id) : []),
    ...(started ? days.filter((d) => d < lastDay).flatMap((day) => inSprint(statesAtEndOf(rows, day), sprint.id)) : []),
    ...inSprint(closedAt ? statesBefore(rows, closedAt) : statesNow(rows), sprint.id),
  ];
  const lacking = new Set(counted.filter((s) => s.estimateTenths === null).map((s) => s.itemId));
  const unit = countUnit(lacking.size > 0 ? [{ estimateTenths: null }] : [], mode);
  const size = (s: ItemStateRow) => (unit === 'items' ? 1 : (s.estimateTenths ?? 0));
  const leftIn = (states: ReadonlyMap<string, ItemStateRow>) => inSprint(states, sprint.id).filter((s) => s.category !== 'done').reduce((a, s) => a + size(s), 0);
  const heldIn = (states: ReadonlyMap<string, ItemStateRow>) => inSprint(states, sprint.id).reduce((a, s) => a + size(s), 0);
  const amount = (whole: number) => amountOf(whole, unit);
  const base: Burndown = {
    case: 'not_started',
    number: sprint.number,
    unit,
    unestimated: mode === 'points' ? lacking.size : 0,
    days,
    left: [],
    start: 0,
    now: null,
    added: [],
    addedTotal: 0,
    ideal: null,
    daysToGo: null,
    done: null,
    scope: null,
    late: false,
  };
  if (sprint.startedAt === null || sprint.state === 'planned' || sprint.state === 'cancelled') return base;
  if (touched.size === 0) return { ...base, case: 'no_items' };
  const startWhole = leftIn(statesAt(rows, sprint.startedAt));

  // Additions: an item entering the sprint after its start and before its close, on the day it entered, with its size then.
  const startTime = Date.parse(sprint.startedAt);
  const closeTime = sprint.closedAt ? Date.parse(sprint.closedAt) : Infinity;
  const addedByDay = new Map<string, number>();
  const sprintBefore = new Map<string, string | null>();
  for (const r of inOrder(rows)) {
    const t = Date.parse(r.at);
    if (r.sprintId === sprint.id && sprintBefore.get(r.itemId) !== sprint.id && t > startTime && t < closeTime) addedByDay.set(r.on, (addedByDay.get(r.on) ?? 0) + size(r));
    sprintBefore.set(r.itemId, r.sprintId);
  }
  const added = [...addedByDay].sort(([a], [b]) => a.localeCompare(b)).map(([day, whole]) => ({ day, amount: amount(whole) }));
  const addedTotal = amount([...addedByDay.values()].reduce((a, b) => a + b, 0));

  if (sprint.state === 'closed' && sprint.closedAt) {
    const closedOn = sprint.closedOn ?? sprint.endsOn;
    const atClose = statesBefore(rows, sprint.closedAt);
    const left = days.filter((d) => d < closedOn).map((day) => ({ day, left: amount(leftIn(statesAtEndOf(rows, day))) }));
    left.push({ day: closedOn, left: amount(leftIn(atClose)) });
    const scope = heldIn(atClose);
    return { ...base, case: 'closed', left, start: amount(startWhole), added, addedTotal, done: amount(scope - leftIn(atClose)), scope: amount(scope) };
  }

  const left = days.filter((d) => d < today).map((day) => ({ day, left: amount(leftIn(statesAtEndOf(rows, day))) }));
  const nowWhole = leftIn(statesNow(rows));
  const daysToGo = workingDaysToGo(today, sprint.endsOn, calendar);
  const running = today <= sprint.endsOn;
  const ideal = running && days.length > 0 ? oneDecimal((amount(startWhole) * daysToGo) / days.length) : null;
  const kase: BurndownCase = !running ? 'past_end' : nowWhole === 0 ? 'nothing_left' : daysToGo === 1 ? 'last_day' : 'running';
  return {
    ...base,
    case: kase,
    left,
    start: amount(startWhole),
    now: amount(nowWhole),
    added,
    addedTotal,
    ideal,
    daysToGo: running ? daysToGo : null,
    late: !running && nowWhole > 0,
  };
}
