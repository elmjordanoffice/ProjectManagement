/**
 * Several things of one place that were written and sent, until the server has each: on its way, or refused with the reason and
 * the words whole. They are kept as drafts are, so they are there whichever page the person has gone to since.
 */
import { useMemo, useSyncExternalStore } from 'react';
import type { DraftName } from './names';
import { draftAt, watchDrafts, writeDraft } from './store';

/** `stopped` is what one is that was on its way when the app was closed: nothing sends it any more. */
export function sendings<T extends { id: string }>(stopped: (one: T) => T) {
  const none: readonly T[] = [];
  /** Sent since the app was loaded. */
  const since = new Set<string>();
  /** What is there under a name; what an older version of the app wrote otherwise is as good as nothing. */
  const at = (place: DraftName): readonly T[] => {
    const kept = draftAt(place);
    return Array.isArray(kept) ? (kept as readonly T[]) : none;
  };
  const asItIs = (one: T): T => (since.has(one.id) ? one : stopped(one));
  const set = (place: DraftName, all: readonly T[]) => writeDraft(place, all.length ? all : undefined, all.length > 0);
  return {
    /** What stands in it, as it was put there. */
    all: (place: DraftName): readonly T[] => at(place).map(asItIs),
    /** Puts one in, or back on its way. */
    put: (place: DraftName, one: T) => {
      since.add(one.id);
      const was = at(place);
      set(place, was.some((o) => o.id === one.id) ? was.map((o) => (o.id === one.id ? one : o)) : [...was, one]);
    },
    take: (place: DraftName, id: string) =>
      set(
        place,
        at(place).filter((o) => o.id !== id),
      ),
    /** The same as `all`, for a page that shows them. */
    useAll: (place: DraftName): readonly T[] => {
      const all = useSyncExternalStore(watchDrafts, () => at(place));
      return useMemo(() => all.map(asItIs), [all]);
    },
  };
}
