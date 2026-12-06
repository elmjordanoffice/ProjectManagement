import { ScheduleInputError } from './errors';

export interface OutlineTask {
  id: string;
  parentId: string | null;
  /** Position among siblings; ties keep the input order. */
  order: number;
}

export interface OutlineEntry {
  id: string;
  parentId: string | null;
  /** "1", "1.2", "1.2.3". */
  wbs: string;
  /** 1 for top-level tasks. */
  level: number;
  /** Children in order. A task with children is a summary task. */
  childIds: string[];
}

/** The task tree in WBS order (each parent before its children), with WBS numbers. */
export function outline(tasks: readonly OutlineTask[]): OutlineEntry[] {
  const index = new Map<string, number>();
  tasks.forEach((task, i) => {
    if (index.has(task.id)) throw new ScheduleInputError('duplicate_task', task.id, `Task ${task.id} appears twice`);
    if (!Number.isFinite(task.order)) throw new ScheduleInputError('invalid_number', task.id, `Task ${task.id} needs a finite order`);
    index.set(task.id, i);
  });

  const children: number[][] = tasks.map(() => []);
  const roots: number[] = [];
  tasks.forEach((task, i) => {
    if (task.parentId === null) {
      roots.push(i);
      return;
    }
    const parent = index.get(task.parentId);
    if (parent === undefined) {
      throw new ScheduleInputError('unknown_parent', task.id, `Task ${task.id} names a parent that does not exist: ${task.parentId}`);
    }
    children[parent]!.push(i);
  });
  const byOrder = (a: number, b: number) => tasks[a]!.order - tasks[b]!.order || a - b;
  roots.sort(byOrder);
  for (const list of children) list.sort(byOrder);

  // Depth-first without recursion, so a deep outline cannot overflow the stack.
  const result: OutlineEntry[] = [];
  const stack = roots.map((i, k) => ({ i, wbs: String(k + 1), level: 1 })).reverse();
  while (stack.length > 0) {
    const { i, wbs, level } = stack.pop()!;
    const task = tasks[i]!;
    const kids = children[i]!;
    result.push({ id: task.id, parentId: task.parentId, wbs, level, childIds: kids.map((c) => tasks[c]!.id) });
    for (let k = kids.length - 1; k >= 0; k--) stack.push({ i: kids[k]!, wbs: `${wbs}.${k + 1}`, level: level + 1 });
  }

  // Every task hangs from a root unless its parents loop back on themselves.
  if (result.length < tasks.length) {
    const reached = new Set(result.map((entry) => entry.id));
    const stray = tasks.find((task) => !reached.has(task.id))!;
    throw new ScheduleInputError('parent_cycle', stray.id, `Task ${stray.id} is its own ancestor`);
  }
  return result;
}
