/**
 * What the outline opens on (UX-09): the first unfinished task that should have started by today,
 * so late work comes before what starts next, and phases whose every task is done folded to one
 * line, so the page starts where the work is.
 */

/** The fields of a plan task these choices read. */
export interface OutlineTask {
  id: string;
  parentId: string | null;
  wbs: string;
  summary: boolean;
  status: 'not_started' | 'in_progress' | 'done';
  start: string;
}

/**
 * The row to open on: the first unfinished task, in plan order, that starts on or before today;
 * failing that, the first unfinished task; null when every task is done.
 */
export function todayRow<T extends OutlineTask>(tasks: readonly T[], today: string): T | null {
  const open = tasks.filter((x) => !x.summary && x.status !== 'done');
  return open.find((x) => x.start <= today) ?? open[0] ?? null;
}

/** The tasks under a summary, at any depth, without the summaries among them. */
export function workUnder<T extends OutlineTask>(tasks: readonly T[], summary: T): T[] {
  return tasks.filter((x) => !x.summary && x.wbs.startsWith(`${summary.wbs}.`));
}

/** Summary tasks with work under them, all of it done: these start folded. */
export function donePhases(tasks: readonly OutlineTask[]): Set<string> {
  const done = new Set<string>();
  for (const x of tasks) {
    if (!x.summary) continue;
    const under = workUnder(tasks, x);
    if (under.length > 0 && under.every((u) => u.status === 'done')) done.add(x.id);
  }
  return done;
}
