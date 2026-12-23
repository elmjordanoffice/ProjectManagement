/** One's own work: what waits for a word now, what waits for others, and what comes later. Apart from React, so that it can be tested. */
import { checkInReason } from '@almodeer/domain';
import type { CommitmentsData } from '../commitments/data';
import type { PlanSnapshot, PlanTask } from '../plan/data';

/** What is asked of its owner: the day it lands, how sure they are of it, or nothing more, since they gave a day that is still to come. */
export type Asks = 'day' | 'sure' | 'told';

export interface Mine {
  /** The one the page is about. */
  lead: { id: string; asks: Asks } | null;
  /** The others that wait for a word, the most pressing first. */
  also: string[];
  /** Delivered to a party, or behind somebody else's late work: nobody is told they are late with it. */
  waiting: string[];
  later: string[];
  done: string[];
  /** For the page's line. */
  count: { late: number; later: number; waiting: number };
}

type Plan = Pick<PlanSnapshot, 'tasks' | 'myPersonId' | 'canEdit' | 'today'>;

/** The tasks assigned to the person, without the phases that group them. */
export const myTasks = <T extends Pick<PlanTask, 'summary' | 'assignees'>>(plan: { tasks: readonly T[]; myPersonId: string | null }): T[] => plan.tasks.filter((x) => !x.summary && !!plan.myPersonId && x.assignees.some((a) => a.personId === plan.myPersonId));

/** It is told as late to whoever has it: work that only waits for others' is, to a manager, who sees to all of it, and to nobody else. */
export const toldLate = (task: Pick<PlanTask, 'late' | 'waiting'>, manages: boolean): boolean => task.late && (manages || !task.waiting);

/** `held` is the piece that is in hand on this visit: it stays there, answered or not, until another is taken up. */
export function mineOf(plan: Plan, data: Pick<CommitmentsData, 'commitments' | 'mine'> | null, held: string | null): Mine {
  const { today, myPersonId: me, canEdit } = plan;
  const own = myTasks(plan);
  const open = own.filter((task) => task.status !== 'done');
  const said = new Map(data?.commitments.map((c) => [c.taskId, c]));
  const order = new Map(data?.mine?.mine.map((id, i) => [id, i]));
  const dueOf = (task: PlanTask) => task.due ?? task.finish;
  const byDue = (a: PlanTask, b: PlanTask) => dueOf(a).localeCompare(dueOf(b)) || a.row - b.row;
  const byNeed = (a: PlanTask, b: PlanTask) => (order.get(a.id) ?? order.size) - (order.get(b.id) ?? order.size) || byDue(a, b);
  const asksOf = (task: PlanTask): Asks | null => {
    const c = said.get(task.id);
    if (!c || !me || task.delivered) return null;
    if (!c.overdue) return checkInReason(c, me, today) === null ? null : 'sure';
    if (!toldLate(task, canEdit)) return null;
    const on = c.owners.find((o) => o.personId === me)?.expectedOn;
    return on && on >= today ? 'told' : 'day';
  };
  const wanted = open.flatMap((task) => {
    const asks = asksOf(task);
    return asks ? [{ task, asks }] : [];
  });
  const first = [...wanted].sort((a, b) => Number(a.asks === 'told') - Number(b.asks === 'told') || byNeed(a.task, b.task))[0];
  const inHand = held ? open.find((task) => task.id === held && !task.delivered && said.has(task.id)) : undefined;
  const lead = inHand ? { id: inHand.id, asks: asksOf(inHand) ?? 'sure' } : first ? { id: first.task.id, asks: first.asks } : null;
  const also = wanted
    .filter(({ task, asks }) => asks !== 'told' && task.id !== lead?.id)
    .map(({ task }) => task)
    .sort(byNeed);
  const rest = open.filter((task) => task.id !== lead?.id && !also.includes(task));
  const waits = (task: PlanTask) => !!task.delivered || (task.late && !toldLate(task, canEdit));
  const late = open.filter((task) => toldLate(task, canEdit)).length;
  const waiting = open.filter(waits).length;
  const ids = (tasks: readonly PlanTask[]) => tasks.map((task) => task.id);
  return {
    lead,
    also: ids(also),
    waiting: ids(rest.filter(waits).sort(byDue)),
    later: ids(rest.filter((task) => !waits(task)).sort(byDue)),
    done: ids(own.filter((task) => task.status === 'done').sort((a, b) => (b.doneOn ?? b.finish).localeCompare(a.doneOn ?? a.finish) || b.row - a.row)),
    count: { late, later: open.length - late - waiting, waiting },
  };
}

/** The open work before a piece: what it waits for itself, and whatever is late further back, in the plan's order. */
export function chainOf(task: Pick<PlanTask, 'waitingOn'>, heldUpBy: readonly { taskId: string }[], tasks: ReadonlyMap<string, PlanTask>): PlanTask[] {
  return [...new Set([...heldUpBy.map((h) => h.taskId), ...task.waitingOn])].flatMap((id) => tasks.get(id) ?? []).sort((a, b) => a.row - b.row);
}

/** What waits for a piece itself, the first to start first. */
export const waitersOf = (id: string, tasks: readonly PlanTask[]): PlanTask[] => tasks.filter((x) => !x.summary && x.status !== 'done' && x.waitingOn.includes(id)).sort((a, b) => a.start.localeCompare(b.start) || a.row - b.row);
