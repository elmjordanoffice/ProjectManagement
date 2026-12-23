/**
 * The queries and shared steps of contract dates, acceptance and outgoing documents
 * (docs/living-plans.md 4 to 7). The server decides who may read what; these hooks ask only when
 * the person's role can be answered, so nobody waits on a refusal.
 */
import { useEffect } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { DayProblem } from '../lib/dates';
import { freshen } from '../lib/freshen';
import { oneAtATime } from '../lib/inflight';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import type { useTheme } from '../theme/ThemeProvider';
import { stepRan } from '../today/prepared';

export type DatesView = AppRouterOutputs['dates']['view'];
export type CalendarRowView = DatesView['groups']['coming_up'][number];
export type Proposal = AppRouterOutputs['dates']['propose'];
export type ContractSetup = AppRouterOutputs['contract']['setup'];
export type ContractProposal = AppRouterOutputs['contract']['propose'];
export type ForTask = AppRouterOutputs['acceptance']['forTask'];
export type Delivery = NonNullable<ForTask['delivery']>;
export type WaitingDelivery = AppRouterOutputs['acceptance']['waiting'][number];
export type OutgoingRow = AppRouterOutputs['outgoing']['list'][number];
export type OutgoingPage = AppRouterOutputs['outgoing']['get'];
export type ManagerPage = Extract<OutgoingPage, { view: 'manager' }>;
export type DeputyAction = AppRouterOutputs['deputy']['actions']['actions'][number];
export type PaymentProblem = Extract<AppRouterOutputs['payments']['fromEvent'], { ok: false }>['problem'];

/** The project manager and the co-manager: they keep the contract's calendar and its paperwork. */
export function useManages(): boolean {
  const { projectRole } = useSession();
  return projectRole === 'manager' || projectRole === 'co_manager';
}

export function useDatesView() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  return useQuery(trpc.dates.view.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

export function useOutgoing(view: 'outgoing' | 'sent', enabled = true) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.outgoing.list.queryOptions({ projectId: project?.id ?? '', view }, { enabled: !!project && enabled }));
}

export function useDeliveries() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  return useQuery(trpc.acceptance.forProject.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && manages }));
}

/**
 * What the contract's rows of "Waiting for your decision" are counted from, for the managers: the dates
 * to set, the outgoing documents (the project manager's) and the deliveries. The domain's one rule,
 * `todayCounts`, counts them for the Overview's list and its badge alike (decision E138). `pm`: the
 * project manager, who alone approves documents and answers for silent reviews. `queries` are the
 * sources, so a page can say when one failed to load.
 */
export function useContractSources(pm: boolean) {
  const dates = useDatesView();
  const outgoing = useOutgoing('outgoing', pm);
  const deliveries = useDeliveries();
  return {
    sources: { dates: dates.data, outgoing: pm ? outgoing.data : null, deliveries: deliveries.data },
    queries: [dates, outgoing, deliveries] as const,
    loading: dates.isLoading || outgoing.isLoading || deliveries.isLoading,
  };
}

/**
 * Everything composed from the contract's dates and paperwork, fetched again after a change. Opening
 * Today composes a payment request while the page's first fetch is still on its way, so a fetch in
 * flight is replaced too (freshen); otherwise "1 document to approve" would wait for the next visit.
 */
export function refreshLiving(qc: QueryClient, trpc: ReturnType<typeof useTRPC>): Promise<unknown> {
  return freshen(qc, [
    trpc.dates.pathFilter(),
    trpc.acceptance.pathFilter(),
    trpc.outgoing.pathFilter(),
    trpc.contract.pathFilter(),
    trpc.readiness.pathFilter(),
    trpc.deputy.pathFilter(),
  ]);
}

export function useRefreshLiving(): () => Promise<unknown> {
  const qc = useQueryClient();
  const trpc = useTRPC();
  return () => refreshLiving(qc, trpc);
}

/** The step is safe to repeat, so it runs on every opening; only two openings at the same moment share one run. */
const preparing = oneAtATime<{ refreshed: number; composed: number; slips: number; reports: number }>();

/**
 * Runs the step that prepares work each time a manager opens Today or the contract's dates
 * (docs/living-plans.md 5): it follows the facts after a new reading, composes the payment request
 * for an acceptance the client gave in the app, opens a slip decision for each commitment its
 * owner says will miss (step 3b), and prepares each report due now that the worker's sweep has not
 * (step 3c). It runs as the person who opened, so the
 * database checks it like any other request; a refusal changes nothing on screen.
 */
export function usePrepareOnOpen(): void {
  const client = useTRPCClient();
  const qc = useQueryClient();
  const trpc = useTRPC();
  const { project, me } = useSession();
  const manages = useManages();
  const projectId = project?.id;
  const userId = me.user.id;
  useEffect(() => {
    if (!projectId || !manages) return;
    // Once All my projects has run it in this app session, the project's Today does not run it again (docs/one-today.md section 5.5).
    if (stepRan(userId, projectId, 'dates')) return;
    preparing(`${userId}:${projectId}`, () => client.dates.prepare.mutate({ projectId }))
      .then(async (r) => {
        if (r.refreshed > 0 || r.composed > 0) await refreshLiving(qc, trpc);
        // A report due now that the worker's sweep had not prepared joins Reports → Drafts (step 3c).
        if (r.reports > 0) await freshen(qc, [trpc.reports.pathFilter(), trpc.outgoing.pathFilter()]);
        // A slip decision opened for a commitment its owner says will miss joins the decision log.
        if (r.slips > 0) await freshen(qc, [trpc.decisions.pathFilter()]);
      })
      .catch(() => undefined);
  }, [projectId, userId, manages, client, qc, trpc]);
}

/** The words for a refusal of a contract dates, acceptance or payment step, by the code the server returns. */
export function livingErrorText(t: ReturnType<typeof useTheme>, error: unknown): string {
  const code = errorCode(error);
  if (code && code in t.m.contractErrors) return t.m.contractErrors[code as keyof typeof t.m.contractErrors];
  if (code === 'notAllowed' || code === 'FORBIDDEN') return t.m.common.notAllowed;
  if (code === 'NOT_FOUND' || code === 'notFound') return t.m.common.notFound;
  return t.m.plan.errors.generic;
}

/**
 * Why an entered day cannot be saved, said under its field. An empty field keeps Save off without a
 * message, and a day the field cannot read is already said by the field itself.
 */
export function dayProblemText(t: ReturnType<typeof useTheme>, problem: DayProblem | null, early?: string): string | null {
  if (problem === 'future') return t.m.contractErrors.dateInFuture;
  if (problem === 'early') return early ?? null;
  return null;
}
