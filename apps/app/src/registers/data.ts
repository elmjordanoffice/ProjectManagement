/**
 * The registers' queries and changes in the app (docs/spaces-and-registers.md sections 5 to 8): the
 * entries and their views, the managers' drafting state and gap checks, starting the registers, and
 * keeping them current when a manager opens Today, Plan or Run. The server decides who reads what
 * under row-level security; these hooks ask only when the person's role can read registers at all
 * (drafts and gap checks: the managers only), so nobody waits on an empty answer, and refresh every
 * register after a change, because one record shows in many views.
 */
import { useCallback, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { EntryView } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useDrawn } from '../lib/instant/Provider';
import { httpStatus, useTRPC, useTRPCClient } from '../lib/trpc';
import { useDecisionLog } from '../money/data';
import { useSaid } from '../plan/said';
import { useDid } from '../state/history';
import { useSession } from '../state/session';
import { stepRan } from '../today/prepared';
import { useTheme } from '../theme/ThemeProvider';
import { readEntriesAgain, refreshRegisters } from './refresh';
import { managesRegisters, viewsHeard, type RegisterPage, type RegisterView } from './views';

export type EntriesData = AppRouterOutputs['registers']['entries'];
export type Entry = EntriesData['entries'][number];
export type EntryDetail = AppRouterOutputs['registers']['entry'];
export type Proposal = AppRouterOutputs['registers']['proposals']['proposals'][number];
export type StakeholdersData = AppRouterOutputs['stakeholders']['list'];
export type StakeholderRow = StakeholdersData['rows'][number];
export type ItemsData = AppRouterOutputs['communication']['items'];
export type Item = ItemsData['items'][number];
export type LettersData = AppRouterOutputs['matrix']['letters'];
export type Letter = LettersData['letters'][number];
export type ChecksData = AppRouterOutputs['quality']['checks'];
export type Check = ChecksData['checks'][number];
export type Link = AppRouterOutputs['registerPages']['links']['links'][number];
export type DeliverablesData = AppRouterOutputs['registerPages']['deliverables'];
export type DraftingState = AppRouterOutputs['drafting']['state'];
export type VisibleDraftingState = Extract<DraftingState, { visible: true }>;
export type DraftKind = keyof VisibleDraftingState['counts'] & string;
export type GapList = AppRouterOutputs['gaps']['list'];
export type OpenGap = GapList['open'][number];
export type DismissedGap = GapList['dismissed'][number];

/** The roles that read any register row: the managers, a team member, the sponsor (section 16). */
const READ_ROLES = ['manager', 'co_manager', 'team', 'sponsor'] as const;

/** How often the drafting state is asked again while Deputy drafts. */
const POLL_MS = 2000;

export function useReadsRegisters(): boolean {
  const { projectRole } = useSession();
  return projectRole !== null && (READ_ROLES as readonly string[]).includes(projectRole);
}

/** Whether the person manages the project: the only readers of drafts, proposals and gap checks. */
export function useManagesRegisters(): boolean {
  const { projectRole } = useSession();
  return managesRegisters(projectRole);
}

function useProjectQuery() {
  const { project } = useSession();
  const reads = useReadsRegisters();
  return { projectId: project?.id ?? '', enabled: !!project && reads };
}

/** Which views hold something the person may read, for the navigation and the pages' segmented controls. */
export function useRegisterReach() {
  const trpc = useTRPC();
  const { projectId, enabled } = useProjectQuery();
  return useQuery(trpc.registerPages.reach.queryOptions({ projectId }, { enabled }));
}

/** The views of a page that the person is offered; whether that isn't known yet, or couldn't be read. */
export interface PageViews {
  offered: RegisterView[];
  waits: boolean;
  failed: { error: unknown; retry: () => void } | null;
}
const pageViews = ({ offered, waits, error }: ReturnType<typeof viewsHeard>, reach: { refetch: () => Promise<unknown> }): PageViews => ({ offered, waits, failed: error ? { error, retry: () => void reach.refetch() } : null });

export function usePageViews(page: RegisterPage): PageViews {
  const { projectRole } = useSession();
  const reach = useRegisterReach();
  return pageViews(viewsHeard(page, projectRole, reach), reach);
}

/**
 * The views of Decisions the person is offered: the decision log while a decision involves
 * them (every decision for the managers), and Lessons while it holds a lesson they may read.
 */
export function useDecisionsViews(): PageViews {
  const { projectRole } = useSession();
  const reach = useRegisterReach();
  const manages = managesRegisters(projectRole);
  const log = useDecisionLog(!manages);
  // A log that couldn't be read is offered, and says so itself.
  const heard = reach.data && (manages || log.data || log.error) ? { views: { ...reach.data.views, log: !log.data || log.data.decisions.length > 0 } } : undefined;
  return pageViews(viewsHeard('decisions', projectRole, { data: heard, error: reach.error }), reach);
}

export function useEntries(view: EntryView, enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  return useQuery(trpc.registers.entries.queryOptions({ projectId: q.projectId, view }, { enabled: q.enabled && enabled, select: useDrawn('registers.entries') }));
}

export function useEntry(entryId: string | null) {
  const trpc = useTRPC();
  return useQuery(trpc.registers.entry.queryOptions({ entryId: entryId ?? '' }, { enabled: !!entryId }));
}

/** Every draft of an entry that waits for the managers, in its own words. Asked for while Deputy's panel is open. */
export function useWaitingDrafts() {
  const trpc = useTRPC();
  const q = useProjectQuery();
  const manages = useManagesRegisters();
  return useQuery(trpc.registers.drafts.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && manages }));
}

