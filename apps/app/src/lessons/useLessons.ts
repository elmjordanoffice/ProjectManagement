/**
 * The project's own lessons and what a person does with them: writing one down, confirming a draft with who may learn from
 * it, changing that answer, keeping that it was used, and setting one aside. The server decides who reads which.
 */
import { useCallback, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { LessonScope } from '@almodeer/domain';
import { lessonPageWords } from '@almodeer/i18n';
import type { AppRouterInputs } from '@almodeer/server/router';
import { useLook } from '../kit';
import { useRefreshKnowledge } from '../knowledge/data';
import { useChangeOf } from '../lib/changeOf';
import { ownVersions } from '../lib/ownVersions';
import { useTRPCClient } from '../lib/trpc';
import { useClauses, useEntries, useLinks, useManagesRegisters, useRecordChange, type Entry } from '../registers/data';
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
        end.label && end.id ? [{ id: end.id, label: end.label, href: end.type === 'decision' ? `/run/decisions/${end.id}` : null }] : [],
      ),
    [links],
  );
  const sources = useCallback((w: Words, e: Entry) => sourcesText(w, e, clauses), [clauses]);
  return { of, sources };
}

type Of = Pick<Entry, 'id' | 'version'>;
const idOf = ({ e }: { e: Of }) => e.id;
export type LessonWords = Pick<AppRouterInputs['registers']['create'], 'entry' | 'fields'> & { tags: string[] };
type Changed = Omit<AppRouterInputs['registers']['change'], 'entryId' | 'version'>;

export function useLessonActs() {
  const client = useTRPCClient();
  const change = useRecordChange();
  const knowledge = useRefreshKnowledge();
  const { project } = useSession();
  const [own] = useState(ownVersions);
  const versionOf = (e: Of) => own.of(e.id, e.version);
  const kept = (id: string) => (now: { version: number }) => own.keep(id, now);
  // What the organisation learns from it follows by itself.
  const act = <V, T>(does: (given: V) => Promise<T>) => change((given: V) => does(given).finally(() => void knowledge()));
  return {
    write: useMutation(act(({ scope, ...of }: LessonWords & { scope: LessonScope }) => client.registers.create.mutate({ projectId: project!.id, kind: 'lesson', ...of, scope }))),
    /** What a person changed of it, and that alone, at the version its form was told of. */
    correct: useChangeOf(act(({ e, ...set }: Changed & { e: Of }) => client.registers.change.mutate({ entryId: e.id, version: e.version, ...set })), idOf),
    confirm: useChangeOf(act(({ e, scope }: { e: Of; scope: LessonScope }) => client.registers.confirm.mutate({ table: 'register_entry', id: e.id, version: e.version, scope })), idOf),
    share: useChangeOf(act(({ e, scope }: { e: Of; scope: LessonScope }) => client.lessons.setScope.mutate({ entryId: e.id, version: versionOf(e), scope }).then(kept(e.id))), idOf),
    status: useChangeOf(act(({ e, status }: { e: Of; status: string }) => client.registers.setStatus.mutate({ entryId: e.id, version: versionOf(e), status, reviewed: false, reviewOn: null, note: null }).then(kept(e.id))), idOf),
    aside: useChangeOf(act(({ e, reason }: { e: Of; reason: string | null }) => client.registers.setAside.mutate({ table: 'register_entry', id: e.id, version: versionOf(e), reason })), idOf),
  };
}
export type LessonActs = ReturnType<typeof useLessonActs>;
