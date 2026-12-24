import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { markStep, stepRan } from '../today/prepared';
import type { PeoplePrompt } from './data';

export interface PeoplePromptsState {
  pm: boolean;
  list: PeoplePrompt[];
  loading: boolean;
  failed: boolean;
  why?: string;
  refetch: () => void;
}

/**
 * The project manager's people prompts. Only the project manager holds them; new ones are recorded
 * when they open Today, and the list is read once they are, so it is never the one from just before.
 */
export function usePeoplePrompts(): PeoplePromptsState {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const { project, projectRole, me } = useSession();
  const pm = projectRole === 'manager';
  const asked = useRef<string | null>(null);
  const [refreshedFor, setRefreshedFor] = useState<string | null>(null);
  const prompts = useQuery(trpc.people.prompts.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && pm && refreshedFor === project.id }));
  useEffect(() => {
    if (!project || !pm || asked.current === project.id) return;
    asked.current = project.id;
    // Recorded once per app session, by All my projects or by this Today, whichever opened first (docs/one-today.md section 5.5).
    if (stepRan(me.user.id, project.id, 'people')) {
      setRefreshedFor(project.id);
      return;
    }
    markStep(me.user.id, project.id, 'people');
    client.people.refresh
      .mutate({ projectId: project.id })
      // Read again even when nothing new was recorded: the navigation's badge may have read the list before the refresh.
      .then(() => qc.invalidateQueries(trpc.people.prompts.pathFilter()))
      .catch(() => undefined)
      .finally(() => setRefreshedFor(project.id));
  }, [project, pm, client, qc, trpc, me.user.id]);
  return {
    pm,
    // Gated on the role as well as the server's answer, so nobody else ever sees a list kept from before.
    list: pm && prompts.data?.visible ? prompts.data.prompts : [],
    loading: pm && prompts.data === undefined && !prompts.isError,
    // A source that failed with nothing kept from before says so, rather than reading as empty.
    failed: pm && prompts.isError && !prompts.data,
    why: prompts.error?.message,
    refetch: () => void prompts.refetch(),
  };
}