export function useLinks() {
  const trpc = useTRPC();
  const q = useProjectQuery();
  return useQuery(trpc.registerPages.links.queryOptions({ projectId: q.projectId }, { enabled: q.enabled }));
}

export function useClauses() {
  const trpc = useTRPC();
  const q = useProjectQuery();
  const manages = useManagesRegisters();
  return useQuery(trpc.registerPages.clauses.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && manages }));
}

export function useProposals() {
  const trpc = useTRPC();
  const q = useProjectQuery();
  const manages = useManagesRegisters();
  return useQuery(trpc.registers.proposals.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && manages }));
}

export function useStakeholders(enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  return useQuery(trpc.stakeholders.list.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && enabled }));
}

export function useMessages(enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  return useQuery(trpc.communication.items.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && enabled }));
}

/** The messages' next dates and which are notices, for the managers; anyone else gets none. */
export function useMessageDates(enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  const manages = useManagesRegisters();
  return useQuery(trpc.registerPages.messageDates.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && manages && enabled }));
}

/**
 * The next progress report's date, which a risk owner's "Still likely" moves the next review to, for
 * everyone with a register role (app.next_report_date): the date alone, never the rules behind it.
 */
export function useNextReport(enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  return useQuery(trpc.registerPages.nextReport.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && enabled }));
}

export function useLetters(enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  return useQuery(trpc.matrix.letters.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && enabled }));
}

export function useChecks(enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  return useQuery(trpc.quality.checks.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && enabled }));
}

/** The confirmed deliverables with their delivery and acceptance, for the managers. */
export function useDeliverables(enabled = true) {
  const trpc = useTRPC();
  const q = useProjectQuery();
  const manages = useManagesRegisters();
  return useQuery(trpc.registerPages.deliverables.queryOptions({ projectId: q.projectId }, { enabled: q.enabled && manages && enabled }));
}

/** Reads every register and view again after a change. */
export function useRefreshRegisters(): () => Promise<unknown> {
  const qc = useQueryClient();
  const trpc = useTRPC();
  return useCallback(() => refreshRegisters(qc, trpc), [qc, trpc]);
}

export function useReadEntriesAgain(): () => Promise<void> {
  const qc = useQueryClient();
  const trpc = useTRPC();
  return useCallback(() => readEntriesAgain(qc, trpc), [qc, trpc]);
}

/**
 * A person's change of a record, for a mutation. What it changed is read again before it is done. Where someone else changed
 * the record first, that is read again before the person is told, so that the next press starts from what it says now.
 */
export function useRecordChange() {
  const refresh = useReadEntriesAgain();
  return <V, T>(does: (given: V) => Promise<T>) => ({
    meta: { saysWhy: true },
    mutationFn: async (given: V): Promise<T> => {
      try {
        const done = await does(given);
        await refresh();
        return done;
      } catch (why) {
        if (httpStatus(why) === 409) await refresh();
        throw why;
      }
    },
  });
}

/** The registers' drafting state, for the managers, asked again every two seconds while Deputy drafts. */
export function useDraftingState() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManagesRegisters();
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
    if (was.current && !running) void refresh();
    was.current = running;
  }, [running, refresh]);
  return query;
}

/** The project's gap checks, open and dismissed, for the managers. */
export function useGaps() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManagesRegisters();
  return useQuery(trpc.gaps.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

export function useStartRegisters(onDone: (result: { deputy: boolean }) => void, onError: () => void) {
  const trpc = useTRPC();
  const refresh = useRefreshRegisters();
  return useMutation(
    trpc.drafting.start.mutationOptions({
      onSuccess: (result) => {
        void refresh();
        onDone(result);
      },
      onError,
    }),
  );
}

/** "No, thanks" to Deputy's first drafts, with its Undo beside what it says. */
export function useRefuseDrafts() {
  const client = useTRPCClient();
  const refresh = useRefreshRegisters();
  const { m } = useTheme();
  const say = useSaid();
  const did = useDid();
  const says = m.drafting.offer.refused;
  const turn = (projectId: string, offered: boolean) => (offered ? client.drafting.offerAgain : client.drafting.refuse).mutate({ projectId }).then(refresh);
  return useMutation({
    mutationFn: (projectId: string) => turn(projectId, false),
    onSuccess: (_, projectId) => say.success(says, { label: m.plan.undo, run: did(says, () => turn(projectId, true), () => turn(projectId, false)) }),
  });
}

export function useDismissGaps(onDone: (dismissed: number) => void, onError: () => void) {
  const trpc = useTRPC();
  const refresh = useRefreshRegisters();
  return useMutation(
    trpc.gaps.dismiss.mutationOptions({
      onSuccess: ({ dismissed }) => {
        void refresh();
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
        void refresh();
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
  const { project, me } = useSession();
  const manages = useManagesRegisters();
  const refresh = useRefreshRegisters();
  const prepare = useMutation(
    trpc.drafting.prepare.mutationOptions({
      onSuccess: (result) => {
        if (result.drafted > 0 || result.asked) void refresh();
      },
    }),
  );
  const asked = useRef<string | null>(null);
  const { mutate } = prepare;
  useEffect(() => {
    if (!project || !manages || asked.current === project.id) return;
    asked.current = project.id;
    // Once All my projects has run it in this app session, opening the project does not run it again (docs/one-today.md section 5.5).
    if (stepRan(me.user.id, project.id, 'drafting')) return;
    mutate({ projectId: project.id, language: t.locale });
  }, [project, manages, mutate, t.locale, me.user.id]);
}
