import { useMutation, useQuery } from '@tanstack/react-query';
import type { CommitmentPageWords } from '@almodeer/i18n';
import { useTell } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useSession } from '../../state/session';
import { useManages } from '../../status/data';
import type { Asks } from './asks';
import type { Pieces } from './view';

/** Asking the owners of late work for a day, for the project manager and the co-manager. Null for anyone else. */
export function useAsks(w: CommitmentPageWords, pieces: Pieces): Asks | null {
  const trpc = useTRPC();
  const tell = useTell();
  const { project } = useSession();
  const manages = useManages();
  const askedFor = useQuery(trpc.notHeard.askedForDate.queryOptions({ projectId: project?.id ?? '' }, { enabled: manages && !!project }));
  const ask = useMutation(
    trpc.notHeard.askForDate.mutationOptions({
      meta: { saysWhy: true },
      onSuccess: async (answer) => {
        await askedFor.refetch();
        const who = [...new Set(answer.asked.flatMap((id) => pieces.byId.get(id)?.owners.map((o) => o.name) ?? []))];
        if (who.length) tell(`${w.asked.today}: ${w.names(who)}`);
      },
    }),
  );
  if (!manages) return null;
  return {
    askedOn: new Map((askedFor.data ?? []).map((a) => [a.taskId, a.askedOn])),
    waiting: ask.isPending ? ask.variables.taskIds : [],
    failed: ask.isError ? { ids: ask.variables.taskIds, error: ask.error } : null,
    ask: (ids, inPerson) => {
      if (project && !ask.isPending) ask.mutate({ projectId: project.id, taskIds: [...ids], inPerson });
    },
  };
}
