import { useQuery } from '@tanstack/react-query';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';

/** The confirmed facts, which a promise can count from. */
export function useConfirmed() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.reading.items.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project, select: (items) => items.filter((i) => i.reviewStatus === 'confirmed' || i.reviewStatus === 'corrected') }));
}
