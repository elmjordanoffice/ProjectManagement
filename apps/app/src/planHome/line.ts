/**
 * The contract's line on Plan's home, as plain data: every date the contract sets up to go-live, the day each was met, and
 * the two days each of the others lands on, if the rest goes to plan and at the pace so far. Whoever reads the changes tried
 * beside it has the landings from there (whatIf/landings.ts), so the plan as it is and a change never disagree; for everyone
 * else they are worked out here from the Schedule, by the same rule.
 */
import { goLiveLands, likelyOf, type Finish, type FinishForecast } from '@almodeer/domain';
import { createCalendar } from '@almodeer/schedule';
import type { Landings, Milestone } from '../drawings/slip/contract';
import type { Day } from '../kit/hand';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { contractDue } from '../plan/due';

export interface PlanLine {
  today: Day;
  start: Day;
  /** Go-live is the last of them that has no lane of its own. */
  milestones: Milestone[];
  lands: Landings;
}

export interface ContractLine {
  /** Null where the contract sets no go-live, or go-live is done and nobody recorded the day: there is then nothing true to draw. */
  line: PlanLine | null;
  /** What the contract asks for after go-live, or every date it sets where there is no line to draw them on. */
  others: { id: string; name: string; due: Milestone['due']; metOn: Day | null; done: boolean }[];
}

type Snapshot = Pick<PlanSnapshot, 'today' | 'projectStart' | 'calendar' | 'keyDate'> & { tasks: readonly PlanTask[]; links: readonly Pick<PlanSnapshot['links'][number], 'predecessorId' | 'successorId'>[] };
/** `agile` as status.read gives it: a project worked in sprints has no pace of its days, but a forecast for each release. */
type Forecast = Pick<FinishForecast, 'pace'> & { agile?: unknown };

/** This many working days more to spare than go-live has, and a date go-live waits for has a lane of its own. */
const ROOM = 10;
const LANES = 2;

/** No day for one that no work leads to yet, and that is said in its place. */
const noDay = ({ unlinked }: Pick<PlanTask, 'unlinked'>): Landings[string] => ({ plan: null, pace: null, ...(unlinked ? { unlinked } : {}) });

/** A milestone the contract gives no date was met on the only day there is to say of it. */
const dueOf = (task: PlanTask): Milestone['due'] => contractDue(task) ?? { on: task.doneOn!, or: null };

/** Everything that go-live waits for, however far before it. */
function heldBy(goLive: string, { links, tasks }: Pick<Snapshot, 'links' | 'tasks'>): Set<string> {
  const under = new Map<string, string[]>();
  for (const { id, parentId } of tasks) if (parentId) under.set(parentId, [...(under.get(parentId) ?? []), id]);
  const before = new Map<string, string[]>();
  for (const { predecessorId, successorId } of links) before.set(successorId, [...(before.get(successorId) ?? []), predecessorId]);
  const found = new Set<string>();
  const queue = [goLive];
  while (queue.length) {
    const id = queue.pop()!;
    for (const next of [...(before.get(id) ?? []), ...(under.get(id) ?? [])]) {
      if (found.has(next)) continue;
      found.add(next);
      queue.push(next);
    }
  }
  return found;
}

/** Whether a phase was linked to go-live, which nobody is told of by the dates: the Schedule leaves out a link on a phase. */
export function phaseBefore({ tasks, links }: Pick<Snapshot, 'tasks' | 'links'>, goLive: string | undefined): boolean {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  return links.some(({ predecessorId, successorId }) => successorId === goLive && byId.get(predecessorId)?.summary);
}

/** When each date lands, by its task, worked out from the Schedule: go-live's from its forecast, a release's from the work left in it, any other's from the pace of the whole. */
export function landsFrom(plan: Snapshot, finish: Finish | null, forecast: Forecast | null): Landings {
  const calendar = createCalendar({ workingWeekdays: plan.calendar.workingWeekdays, holidays: plan.calendar.holidays });
  const pace = forecast?.pace && !forecast.agile ? { doneHundredths: Math.round(forecast.pace.doneDays * 100), plannedDays: forecast.pace.plannedDays } : null;
  return Object.fromEntries(
    plan.tasks
      .filter((task) => task.contractDate && task.status !== 'done')
      .map((task) => {
        if (task.id === plan.keyDate?.taskId) return [task.id, finish ? goLiveLands(finish) : { plan: null, pace: null }];
        // A day that has passed says nothing of when something still to be done will land.
        const lands = task.expected && task.expected >= plan.today ? task.expected : null;
        if (task.unlinked) return [task.id, noDay(task)];
        return [task.id, { plan: lands, pace: task.atPace ?? (lands && likelyOf(lands, plan.today, calendar, pace)) }];
      }),
  );
}

export function contractLine(plan: Snapshot, lands: Landings): ContractLine {
  const set = plan.tasks.filter((task) => (task.deadlines.length > 0 ? task.contractDate || task.id === plan.keyDate?.taskId : task.milestone && task.status === 'done' && !!task.doneOn));
  const goLive = plan.keyDate ? set.find((task) => task.id === plan.keyDate!.taskId && task.deadlines.length > 0) : undefined;
  const other = (task: PlanTask) => ({ id: task.id, name: task.name, due: dueOf(task), metOn: task.doneOn, done: task.status === 'done' });
  const byDue = (a: PlanTask, b: PlanTask) => dueOf(a).on.localeCompare(dueOf(b).on) || a.row - b.row;
  const met = goLive?.status === 'done' ? goLive.doneOn : null;
  if (!goLive || (goLive.status === 'done' && !met)) return { line: null, others: set.sort(byDue).map(other) };

  const waits = heldBy(goLive.id, plan);
  const spare = (task: PlanTask) => (task.totalSlack ?? 0) - (goLive.totalSlack ?? 0);
  const before = set.filter((task) => task !== goLive && dueOf(task).on <= dueOf(goLive).on && (task.status !== 'done' || task.doneOn)).sort(byDue);
  const apart = new Set(
    met
      ? []
      : before
          .filter((task) => task.status !== 'done' && !task.delivered && waits.has(task.id) && spare(task) >= ROOM)
          .sort((a, b) => spare(b) - spare(a))
          .slice(0, LANES)
          .map(({ id }) => id),
  );
  const milestone = (task: PlanTask): Milestone => ({
    id: task.id,
    name: task.name,
    due: dueOf(task),
    metOn: task.status === 'done' ? task.doneOn : null,
    delivered: task.delivered ?? null,
    ...(apart.has(task.id) ? { apart: true } : {}),
  });
  const milestones = [...before, goLive].map(milestone);
  return {
    line: { today: plan.today, start: plan.projectStart ?? plan.today, milestones, lands: Object.fromEntries([...before, goLive].filter(({ status, doneOn }) => status !== 'done' || !doneOn).map((task) => [task.id, lands[task.id] ?? noDay(task)])) },
    others: set.filter((task) => task !== goLive && !before.includes(task)).sort(byDue).map(other),
  };
}
