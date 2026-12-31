import { useQueryClient } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { refreshFromPlan } from '../../plan/refresh';
import { useSession } from '../../state/session';

export type Project = AppRouterOutputs['projects']['get'];
export type Week = Pick<AppRouterOutputs['plan']['get']['calendar'], 'workingWeekdays' | 'holidays'>;

/** What the project manager changes of the project itself. */
export interface Details {
  name: string;
  client: string | null;
  startsOn: string | null;
  finishesOn: string | null;
}

/**
 * Changes to the open project, each made against what stands on the server when it is made, so that an undo puts back only
 * what it changed. Its name, its start and its calendar show across the app, so whatever is read from them is read again.
 */
export function useProjectChanges() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const projectId = useSession().project?.id ?? '';
  const now = () => qc.getQueryData(trpc.projects.get.queryKey({ projectId }))!;
  // The working days are kept on the project too, so after they change the plan's copy of its version is the newer one.
  const version = () => Math.max(now().version, qc.getQueryData(trpc.plan.get.queryKey({ projectId }))?.calendar.version ?? 0);
  /** `left` is what the server holds once it has answered: the next change, or its undo, is made against that and waits for no page to be read. */
  const then = async (made: Promise<{ version: number }>, left?: (version: number) => void) => {
    try {
      const { version } = await made;
      qc.setQueryData(trpc.projects.get.queryKey({ projectId }), (was) => was && { ...was, version });
      left?.(version);
    } finally {
      void Promise.all([qc.invalidateQueries(trpc.projects.pathFilter()), qc.invalidateQueries(trpc.whatIf.pathFilter()), refreshFromPlan(qc, trpc)]);
      // The page waits only for what it shows, which is on its way already.
      const coming = { cancelRefetch: false };
      await Promise.all([qc.invalidateQueries(trpc.projects.get.queryFilter({ projectId }), coming), qc.invalidateQueries(trpc.plan.get.queryFilter({ projectId }), coming)]);
    }
  };
  return {
    details: (what: Partial<Details>) => {
      const { name, clientName, startsOn, finishesOn, approach } = now();
      const details = { name, client: clientName, startsOn, finishesOn, ...what };
      return then(client.projects.updateDetails.mutate({ projectId, version: version(), approach, ...details }), () => {
        const { client: whose, ...rest } = details;
        qc.setQueryData(trpc.projects.get.queryKey({ projectId }), (was) => was && { ...was, ...rest, clientName: whose });
      });
    },
    /** `to` is given the calendar as it stands when the change is made. */
    calendar: (to: (now: Week) => Week) => {
      const plan = trpc.plan.get.queryKey({ projectId });
      const { workingWeekdays, holidays } = to(qc.getQueryData(plan)!.calendar);
      return then(client.plan.setCalendar.mutate({ projectId, version: version(), workingWeekdays, holidays }), (left) =>
        // The rest of the plan is as old as it was.
        qc.setQueryData(plan, (was) => was && { ...was, calendar: { ...was.calendar, version: left, workingWeekdays, holidays } }, { updatedAt: qc.getQueryState(plan)?.dataUpdatedAt }),
      );
    },
    agree: (change: Omit<Parameters<typeof client.projects.agreeFinish.mutate>[0], 'projectId' | 'version'>) => then(client.projects.agreeFinish.mutate({ projectId, version: version(), ...change })),
  };
}
