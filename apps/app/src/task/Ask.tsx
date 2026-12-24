import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { canBeAsked } from '@almodeer/domain';
import { Act, Acts, Done, Go, NotSaved } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPCClient } from '../lib/trpc';
import { useDid } from '../state/history';
import { useTaskPage } from './useTask';
import type { Owner } from './view';

/** A piece of late work and whoever has it. */
export interface Asked {
  id: string;
  owners: readonly Owner[];
}

const here = (o: Owner) => canBeAsked({ ours: o.side === 'us', account: o.hasAccount });
const reached = (owners: readonly Owner[]) => owners.some(here);

/** Asking the owners of late work for the day it lands. Whoever can't be asked here is asked in person, and the manager says so. */
export function AskForDate({ about, record, beside }: { about: readonly Asked[]; /** Whose answer the manager can write down here. */ record: readonly Owner[]; /** Another way, after these. */ beside?: ReactNode }) {
  const { w, asked, projectId, today, refresh, go } = useTaskPage();
  const client = useTRPCClient();
  const did = useDid();
  const a = w.ask;
  const open = about.filter((x) => !asked.has(x.id));
  const can = open.filter((x) => reached(x.owners));
  const cannot = open.filter((x) => !reached(x.owners));
  const done = about.filter((x) => asked.has(x.id));
  const saidOf = (n: number) => (n === 2 ? a.askedBoth : w.count(a.askedAll, n));
  /** The way back from what was asked here, until it is taken. */
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const ask = useMutation({
    meta: { saysWhy: true },
    mutationFn: async ({ list, inPerson }: { list: readonly Asked[]; inPerson: boolean }) => {
      const sends = () => client.notHeard.askForDate.mutate({ projectId, taskIds: list.map((x) => x.id), inPerson });
      let { answerIds } = await sends();
      if (!answerIds.length) return;
      const press = did(
        saidOf(answerIds.length),
        async () => {
          await client.notHeard.takeBack.mutate({ projectId, answerIds });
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
  const send = (list: readonly Asked[], inPerson: boolean) => ask.mutate({ list, inPerson });
  const n = can.length;
  // One of several is asked by name; the others can't be asked here, or have been.
  const [one] = n === 1 && about.length > 1 ? can[0]!.owners.filter(here) : [];
  const on = done.map((x) => asked.get(x.id)!).sort()[0];
  const everyone = about.flatMap((x) => x.owners);
  const names = [...new Set(done.flatMap((x) => x.owners.map((o) => o.name)))];
  const records = record.map((o) => (
    <Act key={o.id} onPress={() => go({ at: 'give', owner: o.id })}>
      {everyone.length > 1 ? w.person(a.recordOf, o.name) : a.record}
    </Act>
  ));
  return (
    <View style={{ gap: 10 }}>
      {done.length ? (
        <View>
          <Done words={on === today ? saidOf(done.length) : w.fill(a.askedOn, { date: w.long(on!) })} undo={undo ?? undefined} landing="ask" />
          {done.some((x) => reached(x.owners)) ? (
            <Words as="note" tone="mute">
              {names.length === 1 ? w.person(a.shows, names[0]!) : a.showsAll}
            </Words>
          ) : null}
        </View>
      ) : null}
      {ask.error ? <NotSaved error={ask.error} /> : null}
      {n ? (
        <Acts>
          <Go onPress={() => send(can, false)} waiting={ask.isPending} landing="ask">
            {ask.error ? w.question.again : n === 2 ? a.goBoth : one ? w.person(a.goOne, one.name) : w.count(a.goAll, n)}
          </Go>
          {records}
          {beside}
        </Acts>
      ) : record.length && cannot.length ? (
        <Acts>
          <Go onPress={() => go({ at: 'give', owner: record[0]!.id })}>{w.person(a.recordOf, record[0]!.name)}</Go>
          <Act onPress={() => send(cannot, true)} waiting={ask.isPending} landing="ask">
            {a.inPerson}
          </Act>
          {beside}
        </Acts>
      ) : cannot.length ? (
        <>
          <Words as="note" tone="mute">
            {w.fill(a.outside, { name: w.names([...new Set(cannot.flatMap((x) => x.owners.map((o) => o.name)))]) })}
          </Words>
          <Acts>
            <Go onPress={() => send(cannot, true)} waiting={ask.isPending} landing="ask">
              {a.inPerson}
            </Go>
            {beside}
          </Acts>
        </>
      ) : records.length || beside ? (
        <Acts>
          {records}
          {beside}
        </Acts>
      ) : null}
    </View>
  );
}
