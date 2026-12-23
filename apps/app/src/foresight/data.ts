/**
 * Not heard yet and the private review, as the app reads them (docs/foresight.md sections 8 and 9).
 * Not heard yet is asked for by the managers only, and the private reviews by their holder only: for
 * anyone else nothing is asked, so no one learns from a refusal that either exists.
 */
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { freshen } from '../lib/freshen';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { markStep, stepRan } from '../today/prepared';

export type NotHeardLine = AppRouterOutputs['notHeard']['list']['lines'][number];
export type PrivateReview = AppRouterOutputs['privateReview']['get'];
export type ReviewSummary = AppRouterOutputs['privateReview']['list'][number];

/** The managers' lines; nothing is asked for anyone else, nor on an archived project. */
export function useNotHeard() {
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const managing = projectRole === 'manager' || projectRole === 'co_manager';
  const query = useQuery(trpc.notHeard.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && managing && !project.archivedOn }));
  return { managing: managing && !project?.archivedOn, query };
}

/** The asks for word on the person's own commitments, read beside them. */
export function useMyWordRequests() {
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const owns = projectRole !== null && projectRole !== 'observer' && projectRole !== 'sponsor';
  return useQuery(trpc.notHeard.mine.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && owns && !project.archivedOn }));
}

/** Answers and asks, each reading the lines again once kept. */
export function useNotHeardActions() {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const { project } = useSession();
  const refresh = () => freshen(qc, [trpc.notHeard.pathFilter()]);
  return {
    answer: useMutation({
      mutationFn: (v: { key: string; answer: 'heard' | 'not_needed'; note: string }) => client.notHeard.answer.mutate({ projectId: project!.id, ...v }),
      onSuccess: refresh,
    }),
    ask: useMutation({ mutationFn: (key: string) => client.notHeard.askForWord.mutate({ projectId: project!.id, key }), onSuccess: refresh }),
  };
}

/**
 * The project manager's reviews, prepared once when they open Today (as people prompts are), and
 * listed for them alone. No one else asks.
 */
export function usePrivateReviews(prepare: boolean) {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const { project, projectRole, me } = useSession();
  const pm = projectRole === 'manager';
  const asked = useRef<string | null>(null);
  const [preparedFor, setPreparedFor] = useState<string | null>(null);
  useEffect(() => {
    if (!project || !pm || !prepare || project.archivedOn || asked.current === project.id) return;
    asked.current = project.id;
    // Prepared once per app session, by All my projects or by this Today, whichever opened first (docs/one-today.md section 5.5).
    if (stepRan(me.user.id, project.id, 'reviews')) {
      setPreparedFor(project.id);
      return;
    }
    markStep(me.user.id, project.id, 'reviews');
    client.privateReview.prepare
      .mutate({ projectId: project.id })
      // The list may already be on its way from "Your private reviews", read before the reviews were made.
      .then(() => freshen(qc, [trpc.privateReview.list.pathFilter()]))
      .catch(() => undefined)
      .finally(() => setPreparedFor(project.id));
  }, [project, pm, prepare, client, qc, trpc, me.user.id]);
  const ready = !prepare || !pm || preparedFor === project?.id || !!project?.archivedOn;
  // A project manager who has since left the role still reads the reviews they hold: the list is theirs whatever their role.
  return useQuery(trpc.privateReview.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && ready }));
}
