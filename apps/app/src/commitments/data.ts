/**
 * Commitments in the app (docs/commitments.md): the list with chains and who waits on whom, one
 * person's What matters now, progress drafts, meeting briefs and the project manager's people
 * prompts. Everything is read from the server, which composes it from the plan on every read.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { Confidence } from '@almodeer/domain';
import { useTRPC } from '../lib/trpc';
import { useSeesPlan } from '../plan/data';
import { useSession } from '../state/session';

export type CommitmentsData = AppRouterOutputs['commitments']['list'];
export type Commitment = CommitmentsData['commitments'][number];
export type CommitmentPerson = CommitmentsData['people'][number];
export type Chain = CommitmentsData['chains'][number];
export type PartyData = AppRouterOutputs['commitments']['party'];
export type PartyCommitment = PartyData['commitments'][number];
/** What a client's or vendor's side owes, which alone comes with who has it, how far it is and what they said of it. */
export type OwnCommitment = Extract<PartyCommitment, { relation: 'owes' }>;
export type Draft = AppRouterOutputs['commitments']['drafts'][number];
export type Brief = AppRouterOutputs['briefs']['get'];
export type BriefItem = Brief['sections']['waiting'][number];
export type BriefListItem = AppRouterOutputs['briefs']['list'][number];
export type PeoplePrompt = AppRouterOutputs['people']['prompts']['prompts'][number];

/** While Deputy works on something, the screen asks again this often. */
export const WORKING_POLL_MS = 2000;

/** Fetches again everything a check-in changes: commitments, the plan's progress, prompts and briefs. */
export function useRefreshCommitments() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries(trpc.commitments.pathFilter()),
      qc.invalidateQueries(trpc.plan.pathFilter()),
      qc.invalidateQueries(trpc.tasks.pathFilter()),
      qc.invalidateQueries(trpc.people.pathFilter()),
      qc.invalidateQueries(trpc.briefs.pathFilter()),
    ]);
}

/** Every commitment, for everyone who sees the Project plan. */
export function useCommitments(enabled = true) {
  const trpc = useTRPC();
  const { project } = useSession();
  const sees = useSeesPlan();
  return useQuery(trpc.commitments.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && sees && enabled }));
}

/** For a client or vendor representative: the commitments between their side and ours. */
export function usePartyCommitments(enabled: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.commitments.party.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && enabled }));
}

/** The person's own progress drafts that still apply; asked again while Deputy is drafting. */
export function useDrafts(enabled: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(
    trpc.commitments.drafts.queryOptions(
      { projectId: project?.id ?? '' },
      { enabled: !!project && enabled, refetchInterval: (q) => (q.state.data?.some((d) => d.state === 'working') ? WORKING_POLL_MS : false) },
    ),
  );
}

export function isManagerRole(role: string | null): boolean {
  return role === 'manager' || role === 'co_manager';
}

/** Statuses' colours for a confidence level, from the one map of status colours; no check-in is grey. */
export { CONFIDENCE_TONE } from '../ui/statusColours';

const LOW: readonly Confidence[] = ['at_risk', 'will_miss'];
const ORDER: readonly Confidence[] = ['sure', 'likely', 'at_risk', 'will_miss'];

/** Whether a new level lowers confidence into at risk or will miss: the moment to say thank you. */
export function lowersConfidence(previous: Confidence | null, next: Confidence): boolean {
  if (!LOW.includes(next)) return false;
  return previous === null || ORDER.indexOf(next) > ORDER.indexOf(previous);
}

/** The earliest date an owner raised this commitment, with who raised it. */
export function raised(c: Commitment, people: ReadonlyMap<string, CommitmentPerson>): { name: string; on: string } | null {
  const first = c.owners.filter((o) => o.raisedOn).sort((a, b) => a.raisedOn!.localeCompare(b.raisedOn!))[0];
  if (!first?.raisedOn) return null;
  return { name: people.get(first.personId)?.name ?? '', on: first.raisedOn };
}
