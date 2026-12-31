/**
 * What new days for a piece of work do to the rest of the plan: where go-live then stands, which of the contract's dates it
 * misses, and who has new days. The same lines stand in the bar under a bar that is pulled, in the panel that moves a start,
 * in the task's own dates, and wherever else a day is given.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { GanttReading } from '@almodeer/charts';
import { newDaysWords, type NewDaysOf, type NewDaysSaid, type ScheduleWords } from '@almodeer/i18n';
import type { Calendar } from '@almodeer/schedule';
import { Face } from '../drawings/marks';
import { Bits } from '../drawings/slip/said';
import { useLook } from '../kit/look';
import { Act, ListPanel, Tool } from '../kit/parts';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { withDates } from '../lib/instant/kinds/taskDates';
import { useSlow } from '../lib/instant/Provider';
import type { PlanSnapshot, Preview } from '../plan/data';
import { initialsOf } from '../ui';
import { Icon } from '../ui/Icon';
import { CheckIcon, XIcon } from '../ui/icons';
import { web } from '../ui/web';
import { LARGE } from './layout';
import { newDays } from './newDays';

/** What a change does, while it is in the hand and after it was made. */
export interface Answer {
  of: NewDaysOf;
  said: NewDaysSaid;
  /** It was let go of: the way back, and whether the server has it. */
  made: { undo: () => void; saved: boolean } | null;
}

/** What the hand does first, then how that stands to the contract and what it rests on; under it the contract's other dates, and what today says where that is another day. `brief`: only the first of these, where there is no room for more. */
export function NewDaysLines({ said, brief = false }: { said: NewDaysSaid; brief?: boolean }) {
  const { locale, layout } = useLook();
  const { comma } = newDaysWords(locale, '');
  // On a phone what the hand does has a line of its own, and so has each date.
  const phone = layout === 'phone';
  const against = said.against ? (
    <Words weight="600" tone={said.against.late ? 'lateInk' : 'ink'} piece>
      {said.against.words}
    </Words>
  ) : null;
  const dot = { words: ' · ' };
  const [more, today] = [said.more, said.fromToday].map((words) => (words ? [{ words }] : []));
  const dates = said.dates.flatMap((bits, i) => (i ? [dot, ...bits] : bits));
  const facts = phone ? [...said.dates.map((bits, i) => (more!.length && i === said.dates.length - 1 ? [...bits, dot, ...more!] : bits)), today!] : [[dates, more!, today!].filter((bits) => bits.length).flatMap((bits, i) => (i ? [dot, ...bits] : bits))];
  return (
    <View>
      <Words weight="600">
        {said.change}
        {against && !phone ? (
          <>
            {comma}
            {against}
          </>
        ) : null}
        {said.basis && !phone ? `${comma}${said.basis}` : null}
      </Words>
      {phone && (against || said.basis) ? (
        <Words as="note" tone="mute">
          {against}
          {against && said.basis ? comma : null}
          {said.basis}
        </Words>
      ) : null}
      {brief ? null : facts.map((bits, i) => (bits.length ? <Bits key={i} as="note" of={bits} /> : null))}
    </View>
  );
}

/** The most faces beside the words that count them. */
const FACES = 3;

const Names = ({ children }: { children: string | null }) =>
  children ? (
    <Words as="note" tone="mute">
      {children}
    </Words>
  ) : null;

/** Who has new days: their faces, how many they are, and under that some by name, or what a bar has to say there. Once the change is made a press names them all. */
export function NewDaysPeople({ answer: { of, said }, under, onPress }: { answer: Pick<Answer, 'of' | 'said'>; under?: ReactNode; onPress?: (() => void) | undefined }) {
  const { c } = useLook();
  if (!said.people) return null;
  const words = (hovered: boolean) => (
    <>
      <View aria-hidden style={{ flexDirection: 'row' }}>
        {of.people.slice(0, FACES).map((person, i) => (
          <View key={person.id} style={{ marginStart: i ? -8 : 0, borderRadius: 24, boxShadow: `0 0 0 2px ${c.raised}` }}>
            <Face initials={initialsOf(person.name)} side={person.side} size="small" />
          </View>
        ))}
      </View>
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <Words as="note" weight="600" style={onPress ? { textDecorationLine: 'underline', textDecorationColor: hovered ? c.ink : c.control } : undefined}>
          {said.people}
        </Words>
        {under === undefined ? <Names>{said.names}</Names> : under}
      </View>
    </>
  );
  const style = { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, flexShrink: 1 } as const;
  return onPress ? (
    <Target to={{ onPress }} aria-label={said.people} style={style}>
      {({ hovered }) => words(hovered)}
    </Target>
  ) : (
    <View style={style}>{words(false)}</View>
  );
}

/** That the server has the change, or that it has been working it out for longer than one expects. */
function Kept({ saved }: { saved: boolean }) {
  const { c, m, locale, scale } = useLook();
  const slow = useSlow();
  if (!saved)
    return slow ? (
      <View role="status">
        <Words as="note" tone="mute">
          {m.feel.planning}
        </Words>
      </View>
    ) : null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon icon={CheckIcon} weight="bold" size={15 * scale} color={c.ink} />
      <Words as="note" weight="600" piece>
        {newDaysWords(locale, '').saved}
      </Words>
    </View>
  );
}

