/**
 * The registers' queries and changes in the app (docs/spaces-and-registers.md sections 5, 6 and 8).
 * The server decides who reads what under row-level security; these hooks ask only when the person's
 * role can read registers at all, so nobody waits on an empty answer, and refresh every register
 * after a change, because one record shows in many views.
 */
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { EntryView } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { managesRegisters } from './views';

export type EntriesData = AppRouterOutputs['registers']['entries'];
export type Entry = EntriesData['entries'][number];
export type EntryDetail = AppRouterOutputs['registers']['entry'];
export type Proposal = AppRouterOutputs['registers']['proposals']['proposals'][number];
export type StakeholdersData = AppRouterOutputs['stakeholders']['list'];
export type StakeholderRow = StakeholdersData['rows'][number];
export type ItemsData = AppRouterOutputs['communication']['items'];
export type Item = ItemsData['items'][number];
export type LettersData = AppRouterOutputs['matrix']['letters'];
export type Letter = LettersData['letters'][number];
export type ChecksData = AppRouterOutputs['quality']['checks'];
export type Check = ChecksData['checks'][number];
export type Link = AppRouterOutputs['registerPages']['links']['links'][number];
export type DeliverablesData = AppRouterOutputs['registerPages']['deliverables'];
export type MessageDates = AppRouterOutputs['registerPages']['messageDates'];

/** The roles that read any register row: the managers, a team member, the sponsor (section 16). */
const READ_ROLES = ['manager', 'co_manager', 'team', 'sponsor'] as const;

export function useReadsRegisters(): boolean {
  const { projectRole } = useSession();
  return projectRole !== null && (READ_ROLES as readonly string[]).includes(projectRole);
}

export function useManagesRegisters(): boolean {
  const { projectRole } = useSession();
  return managesRegisters(projectRole);
}

function useProjectQuery() {
  const { project } = useSession();
  const reads = useReadsRegisters();
  return { projectId: project?.id ?? '', enabled: !!project && reads };
}

/** Which views hold something the person may read, for the navigation and the pages' segmented controls. */
export function useRegisterReach() {
  const trpc = useTRPC();
  const { projectId, enabled } = useProjectQuery();
  return useQuery(trpc.registerPages.reach.queryOptions({ projectId }, { enabled }));
}

export function useEntries(view: EntryView, enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  return useQuery(trpc.registers.entries.queryOptions({ projectId: q.projectId, view }, { enabled: q.enabled && enabled }));
}

export function useEntry(entryId: string | null) {
  const trpc = useTRPC();
  return useQuery(trpc.registers.entry.queryOptions({ entryId: entryId ?? '' }, { enabled: !!entryId }));
}

export function useLinks() {
  const trpc = useTRPC();
  const q = useProjectQuery();
  return useQuery(trpc.registerPages.links.queryOptions({ projectId: q.projectId }, { enabled: q.enabled }));
}

export function useClauses() {
  const trpc = useTRPC();
  const q = useProjectQuery();
  const manages = useManagesRegisters();
  return useQuery(trpc.registerPages.clauses.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && manages }));
}

export function useProposals() {
  const trpc = useTRPC();
  const q = useProjectQuery();
  const manages = useManagesRegisters();
  return useQuery(trpc.registers.proposals.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && manages }));
}

export function useStakeholders(enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  return useQuery(trpc.stakeholders.list.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && enabled }));
}

export function useMessages(enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  return useQuery(trpc.communication.items.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && enabled }));
}

/** The messages' next dates and which are notices, for the managers; anyone else gets none. */
export function useMessageDates(enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  const manages = useManagesRegisters();
  return useQuery(trpc.registerPages.messageDates.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && manages && enabled }));
}

export function useLetters(enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  return useQuery(trpc.matrix.letters.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && enabled }));
}

export function useChecks(enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  return useQuery(trpc.quality.checks.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && enabled }));
}

/** The confirmed deliverables with their delivery and acceptance, for the managers. */
export function useDeliverables(enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  const manages = useManagesRegisters();
  return useQuery(trpc.registerPages.deliverables.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && manages && enabled }));
}

/** After any change: every register and view, since one record shows in many, and what the navigation offers. */
export function refreshRegisters(qc: QueryClient, trpc: ReturnType<typeof useTRPC>): Promise<unknown> {
  return Promise.all([
    qc.invalidateQueries(trpc.registers.pathFilter()),
    qc.invalidateQueries(trpc.registerPages.pathFilter()),
    qc.invalidateQueries(trpc.stakeholders.pathFilter()),
    qc.invalidateQueries(trpc.communication.pathFilter()),
    qc.invalidateQueries(trpc.matrix.pathFilter()),
    qc.invalidateQueries(trpc.quality.pathFilter()),
  ]);
}

export function useRefreshRegisters() {
  const qc = useQueryClient();
  const trpc = useTRPC();
  return () => refreshRegisters(qc, trpc);
}
