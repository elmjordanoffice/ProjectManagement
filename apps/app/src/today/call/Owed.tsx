import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { callDayWords } from '@almodeer/i18n';
import type { CallBrief, CallOwed } from '@almodeer/domain';
import { Act, closing, Col, Cols, DatedRow, Facts, Heading, Panel, Rows, SourceLink, useLook, usePage, type Press, type Source } from '../../kit';
import { ENTRY_PLACE, registerHref } from '../../registers/registerHref';
import { useDayPage } from '../day';
import { remember, standing, type Visit } from '../visit';
import { dayOf, owedNote, shortOf, type OwedDay } from './owedLines';

/** One thing owed as the page, the list and the paper all say it. */
export interface OwedThing extends OwedDay {
  o: CallOwed;
  words: string;
  /** What its day stands on: a card where a question of the page holds it, words everywhere else. */
  source: string | null;
  card?: Source | null;
  /** Whose it is, where everyone who reads it works together. */
  who?: string | null;
}

const keyOf = (o: CallOwed) => o.id;

/** The question of the page that this rests on: the one that settles its date, or that waits for it to come in. */
const askedIn = (visit: Visit, o: CallOwed) => visit.questions.find((q) => (o.kind === 'task' ? q.dated?.taskId === o.id : q.entries.some((e) => e.id === o.id)));

/** What each side owes, following the answers as they are recorded: what one settles says so, and stays until the page is left. */
export function useOwed(call: CallBrief): { we: OwedThing[]; they: OwedThing[] } {
  const { locale } = useLook();
  const { say, today, visit } = useDayPage();
  const w = callDayWords(locale, today);
  const [seen, setSeen] = useState(() => ({ live: call.theyOwe, of: remember(new Map<string, CallOwed>(), call.theyOwe, keyOf) }));
  if (seen.live !== call.theyOwe) setSeen({ live: call.theyOwe, of: remember(seen.of, call.theyOwe, keyOf) });
  const answered = (o: CallOwed) => {
    const q = askedIn(visit, o);
    return q && visit.of(q.key).did ? visit.of(q.key) : null;
  };
  const settledBy = (id: string) => {
    const o = seen.of.get(id);
    return !!o && !!answered(o) && !answered(o)!.still;
  };
  const thing = (o: CallOwed): OwedThing => {
    const day = dayOf(o);
    const { words, source } = owedNote(locale, today, o);
    const said = answered(o);
    if (said) {
      const settled = said.still ? said.did!.words : o.kind === 'task' || !said.kept ? w.recorded : `${said.kept}${say.comma}${w.recorded.toLowerCase()}`;
      return { o, ...day, words: settled, source: null, card: null };
    }
    return { o, ...day, words, source, card: source && o.kind === 'entry' && askedIn(visit, o) ? { id: `entry:${o.id}`, label: source } : null };
  };
  const byDay = (list: readonly CallOwed[]) => list.map(thing).sort((a, b) => Number(a.on === null) - Number(b.on === null) || (a.on ?? '').localeCompare(b.on ?? ''));
  return { we: byDay(call.weOwe), they: byDay(standing(seen.of, call.theyOwe, keyOf, settledBy)) };
}

function OwedRow({ thing, two, today, to }: { thing: OwedThing; two: boolean; today: string; to: Press }) {
  const { o, on, or, off, words, source, card, who } = thing;
  const note = card ? (
    <>
      {words} <SourceLink source={card} />
    </>
  ) : who || words ? (
    <Facts of={[who, words, source]} />
  ) : undefined;
  return <DatedRow when={on === null ? null : { on, ...(or ? { or } : {}), ...(off ? { off } : {}) }} today={today} two={two} name={o.name} note={note} open={to} />;
}

/** One side's list. A long one keeps the contract's next dates and its last, and the rest are a press away. */
export function OwedList({ title, of, two, today, to }: { title: string; of: readonly OwedThing[]; /** Its days take the room of two, as the other list's do. */ two: boolean; today: string; /** What each opens. */ to: (o: CallOwed) => Press }) {
  const { locale } = useLook();
  const [all, setAll] = useState(false);
  if (!of.length) return null;
  const short = new Set(shortOf(of.map(({ o }) => o)));
  const shown = of.filter(({ o }) => short.has(o));
  const rows = (list: readonly OwedThing[], leave?: () => void) => (
    <Rows>
      {list.map((thing) => (
        <OwedRow key={thing.o.id} thing={thing} two={two} today={today} to={leave ? closing(to(thing.o), leave) : to(thing.o)} />
      ))}
    </Rows>
  );
  return (
    <View role="region" aria-label={title}>
      <Heading size="name">{title}</Heading>
      {rows(shown)}
      {shown.length < of.length ? (
        <View style={{ marginTop: 10, alignItems: 'flex-start' }}>
          <Act small onPress={() => setAll(true)}>
            {callDayWords(locale, today).allOf(of.length, of.at(-1)!.on)}
          </Act>
        </View>
      ) : null}
      <Panel open={all} onClose={() => setAll(false)} title={title}>
        {rows(of, () => setAll(false))}
      </Panel>
    </View>
  );
}

/** One column of days down both lists: as wide as its widest needs, two of them or one in another year. */
export const roomForTwo = (today: string, ...lists: readonly OwedThing[][]): boolean => lists.flat().some(({ on, or }) => or !== null || (on ?? today).slice(0, 4) !== today.slice(0, 4));

/** One side's list on the brief for a call. */
export function Owed({ title, of, two }: { title: string; of: readonly OwedThing[]; two: boolean }) {
  const { go, openTask, today } = useDayPage();
  return <OwedList title={title} of={of} two={two} today={today} to={(o) => (o.kind === 'task' ? openTask(o.id) : go({ href: registerHref(ENTRY_PLACE.dependency, o.id) }))} />;
}

/** Two parts of a brief beside each other, or the one there is. */
export function Beside({ one, other }: { one: ReactNode; other: ReactNode }) {
  const { wide } = usePage();
  if (!one && !other) return null;
  return (
    <Cols>
      {one ? (
        <Col of={other ? 6 : 8} narrow={12}>
          {one}
        </Col>
      ) : null}
      {other ? (
        <Col of={one ? 6 : 8} narrow={12}>
          <View style={{ paddingStart: wide && one ? 40 : 0 }}>{other}</View>
        </Col>
      ) : null}
    </Cols>
  );
}
