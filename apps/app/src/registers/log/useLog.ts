/**
 * What Risks and issues reads and what a person does there. The server decides which entries a reader has and refuses what
 * isn't theirs to change; the questions, the proposals and the gaps are asked for the managers only.
 */
import { useMemo, useRef } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { AppRouterInputs } from '@almodeer/server/router';
import { httpStatus, useTRPC, useTRPCClient } from '../../lib/trpc';
import { usePlan, useSeesPlan, type PlanSnapshot } from '../../plan/data';
import { usePeople } from '../../screens/hooks';
import { useSession } from '../../state/session';
import { useClauses, useDraftingState, useEntries, useGaps, useLinks, useManagesRegisters, useProposals, useRefreshRegisters, type Entry, type EntriesData, type OpenGap, type Proposal } from '../data';
import type { OpenQuestions } from '../../matters/questions';
import type { Log } from './view';

export interface LogPage {
  log: Log;
  /** The managers read everything and may change it, unless the project is in the archive. */
  manages: boolean;
  edits: boolean;
  proposals: readonly Proposal[];
  gaps: readonly OpenGap[];
  clauses: Record<string, string[]>;
  asked: OpenQuestions | null;
  /** Null for a reader who doesn't see the Schedule. */
  plan: PlanSnapshot | null;
  parties: NonNullable<ReturnType<typeof usePeople>['data']>['parties'];
  /** Deputy is drafting the first entries now. */
  drafting: boolean;
  started: boolean;
  /** Deputy's words here were written by hand: in the demo and the tests, where they say so wherever they stand. */
  byHand: boolean;
}

export function useLog(reads: boolean): { page: LogPage | null; failed: { error: unknown; retry: () => void } | null } {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManagesRegisters();
  const sees = useSeesPlan();
  const entries = useEntries('raid', reads);
  const links = useLinks();
  const questions = useQuery(trpc.matters.questions.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
  const proposals = useProposals();
  const gaps = useGaps();
  const clauses = useClauses();
  const drafting = useDraftingState();
  const plan = usePlan();
  const people = usePeople();
  const data: EntriesData | undefined = entries.data;
  // What an entry is tied to decides its date and its place in the list, so the list waits for it. A tie that can't be read is left out.
  const waits = links.isPending || (manages && questions.isPending) || (sees && plan.isPending) || (manages && drafting.isPending);
  const page = useMemo((): LogPage | null => {
    if (!data?.today || waits) return null;
    const ids = new Set([...data.entries, ...(data.drafts ?? [])].map((e) => e.id));
    const deputy = drafting.data?.visible ? drafting.data : null;
    // Nothing in a project in the archive can be answered, by its owner either.
    const entries = project?.archivedOn ? data.entries.map((e) => ({ ...e, canSetStatus: false })) : data.entries;
    return {
      log: { today: data.today, entries, drafts: data.drafts ?? [], links: links.data?.links ?? [], questions: questions.data?.questions ?? [] },
      manages,
      edits: manages && !project?.archivedOn,
      proposals: (proposals.data?.proposals ?? []).filter((x) => x.subjectTable === 'register_entry' && ids.has(x.subjectId)),
      gaps: (gaps.data?.open ?? []).filter((g) => g.target.kind === 'entry' && ids.has(g.target.id)),
      clauses: clauses.data?.clauses ?? {},
      asked: questions.data ?? null,
      plan: plan.data ?? null,
      parties: people.data?.parties ?? [],
      drafting: !!deputy?.deputy.running,
      started: !!deputy?.started,
      byHand: !!deputy?.deputy.handWritten,
    };
  }, [data, waits, drafting.data, links.data, questions.data, manages, project?.archivedOn, proposals.data, gaps.data, clauses.data, plan.data, people.data]);
  return { page, failed: entries.isError && !data ? { error: entries.error, retry: () => void entries.refetch() } : null };
}

type Written = AppRouterInputs['registers']['correct'];
/** An entry as `correct` takes it, with only what a person changed. */
export const written = (e: Entry, over: { entry?: Partial<Written['entry']>; fields?: Record<string, unknown>; status?: string; closedOn?: string | null } = {}): Omit<Written, 'version'> => ({
  entryId: e.id,
  entry: { title: e.title, description: e.description, ownerPersonId: e.owner?.id ?? null, namedPersonIds: e.named.map((n) => n.id), reviewOn: e.reviewOn, sharing: e.sharing, ...over.entry },
  fields: { ...(e.fields as Record<string, unknown>), ...over.fields },
  status: over.status ?? e.status,
  closedOn: over.closedOn === undefined ? e.closedOn : over.closedOn,
});


/** Every change a person makes to an entry from its own page. Each reads the registers again before it says that it is done. */
export function useEntryChanges() {
  const client = useTRPCClient();
  const refresh = useRefreshRegisters();
  /** The version each entry was last kept at, for a change that comes before the page has read it again. */
  const versions = useRef(new Map<string, number>());
  const versionOf = (e: Pick<Entry, 'id' | 'version'>) => Math.max(e.version, versions.current.get(e.id) ?? 0);
  // Someone changed it first: it is read again, so the next try starts from what it says now.
  const saysWhy = { meta: { saysWhy: true }, onError: (why: unknown) => void (httpStatus(why) === 409 && refresh()) } as const;
  const kept = (id: string) => ({ version }: { version: number }) => {
    versions.current.set(id, version);
    return refresh();
  };
  return {
    correct: useMutation({ ...saysWhy, mutationFn: ({ of, ...over }: { of: Entry } & NonNullable<Parameters<typeof written>[1]>) => client.registers.correct.mutate({ ...written(of, over), version: versionOf(of) }).then(kept(of.id)) }),
    status: useMutation({
      ...saysWhy,
      mutationFn: ({ of, status, reviewOn = null, note = null }: { of: Entry; status: string | null; reviewOn?: string | null; note?: string | null }) =>
        client.registers.setStatus.mutate({ entryId: of.id, version: versionOf(of), status, reviewed: status === null, reviewOn, note }).then(kept(of.id)),
    }),
    confirm: useMutation({ ...saysWhy, mutationFn: ({ of }: { of: Entry }) => client.registers.confirm.mutate({ table: 'register_entry', id: of.id, version: versionOf(of) }).then(kept(of.id)) }),
    confirmAll: useMutation({ ...saysWhy, mutationFn: ({ of }: { of: readonly Entry[] }) => client.registers.confirmAll.mutate({ table: 'register_entry', rows: of.map((e) => ({ id: e.id, version: versionOf(e) })) }).then(refresh) }),
    aside: useMutation({ ...saysWhy, mutationFn: ({ of, reason }: { of: Pick<Entry, 'id' | 'version'>; reason: string | null }) => client.registers.setAside.mutate({ table: 'register_entry', id: of.id, version: versionOf(of), reason }).then(refresh) }),
    apply: useMutation({ ...saysWhy, mutationFn: ({ id, reason }: { id: string; reason: string | null }) => client.registers.applyProposal.mutate({ proposalId: id, reason }).then(async (done) => (await refresh(), done)) }),
    leave: useMutation({ ...saysWhy, mutationFn: ({ id }: { id: string }) => client.registers.setAsideProposal.mutate({ proposalId: id }).then(refresh) }),
  };
}
export type EntryChanges = ReturnType<typeof useEntryChanges>;
