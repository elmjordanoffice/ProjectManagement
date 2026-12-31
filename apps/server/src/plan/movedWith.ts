/**
 * The work that takes other days because other work was given some, or because what it waits for was changed. Its days follow
 * from the plan each time it is read, so what moved is worked out from the plan before and the plan after, and kept for whoever
 * does that work: "Since you last looked" tells them (docs/reports-and-sponsor.md section 13, decision E183).
 */
import { sql, type Tx } from '@almodeer/db';
import { computePlan, readPlan, todayIn, type PlanData, type TaskRow } from './snapshot';

/** What a task's own days come from, as stored. */
export type DateFields = Pick<TaskRow, 'mode' | 'manual_start' | 'constraint_type' | 'constraint_date' | 'duration'>;

/** A task that has other days, and those it had. */
export interface Moved {
  task: string;
  start: string;
  finish: string;
}

/** What moves with the work that was `given` new days, which isn't among it: whoever does that hears of its change by itself. Phases follow the tasks in them, and work that is done has no days to come. */
export function movedWith(was: PlanData, now: PlanData, given: readonly string[], pinnedToday: string | undefined): Moved[] {
  const today = todayIn(was.project.time_zone, pinnedToday);
  const after = new Map(computePlan(now, today).snapshot.tasks.map((task) => [task.id, task]));
  return computePlan(was, today).snapshot.tasks.flatMap((task) => {
    const next = after.get(task.id);
    if (!next || task.summary || task.status === 'done' || task.delivered || given.includes(task.id) || (next.start === task.start && next.finish === task.finish)) return [];
    return [{ task: task.id, start: task.start, finish: task.finish }];
  });
}

/** Keeps them, with the one task that moved them where one alone was given new days. */
export async function keepMoves(tx: Tx, was: PlanData, now: PlanData | null, given: readonly string[], pinnedToday: string | undefined): Promise<void> {
  const moved = now ? movedWith(was, now, given, pinnedToday) : [];
  if (moved.length) await tx.execute(sql`select app.keep_moves(${was.projectId}, ${given.length === 1 ? given[0]! : null}, ${JSON.stringify(moved)}::jsonb)`);
}

/** Who changes the plan, on the day the server says it is. */
export interface Changing {
  orgId: string;
  userId: string;
  pinned: string | undefined;
}

/** Changes what the plan's work waits for, and keeps what has other days by it. No task was given them, so none is named as what moved them. */
export async function relinking<T>(tx: Tx, who: Changing, projectId: string, change: () => Promise<T>): Promise<T> {
  const was = await readPlan(tx, projectId, who.userId);
  const done = await change();
  if (was) await keepMoves(tx, was, await readPlan(tx, projectId, who.userId), [], who.pinned);
  return done;
}
