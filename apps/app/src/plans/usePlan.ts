/**
 * One plan for its page: its version with what is being typed in it, the clauses its lines stand on, and everything that
 * can be done with it. What is typed is saved by itself (`writer.ts`); whatever else changes the plan waits for that.
 */
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { emptySection, gapRemains, isGapCheck, sectionsIn, type ChallengeResponse, type PlanContent, type PlanKind, type SectionValue } from '@almodeer/domain';
import { citedAt, type ClauseAt } from '../contract/clauses';
import { useLook } from '../kit';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { usePlanLive } from '../plan/data';
import { useSession } from '../state/session';
import { isWeb } from '../ui/web';
import { isRunning, planErrorText, usePlanPage, type PlanPage, type PlanVersion, type Point } from './data';
import { theNumber } from './points';
import { useRefreshPlans } from './usePlansPage';
import { planWriter, type PlanWriter, type Written } from './writer';

/** The words that a point is about, as they read now, and whether they are still marked: a line of its section, or the section's own. */
function wordsAt(value: SectionValue | undefined, entryId: string | null): { words: string; check: boolean } | null {
  switch (value?.block) {
    case 'text':
      return { words: value.text, check: value.check !== null };
    case 'list': {
      const item = value.items.find((i) => i.id === entryId);
      return item ? { words: item.text, check: item.check !== null } : null;
    }
    case 'table': {
      const row = value.rows.find((r) => r.id === entryId);
      return row ? { words: Object.values(row.cells).join(' '), check: row.check !== null } : null;
    }
    case 'matrix': {
      const row = value.rows.find((r) => r.id === entryId);
      return row ? { words: row.activity, check: row.check !== null } : null;
    }
    default:
      return null;
  }
}

/** What a check found is no longer there: the gap is filled, the number is out of the line or the line is out. */
export function putRight(kind: PlanKind, content: PlanContent, point: Pick<Point, 'code' | 'section' | 'entryId' | 'subject'>): boolean {
  const { code, section, entryId, subject } = point;
  if (!code) return false;
  if (isGapCheck(code)) return !gapRemains(kind, content, { section, code, entryId });
  if (code !== 'number_not_in_sources') return false;
  const now = wordsAt(content.sections[section], entryId);
  if (!now) return true;
  const number = subject ? theNumber(subject) : null;
  return number ? !now.words.includes(number) : !now.check;
}

export interface Desk {
  page: PlanPage;
  version: PlanVersion;
  /** The version's content with what is being typed in it. */
  content: PlanContent;
  written: Written;
  /** Its lines can be typed over: a manager's own draft, the newest, with nobody writing in it. */
  editable: boolean;
  drafting: boolean;
  /** The project is archived, and nothing in it changes. */
  closed: boolean;
  write: (section: string, value: SectionValue) => void;
  /** Whether everything typed is with the server now. */
  flush: () => Promise<boolean>;
  /** The version that the server has now. */
  rowVersion: () => number;
  keep: PlanWriter['keep'];
  /** The clauses a source stands on. A person who can't read the contract gets none. */
  clausesOf: (refId: string) => readonly ClauseAt[];
  answer: ReturnType<typeof useAnswers>;
  /** Points taken back by a press stay open, whatever the plan says now. */
  leaveOpen: (points: readonly Point[]) => void;
}

/** Answering points: one, or several of one kind together. */
function useAnswers(refresh: () => Promise<unknown>) {
  const client = useTRPCClient();
  return useMutation({
    mutationFn: async ({ points, response, reason }: { points: readonly Point[]; response: ChallengeResponse; reason?: string }) => {
      if (points.length > 1 && response !== 'open') {
        await client.plans.respondAll.mutate({ challengeIds: points.map((p) => p.id), response, reason });
        return;
      }
      for (const p of points) await client.plans.respond.mutate({ challengeId: p.id, rowVersion: p.rowVersion, response, reason });
    },
    // Until the page is read again the card would show what was just answered as open.
    onSettled: refresh,
    meta: { saysWhy: true },
  });
}

/** The clauses that the confirmed facts and the issues of the contract were read from, by the source's id. */
function useClauses(on: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  const of = [{ projectId: project?.id ?? '' }, { enabled: on && !!project }] as const;
  const items = useQuery(trpc.reading.items.queryOptions(...of)).data;
  const findings = useQuery(trpc.reading.findings.queryOptions(...of)).data;
  return useMemo(() => {
    const by = new Map<string, ClauseAt[]>();
    for (const i of items ?? []) if (i.citations[0]) by.set(i.id, [citedAt(i.citations[0])]);
    for (const f of findings ?? []) by.set(f.id, f.citations.map(citedAt));
    return (refId: string) => by.get(refId) ?? [];
  }, [items, findings]);
}

