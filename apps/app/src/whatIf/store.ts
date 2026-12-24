/**
 * What was tried in What if… and isn't kept yet, for as long as the tab is open: a new change, and one that was kept and
 * has been changed since. Looking at another change, or at all of them side by side, loses none of it.
 */
import { useSyncExternalStore } from 'react';
import type { WhatIfBase, WhatIfChange } from '@almodeer/domain';
import { onLeft } from '../lib/query';

export interface Draft {
  /** What its address says of it. */
  key: string;
  changes: WhatIfChange[];
  /** A name somebody gave it already; without one it has its own words. */
  name: string | null;
  /** The rehearsal's answer it was tried from, which it is kept on. */
  rehearsal: string | null;
}

export interface Tries {
  drafts: readonly Draft[];
  /** A kept change as it has been changed since, by its id, and the version that was changed. */
  edits: Readonly<Record<string, { changes: WhatIfChange[]; version: number }>>;
  /** Which of the two forecasts the dates are read at, once somebody chose. */
  base: WhatIfBase | null;
  /** What was put in the plan on this visit, with its way back. */
  moved: Readonly<Record<string, { tasks: number; undo: () => void }>>;
}

const NONE: Tries = { drafts: [], edits: {}, base: null, moved: {} };
const byProject = new Map<string, Tries>();
// The iPhone and Android apps aren't loaded anew as somebody signs out, and the next person may manage the same project.
onLeft(() => byProject.clear());
const watching = new Set<() => void>();
const watch = (changed: () => void) => {
  watching.add(changed);
  return () => watching.delete(changed);
};

export const triesOf = (projectId: string): Tries => byProject.get(projectId) ?? NONE;

export function keepTries(projectId: string, next: (was: Tries) => Tries): void {
  byProject.set(projectId, next(triesOf(projectId)));
  for (const changed of watching) changed();
}

export function useTries(projectId: string): Tries {
  return useSyncExternalStore(watch, () => triesOf(projectId), () => NONE);
}

/** The next key a new change has in its address. */
export function nextKey(tries: Tries): string {
  const numbers = tries.drafts.map(({ key }) => Number(key)).filter(Number.isFinite);
  return String(Math.max(0, ...numbers) + 1);
}

const without = <T,>(of: Readonly<Record<string, T>>, id: string): Record<string, T> => Object.fromEntries(Object.entries(of).filter(([key]) => key !== id));

export const withDraft = (tries: Tries, draft: Draft): Tries => ({
  ...tries,
  drafts: tries.drafts.some(({ key }) => key === draft.key) ? tries.drafts.map((was) => (was.key === draft.key ? draft : was)) : [...tries.drafts, draft],
});
export const withoutDraft = (tries: Tries, key: string): Tries => ({ ...tries, drafts: tries.drafts.filter((draft) => draft.key !== key) });
export const withEdit = (tries: Tries, id: string, edit: Tries['edits'][string] | null): Tries => ({ ...tries, edits: edit ? { ...tries.edits, [id]: edit } : without(tries.edits, id) });
export const withMoved = (tries: Tries, id: string, moved: Tries['moved'][string] | null): Tries => ({ ...tries, moved: moved ? { ...tries.moved, [id]: moved } : without(tries.moved, id) });

/** A new change begun on another page, and the address What if… opens it at. */
export function beginTry(projectId: string, change: WhatIfChange): string {
  const key = nextKey(triesOf(projectId));
  keepTries(projectId, (was) => withDraft(was, { key, changes: [change], name: null, rehearsal: null }));
  return `/plan/what-if/new?try=${encodeURIComponent(key)}`;
}
