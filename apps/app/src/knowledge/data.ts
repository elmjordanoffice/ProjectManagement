/**
 * Knowledge's queries and changes in the app (docs/knowledge-and-archive.md sections 13 to 15): the
 * organisation's lessons and one lesson, the Library and one item, the lessons offered to the open
 * project, and the answers. The server decides who reads what; Knowledge is asked for only by a member
 * of the organisation, never a guest, and lessons offered only by the project's managers.
 */
import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { managesRegisters } from '../registers/views';
import { EVERY_LESSON } from './place';

export type OrgLessons = AppRouterOutputs['lessons']['organisation'];
export type OrgLesson = OrgLessons['lessons'][number];
export type Offer = AppRouterOutputs['lessons']['offers']['offers'][number];
export type Library = AppRouterOutputs['knowledge']['library'];
export type LibraryItem = Library['items'][number];
export type ItemDetail = AppRouterOutputs['knowledge']['item'];
export type AskedOfMe = AppRouterOutputs['knowledge']['askedOfMe'][number];

const NOT_ASKED: readonly AskedOfMe[] = [];

/** Whether the person reads Knowledge: every member of the organisation, never a guest (section 3.3). */
export function useReadsKnowledge(): boolean {
  const { orgRole } = useSession();
  return orgRole !== null && orgRole !== 'guest';
}

export function useOrgLessons() {
  const trpc = useTRPC();
  const reads = useReadsKnowledge();
  return useQuery(trpc.lessons.organisation.queryOptions(EVERY_LESSON, { enabled: reads }));
}

export function useOrgLesson(lessonId: string | null) {
  const trpc = useTRPC();
  const reads = useReadsKnowledge();
  return useQuery(trpc.lessons.lesson.queryOptions({ lessonId: lessonId ?? '' }, { enabled: reads && !!lessonId }));
}

export function useLibrary() {
  const trpc = useTRPC();
  const reads = useReadsKnowledge();
  return useQuery(trpc.knowledge.library.queryOptions(undefined, { enabled: reads }));
}

export function useLibraryItem(id: string | null) {
  const trpc = useTRPC();
  const reads = useReadsKnowledge();
  return useQuery(trpc.knowledge.item.queryOptions({ id: id ?? '' }, { enabled: reads && !!id }));
}

/** What colleagues asked the person to check, as whoever keeps it, the longest asked first. It belongs to no project. */
export function useAskedOfMe() {
  const trpc = useTRPC();
  const reads = useReadsKnowledge();
  return useQuery(trpc.knowledge.askedOfMe.queryOptions(undefined, { enabled: reads })).data ?? NOT_ASKED;
}

/** The lessons of other projects offered to the open project, for its managers only. */
export function useOffers() {
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  return useQuery(trpc.lessons.offers.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && managesRegisters(projectRole) }));
}

/** Asks again for everything Knowledge shows, after a change. */
export function useRefreshKnowledge(): () => Promise<unknown> {
  const qc = useQueryClient();
  const trpc = useTRPC();
  return useCallback(
    () => Promise.all([qc.invalidateQueries(trpc.lessons.pathFilter()), qc.invalidateQueries(trpc.knowledge.pathFilter()), qc.invalidateQueries(trpc.registers.pathFilter())]),
    [qc, trpc],
  );
}
