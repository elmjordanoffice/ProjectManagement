import { fold } from '@almodeer/domain';

/** So many tasks are shown at once. */
const FOUND = 8;

const western = (text: string) => text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));

interface Findable {
  row: number;
  name: string;
}

/**
 * The tasks that a search in a task's panel shows, in the plan's order: a row's own number before the names that hold it.
 * `first` is the one that Enter takes. Until something is written the list only offers the plan's first tasks, and Enter takes none of them.
 */
export function tasksFound<T extends Findable>(tasks: readonly T[], query: string): { found: readonly T[]; first: T | null } {
  const asked = fold(western(query.trim()));
  if (!asked) return { found: tasks.slice(0, FOUND), first: null };
  const row = tasks.filter((t) => String(t.row) === asked);
  const named = tasks.filter((t) => String(t.row) !== asked && fold(western(t.name)).includes(asked));
  const found = [...row, ...named].slice(0, FOUND);
  return { found, first: found[0] ?? null };
}
