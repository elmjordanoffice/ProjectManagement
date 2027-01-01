import { calendarDaysBetween, type Matter, type MatterPerson, type MatterTask } from '@almodeer/domain';
import { ownDay } from '@almodeer/i18n';
import type { Commitment, CommitmentsData } from '../commitments/data';
import type { LateWork, Step, Waiting } from '../drawings';
import type { Press } from '../kit';
import type { PlanLink } from '../plan/data';
import { dueDay } from './due';
import { faceOf, sideOf } from './faces';

/** What the path of late work looks like: the drawing's own words for it, from what the plan holds. */
export interface PathOfWork {
  late: LateWork[];
  then: Step[];
  waiting: number;
  waits: Waiting[];
}

export interface PathFrom {
  list: Pick<CommitmentsData, 'commitments' | 'people' | 'today'>;
  /** Working days a task takes, where the plan is there to say. */
  length: (taskId: string) => number | null;
  me: string;
  open: (taskId: string) => Press;
}

/** As many of the steps after late work as a drawing has room to say. */
const STEPS = 3;

/** Everything that waits on a piece of work, however far behind it. */
function behind(byId: ReadonlyMap<string, Commitment>, from: string): Set<string> {
  const found = new Set<string>();
  const next = [from];
  for (let at = next.pop(); at !== undefined; at = next.pop()) {
    for (const id of byId.get(at)?.waitedOnBy ?? []) {
      if (found.has(id) || !byId.has(id)) continue;
      found.add(id);
      next.push(id);
    }
  }
  return found;
}

const ofPlan = (from: PathFrom) => {
  const people = new Map(from.list.people.map((p) => [p.id, p]));
  return (c: Commitment): MatterPerson[] => c.owners.flatMap(({ personId }) => (people.has(personId) ? [{ name: people.get(personId)!.name, side: sideOf(people.get(personId)!.partyKind) }] : []));
};

/**
 * Late work and what stands behind it. The late pieces come in the order the matter has them, which is every page's; the steps they share run
 * to the first date the contract sets; what is left either waits on all of it or on one late piece alone.
 */
export function pathOfWork({ tasks, next }: Pick<Extract<Matter, { kind: 'chain' }>, 'tasks' | 'next'>, from: PathFrom): PathOfWork {
  const byId = new Map(from.list.commitments.map((c) => [c.taskId, c]));
  const ownersOf = ofPlan(from);
  const held = new Map(tasks.map((t) => [t.taskId, behind(byId, t.taskId)]));
  const shared = (id: string, but: string) => tasks.some((t) => t.taskId !== but && held.get(t.taskId)!.has(id));
  const aloneOf = (t: MatterTask) => [...held.get(t.taskId)!].filter((id) => !shared(id, t.taskId));
  const alone = new Map(tasks.length > 1 ? tasks.map((t) => [t.taskId, aloneOf(t)]) : []);
  const only = new Map([...alone].flatMap(([taskId, ids]) => ids.map((id) => [id, taskId] as const)));

  const steps = next.flatMap(({ taskId }) => (byId.has(taskId) && !only.has(taskId) ? [byId.get(taskId)!] : []));
  const dated = steps.findIndex((c) => c.milestone && c.dueSource === 'deadline');
  const then = steps.slice(0, dated >= 0 && dated < STEPS ? dated + 1 : STEPS - 1);
  const shown = new Set(then.map((c) => c.taskId));
  // One late piece alone: what doesn't start after the steps shown waits on the piece itself.
  if (tasks.length === 1 && then.length > 0) {
    const after = new Set(then.flatMap((c) => [c.taskId, ...behind(byId, c.taskId)]));
    const own = [...held.get(tasks[0]!.taskId)!].filter((id) => !after.has(id));
    alone.set(tasks[0]!.taskId, own);
    for (const id of own) only.set(id, tasks[0]!.taskId);
  }

  const all = new Set(tasks.flatMap((t) => [...held.get(t.taskId)!]));
  const rest = [...all].filter((id) => !shown.has(id) && !tasks.some((t) => t.taskId === id)).map((id) => byId.get(id)!);
  return {
    late: tasks.map((t) => ({
      id: t.taskId,
      who: faceOf(t.owners[0], from.me),
      name: t.name,
      done: t.percent > 0 ? t.percent / 100 : null,
      due: t.due,
      open: from.open(t.taskId),
      ...(alone.get(t.taskId)?.length ? { alone: alone.get(t.taskId)!.length } : {}),
    })),
    then: then.map((c) => {
      const [who] = ownersOf(c);
      return { id: c.taskId, name: c.name, who: who ? faceOf(who, from.me) : null, days: c.milestone ? null : from.length(c.taskId), due: c.due, contract: c.dueSource === 'deadline', ...(c.delivered ? { delivered: c.delivered } : {}) };
    }),
    waiting: rest.filter((c) => !only.has(c.taskId)).length,
    waits: rest
      .sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name))
      .map((c) => ({ id: c.taskId, name: c.name, who: ownersOf(c).map((p) => faceOf(p, from.me)), due: c.due, open: from.open(c.taskId), ...(only.has(c.taskId) ? { on: only.get(c.taskId)! } : {}) })),
  };
}

