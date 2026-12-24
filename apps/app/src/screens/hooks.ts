import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';

/** The current project's details, including what the person may do in it. */
export function useProject() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.projects.get.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
}

const POLL_MS = 2000;

/** The project's documents. While a file is being processed, the list refreshes until it settles. */
export function useDocuments() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(
    trpc.projects.documents.queryOptions(
      { projectId: project?.id ?? '' },
      {
        enabled: !!project,
        refetchInterval: (q) => (q.state.data?.some((d) => d.status === 'uploaded' || d.status === 'parsing') ? POLL_MS : false),
      },
    ),
  );
}

/**
 * Where Deputy's reading stands. While a file is processing or a reading runs, it refreshes; when a
 * reading finishes, the facts, issues and questions are fetched again, with the documents' rows.
 */
export function useReadingState() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const { project } = useSession();
  const state = useQuery(
    trpc.reading.state.queryOptions(
      { projectId: project?.id ?? '' },
      {
        enabled: !!project,
        refetchInterval: (q) => {
          const d = q.state.data;
          return d && (d.documents.pending > 0 || d.run?.status === 'queued' || d.run?.status === 'running') ? POLL_MS : false;
        },
      },
    ),
  );
  const status = state.data?.run?.status;
  const pending = state.data?.documents.pending ?? 0;
  const seen = useRef({ status, pending });
  useEffect(() => {
    const before = seen.current;
    seen.current = { status, pending };
    if ((before.status === 'queued' || before.status === 'running') && status !== before.status) {
      void qc.invalidateQueries(trpc.reading.pathFilter());
      // Each document's row says how many of its facts are confirmed and when it was read (UX-65).
      void qc.invalidateQueries(trpc.projects.documents.queryFilter());
      // The points it left open are asked on the Contract and counted beside the files.
      void qc.invalidateQueries(trpc.matters.questions.queryFilter());
      void qc.invalidateQueries(trpc.contractPage.pathFilter());
    }
    if (before.pending > 0 && pending < before.pending) {
      void qc.invalidateQueries(trpc.projects.documents.queryFilter());
      // The dates it writes are there as soon as its words are.
      void qc.invalidateQueries(trpc.reading.written.queryFilter());
    }
  }, [status, pending, qc, trpc]);
  return state;
}

/** The contract, when the person may read its text: null where there is none, undefined until the documents are known. */
export function useReadableContract() {
  const { data } = useDocuments();
  return data && (data.find((d) => d.kind === 'contract' && d.access === 'content') ?? null);
}

/** Everyone on the current project, by party, as the person may see them. */
export function usePeople() {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.projects.people.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
}
