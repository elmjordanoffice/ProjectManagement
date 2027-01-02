import { useEffect, useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { canBeAsked } from '@almodeer/domain';
import { commitmentPageWords } from '@almodeer/i18n';
import { dateLetter } from '../commitments/page/dateLetter';
import { piecesOf } from '../commitments/page/view';
import { Act, Acts, Done, Go, NotSaved } from '../kit/parts';
import { Words } from '../kit/Words';
import { refused } from '../lib/trpc';
import { Letters } from '../run/Letters';
import type { Asked } from './asking';
import { useTaskPage } from './useTask';
import type { Owner } from './view';

const here = (o: Owner) => canBeAsked({ ours: o.side === 'us', account: o.hasAccount });
const reached = (owners: readonly Owner[]) => owners.some(here);

/** Asking the owners of late work for the day it lands. Whoever can't be asked here is written to, or asked in person, and the manager says so. */
export function AskForDate({ about, record, beside }: { about: readonly Asked[]; /** Whose answer the manager can write down here. */ record: readonly Owner[]; /** Another way, after these. */ beside?: ReactNode }) {
  const { w, asking, today, data, go } = useTaskPage();
  const a = w.ask;
  const { failed, sending, onOf, send } = asking;
  const done = about.filter((x) => onOf(x.id));
  const open = about.filter((x) => !onOf(x.id));
  const can = open.filter((x) => reached(x.owners));
  const cannot = open.filter((x) => !reached(x.owners));
  const n = can.length;
  // One of several is asked by name; the others can't be asked here, or have been.
  const [one] = n === 1 && about.length > 1 ? can[0]!.owners.filter(here) : [];
  const on = done.map((x) => onOf(x.id)!).sort()[0];
  const everyone = about.flatMap((x) => x.owners);
  const names = asking.namesOf(done);
  // Whoever can't be asked here gives the answer to the manager, so whose it is is said.
  const whose = everyone.length > 1 || cannot.length > 0;
  const records = record.map((o) => (
    <Act key={o.id} onPress={() => go({ at: 'give', owner: o.id })}>
      {whose ? w.person(a.recordOf, o.name) : a.record}
    </Act>
  ));
  // The letter is written from the commitments, so it waits until they are here.
  const [to] = data ? cannot : [];
  const write = to && {
    children: asking.writeTo(to.owners[0]!.name),
    waiting: sending === 'letter',
    landing: 'write',
    onPress: () => {
      asking.write(cannot);
      go({ at: 'letter', id: to.id });
    },
  };
  const inPerson = { children: asking.inPerson, onPress: () => send(cannot, 'person'), waiting: sending === 'person', landing: 'ask' };
  return (
    <View style={{ gap: 10 }}>
      {done.length ? (
        <View>
          <Done words={on === today ? asking.saidOf(done) : asking.earlierOf(done, on!)} undo={asking.undo} landing="ask" />
          {done.some((x) => reached(x.owners)) ? (
            <Words as="note" tone="mute">
              {names.length === 1 ? w.person(a.shows, names[0]!) : a.showsAll}
            </Words>
          ) : null}
        </View>
      ) : null}
      {failed ? <NotSaved error={failed.error} /> : null}
      {n ? (
        <Acts>
          <Go onPress={() => send(can, 'here')} waiting={sending === 'here'} landing="ask">
            {failed?.how === 'here' && !refused(failed.error) ? w.question.again : n === 2 ? a.goBoth : one ? w.person(a.goOne, one.name) : w.count(a.goAll, n)}
          </Go>
          {write ? <Act {...write} /> : null}
          {records}
          {beside}
        </Acts>
      ) : cannot.length ? (
        <>
          {record.length ? null : (
            <Words as="note" tone="mute">
              {w.fill(a.outside, { name: w.names(asking.namesOf(cannot)) })}
            </Words>
          )}
          <Acts>
            {write ? <Go {...write} /> : null}
            {records}
            {write ? <Act {...inPerson} /> : <Go {...inPerson} />}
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

/** The letters to whoever the app can't reach, each in the panel's place while it is read. They stay as they were changed until the panel is closed. */
export function AskLetters() {
  const { asking, snapshot, data, locale, today, step, go } = useTaskPage();
  const { letters, onOf, send } = asking;
  const pieces = useMemo(() => (data && letters.length > 0 ? piecesOf(data, snapshot.tasks, { manages: true, dated: false }).byId : null), [data, letters.length, snapshot.tasks]);
  const away = letters.flatMap((x) => (onOf(x.id) ? [] : (pieces?.get(x.id) ?? [])));
  const reading = step.at === 'letter' ? step.id : null;
  // Somebody else may have asked about it meanwhile, or finished it: then the task itself says so.
  const gone = reading !== null && !away.some((piece) => piece.id === reading);
  useEffect(() => {
    if (gone) go({ at: 'task' });
  }, [gone, go]);
  if (!data) return null;
  return (
    <Letters
      cw={commitmentPageWords(locale, today)}
      onAsked={(id, how) => send(letters.filter((x) => x.id === id), how)}
      away={away}
      letterTo={(piece) => dateLetter(piece, { locale, language: data.letterLanguage, today })}
      reading={reading}
      onReading={(id) => go(id ? { at: 'letter', id } : { at: 'task' })}
    />
  );
}
