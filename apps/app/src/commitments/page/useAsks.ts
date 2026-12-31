import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CommitmentPageWords } from '@almodeer/i18n';
import { useLook, useTell } from '../../kit';
import { kept } from '../../lib/kept';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { useDid } from '../../state/history';
import { useSession } from '../../state/session';
import { useManages } from '../../status/data';
import type { Asks } from './asks';
import { wroteKey } from './dateLetter';
import type { Pieces } from './view';

const together = (ids: readonly string[]) => [...ids].sort().join(' ');

/** Which owners were asked for a day already, as whoever runs the project reads it. */
export function useAskedForDate() {
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  return useQuery(trpc.notHeard.askedForDate.queryOptions({ projectId: project?.id ?? '' }, { enabled: manages && !!project }));
}

/** Takes asks back. Those that the server let go stand on no page any more, and what is asked is read again beside that. */
export function useAsksBack() {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  return async (projectId: string, answerIds: string[]) => {
    const { takenBack } = await client.notHeard.takeBack.mutate({ projectId, answerIds });
    qc.setQueryData(trpc.notHeard.askedForDate.queryKey({ projectId }), (was) => was?.filter(({ answerId }) => !answerId || !takenBack.includes(answerId)));
  };
}

/** Asking the owners of late work for a day, for the project manager and the co-manager. Null for anyone else, and on an archived project. */
export function useAsks(w: CommitmentPageWords, pieces: Pieces): Asks | null {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const back = useAsksBack();
  const tell = useTell();
  const did = useDid();
  const { m } = useLook();
  // The Undo beside what was asked in this visit is the history's own step; any other ask of today is taken back by itself.
  const steps = useRef(new Map<string, () => void>());
  const { me, project } = useSession();
  const manages = useManages();
  const projectId = project?.id ?? '';
  const letterOf = (id: string) => wroteKey(me.user.id, projectId, id);
  const askedFor = useAskedForDate();
  // What it failed with is said beside the button that was pressed, and what was asked is read again before the press ends.
  const says = { meta: { saysWhy: true }, onSuccess: () => qc.invalidateQueries(trpc.notHeard.askedForDate.pathFilter()) };
  const ask = useMutation(trpc.notHeard.askForDate.mutationOptions(says));
  const takeBack = useMutation({
    ...says,
    mutationFn: ({ answerIds }: { taskIds: string[]; answerIds: string[] }) => back(projectId, answerIds),
  });
  if (!manages || project?.archivedOn) return null;
  const busy = ask.isPending || takeBack.isPending;
  const failed = [ask, takeBack].find((q) => q.isError);
  const standing = new Map((askedFor.data ?? []).map((a) => [a.taskId, a]));
  return {
    asked: new Map([...standing].map(([id, a]) => [id, { on: a.askedOn, mayTakeBack: a.answerId !== null, wrote: kept.get(letterOf(id)) === a.askedOn }])),
    waiting: ask.isPending ? ask.variables.taskIds : [],
    failed: failed ? { ids: failed.variables!.taskIds, error: failed.error } : null,
    ask: (ids, how) => {
      if (!project || busy) return;
      takeBack.reset();
      const input = { projectId, taskIds: [...ids], inPerson: how !== 'here' };
      for (const id of ids) kept.set(letterOf(id), how === 'letter' ? pieces.today : null);
      void ask.mutateAsync(input).then(
        ({ asked: reached, answerIds }) => {
          // Named in the order of the button that was pressed, as the page beside it names them.
          const asked = ids.filter((id) => reached.includes(id));
          if (asked.length === 0) return;
          // Asked again after an Undo, it is another ask: the next Undo takes that one back.
          let written = answerIds;
          const again = async () => {
            written = (await ask.mutateAsync(input)).answerIds;
          };
          const words = (how === 'letter' ? w.wroteTo : w.asked)([...new Set(asked.flatMap((id) => pieces.byId.get(id)?.owners.map((o) => o.name) ?? []))]);
          tell(words);
          steps.current.set(together(asked), did(words, () => takeBack.mutateAsync({ taskIds: asked, answerIds: written }), again));
        },
        () => undefined,
      );
    },
    takeBack: (ids) => {
      if (!project || busy) return;
      ask.reset();
      const step = steps.current.get(together(ids));
      if (step) step();
      else takeBack.mutate({ taskIds: [...ids], answerIds: ids.flatMap((id) => standing.get(id)?.answerId ?? []) }, { onSuccess: () => tell(m.plan.undone) });
    },
  };
}
