/**
 * Continuous flow and converting on the open project (docs/delivery-and-agile.md sections 14 and 15):
 * Run → Flow's board and charts, the retrospectives of continuous flow, the sprints kept read-only
 * once the work no longer runs in sprints, and a conversion's preview; and what refreshes after a change.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApproachChoice } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { rereadCommitments } from '../commitments/reread';
import { useDrawn } from '../lib/instant/Provider';
import { useTRPC } from '../lib/trpc';
import { useAgileNav } from '../shell/nav';
import { useSession } from '../state/session';

export type FlowBoardPage = AppRouterOutputs['flow']['board'];
export type FlowChartsPage = AppRouterOutputs['flow']['charts'];
export type KeptSprints = AppRouterOutputs['flow']['keptSprints'];
export type ConversionPreview = AppRouterOutputs['approach']['conversion'];

/** Whether the person reads Run → Flow on the open project. */
function useReadsFlow(): boolean {
  return !!useAgileNav()?.flow;
}

export function useFlowBoard() {
  const trpc = useTRPC();
  const { project } = useSession();
  const reads = useReadsFlow();
  // Moves of this device that wait for the server are drawn in.
  const select = useDrawn('flow.board');
  return useQuery(trpc.flow.board.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reads, select }));
}

export function useFlowCharts(enabled = true) {
  const trpc = useTRPC();
  const { project } = useSession();
  const reads = useReadsFlow();
  return useQuery(trpc.flow.charts.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && reads && enabled }));
}

/** The retrospectives of continuous flow, for the team; whether one is due. */
export function useFlowRetrospectives() {
  const trpc = useTRPC();
  const { project } = useSession();
  const offer = useAgileNav()?.flow;
  return useQuery(trpc.flow.retrospectives.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && !!offer?.retrospective }));
}

export function useFlowRetrospective(number: number) {
  const trpc = useTRPC();
  const { project } = useSession();
  const offer = useAgileNav()?.flow;
  return useQuery(trpc.retrospective.flowGet.queryOptions({ projectId: project?.id ?? '', number }, { enabled: !!project && number > 0 && !!offer?.retrospective }));
}

/** The sprints the project keeps from when its work ran in sprints, read-only. The page asks once the project says it keeps some. */
export function useKeptSprints() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.flow.keptSprints.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
}

/** A conversion's preview, as the project manager asks it. */
export function useConversion(to: ApproachChoice | null, phases: string[], sprintWeeks: 1 | 2 | 3 | 4) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(
    trpc.approach.conversion.queryOptions(
      { projectId: project?.id ?? '', to: to ?? 'step_by_step', phases: to === 'mixed' ? phases : undefined, sprintWeeks },
      { enabled: !!project && to !== null, retry: false },
    ),
  );
}

/** Fetches every page continuous flow and converting touch again after a change. Status isn't one that anybody waits for. */
export function useRefreshFlow() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries(trpc.status.pathFilter());
    return Promise.all([
      rereadCommitments(qc, trpc),
      ...[
        trpc.flow.pathFilter(),
        trpc.sprints.pathFilter(),
        trpc.backlog.pathFilter(),
        trpc.releases.pathFilter(),
        trpc.plan.pathFilter(),
        trpc.approach.pathFilter(),
        trpc.projects.pathFilter(),
        trpc.standup.pathFilter(),
        trpc.retrospective.pathFilter(),
        trpc.agileCharts.pathFilter(),
      ].map((f) => qc.invalidateQueries(f)),
    ]);
  };
}
