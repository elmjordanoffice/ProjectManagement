import { useQuery } from '@tanstack/react-query';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';

/** The confirmed facts, which a promise can count from. */
export function useConfirmed(enabled = true) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.reading.items.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && enabled, select: (items) => items.filter((i) => i.reviewStatus === 'confirmed' || i.reviewStatus === 'corrected') }));
}