export function usePlan(kind: PlanKind, versionId: string | undefined) {
  const { locale, m } = useLook();
  const client = useTRPCClient();
  const { project } = useSession();
  const refreshPlans = useRefreshPlans();
  const read = usePlanPage(kind, versionId, locale);
  usePlanLive();
  const page = read.data;
  const version = page?.version ?? null;
  const id = version?.id ?? null;
  // What the page is read again with, and the language it is read in, as they are when a saving ends.
  const latest = useRef({ readAgain: read.refetch, refreshPlans, locale });
  latest.current = { readAgain: read.refetch, refreshPlans, locale };
  const refresh = useCallback(async () => {
    await latest.current.readAgain();
    void latest.current.refreshPlans();
  }, []);

  /** Only a person who has written here settles a check by it: opening a page changes nothing. */
  const typed = useRef(false);
  const writer = useMemo(
    () =>
      planWriter({
        save: async (section, value, rowVersion) => (await client.plans.editSection.mutate({ versionId: id ?? '', rowVersion, section, value })).rowVersion,
        load: async () => {
          const now = await client.plans.get.query({ projectId: project?.id ?? '', kind, versionId: id ?? undefined, language: latest.current.locale });
          return { rowVersion: now.version?.rowVersion ?? 0, sections: now.version?.content.sections ?? {} };
        },
        changed: (error) => errorCode(error) === 'changedElsewhere',
        onSaved: () => void refresh(),
      }),
    [client, id, kind, project?.id, refresh],
  );
  const written = useSyncExternalStore(writer.subscribe, writer.now, writer.now);
  useEffect(() => {
    if (version) writer.read({ rowVersion: version.rowVersion, sections: version.content.sections });
  }, [writer, version]);
  // Words still on their way are sent when the page is left, whichever way it is left.
  useEffect(() => {
    if (!isWeb) return () => void writer.flush();
    const hidden = () => document.visibilityState === 'hidden' && void writer.flush();
    const leaves = (e: BeforeUnloadEvent) => writer.waits() && e.preventDefault();
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('beforeunload', leaves);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('beforeunload', leaves);
      void writer.flush();
    };
  }, [writer]);

  const answer = useAnswers(refresh);
  const clausesOf = useClauses(!!page?.canManage);
  const drafting = isRunning(page?.draftRun?.status);
  const editable = !!page && !!version && page.canManage && version.status === 'draft' && version.isCurrent && !drafting && !page.fromRegister && !project?.archivedOn;

  // What a check found and the person has just put right is answered by that. Taken back, it stays open.
  const settledHere = useRef(new Set<string>());
  const { mutate, isPending } = answer;
  useEffect(() => {
    if (!typed.current || !editable || !version || !page || isPending || writer.waits()) return;
    const met = page.points.filter((p) => p.response === 'open' && p.origin === 'check' && !settledHere.current.has(p.id) && putRight(kind, version.content, p));
    if (!met.length) return;
    for (const p of met) settledHere.current.add(p.id);
    mutate({ points: met, response: 'accepted' });
  }, [page, version, kind, editable, isPending, writer, mutate]);

  const content = useMemo<PlanContent | null>(() => {
    if (!version) return null;
    const mine = editable ? written.mine : {};
    return { ...version.content, sections: Object.fromEntries(sectionsIn(kind, version.content).map((def) => [def.key, mine[def.key] ?? version.content.sections[def.key] ?? emptySection(def)])) };
  }, [version, written.mine, editable, kind]);

  const write = useCallback(
    (section: string, value: SectionValue) => {
      typed.current = true;
      writer.write(section, value);
    },
    [writer],
  );
  const flush = useCallback(async () => {
    await writer.flush();
    const { failed, meanwhile } = writer.now();
    return !failed && !meanwhile;
  }, [writer]);

  const desk: Desk | null = page && version && content ? { page, version, content, written, editable, drafting, closed: !!project?.archivedOn, write, flush, rowVersion: () => writer.rowVersion() ?? version.rowVersion, keep: writer.keep, clausesOf, answer, leaveOpen: (points) => points.forEach((p) => settledHere.current.add(p.id)) } : null;
  return { read, page, desk, refresh, why: (error: unknown) => planErrorText(m, error) };
}

/** What changes the plan as a whole. Each waits until what was typed is kept. */
export function usePlanChanges(desk: Desk, refresh: () => Promise<unknown>) {
  const client = useTRPCClient();
  const { version, page } = desk;
  const quiet = { meta: { saysWhy: true } };
  return {
    approve: useMutation({
      mutationFn: (of: { versionId: string; rowVersion: number; withoutReview: boolean }) => client.plans.approve.mutate(of),
      onSettled: refresh,
      ...quiet,
    }),
    ask: useMutation({
      mutationFn: async () => {
        if (await desk.flush()) await client.plans.challenge.mutate({ versionId: version.id });
      },
      onSettled: refresh,
      ...quiet,
    }),
    start: useMutation({ mutationFn: () => client.plans.newVersion.mutate({ documentId: page.documentId ?? '' }), ...quiet }),
    dates: useMutation({
      mutationFn: async () => {
        if (await desk.flush()) await client.plans.refreshMilestones.mutate({ versionId: version.id, rowVersion: desk.rowVersion() });
      },
      onSettled: refresh,
      ...quiet,
    }),
  };
}
export type PlanChanges = ReturnType<typeof usePlanChanges>;
