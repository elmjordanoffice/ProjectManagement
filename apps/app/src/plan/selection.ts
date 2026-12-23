/**
 * Several rows chosen at once in the Project plan (UX-60), apart from React so it can be tested on
 * its own. The toolbar and the selection bar act on what is chosen: a summary task stands for
 * everything under it, so changes that only make sense on tasks (dates, people, status) reach the
 * tasks under a chosen summary, and outline changes move a summary with what is under it.
 */
import type { Calendar } from '@almodeer/schedule';

interface Row {
  id: string;
  parentId: string | null;
  row: number;
  summary: boolean;
  milestone: boolean;
  mode: 'auto' | 'manual';
  manualStart: string | null;
  start: string;
  version: number;
}

/** The rows chosen when the person clicks `target` with Shift held: everything from the anchor to it, in the order shown. */
export function rangeOf(order: readonly string[], anchor: string | null, target: string): string[] {
  const from = anchor === null ? -1 : order.indexOf(anchor);
  const to = order.indexOf(target);
  if (from < 0 || to < 0) return [target];
  const [a, b] = from <= to ? [from, to] : [to, from];
  return order.slice(a, b + 1);
}

/** Adds the row to the selection, or takes it out when it is already in (Ctrl or Cmd and click). */
export function toggled(selected: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(selected);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

function ancestorChosen<T extends Row>(task: T, byId: ReadonlyMap<string, T>, selected: ReadonlySet<string>): boolean {
  for (let p = task.parentId; p !== null; p = byId.get(p)?.parentId ?? null) if (selected.has(p)) return true;
  return false;
}

/** The chosen rows not under another chosen row, top to bottom: what outline changes move. */
export function topMost<T extends Row>(tasks: readonly T[], selected: ReadonlySet<string>): T[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return tasks.filter((t) => selected.has(t.id) && !ancestorChosen(t, byId, selected)).sort((a, b) => a.row - b.row);
}

/** The tasks that are chosen or under a chosen summary, top to bottom: what dates, people and status change. */
export function tasksIn<T extends Row>(tasks: readonly T[], selected: ReadonlySet<string>): T[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return tasks.filter((t) => !t.summary && (selected.has(t.id) || ancestorChosen(t, byId, selected))).sort((a, b) => a.row - b.row);
}

/** Of the rows in the order shown, the one that takes the keyboard once the chosen ones are gone: the next that stays, or the last. */
export function rowAfter<T extends Row>(shown: readonly T[], selected: ReadonlySet<string>): string | null {
  const byId = new Map(shown.map((t) => [t.id, t]));
  const goes = (t: T) => selected.has(t.id) || ancestorChosen(t, byId, selected);
  const last = shown.findLastIndex(goes);
  return (shown.slice(last + 1).find((t) => !goes(t)) ?? shown.findLast((t) => !goes(t)))?.id ?? null;
}

const siblingsOf = <T extends Row>(tasks: readonly T[], task: T) => tasks.filter((t) => t.parentId === task.parentId).sort((a, b) => a.row - b.row);

/**
 * Whether every chosen row can move one place up (or down) among its siblings at once: each run
 * of chosen siblings needs a sibling that is not chosen to move past.
 */
export function canMove<T extends Row>(tasks: readonly T[], tops: readonly T[], direction: 'up' | 'down'): boolean {
  if (tops.length === 0) return false;
  const chosen = new Set(tops.map((t) => t.id));
  return tops.every((t) => {
    const siblings = siblingsOf(tasks, t);
    const at = siblings.findIndex((s) => s.id === t.id);
    const step = direction === 'up' ? -1 : 1;
    for (let i = at + step; i >= 0 && i < siblings.length; i += step) if (!chosen.has(siblings[i]!.id)) return true;
    return false;
  });
}

/** Whether every chosen row can go under the row above it: each run of chosen siblings needs one above it that is not chosen. */
export function canIndent<T extends Row>(tasks: readonly T[], tops: readonly T[]): boolean {
  return canMove(tasks, tops, 'up');
}

/** Whether every chosen row sits under a summary it can come out of. */
export function canOutdent<T extends Row>(tops: readonly T[]): boolean {
  return tops.length > 0 && tops.every((t) => t.parentId !== null);
}

/**
 * Whether outdenting the chosen rows one by one, from the bottom, can be undone exactly: no row
 * takes rows below it along (MS Project makes the rows below an outdented row its tasks).
 */
export function outdentKeepsRows<T extends Row>(tasks: readonly T[], tops: readonly T[]): boolean {
  const chosen = new Set(tops.map((t) => t.id));
  return tops.every((t) => siblingsOf(tasks, t).every((s) => s.row <= t.row || chosen.has(s.id)));
}

/** The links "Link in sequence" adds: each chosen task to the next, top to bottom, finish to start, leaving out links already there. */
export function sequenceLinks<T extends Row>(
  tasks: readonly T[],
  selected: ReadonlySet<string>,
  links: readonly { predecessorId: string; successorId: string }[],
): { predecessorId: string; successorId: string }[] {
  const chosen = tasks.filter((t) => selected.has(t.id) && !t.summary).sort((a, b) => a.row - b.row);
  const out: { predecessorId: string; successorId: string }[] = [];
  for (let i = 1; i < chosen.length; i++) {
    const pair = { predecessorId: chosen[i - 1]!.id, successorId: chosen[i]!.id };
    if (!links.some((l) => l.predecessorId === pair.predecessorId && l.successorId === pair.successorId)) out.push(pair);
  }
  return out;
}

/** New starts for shifting tasks by working days, later for positive days and earlier for negative ones, on the project's calendar. */
export function shiftedStarts<T extends Row>(tasks: readonly T[], days: number, calendar: Calendar): { taskId: string; version: number; start: string }[] {
  return tasks.map((t) => ({ taskId: t.id, version: t.version, start: calendar.addWorkdays(t.mode === 'manual' ? (t.manualStart ?? t.start) : t.start, days) }));
}

/** How a click chooses rows: this row alone, the rows from the selected one to it (Shift), or this one added or taken out (Ctrl or Cmd). */
export type PickHow = 'only' | 'range' | 'toggle';

export function pickHow(event: unknown): PickHow {
  const e = event as { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean } | undefined;
  if (e?.shiftKey) return 'range';
  if (e?.metaKey || e?.ctrlKey) return 'toggle';
  return 'only';
}
