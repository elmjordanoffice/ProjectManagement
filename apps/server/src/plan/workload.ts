/**
 * Workload in working days, on the project calendar: each person's assigned days against the days
 * they can work. Asana counts tasks; this counts effort, skips weekends and holidays, and warns
 * before someone is overloaded (docs/plan-and-tasks.md section 2). Unfinished work whose planned days
 * have passed counts on the days it would take after today, for the part not done (`PlanTaskView.left`),
 * as "Move unfinished work to after today" would place it: a late piece still takes someone's time. Work that
 * follows it keeps its planned days until the manager moves it, so a cell says how much of its work cannot
 * start by then, because it waits for earlier work.
 */
import type { PartyKind } from '@almodeer/domain';
import type { Calendar } from '@almodeer/schedule';
import type { PlanSnapshot, PlanTaskView } from './snapshot';

export interface WorkloadCell {
  /** Working days assigned this week, allocation counted (two half-time tasks on a day make one day). */
  assignedDays: number;
  /** Working days in the week. */
  capacityDays: number;
  /** Of the days assigned, those on work that cannot start by then: it waits for earlier work (`PlanTaskView.canStartOn`). */
  waitingDays: number;
  /** Assigned against capacity, rounded. */
  percent: number;
  /** The busiest single day of the week, so one overloaded day is not hidden by a quiet week. */
  peakPercent: number;
  taskIds: string[];
}

export interface WorkloadView {
  weeks: { start: string; end: string; workdays: number }[];
  people: { personId: string; name: string; roleTitle: string | null; partyName: string; partyKind: PartyKind; cells: WorkloadCell[] }[];
}

/** The weekday a working week starts on: the first working day after the days off. */
export function weekStartDay(workingWeekdays: readonly number[]): number {
  const working = new Set(workingWeekdays);
  for (let d = 0; d < 7; d++) if (working.has(d) && !working.has((d + 6) % 7)) return d;
  return 0;
}

function addDays(date: string, days: number): string {
  const t = new Date(`${date}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}

function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** The tasks that take someone's time, with the days what is left of them falls on: unfinished tasks with a length, not summaries or milestones. */
function workingTasks(tasks: readonly PlanTaskView[]): { task: PlanTaskView; start: string; finish: string }[] {
  return tasks.flatMap((task) => (!task.milestone && task.left && task.assignees.length > 0 ? [{ task, ...task.left }] : []));
}

interface DayLoad {
  percent: number;
  /** The part of `percent` on work that cannot start by that day. */
  waiting: number;
  taskIds: Set<string>;
}

/** Each person's load per working day, as a percent of a full day, for the days in [from, to]. */
function dailyLoad(tasks: readonly PlanTaskView[], calendar: Calendar, from: string, to: string, exceptTaskId?: string) {
  const load = new Map<string, Map<string, DayLoad>>();
  for (const { task, start, finish } of workingTasks(tasks)) {
    if (task.id === exceptTaskId || finish < from || start > to) continue;
    const first = start < from ? from : start;
    const last = finish > to ? to : finish;
    for (let i = calendar.index(first), end = calendar.index(last); i <= end; i++) {
      const day = calendar.dateAt(i);
      if (day > last) break;
      for (const a of task.assignees) {
        const days = load.get(a.personId) ?? new Map<string, DayLoad>();
        const entry = days.get(day) ?? { percent: 0, waiting: 0, taskIds: new Set<string>() };
        entry.percent += a.allocation;
        if (task.canStartOn && day < task.canStartOn) entry.waiting += a.allocation;
        entry.taskIds.add(task.id);
        days.set(day, entry);
        load.set(a.personId, days);
      }
    }
  }
  return load;
}

export function workload(
  snapshot: PlanSnapshot,
  calendar: Calendar,
  options: { from: string; weeks: number; personIds?: readonly string[] },
): WorkloadView {
  const startDay = weekStartDay(snapshot.calendar.workingWeekdays);
  const firstWeek = addDays(options.from, -((weekday(options.from) - startDay + 7) % 7));
  const weeks = Array.from({ length: options.weeks }, (_, k) => {
    const start = addDays(firstWeek, k * 7);
    const end = addDays(start, 6);
    let workdays = 0;
    for (let d = 0; d < 7; d++) if (calendar.isWorkday(addDays(start, d))) workdays++;
    return { start, end, workdays };
  });
  const last = weeks[weeks.length - 1]!.end;
  const load = dailyLoad(snapshot.tasks, calendar, firstWeek, last);
  const wanted = options.personIds ? new Set(options.personIds) : null;
  const people = snapshot.people
    .filter((p) => (wanted ? wanted.has(p.id) : snapshot.tasks.some((t) => t.assignees.some((a) => a.personId === p.id))))
    .map((p) => {
      const days = load.get(p.id) ?? new Map<string, DayLoad>();
      const cells = weeks.map((week): WorkloadCell => {
        let assigned = 0;
        let waiting = 0;
        let peak = 0;
        const taskIds = new Set<string>();
        for (let d = 0; d < 7; d++) {
          const entry = days.get(addDays(week.start, d));
          if (!entry) continue;
          assigned += entry.percent / 100;
          waiting += entry.waiting / 100;
          peak = Math.max(peak, entry.percent);
          for (const id of entry.taskIds) taskIds.add(id);
        }
        return {
          assignedDays: Math.round(assigned * 10) / 10,
          capacityDays: week.workdays,
          waitingDays: Math.round(waiting * 10) / 10,
          percent: week.workdays === 0 ? 0 : Math.round((assigned / week.workdays) * 100),
          peakPercent: peak,
          taskIds: [...taskIds],
        };
      });
      return { personId: p.id, name: p.name, roleTitle: p.roleTitle, partyName: p.partyName, partyKind: p.partyKind, cells };
    });
  return { weeks, people };
}

/**
 * How busy each person already is between two dates, leaving one task out: the assignee picker
 * shows this beside each name, so an overload is seen before it is made.
 */
export function busyDuring(
  snapshot: PlanSnapshot,
  calendar: Calendar,
  span: { start: string; finish: string; exceptTaskId?: string },
): { personId: string; peakPercent: number; averagePercent: number }[] {
  const load = dailyLoad(snapshot.tasks, calendar, span.start, span.finish, span.exceptTaskId);
  const workdays = Math.max(1, calendar.workdaysBetween(span.start, span.finish) + 1);
  return snapshot.people.map((p) => {
    const days = [...(load.get(p.id)?.values() ?? [])];
    return {
      personId: p.id,
      peakPercent: days.reduce((max, d) => Math.max(max, d.percent), 0),
      averagePercent: Math.round(days.reduce((sum, d) => sum + d.percent, 0) / workdays),
    };
  });
}
