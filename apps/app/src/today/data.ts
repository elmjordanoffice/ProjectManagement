/**
 * What All my projects reads (docs/one-today.md sections 5.5, 8.1 and 9.4; decisions E139 and E140): one
 * digest per project the person holds, each a query of its own that the app's batching link sends with
 * the others as one request, kept with the app's offline copy and asked again one project at a time; the
 * values due on their archived projects; and, once the page is shown, the steps each project's Today runs
 * on opening, once per project for the app's session.
 */
import { useEffect, useRef } from 'react';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { ringKeys, type TodayArchivedDue, type TodayDigest } from '@almodeer/domain';
import { useTRPC } from '../lib/trpc';
import { useSession, type ProjectSummary } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { markStep, needsPreparing, stepsFor } from './prepared';

/** One of the person's projects and its digest as it stands: loading, read, or failed with nothing kept from before. */
export interface HeldDigest {
  project: ProjectSummary;
  digest: TodayDigest | undefined;
  loading: boolean;
  failed: boolean;
  retry: () => void;
}

/** Each held project's digest, one query each, sent together as one request by the batching link. */
export function useHeldDigests(enabled = true): HeldDigest[] {
  const trpc = useTRPC();
  const { held } = useSession();
  const queries = useQueries({ queries: held.projects.map((p) => trpc.today.project.queryOptions({ projectId: p.id }, { enabled })) });
  return held.projects.map((project, i) => {
    const q = queries[i]!;
    return { project, digest: q.data, loading: q.isPending, failed: q.isError && !q.data, retry: () => void q.refetch() };
  });
}

/**
 * What needs the person today across their projects, as the Today badge counts it while Today is scoped to
 * All my projects (docs/one-today.md section 5.4): each project's ring items open now, added together;
 * null until every project's lines have come, so the badge never counts wrongly.
 */
export function useAllNeeds(enabled: boolean): number | null {
  const held = useHeldDigests(enabled);
  if (!enabled || held.some((h) => !h.digest)) return null;
  return held.reduce((n, h) => n + ringKeys(h.digest!).length, 0);
}

export function useAllToday(): { held: HeldDigest[]; archived: TodayArchivedDue[]; refresh: (projectId: string) => Promise<unknown> } {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const session = useSession();
  const held = useHeldDigests();
  const archived = useQuery(trpc.today.archivedDue.queryOptions());
  usePrepareHeld(session.held.projects);
  return {
    held,
    archived: archived.data ?? [],
    // After a change made in the app to one project, that project's digest alone is asked again; an archived project's values due are one list.
    refresh: (projectId) =>
      session.held.projects.some((p) => p.id === projectId)
        ? qc.invalidateQueries({ queryKey: trpc.today.project.queryKey({ projectId }) })
        : qc.invalidateQueries({ queryKey: trpc.today.archivedDue.queryKey() }),
  };
}

/**
 * Runs the opening steps of each held project not yet prepared in this app session, after the page is
 * shown, through one request that runs them one project at a time as the person (`today.prepare`), then
 * asks again the digests of the projects where something was recorded. The guards are shared with each
 * project's own Today (prepared.ts).
 */
function usePrepareHeld(projects: readonly ProjectSummary[]): void {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const t = useTheme();
  const { me } = useSession();
  const { mutate } = useMutation(trpc.today.prepare.mutationOptions());
  const ids = projects.filter((p) => needsPreparing(me.user.id, p.id, p.myRole)).map((p) => p.id);
  // What the step reads when it runs, so it runs once for the projects named rather than again on every render.
  const live = useRef({ projects, mutate, qc, trpc, locale: t.locale, userId: me.user.id });
  live.current = { projects, mutate, qc, trpc, locale: t.locale, userId: me.user.id };
  const named = ids.join(',');
  useEffect(() => {
    if (!named) return;
    const { projects: all, mutate: run, qc: client, trpc: api, locale, userId } = live.current;
    const chosen = all.filter((p) => named.split(',').includes(p.id));
    for (const p of chosen) for (const step of stepsFor(p.myRole)) markStep(userId, p.id, step);
    run(
      { projectIds: chosen.map((p) => p.id), language: locale },
      { onSuccess: ({ recorded }) => void Promise.all(recorded.map((projectId) => client.invalidateQueries({ queryKey: api.today.project.queryKey({ projectId }) }))) },
    );
  }, [named]);
}
