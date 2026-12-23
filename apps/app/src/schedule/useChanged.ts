import { useEffect, useRef, useState } from 'react';
import type { PlanSnapshot } from '../plan/data';

const NONE: ReadonlySet<string> = new Set();
const SHOWS = 1600;

/** The rows that have just changed, here or by someone else, for a moment. The plan as it was found isn't a change. */
export function useChanged(snapshot: Pick<PlanSnapshot, 'tasks'>): ReadonlySet<string> {
  const seen = useRef<Map<string, number> | null>(null);
  const [changed, setChanged] = useState<ReadonlySet<string>>(NONE);
  useEffect(() => {
    const before = seen.current;
    seen.current = new Map(snapshot.tasks.map((x) => [x.id, x.version]));
    const ids = before ? snapshot.tasks.filter((x) => before.has(x.id) && before.get(x.id) !== x.version).map((x) => x.id) : [];
    if (ids.length) setChanged(new Set(ids));
  }, [snapshot.tasks]);
  useEffect(() => {
    if (!changed.size) return;
    const wait = setTimeout(() => setChanged(NONE), SHOWS);
    return () => clearTimeout(wait);
  }, [changed]);
  return changed;
}
