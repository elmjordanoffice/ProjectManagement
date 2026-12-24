/** Where today's work begins in the plan. */

/** The fields of a plan task this reads. */
export interface OutlineTask {
  id: string;
  summary: boolean;
  status: 'not_started' | 'in_progress' | 'done';
  start: string;
}

/**
 * The first unfinished task, in plan order, that starts on or before today;
 * failing that, the first unfinished task; null when every task is done.
 */
export function todayRow<T extends OutlineTask>(tasks: readonly T[], today: string): T | null {
  const open = tasks.filter((x) => !x.summary && x.status !== 'done');
  return open.find((x) => x.start <= today) ?? open[0] ?? null;
}
