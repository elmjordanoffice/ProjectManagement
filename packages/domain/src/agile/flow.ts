/**
 * Continuous flow (docs/delivery-and-agile.md section 14; decisions E60 and E61): agile work with no
 * sprints, where items are pulled through the board's columns and the limits keep too much from
 * starting at once. Its three measures, each from the items' history (`item_state`) and never by
 * person:
 *
 * - Flow over time: for each working day of the last eight weeks, how many items each column held at
 *   the day's end, the done column counting every item done since the start of the eight weeks. Drawn
 *   once five working days hold a move; its title names the column that grew most in two weeks.
 * - Item age: for each item in a column of category `in_progress`, the working days since it first
 *   entered such a column, oldest first; once ten items have finished, the age by which 85 of every 100
 *   finished items were done.
 * - The forecast: items finished per week over the last six weeks, counted from the start of next week;
 *   none before four of those six weeks hold a finished item.
 */
import { weekStartDay, type Calendar } from '@almodeer/schedule';
import { inOrder, type ItemStateRow } from './history';
import { oneDecimal, type ColumnCategory } from './model';
import type { ForecastItem, ReleaseForecast, ReleaseRow } from './releaseForecast';

/** The figures section 14 fixes. */
export const FLOW = {
  /** Flow over time covers the last eight weeks. */
  windowWeeks: 8,
  /** It is drawn once this many working days hold a move. */
  minMoveDays: 5,
  /** Its title compares each column's count over the last ten working days. */
  growthDays: 10,
  /** Item age's reference line shows once this many items have finished… */
  ageLineAfter: 10,
  /** …at the age by which this many of every 100 finished items were done. */
  ageLineShare: 85,
  /** A card on the board says its age once it is past the age by which this many of them were. */
  ageUsualShare: 50,
  /** The forecast averages the last six weeks… */
  forecastWeeks: 6,
  /** …once at least four of them hold a finished item. */
  forecastMinWeeks: 4,
  /** The board shows the done items of the last two weeks. */
  boardDoneWeeks: 2,
} as const;

/** A board column as flow counts it. */
export interface FlowColumn {
  id: string;
  category: ColumnCategory;
}

const DAY_MS = 86_400_000;
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

/** The working days from `from` to `to`, both included. */
function workdaysFrom(from: string, to: string, calendar: Calendar): string[] {
  const out: string[] = [];
  for (let d = calendar.isWorkday(from) ? from : calendar.nextWorkday(from); d <= to; d = calendar.nextWorkday(d)) out.push(d);
  return out;
}

/** Each item's states in the order they were recorded. */
function byItem(rows: readonly ItemStateRow[]): Map<string, ItemStateRow[]> {
  const out = new Map<string, ItemStateRow[]>();
  for (const r of inOrder(rows)) out.set(r.itemId, [...(out.get(r.itemId) ?? []), r]);
  return out;
}

/** Whether a row moved its item: its column differs from the item's column before it. A first row is the item joining the board, not a move. */
function moves(states: readonly ItemStateRow[]): ItemStateRow[] {
  return states.filter((r, i) => i > 0 && (r.columnId ?? null) !== (states[i - 1]!.columnId ?? null));
}

/** The day an item last entered a done column, as of the end of a day; null when it is not done then. */
function doneSince(states: readonly ItemStateRow[], day: string): string | null {
  let since: string | null = null;
  let before: ColumnCategory | null = null;
  for (const r of states) {
    if (r.on > day) break;
    if (r.category !== 'done') since = null;
    // An item finishes when a move made here takes it into done: one that came in from Jira already done
    // has not finished here, and counts in no week, no done column and no cycle until it is moved (section 16).
    else if (before !== 'done') since = r.fromJira ? null : r.on;
    before = r.category;
  }
  return since;
}

export interface FlowDay {
  day: string;
  /** Items each column held at the day's end, in the columns' order; a done column counts the items done since the window's start. */
  counts: number[];
}

export interface FlowOverTime {
  /** The first day of the window: eight weeks before today, today's week included. */
  from: string;
  columns: FlowColumn[];
  /** Each working day of the window, first to last. */
  days: FlowDay[];
  /** The working days of the window that hold a move. */
  moveDays: number;
  /** Whether enough days hold a move to draw it. */
  drawn: boolean;
  /** The column, not a done one, whose count grew most over the last ten working days; null when none grew. */
  growth: { columnId: string; from: number; to: number } | null;
}

