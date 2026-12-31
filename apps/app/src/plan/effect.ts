/**
 * What a date change on a task would do to the rest of the plan, read before it is saved (UX-54):
 * how many other tasks it moves, and where the plan's key date then lands.
 */

interface Dated {
  id: string;
  summary: boolean;
  start: string;
  finish: string;
}

export interface DateEffect {
  /** Other tasks, summaries aside, whose start or finish would change. */
  moved: number;
  /** The key date's milestone, if the plan has one, and where it would land; null while no work leads to it, when nothing else moves it. */
  key: { name: string; date: string; moves: boolean; late: boolean } | null;
}

export function dateEffect(
  now: readonly Dated[],
  after: readonly Dated[],
  taskId: string,
  keyDate: { taskId: string; name: string; deadline: string; planned: string; unlinked?: unknown } | null,
): DateEffect {
  const was = new Map(now.map((x) => [x.id, x]));
  let moved = 0;
  for (const x of after) {
    if (x.summary || x.id === taskId) continue;
    const before = was.get(x.id);
    if (before && (before.start !== x.start || before.finish !== x.finish)) moved += 1;
  }
  const landing = keyDate && !keyDate.unlinked ? after.find((x) => x.id === keyDate.taskId) : undefined;
  return {
    moved,
    key: keyDate && landing ? { name: keyDate.name, date: landing.finish, moves: landing.finish !== keyDate.planned, late: landing.finish > keyDate.deadline } : null,
  };
}
