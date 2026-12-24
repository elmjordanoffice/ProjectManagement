/**
 * The project's own lessons and what a person does with them: writing one down, confirming a draft with who may learn from
 * it, changing that answer, keeping that it was used, and setting one aside. The server decides who reads which.
 */
import { useCallback, useMemo } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { CostOrSaving, LessonScope } from '@almodeer/domain';
import { lessonPageWords } from '@almodeer/i18n';
import type { AppRouterInputs } from '@almodeer/server/router';
import { useLook } from '../kit';
import { useRefreshKnowledge } from '../knowledge/data';
import { useTRPCClient } from '../lib/trpc';
import { useClauses, useEntries, useLinks, useManagesRegisters, useRefreshRegisters, type Entry } from '../registers/data';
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

/** A field of the lesson's own, as text. */
export const written = (e: Pick<Entry, 'fields'>, key: 'whatHappened' | 'learned' | 'nextTime'): string => {
  const v = (e.fields as Record<string, unknown>)[key];
  return typeof v === 'string' ? v : '';
};

export const costOf = (e: Pick<Entry, 'fields'>): CostOrSaving | null => (e.fields as { costOrSaving?: CostOrSaving | null }).costOrSaving ?? null;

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

type Written = AppRouterInputs['registers']['correct'];
export type LessonWords = Pick<Written, 'entry' | 'fields'> & { tags: string[] };

export function useLessonActs() {
  const client = useTRPCClient();
  const refresh = useRefreshRegisters();
  const knowledge = useRefreshKnowledge();
  const { project } = useSession();
  const both = <T,>(done: T) => Promise.all([refresh(), knowledge()]).then(() => done);
  const says = { meta: { saysWhy: true } } as const;
  return {
    write: useMutation({ ...says, mutationFn: ({ scope, ...of }: LessonWords & { scope: LessonScope }) => client.registers.create.mutate({ projectId: project!.id, kind: 'lesson', ...of, scope }).then(both) }),
    correct: useMutation({ ...says, mutationFn: ({ e, ...of }: LessonWords & { e: Entry }) => client.registers.correct.mutate({ entryId: e.id, version: e.version, ...of, status: e.status, closedOn: e.closedOn }).then(both) }),
    confirm: useMutation({ ...says, mutationFn: ({ e, scope }: { e: Entry; scope: LessonScope }) => client.registers.confirm.mutate({ table: 'register_entry', id: e.id, version: e.version, scope }).then(both) }),
    share: useMutation({ ...says, mutationFn: ({ id, version, scope }: { id: string; version: number; scope: LessonScope }) => client.lessons.setScope.mutate({ entryId: id, version, scope }).then(both) }),
    status: useMutation({ ...says, mutationFn: ({ id, version, status }: { id: string; version: number; status: string }) => client.registers.setStatus.mutate({ entryId: id, version, status, reviewed: false, reviewOn: null, note: null }).then(both) }),
    aside: useMutation({ ...says, mutationFn: ({ e, reason }: { e: Entry; reason: string | null }) => client.registers.setAside.mutate({ table: 'register_entry', id: e.id, version: e.version, reason }).then(both) }),
  };
}
export type LessonActs = ReturnType<typeof useLessonActs>;
