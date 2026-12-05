import { useQuery } from '@tanstack/react-query';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';

/** The current project's details, including what the person may do in it. */
export function useProject() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.projects.get.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
}

export function useDocuments() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.projects.documents.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
}

/** The contract, when the person may read its text. */
export function useReadableContract() {
  const documents = useDocuments();
  return documents.data?.find((d) => d.kind === 'contract' && d.access === 'content') ?? null;
}

/** Everyone on the current project, by party, as the person may see them. */
export function usePeople() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.projects.people.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
}
