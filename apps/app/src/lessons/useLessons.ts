/**
 * The project's own lessons and what a person does with them: writing one down, confirming a draft with who may learn from
 * it, changing that answer, keeping that it was used, and setting one aside. The server decides who reads which.
 */
import { useCallback, useMemo } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { LessonScope } from '@almodeer/domain';
import { lessonPageWords } from '@almodeer/i18n';
import type { AppRouterInputs } from '@almodeer/server/router';
import { useLook } from '../kit';
import { useRefreshKnowledge } from '../knowledge/data';
import { httpStatus, useTRPCClient } from '../lib/trpc';
import { useClauses, useEntries, useLinks, useManagesRegisters, useReadEntriesAgain, type Entry } from '../registers/data';
import { linksOf } from '../registers/compute';
import { sourcesText, type Words } from '../registers/words';
import { useSession } from '../state/session';

export interface LessonsRead {
  today: string;
  /** Newest first. */
  lessons: readonly Entry[];
  drafts: readonly Entry[];
  /** A manager, in a project that isn't in the archive. */
  edits: boolean;
}

export function useLessons(): { read: LessonsRead | null; error: unknown; retry: () => void } {
  const { project } = useSession();
  const manages = useManagesRegisters();
  const entries = useEntries('lessons');
  const { data } = entries;
  const read = useMemo(
    (): LessonsRead | null =>
      data?.today
        ? {
            today: data.today,
            lessons: [...data.entries].sort((a, b) => b.raisedOn.localeCompare(a.raisedOn)),
            drafts: data.drafts ?? [],
            edits: manages && !project?.archivedOn,
          }
        : null,
    [data, manages, project?.archivedOn],
  );
  return { read, error: data ? null : entries.error, retry: () => void entries.refetch() };
}

export function useLessonWords(today: string) {
  const { locale } = useLook();
  return useMemo(() => lessonPageWords(locale, today), [locale, today]);
}

/** What a lesson came from: the decision, the risk or the change it was drawn from, and what it cites. */
export function useOrigins(): { of: (e: Entry) => { id: string; label: string; href: string | null }[]; sources: (w: Words, e: Entry) => string } {
  const links = useLinks().data?.links;
  const clauses = useClauses().data?.clauses;
  const of = useCallback(
    (e: Entry) =>
      linksOf(links ?? [], e.id, (o) => o.type === 'register_entry' || o.type === 'decision').flatMap(({ end }) =>
        end.label && end.id ? [{ id: end.id, label: end.label, href: end.type === 'decision' ? `/plan/decisions/${end.id}` : null }] : [],
      ),
    [links],
  );
  const sources = useCallback((w: Words, e: Entry) => sourcesText(w, e, clauses), [clauses]);
  return { of, sources };
}

type Of = Pick<Entry, 'id' | 'version'>;
export type LessonWords = Pick<AppRouterInputs['registers']['create'], 'entry' | 'fields'> & { tags: string[] };
type Changed = Omit<AppRouterInputs['registers']['change'], 'entryId' | 'version'>;

export function useLessonActs() {
  const client = useTRPCClient();
  const refresh = useReadEntriesAgain();
  const knowledge = useRefreshKnowledge();
  const { project } = useSession();
  const read = async <T,>(done: T) => {
    void knowledge();
    await refresh();
    return done;
  };
  // Someone changed it first: it is read again before the person is told, so the next try starts from what it says now.
  const act = <V, T>(does: (given: V) => Promise<T>) => ({
    meta: { saysWhy: true },
    mutationFn: (given: V) =>
      does(given).then(read, async (why: unknown) => {
        if (httpStatus(why) === 409) await read(null);
        throw why;
      }),
  });
  return {
    write: useMutation(act(({ scope, ...of }: LessonWords & { scope: LessonScope }) => client.registers.create.mutate({ projectId: project!.id, kind: 'lesson', ...of, scope }))),
    /** What a person changed of it, and that alone. */
    correct: useMutation(act(({ e, ...set }: Changed & { e: Of }) => client.registers.change.mutate({ entryId: e.id, version: e.version, ...set }))),
    confirm: useMutation(act(({ e, scope }: { e: Of; scope: LessonScope }) => client.registers.confirm.mutate({ table: 'register_entry', id: e.id, version: e.version, scope }))),
    share: useMutation(act(({ id, version, scope }: Of & { scope: LessonScope }) => client.lessons.setScope.mutate({ entryId: id, version, scope }))),
    status: useMutation(act(({ id, version, status }: Of & { status: string }) => client.registers.setStatus.mutate({ entryId: id, version, status, reviewed: false, reviewOn: null, note: null }))),
    aside: useMutation(act(({ e, reason }: { e: Of; reason: string | null }) => client.registers.setAside.mutate({ table: 'register_entry', id: e.id, version: e.version, reason }))),
  };
}
export type LessonActs = ReturnType<typeof useLessonActs>;
