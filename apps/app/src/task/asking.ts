import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { askDateWords, type Locale, type TaskPanelWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import type { AskedHow } from '../commitments/page/asks';
import { wroteKey } from '../commitments/page/dateLetter';
import { useAsksBack } from '../commitments/page/useAsks';
import { kept } from '../lib/kept';
import { useTRPCClient } from '../lib/trpc';
import { useDid } from '../state/history';
import { useSession } from '../state/session';
import type { Owner } from './view';

/** A piece of late work and whoever has it. */
export interface Asked {
  id: string;
  owners: readonly Owner[];
}

interface AskingOf {
  projectId: string;
  today: string;
  locale: Locale;
  w: TaskPanelWords;
  /** The asks that stand, as the server has them. */
  standing: AppRouterOutputs['notHeard']['askedForDate'] | undefined;
  refresh: () => Promise<unknown>;
}

/** Asking the owners of late work for the day it lands: in the app, by a letter, or in person. Kept with the task's panel, whichever part of it is shown. */
export function useAsking({ projectId, today, locale, w, standing, refresh }: AskingOf) {
  const client = useTRPCClient();
  const takeBack = useAsksBack();
  const did = useDid();
  const { user } = useSession().me;
  const says = askDateWords(locale);
  /** The way back from what was asked here, until it is taken. */
  const [undo, setUndo] = useState<(() => void) | null>(null);
  /** Those who were chosen to be written to, whose letters stay as they were changed. */
  const [letters, setLetters] = useState<readonly Asked[]>([]);
  const onOf = (id: string) => standing?.find((a) => a.taskId === id)?.askedOn ?? null;
  const letterOf = (id: string) => wroteKey(user.id, projectId, id);
  const namesOf = (list: readonly Asked[]) => [...new Set(list.flatMap((x) => x.owners.map((o) => o.name)))];
  /** What was asked today, in a line; who was written to is named. */
  const saidOf = (list: readonly Asked[]) => {
    const wrote = list.filter((x) => kept.get(letterOf(x.id)) === today);
    if (wrote.length > 0) return says.askedAndWrote(namesOf(list.filter((x) => !wrote.includes(x))), namesOf(wrote));
    return list.length === 2 ? w.ask.askedBoth : w.count(w.ask.askedAll, list.length);
  };
  const { mutate, isPending, error, variables } = useMutation({
    // What it failed with is said beside the button that was pressed.
    meta: { saysWhy: true },
    mutationFn: async ({ list, how }: { list: readonly Asked[]; how: AskedHow }) => {
      for (const { id } of list) kept.set(letterOf(id), how === 'letter' ? today : null);
      const sends = () => client.notHeard.askForDate.mutate({ projectId, taskIds: list.map((x) => x.id), inPerson: how !== 'here' });
      let { answerIds } = await sends();
      if (!answerIds.length) return;
      const press = did(
        saidOf(list),
        async () => {
          await takeBack(projectId, answerIds);
          setUndo(null);
        },
        async () => {
          ({ answerIds } = await sends());
          setUndo(() => press);
        },
      );
      setUndo(() => press);
    },
    onSuccess: () => refresh(),
  });
  return {
    onOf,
    saidOf,
    /** On an earlier day: asked, or written to. */
    earlierOf: (list: readonly Asked[], on: string) => (list.every((x) => kept.get(letterOf(x.id)) === on) ? says.askedOn(w.long(on), true) : w.fill(w.ask.askedOn, { date: w.long(on) })),
    namesOf,
    writeTo: (name: string) => says.writeTo([name]),
    inPerson: says.inPerson,
    send: (list: readonly Asked[], how: AskedHow) => mutate({ list, how }),
    /** How they are being asked, while it is on its way. */
    sending: isPending ? variables.how : null,
    failed: error && variables ? { how: variables.how, error } : null,
    undo: undo ?? undefined,
    letters,
    write: setLetters,
  };
}

export type Asking = ReturnType<typeof useAsking>;
