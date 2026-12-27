/**
 * What Risks and issues reads and what a person does there. The server decides which entries a reader has and refuses what
 * isn't theirs to change; the questions, the proposals and the gaps are asked for the managers only.
 */
import { useMemo, useRef } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { AppRouterInputs } from '@almodeer/server/router';
import { useChangeOf } from '../../lib/changeOf';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { usePlan, useSeesPlan, type PlanSnapshot } from '../../plan/data';
import { usePeople } from '../../screens/hooks';
import { useSession } from '../../state/session';
import { useClauses, useDraftingState, useEntries, useGaps, useLinks, useManagesRegisters, useProposals, useRecordChange, type Entry, type EntriesData, type OpenGap, type Proposal } from '../data';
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
  // Without the people nobody could be named or written to, so the list needs them as it needs its entries.
  const waits = links.isPending || (manages && questions.isPending) || (sees && plan.isPending) || (manages && drafting.isPending);
  const page = useMemo((): LogPage | null => {
    if (!data?.today || !people.data || waits) return null;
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
      parties: people.data.parties,
      drafting: !!deputy?.deputy.running,
      started: !!deputy?.started,
      byHand: !!deputy?.deputy.handWritten,
    };
  }, [data, waits, drafting.data, links.data, questions.data, manages, project?.archivedOn, proposals.data, gaps.data, clauses.data, plan.data, people.data]);
  const unread = [entries, people].filter((q) => q.isError && !q.data);
  return { page, failed: unread[0] ? { error: unread[0].error, retry: () => void Promise.all(unread.map((q) => q.refetch())) } : null };
}

type Set = Omit<AppRouterInputs['registers']['change'], 'entryId' | 'version'>;
type Of = Pick<Entry, 'id' | 'version'>;
const idOf = ({ of }: { of: Of }) => of.id;

/** Every change a person makes to an entry from its own page. Each reads the registers again before it says that it is done. */
export function useEntryChanges() {
  const client = useTRPCClient();
  const change = useRecordChange();
  /** The version each entry was last kept at, for a change that comes before the page has read it again. */
  const versions = useRef(new Map<string, number>());
  const versionOf = (e: Of) => Math.max(e.version, versions.current.get(e.id) ?? 0);
  const kept = (id: string) => ({ version }: { version: number }) => void versions.current.set(id, version);
  /** What a person changed of it, and that alone. */
  const correct = change(({ of, ...set }: { of: Of } & Set) => client.registers.change.mutate({ entryId: of.id, version: versionOf(of), ...set }).then(kept(of.id)));
  return {
    correct: useMutation(correct),
    /** The same, for who watches it or checks it: its panel says what became of that, and of nothing else that was corrected. */
    give: useChangeOf(correct, idOf),
    status: useMutation(
      change(({ of, status, reviewOn = null, note = null }: { of: Entry; status: string | null; reviewOn?: string | null; note?: string | null }) =>
        client.registers.setStatus.mutate({ entryId: of.id, version: versionOf(of), status, reviewed: status === null, reviewOn, note }).then(kept(of.id)),
      ),
    ),
    confirm: useMutation(change(({ of }: { of: Entry }) => client.registers.confirm.mutate({ table: 'register_entry', id: of.id, version: versionOf(of) }).then(kept(of.id)))),
    confirmAll: useMutation(change(({ of }: { of: readonly Entry[] }) => client.registers.confirmAll.mutate({ table: 'register_entry', rows: of.map((e) => ({ id: e.id, version: versionOf(e) })) }))),
    aside: useChangeOf(change(({ of, reason }: { of: Of; reason: string | null }) => client.registers.setAside.mutate({ table: 'register_entry', id: of.id, version: versionOf(of), reason })), idOf),
    apply: useMutation(change(({ id, reason }: { id: string; reason: string | null }) => client.registers.applyProposal.mutate({ proposalId: id, reason }))),
    leave: useMutation(change(({ id }: { id: string }) => client.registers.setAsideProposal.mutate({ proposalId: id }))),
  };
}
export type EntryChanges = ReturnType<typeof useEntryChanges>;
