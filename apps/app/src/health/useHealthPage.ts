import { useQuery } from '@tanstack/react-query';
import type { Stage } from '@almodeer/domain';
import { useTRPC } from '../lib/trpc';
import { useTaskSheet } from '../plan/TaskSheet';
import { useProject } from '../screens/hooks';
import { useSession } from '../state/session';
import { useHealth, type Health } from '../status/data';
import type { HealthActs, HealthSeen } from './contract';

/** The weeks shown of whoever holds more than theirs. */
const WEEKS = 8;

/** The project's checks and its forecasts, and, where somebody holds more than their week, the weeks that show it. */
export function useHealthPage(): { seen: HealthSeen | null; acts: HealthActs; failed: unknown; retry: () => void } {
  const trpc = useTRPC();
  const { project: at } = useSession();
  const [health, project, sheet] = [useHealth(), useProject(), useTaskSheet()];
  const over = !!health.data?.rings.some(({ checks }) => checks.some(({ key, state }) => key === 'over_capacity' && state === 'attention'));
  const load = useQuery(trpc.tasks.workload.queryOptions({ projectId: at?.id ?? '', weeks: WEEKS }, { enabled: !!at && over }));
  const acts: HealthActs = { task: (id, part) => sheet.open(id, undefined, part), retry: () => void load.refetch() };
  const [h, phase] = [health.data, project.data?.phase];
  if (!h || !phase || (over && load.isPending))
    return {
      seen: null,
      acts,
      failed: health.error ?? project.error,
      retry: () => {
        for (const read of [health, project]) if (read.isError) void read.refetch();
      },
    };
  return { seen: healthSeen(h, { phase, archived: !!at?.archivedOn, load: load.data ?? (over ? 'unread' : null) }), acts, failed: null, retry: () => {} };
}

/** What was read of the project's checks, as every page that shows them takes it. */
export const healthSeen = ({ today, money, rings, forecast, outside, budget, releases }: Health, { phase, archived, load }: { phase: Stage; archived: boolean; load: HealthSeen['load'] }): HealthSeen => ({
  today,
  running: phase !== 'closing' && !archived,
  archived,
  money,
  rings,
  forecast,
  outside,
  budget,
  releases,
  load,
});