interface EndProps {
  answer: Answer;
  w: Pick<ScheduleWords, 'letGo'>;
  onPeople: () => void;
  onUndo: () => void;
  onGone: () => void;
}

/** The way back from a change that was made, and the press that takes the bar away. `room`: only the room they will take, so that nothing beside them moves as they come. */
function Back({ w, onUndo, onGone, room = false }: Pick<EndProps, 'w' | 'onUndo' | 'onGone'> & { room?: boolean }) {
  const { m } = useLook();
  return (
    <View aria-hidden={room || undefined} pointerEvents={room ? 'none' : 'auto'} style={[{ flexDirection: 'row', alignItems: 'center', gap: 14, flexShrink: 0, marginStart: 'auto' }, room ? [{ opacity: 0 }, web({ visibility: 'hidden' })] : null]}>
      <Act small onPress={onUndo}>
        {m.plan.undo}
      </Act>
      <Tool icon={XIcon} label={w.letGo} onPress={onGone} />
    </View>
  );
}

/** At the bar's end: who has new days, and once the change is made that it is saved, in the place of their names, so that the words beside it keep their room. */
export function NewDaysEnd({ answer, onPeople, named, ...on }: EndProps & { /** There is room for some of their names. */ named: boolean }) {
  const { made, said } = answer;
  const kept = made ? <Kept saved={made.saved} /> : null;
  return (
    <>
      {said.people ? <NewDaysPeople answer={answer} under={made ? kept : named ? <Names>{said.firstNames}</Names> : null} onPress={made?.saved ? onPeople : undefined} /> : kept}
      <Back {...on} room={!made} />
    </>
  );
}

/** Where both have no room beside each other: what it does over the whole bar, with room for two lines of dates, and who has new days under it. */
export function NewDaysStacked(props: EndProps) {
  const { scale } = useLook();
  return (
    <View style={{ gap: 4 }}>
      <View style={{ minHeight: 70 * scale, justifyContent: 'center' }}>
        <NewDaysLines said={props.answer.said} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20, minHeight: 44 }}>
        <NewDaysEnd {...props} named />
      </View>
    </View>
  );
}

/** All of it in one column, over a phone's tabs. */
export function NewDaysOnPhone({ answer, onPeople, ...on }: EndProps) {
  const { scale } = useLook();
  const { made } = answer;
  // While a row is held the bar leaves it in sight: with large text it says what the hand does, and the rest once it lets go.
  const brief = !made && scale >= LARGE;
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
      <NewDaysLines said={answer.said} brief={brief} />
      {brief ? null : <NewDaysPeople answer={answer} under={null} onPress={made?.saved ? onPeople : undefined} />}
      {made ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Kept saved={made.saved} />
          <Back {...on} />
        </View>
      ) : null}
    </View>
  );
}

/** The same in a panel, under the day that is given there: a start, a length, or the day it lands. */
export function NewDaysHere({ snapshot, calendar, change, reading }: { snapshot: PlanSnapshot; calendar: Calendar; change: Preview; reading: GanttReading }) {
  const { locale } = useLook();
  const { taskId, start, duration, lands } = change;
  const answer = useMemo(() => {
    const now = withDates(snapshot, { taskId, ...(start ? { start } : {}), ...(duration ? { duration } : {}), ...(lands ? { lands } : {}) });
    const of = newDays({ was: snapshot, now, taskId, reading, calendar });
    return { of, said: newDaysWords(locale, snapshot.today).said(of) };
  }, [snapshot, calendar, reading, locale, taskId, start, duration, lands]);
  return (
    <View style={{ gap: 8 }}>
      <NewDaysLines said={answer.said} />
      <NewDaysPeople answer={answer} />
    </View>
  );
}

/** Everybody who has new days, whoever is of another company first, with what is theirs, its days and the days it had. */
export function NewDaysPanel({ of, today, onOpen, onClose }: { of: NewDaysOf; today: string; onOpen: (taskId: string) => void; onClose: () => void }) {
  const { locale } = useLook();
  const w = newDaysWords(locale, today);
  return (
    <ListPanel
      open
      onClose={onClose}
      title={w.title}
      note={w.note}
      groups={of.people.map((person) => ({
        id: person.id,
        title: w.person(person),
        counted: true,
        items: person.days.map((one) => {
          const { now, was } = w.days(one);
          return {
            id: one.taskId,
            name: one.name,
            note: (
              <>
                <Words tone="ink">{now}</Words>
                {`${w.comma}${was}`}
              </>
            ),
            open: { onPress: () => onOpen(one.taskId) },
          };
        }),
      }))}
    />
  );
}

/** How long the answer stays once the change is made. */
const STAYS = 12_000;

/** What is said goes by itself, but not under a pointer, with the keyboard on it, or while something that it opened is open. */
export function Stays({ asked, held, onGone, children }: { /** It goes only then. */ asked: boolean; held: boolean; onGone: () => void; children: ReactNode }) {
  const [near, setNear] = useState(false);
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });
  useEffect(() => {
    if (!asked || held || near) return;
    const wait = setTimeout(() => gone.current(), STAYS);
    return () => clearTimeout(wait);
  }, [asked, held, near]);
  return (
    <View testID="schedule-foot" onPointerEnter={() => setNear(true)} onPointerLeave={() => setNear(false)} onFocus={() => setNear(true)} onBlur={() => setNear(false)}>
      {children}
    </View>
  );
}
