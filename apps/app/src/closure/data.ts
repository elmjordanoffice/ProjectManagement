/**
 * The closure pack's data (docs/closure-and-portfolio.md section 4), read through the server's routes: the
 * card on Report → Stages, the packs, one pack, what can go in, its links and packages. Every link the server
 * returns is signed for five minutes, so the queries that carry one are fetched again well before.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';

export type PackPage = AppRouterOutputs['closurePack']['get'];
export type ManagerPack = Extract<PackPage, { view: 'manager' }>;
export type SharedPack = Extract<PackPage, { view: 'shared' }>;
export type PackOffers = AppRouterOutputs['closurePack']['offers'];
export type PackOffer = PackOffers['offers'][number];
export type ClosureCardData = AppRouterOutputs['closurePack']['card'];

/** Links are signed for five minutes; anything holding one is fetched again well before. */
const LINKS_MS = 4 * 60 * 1000;

export function useClosureCard(enabled: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.closurePack.card.queryOptions({ projectId: project?.id ?? '' }, { enabled: enabled && !!project }));
}

export function useClosureList() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.closurePack.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
}

export function usePack(id: string) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(
    trpc.closurePack.get.queryOptions(
      { projectId: project?.id ?? '', id },
      {
        enabled: !!project && !!id,
        // While Deputy drafts the letter the pack is read again until it is done; a reader's links are kept fresh.
        refetchInterval: (q) => (q.state.data?.view === 'manager' && q.state.data.letter.drafting ? 2000 : LINKS_MS),
        staleTime: 0,
      },
    ),
  );
}

export function usePackOffers(id: string, enabled: boolean) {
  const trpc = useTRPC();
  return useQuery(trpc.closurePack.offers.queryOptions({ id }, { enabled }));
}

export function usePackLinks(id: string, enabled: boolean) {
  const trpc = useTRPC();
  // Opening the sheet reads the links again: their openings move whenever the party opens one.
  return useQuery(trpc.closurePack.links.queryOptions({ id }, { enabled, refetchOnMount: 'always' }));
}

export function usePackPackages(id: string, enabled: boolean) {
  const trpc = useTRPC();
  return useQuery(
    trpc.closurePack.packages.queryOptions({ id }, { enabled, refetchInterval: (q) => (q.state.data?.some((x) => x.state === 'queued') ? 2000 : LINKS_MS) }),
  );
}

/** Everything a pack touches changes together after a write: the pack, the card, the lists, readiness and the archive check. */
export function useClosureRefresh() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries(trpc.closurePack.pathFilter()),
      qc.invalidateQueries(trpc.readiness.pathFilter()),
      qc.invalidateQueries(trpc.archive.pathFilter()),
      qc.invalidateQueries(trpc.reports.pathFilter()),
      qc.invalidateQueries(trpc.outgoing.pathFilter()),
    ]);
}