/** Flow over time (section 14.2): what each column held at each working day's end, over the last eight weeks. */
export function flowOverTime(rows: readonly ItemStateRow[], columns: readonly FlowColumn[], today: string, calendar: Calendar, weeks: number = FLOW.windowWeeks): FlowOverTime {
  const from = addDays(today, -7 * weeks + 1);
  const days = workdaysFrom(from, today, calendar);
  const items = byItem(rows);
  const moved = new Set<string>();
  for (const states of items.values()) for (const r of moves(states)) if (r.on >= from && r.on <= today && calendar.isWorkday(r.on)) moved.add(r.on);
  const out: FlowDay[] = days.map((day) => {
    const counts = columns.map(() => 0);
    for (const states of items.values()) {
      const at = states.filter((r) => r.on <= day).at(-1);
      if (!at) continue;
      const i = columns.findIndex((c) => c.id === at.columnId);
      if (i < 0) continue;
      if (columns[i]!.category === 'done') {
        const since = doneSince(states, day);
        if (since === null || since < from) continue;
      }
      counts[i]! += 1;
    }
    return { day, counts };
  });
  const last = out.at(-1);
  const before = out.at(-1 - FLOW.growthDays) ?? out[0];
  let growth: FlowOverTime['growth'] = null;
  if (last && before) {
    columns.forEach((c, i) => {
      if (c.category === 'done') return;
      const grew = last.counts[i]! - before.counts[i]!;
      if (grew > 0 && (!growth || grew > growth.to - growth.from)) growth = { columnId: c.id, from: before.counts[i]!, to: last.counts[i]! };
    });
  }
  return { from, columns: [...columns], days: out, moveDays: moved.size, drawn: moved.size >= FLOW.minMoveDays, growth };
}

/** The days of flow over time a drawing shows: the last two weeks on a phone, four on a tablet, eight on a desktop. */
export function flowDaysFor(days: readonly FlowDay[], today: string, weeks: number): FlowDay[] {
  const from = addDays(today, -7 * weeks + 1);
  return days.filter((d) => d.day >= from);
}

/** An item in progress and how long it has been. */
export interface ItemAge {
  itemId: string;
  columnId: string | null;
  /** The day it first entered a column of category `in_progress`. */
  since: string;
  /** Working days from that day to today, both counted. */
  days: number;
  /** Older than the age by which 85 of every 100 finished items were done. */
  olderThanMost: boolean;
}

export interface ItemAges {
  /** Each item in progress, the oldest first. */
  items: ItemAge[];
  /** How many items have finished: entered done after being in progress. */
  finished: number;
  /** The age by which 85 of every 100 finished items were done, once ten have finished; null before. */
  line: number | null;
  /** The age by which half of them were, from the same ten on: an item older than this is older than usual. */
  usual: number | null;
}

/** Working days from one day to another, both counted. */
const span = (from: string, to: string, calendar: Calendar) => Math.max(1, calendar.workdaysBetween(from, to) + 1);

/** Item age (section 14.3): each item in progress, by item, never by person. */
export function itemAges(rows: readonly ItemStateRow[], today: string, calendar: Calendar): ItemAges {
  const items = byItem(rows);
  const ages: Omit<ItemAge, 'olderThanMost'>[] = [];
  const cycles: number[] = [];
  for (const [itemId, states] of items) {
    const first = states.find((r) => r.category === 'in_progress');
    const now = states.at(-1)!;
    if (now.category === 'in_progress' && first) ages.push({ itemId, columnId: now.columnId ?? null, since: first.on, days: span(first.on, today, calendar) });
    if (now.category === 'done' && first) {
      const done = doneSince(states, now.on)!;
      if (done >= first.on) cycles.push(span(first.on, done, calendar));
    }
  }
  cycles.sort((a, b) => a - b);
  const doneBy = (share: number) => (cycles.length >= FLOW.ageLineAfter ? cycles[Math.ceil((share / 100) * cycles.length) - 1]! : null);
  const line = doneBy(FLOW.ageLineShare);
  return {
    items: ages
      .map((a) => ({ ...a, olderThanMost: line !== null && a.days > line }))
      .sort((a, b) => b.days - a.days || a.since.localeCompare(b.since) || a.itemId.localeCompare(b.itemId)),
    finished: cycles.length,
    line,
    usual: doneBy(FLOW.ageUsualShare),
  };
}

/** The day each item that is done now last entered a done column. */
export function finishedOn(rows: readonly ItemStateRow[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const [itemId, states] of byItem(rows)) {
    const now = states.at(-1)!;
    const since = now.category === 'done' ? doneSince(states, now.on) : null;
    if (since) out.set(itemId, since);
  }
  return out;
}

/** The first day of the week holding a day, on the project's calendar. */
export function weekStartOnOrBefore(date: string, calendar: Calendar): string {
  const start = weekStartDay(calendar.workingWeekdays);
  const weekday = (((Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS) + 4) % 7) + 7) % 7;
  return addDays(date, -((weekday - start + 7) % 7));
}

