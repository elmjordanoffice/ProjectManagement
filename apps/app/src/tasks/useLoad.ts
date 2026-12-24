import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTRPC } from '../lib/trpc';
import type { PlanSnapshot } from '../plan/data';
import { dayNumber, isoOf } from '../plan/scale';
import { inPlanOrder } from './board';
import { loadsOf } from './weeks';

/** Each person's weeks, from this one until the reader goes earlier or later, as many as there is room for. */
export function useLoad(snapshot: PlanSnapshot, on: boolean) {
  const trpc = useTRPC();
  const [away, setAway] = useState(0);
  const [weeks, setWeeks] = useState(0);
  const from = isoOf(dayNumber(snapshot.today) + away * 7);
  const read = useQuery(trpc.tasks.workload.queryOptions({ projectId: snapshot.projectId, from, weeks: weeks || 8 }, { enabled: on && weeks > 0, placeholderData: keepPreviousData }));
  const data = read.data ?? null;
  const loads = useMemo(() => (data ? loadsOf(inPlanOrder(data.people, (person) => person.personId, snapshot.tasks)) : null), [data, snapshot.tasks]);
  return { data, loads, waits: read.isPending, error: read.error, retry: () => void read.refetch(), setWeeks, by: (to: 1 | -1) => setAway((was) => was + to * (weeks || 8)), home: away === 0 };
}
export type LoadPage = ReturnType<typeof useLoad>;
