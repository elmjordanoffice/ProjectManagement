/** The clauses that the confirmed facts and the issues of the contract were read from, by the source's id. A person who can't read the contract gets none. */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { citedAt, type ClauseAt } from '../contract/clauses';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';

export type ClausesOf = (refId: string) => readonly ClauseAt[];

export function useClauses(on: boolean): ClausesOf {
  const trpc = useTRPC();
  const { project } = useSession();
  const of = [{ projectId: project?.id ?? '' }, { enabled: on && !!project }] as const;
  const items = useQuery(trpc.reading.items.queryOptions(...of)).data;
  const findings = useQuery(trpc.reading.findings.queryOptions(...of)).data;
  return useMemo(() => {
    const by = new Map<string, ClauseAt[]>();
    for (const i of items ?? []) if (i.citations[0]) by.set(i.id, [citedAt(i.citations[0])]);
    for (const f of findings ?? []) by.set(f.id, f.citations.map(citedAt));
    return (refId: string) => by.get(refId) ?? [];
  }, [items, findings]);
}
