/**
 * Drafting the registers and their gap checks in the app (docs/spaces-and-registers.md sections 7 and
 * 8): the managers' drafting state, the checks open and dismissed, starting the registers, dismissing
 * and reopening, and keeping the registers current when a manager opens Today, Plan or Run. Everything
 * here is the managers' only: for anyone else the hooks ask nothing.
 */
import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';

export type DraftingState = AppRouterOutputs['drafting']['state'];
export type VisibleDraftingState = Extract<DraftingState, { visible: true }>;
export type DraftKind = keyof VisibleDraftingState['counts'] & string;
export type GapList = AppRouterOutputs['gaps']['list'];
export type OpenGap = GapList['open'][number];
export type DismissedGap = GapList['dismissed'][number];

const POLL_MS = 2000;

/** Whether the person manages the project: the only readers of drafts and gap checks. */
export function useManages(): boolean {
  const { projectRole } = useSession();
  return projectRole === 'manager' || projectRole === 'co_manager';
}

/** The registers' drafting state, asked again every two seconds while Deputy drafts. */
export function useDraftingState() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  const refresh = useRefreshRegisters();
  const query = useQuery(
    trpc.drafting.state.queryOptions(
      { projectId: project?.id ?? '' },
      { enabled: !!project && manages, refetchInterval: (q) => (q.state.data?.visible && q.state.data.deputy.running ? POLL_MS : false) },
    ),
  );
  // When a run ends, what it drafted shows in every register and every count.
  const running = Boolean(query.data?.visible && query.data.deputy.running);
  const was = useRef(running);
  useEffect(() => {
    if (was.current && !running) refresh();
    was.current = running;
  }, [running, refresh]);
  return query;
}

/** The project's gap checks, open and dismissed. */
export function useGaps() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  return useQuery(trpc.gaps.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

/** Everything a change to the registers can move: the registers, their checks and drafts, readiness and the plans drawn from them. */
export function useRefreshRegisters() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries(trpc.gaps.pathFilter());
    void qc.invalidateQueries(trpc.drafting.pathFilter());
    void qc.invalidateQueries(trpc.registers.pathFilter());
    void qc.invalidateQueries(trpc.plans.pathFilter());
    void qc.invalidateQueries(trpc.readiness.pathFilter());
  };
}

export function useStartRegisters(onDone: (result: { deputy: boolean }) => void, onError: () => void) {
  const trpc = useTRPC();
  const refresh = useRefreshRegisters();
  return useMutation(
    trpc.drafting.start.mutationOptions({
      onSuccess: (result) => {
        refresh();
        onDone(result);
      },
      onError,
    }),
  );
}

export function useDismissGaps(onDone: (dismissed: number) => void, onError: () => void) {
  const trpc = useTRPC();
  const refresh = useRefreshRegisters();
  return useMutation(
    trpc.gaps.dismiss.mutationOptions({
      onSuccess: ({ dismissed }) => {
        refresh();
        onDone(dismissed);
      },
      onError,
    }),
  );
}

export function useReopenGap(onDone: () => void, onError: () => void) {
  const trpc = useTRPC();
  const refresh = useRefreshRegisters();
  return useMutation(
    trpc.gaps.reopen.mutationOptions({
      onSuccess: () => {
        refresh();
        onDone();
      },
      onError,
    }),
  );
}

/**
 * Keeps the registers current when a manager opens Today, Plan or Run (docs/spaces-and-registers.md
 * section 8): once per opening, code drafts what needs no judgement and Deputy is asked for the
 * evidence since its last run. Nothing is asked for anyone else.
 */
export function usePrepareRegisters() {
  const trpc = useTRPC();
  const t = useTheme();
  const { project } = useSession();
  const manages = useManages();
  const refresh = useRefreshRegisters();
  const prepare = useMutation(
    trpc.drafting.prepare.mutationOptions({
      onSuccess: (result) => {
        if (result.drafted > 0 || result.asked) refresh();
      },
    }),
  );
  const asked = useRef<string | null>(null);
  const { mutate } = prepare;
  useEffect(() => {
    if (!project || !manages || asked.current === project.id) return;
    asked.current = project.id;
    mutate({ projectId: project.id, language: t.locale });
  }, [project, manages, mutate, t.locale]);
}