/** How many days ago a contract date was met can still be the day's news. */
const NEWS = 3;

/** What leads to a task, or what it leads to, a step at a time. */
const linked = (links: readonly Pick<PlanLink, 'predecessorId' | 'successorId'>[], from: readonly string[], way: 'before' | 'after') =>
  links.filter((l) => from.includes(way === 'before' ? l.successorId : l.predecessorId)).map((l) => (way === 'before' ? l.predecessorId : l.successorId));

export interface DateMet extends Omit<PathOfWork, 'waits'> {
  taskId: string;
  name: string;
  /** How many days before the contract's date. */
  early: number;
}

/** A contract date met in the last three days, no later than the contract asks, with the work that led to it. */
export function dateJustMet(from: PathFrom, links: readonly Pick<PlanLink, 'predecessorId' | 'successorId'>[]): DateMet | null {
  const { commitments, today } = from.list;
  const byId = new Map(commitments.map((c) => [c.taskId, c]));
  const ownersOf = ofPlan(from);
  const [met] = commitments
    .filter((c) => c.milestone && c.kept && c.dueSource === 'deadline' && c.doneOn !== null && c.doneOn <= today && calendarDaysBetween(c.doneOn, today) <= NEWS && c.doneOn <= c.due)
    .sort((a, b) => b.doneOn!.localeCompare(a.doneOn!) || a.due.localeCompare(b.due));
  if (!met) return null;
  const known = (ids: readonly string[]) => [...new Set(ids)].flatMap((id) => (byId.has(id) ? [byId.get(id)!] : [])).sort((a, b) => b.due.localeCompare(a.due));
  const last = known(linked(links, [met.taskId], 'before'));
  const earlier = known(linked(links, last.map((c) => c.taskId), 'before')).filter((c) => !last.includes(c));
  // One step before it stands on the way; where several led to it, they are the work itself.
  const through = last.length === 1 && earlier.length > 0;
  const work = through ? earlier : last;
  const after = new Set<string>();
  for (let next = linked(links, [met.taskId], 'after'); next.length > 0; next = linked(links, next, 'after').filter((id) => !after.has(id))) for (const id of next) after.add(id);
  const stepOf = (c: Commitment): Step => {
    const [who] = ownersOf(c);
    return { id: c.taskId, name: c.name, who: who ? faceOf(who, from.me) : null, days: c.milestone ? null : from.length(c.taskId), due: c.due, doneOn: c.doneOn, contract: c.dueSource === 'deadline' };
  };
  return {
    taskId: met.taskId,
    name: met.name,
    // Against the contract's own day, where that is a day off.
    early: calendarDaysBetween(met.doneOn!, ownDay(dueDay(met))),
    late: work.map((c) => ({ id: c.taskId, who: faceOf(ownersOf(c)[0], from.me), name: c.name, due: c.due, doneOn: c.doneOn ?? c.due, open: from.open(c.taskId) })),
    then: [...(through ? last : []), met].map(stepOf),
    waiting: [...after].filter((id) => byId.get(id)?.kept === false).length,
  };
}
