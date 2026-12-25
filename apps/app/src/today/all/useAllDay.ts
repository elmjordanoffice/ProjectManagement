import { useEffect, useMemo, useRef } from 'react';
import { useMutation, useQueries, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import type { Matter, TodayDigest } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useLook } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useAskedOfMe } from '../../knowledge/data';
import { useSession, type ProjectSummary } from '../../state/session';
import { markStep, needsPreparing, stepsFor } from '../prepared';
import { together } from './across';

type MattersList = AppRouterOutputs['matters']['list'];

/** What came of each read and why one didn't, in one object that stays the same while the answers do. */
const settled = <T,>(reads: UseQueryResult<T, unknown>[]) => ({
  data: reads.map((read) => read.data ?? null),
  errors: reads.map((read) => (read.isError && read.data === undefined ? read.error : null)),
  pending: reads.some((read) => read.isPending),
});
const settledLists = (reads: UseQueryResult<MattersList, unknown>[]) => settled(reads);
const settledDigests = (reads: UseQueryResult<TodayDigest, unknown>[]) => settled(reads);

const NONE: readonly Matter[] = [];

/**
 * What a page of several projects reads. The matters of every project come first, as the bars count them
 * (matters/data.ts), and the page waits for all of them, so no smaller number is shown first. What is quieter comes from
 * each project's digest and never holds the list up.
 */
export function useAllDay() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const { held } = useSession();
  const lists = useQueries({ queries: held.projects.map(({ id }) => trpc.matters.list.queryOptions({ projectId: id })), combine: settledLists });
  const digests = useQueries({ queries: held.projects.map(({ id }) => trpc.today.project.queryOptions({ projectId: id })), combine: settledDigests });
  const archived = useQuery(trpc.today.archivedDue.queryOptions());
  const toCheck = useAskedOfMe();
  usePrepareAll(held.projects);
  const matters = useMemo(() => (lists.data.some(Boolean) ? together(lists.data.flatMap((list) => (list ? [{ projectId: list.project.id, matters: list.matters }] : []))) : NONE), [lists.data]);
  const again = (projectId: string) => {
    for (const part of [trpc.matters.list, trpc.today.project]) void qc.refetchQueries({ queryKey: part.queryKey({ projectId }) });
    void qc.refetchQueries({ queryKey: trpc.status.finishes.queryKey() });
  };
  return {
    projects: held.projects,
    loading: lists.pending,
    /** The day of the first project that was read: they are all one organisation's. */
    today: lists.data.find((list) => list !== null)?.today ?? null,
    matters,
    lost: held.projects.filter((_, i) => lists.errors[i]),
    error: lists.errors.find(Boolean) ?? null,
    again,
    /** Reads every list again, where none of them came. */
    againAll: () => void qc.refetchQueries(trpc.matters.list.queryFilter()),
    /** The projects whose people the reader may want a word with. */
    people: held.projects.filter((_, i) => (lists.data[i]?.people ?? 0) > 0),
    digests: digests.data.flatMap((digest) => digest ?? []),
    /** What stands under the list. A project whose own list is missing says so in its row, and not here again. */
    quiet: { loading: digests.pending, error: digests.errors.find((error, i) => error && !lists.errors[i]) ?? null, again: () => void qc.refetchQueries(trpc.today.project.queryFilter()) },
    archived: archived.data ?? [],
    /** What colleagues asked the reader to check in the Library, which is of no project. */
    toCheck,
  };
}

export type AllDay = ReturnType<typeof useAllDay>;

/**
 * Runs what each project's own Today runs on opening, once per project for the app's session, after the page is shown and
 * through one request (docs/one-today.md section 5.5). Where something was recorded, the project is read again.
 */
function usePrepareAll(projects: readonly ProjectSummary[]): void {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const { locale } = useLook();
  const { me } = useSession();
  const { mutate } = useMutation(trpc.today.prepare.mutationOptions());
  const ids = projects.filter((p) => needsPreparing(me.user.id, p.id, p.myRole)).map((p) => p.id);
  // What the step reads when it runs, so it runs once for the projects named rather than again on every render.
  const live = useRef({ projects, mutate, qc, trpc, locale, userId: me.user.id });
  live.current = { projects, mutate, qc, trpc, locale, userId: me.user.id };
  const named = ids.join(',');
  useEffect(() => {
    if (!named) return;
    const { projects: all, mutate: run, qc: client, trpc: api, locale: language, userId } = live.current;
    const chosen = all.filter((p) => named.split(',').includes(p.id));
    for (const p of chosen) for (const step of stepsFor(p.myRole)) markStep(userId, p.id, step);
    run(
      { projectIds: chosen.map((p) => p.id), language },
      { onSuccess: ({ recorded }) => void Promise.all(recorded.flatMap((projectId) => [api.matters.list.queryKey({ projectId }), api.today.project.queryKey({ projectId })].map((queryKey) => client.invalidateQueries({ queryKey })))) },
    );
  }, [named]);
}