/** Items finished in each of the last six whole weeks, the oldest first, and the week the forecast counts from. */
export function finishedPerWeek(finished: Iterable<string>, today: string, calendar: Calendar): { weeks: number[]; nextWeek: string } {
  const thisWeek = weekStartOnOrBefore(today, calendar);
  const weeks = Array.from({ length: FLOW.forecastWeeks }, () => 0);
  const first = addDays(thisWeek, -7 * FLOW.forecastWeeks);
  for (const on of finished) {
    if (on < first || on >= thisWeek) continue;
    const index = Math.floor((Date.parse(`${on}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / (7 * DAY_MS));
    weeks[index]! += 1;
  }
  return { weeks, nextWeek: addDays(thisWeek, 7) };
}

/** The last six whole weeks of the calendar, as the periods a release's progress is drawn by in continuous flow, which has no sprints. */
export function lastWholeWeeks(today: string, calendar: Calendar): { number: number; startsOn: string; endsOn: string; state: 'closed' }[] {
  const thisWeek = weekStartOnOrBefore(today, calendar);
  return Array.from({ length: FLOW.forecastWeeks }, (_, i) => {
    const startsOn = addDays(thisWeek, -7 * (FLOW.forecastWeeks - i));
    return { number: i + 1, startsOn, endsOn: calendar.previousWorkday(addDays(startsOn, 7)), state: 'closed' as const };
  });
}

/** A release's forecast in continuous flow, with what it rests on. */
export interface FlowReleaseForecast extends ReleaseForecast {
  flow: {
    /** Items finished per week, the average of the last six weeks, to one decimal; null before four of them hold a finished item. */
    perWeek: number | null;
    /** Items finished in each of the last six weeks, the oldest first. */
    weeks: number[];
    /** Weeks needed from the start of next week; null without a likely date. */
    weeksNeeded: number | null;
  };
}

/**
 * The forecast in continuous flow (section 14.4; decision E61): the same steps as section 12.3, with
 * items finished per week in place of points per sprint, counted in items.
 */
export function flowReleaseForecasts(input: {
  today: string;
  releases: readonly ReleaseRow[];
  items: readonly Pick<ForecastItem, 'id' | 'releaseId' | 'done'>[];
  /** The day each finished item was finished. */
  finished: ReadonlyMap<string, string>;
  calendar: Calendar;
}): FlowReleaseForecast[] {
  const releases = [...input.releases].sort((a, b) => a.number - b.number);
  const { weeks, nextWeek } = finishedPerWeek(input.finished.values(), input.today, input.calendar);
  const sum = weeks.reduce((a, b) => a + b, 0);
  const measured = weeks.filter((w) => w > 0).length >= FLOW.forecastMinWeeks;
  return releases.map((release, index): FlowReleaseForecast => {
    const own = input.items.filter((i) => i.releaseId === release.id);
    // A release delivered with work still open leaves that work to be done: it counts here as before (E52).
    const earlier = new Set(releases.slice(0, index).map((r) => r.id));
    const left = input.items.filter((i) => !i.done && (i.releaseId === release.id || (i.releaseId !== null && earlier.has(i.releaseId)))).length;
    const base: FlowReleaseForecast = {
      releaseId: release.id,
      number: release.number,
      name: release.name,
      milestoneId: release.milestoneId,
      plannedOn: release.plannedOn,
      deliveredOn: release.deliveredOn,
      case: 'too_early',
      unit: 'items',
      unestimated: 0,
      scope: own.length,
      done: own.filter((i) => i.done).length,
      left: own.filter((i) => !i.done).length,
      leftWithBefore: left,
      perSprint: null,
      lastThree: [],
      sprintsNeeded: null,
      likely: null,
      flow: { perWeek: measured ? oneDecimal(sum / FLOW.forecastWeeks) : null, weeks, weeksNeeded: null },
    };
    if (release.deliveredOn !== null) return { ...base, case: 'delivered' };
    if (!measured) return base;
    // left ÷ (sum ÷ 6), rounded up, in whole numbers.
    const needed = Math.ceil((FLOW.forecastWeeks * left) / sum);
    const likely = needed === 0 ? input.today : input.calendar.previousWorkday(addDays(nextWeek, 7 * needed));
    return { ...base, case: 'forecast', likely, flow: { ...base.flow, weeksNeeded: needed } };
  });
}

/** What the flow board shows (section 14.1): every item not done, and the items done in the last two weeks. */
export function onFlowBoard(item: { category: ColumnCategory; doneOn: string | null }, today: string): boolean {
  if (item.category !== 'done') return true;
  return item.doneOn !== null && item.doneOn > addDays(today, -7 * FLOW.boardDoneWeeks);
}

/**
 * Whether an item of continuous flow is a commitment (section 14.1): it has an owner and is in a
 * column of category `in_progress`, or it has a deadline, owner or not. Due on its deadline; with none,
 * it reads "In progress since {date}" and is never overdue.
 */
export function flowItemIsCommitment(item: { ownerIds: readonly string[]; kind: string; category: ColumnCategory; deadline: string | null }): boolean {
  if (item.kind === 'epic') return false;
  return (item.ownerIds.length > 0 && item.category === 'in_progress') || item.deadline !== null;
}

/** The retrospective of continuous flow is offered every four weeks from the work's start (section 14.1): whether one is due on a day. */
export function flowRetrospectiveDue(start: string, held: readonly string[], today: string): { due: boolean; since: string } {
  const last = [...held].sort().at(-1) ?? null;
  const since = last ?? start;
  return { due: today >= addDays(since, 28), since };
}
