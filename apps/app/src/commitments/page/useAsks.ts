import { useRef } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { CommitmentPageWords } from '@almodeer/i18n';
import { useLook, useTell } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useDid } from '../../state/history';
import { useSession } from '../../state/session';
import { useManages } from '../../status/data';
import type { Asks } from './asks';
import type { Pieces } from './view';

const together = (ids: readonly string[]) => [...ids].sort().join(' ');

/** Asking the owners of late work for a day, for the project manager and the co-manager. Null for anyone else, and on an archived project. */
export function useAsks(w: CommitmentPageWords, pieces: Pieces): Asks | null {
  const trpc = useTRPC();
  const tell = useTell();
  const did = useDid();
  const { m } = useLook();
  // The Undo beside what was asked in this visit is the history's own step; any other ask of today is taken back by itself.
  const steps = useRef(new Map<string, () => void>());
  const { project } = useSession();
  const manages = useManages();
  const projectId = project?.id ?? '';
  const askedFor = useQuery(trpc.notHeard.askedForDate.queryOptions({ projectId }, { enabled: manages && !!project }));
  // What it failed with is said beside the button that was pressed, and what was asked is read again before the press ends.
  const kept = { meta: { saysWhy: true }, onSuccess: () => askedFor.refetch() };
  const ask = useMutation(trpc.notHeard.askForDate.mutationOptions(kept));
  const takeBack = useMutation(trpc.notHeard.takeBackAsk.mutationOptions(kept));
  if (!manages || project?.archivedOn) return null;
  const busy = ask.isPending || takeBack.isPending;
  const failed = [ask, takeBack].find((q) => q.isError);
  return {
    asked: new Map((askedFor.data ?? []).map((a) => [a.taskId, { on: a.askedOn, mayTakeBack: a.mayTakeBack }])),
    waiting: ask.isPending ? ask.variables.taskIds : [],
    failed: failed ? { ids: failed.variables!.taskIds, error: failed.error } : null,
    ask: (ids, inPerson) => {
      if (!project || busy) return;
      takeBack.reset();
      const input = { projectId, taskIds: [...ids], inPerson };
      void ask.mutateAsync(input).then(
        ({ asked }) => {
          if (asked.length === 0) return;
          const words = `${w.asked.today}: ${w.names([...new Set(asked.flatMap((id) => pieces.byId.get(id)?.owners.map((o) => o.name) ?? []))])}`;
          tell(words);
          steps.current.set(together(asked), did(words, () => takeBack.mutateAsync({ projectId, taskIds: asked }), () => ask.mutateAsync(input)));
        },
        () => undefined,
      );
    },
    takeBack: (ids) => {
      if (!project || busy) return;
      ask.reset();
      const step = steps.current.get(together(ids));
      if (step) step();
      else takeBack.mutate({ projectId, taskIds: [...ids] }, { onSuccess: () => tell(m.plan.undone) });
    },
  };
}
