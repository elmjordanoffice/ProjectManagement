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
  /** The new change that got a record last: a hand that was still on it when that came goes on with the record. */
  last: { key: string; id: string; version: number } | null;
}

const NONE: Tries = { drafts: [], edits: {}, base: null, moved: {}, last: null };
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

export const sameChanges = (a: readonly WhatIfChange[], b: readonly WhatIfChange[]) => JSON.stringify(a) === JSON.stringify(b);

/**
 * What stays tried once a change is on the server as `sent`. What was changed while it was on its way there wasn't in
 * it, so that stays, over the version it has now; a new change gives its place to its record.
 */
export function withSent(tries: Tries, of: { id: string | null; key: string }, sent: readonly WhatIfChange[], saved: { id: string; version: number }): Tries {
  const now = of.id ? tries.edits[of.id] : tries.drafts.find(({ key }) => key === of.key);
  const rest = of.id ? tries : { ...withoutDraft(tries, of.key), last: { key: of.key, ...saved } };
  return withEdit(rest, saved.id, now && !sameChanges(now.changes, sent) ? { changes: now.changes, version: saved.version } : null);
}

/** A change that isn't kept yet, as the hand leaves it. `known`: it stood among these when the hand took it, so where it doesn't any more it has a record. */
export function withHand(tries: Tries, draft: Draft, changes: WhatIfChange[], known: boolean): Tries {
  const { last } = tries;
  const kept = known && last?.key === draft.key && !tries.drafts.some(({ key }) => key === draft.key);
  return kept ? withEdit(tries, last.id, { changes, version: last.version }) : withDraft(tries, { ...draft, changes });
}

/** What was changed while the change itself went into the plan: it is one of its own from here on, for what is in the plan isn't tried any more. */
export function withRest(tries: Tries, id: string): Tries {
  const rest = tries.edits[id];
  return rest ? withDraft(withEdit(tries, id, null), { key: nextKey(tries), changes: rest.changes, name: null, rehearsal: null }) : tries;
}

/** A new change begun on another page, and the address What if… opens it at. */
export function beginTry(projectId: string, change: WhatIfChange): string {
  const key = nextKey(triesOf(projectId));
  keepTries(projectId, (was) => withDraft(was, { key, changes: [change], name: null, rehearsal: null }));
  return `/plan/what-if/new?try=${encodeURIComponent(key)}`;
}
