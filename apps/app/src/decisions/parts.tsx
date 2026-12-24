import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { calendarDaysBetween } from '@almodeer/domain';
import { decisionPageWords, interpolate, type DecisionPageWords, type HeadlineSaid, type Locale, type Messages } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { DayRuler, TaskTime, TwoWaits } from '../drawings';
import { lastDay, later } from '../commitments/page/useSayWhen';
import { Answers, Choices, LargeThing, NotSaved, useBringUp, useLook, Words } from '../kit';
import { errorCode, httpStatus } from '../lib/trpc';
import type { DecisionOptionView, DecisionPage } from '../money/data';
import { citeList, optionConsequence, optionLabel, questionOf } from '../money/decisionWords';
import type { DecisionRead } from './useDecision';
import { titleSize } from './view';

export function useDecisionWords(today: string): DecisionPageWords {
  const { locale } = useLook();
  return useMemo(() => decisionPageWords(locale, today), [locale, today]);
}

/** A part of the page under a small heading of its own. */
export function Part({ title, children, close = false }: { title: string; children: ReactNode; close?: boolean }) {
  const { layout } = useLook();
  return (
    <View style={{ marginTop: close ? 0 : layout === 'phone' ? 28 : 36, gap: 6 }}>
      <Words as="note" weight="600" heading={2}>
        {title}
      </Words>
      {children}
    </View>
  );
}

/** Beside the button that was pressed: it wasn't kept, and why, where the server said or the panel can say what changed. */
export function Refused({ error, changed }: { error: unknown; changed?: string | undefined }) {
  const { m } = useLook();
  if (!error) return null;
  const known: Record<string, string> = m.money.errors;
  const code = errorCode(error);
  return <NotSaved error={error} why={httpStatus(error) === 409 && changed ? changed : code ? known[code] : undefined} />;
}

/** The page's title: the question as it was asked, in its own language; a slip's is the app's own words. */
export function Question({ of }: { of: DecisionPage['decision'] }) {
  const { locale, layout } = useLook();
  const words = questionOf(locale, of);
  const own = of.kind !== 'slip';
  if (titleSize(words, layout === 'phone') === 'lead') return <LargeThing says={{ lines: [words] }} record={own} />;
  return (
    <View style={{ maxWidth: 760 }}>
      <Words as="title" heading={1} landing balance {...(own ? { record: 'whole' as const } : null)}>
        {words}
      </Words>
    </View>
  );
}

/** Under the question: how long is left for it, whose answer it is, or what became of it. Red once its day has passed. */
export function HowItStands({ says, late }: { says: HeadlineSaid; late: boolean }) {
  return (
    <Words as="name" tone={late ? 'lateInk' : 'ink'} style={{ marginTop: 12 }}>
      {says.lines.join(' ')}
    </Words>
  );
}

/** What was written with the question, and whom it involves. */
export function Background({ of, w }: { of: DecisionPage; w: DecisionPageWords }) {
  const { context, involved } = of.decision;
  if (!context && !involved.length) return null;
  return (
    <View style={{ gap: 6 }}>
      {context ? <Words record="whole">{context}</Words> : null}
      {involved.length ? (
        <Words as="note" tone="mute">
          {w.involvedOf(involved.map((p) => p.name))}
        </Words>
      ) : null}
    </View>
  );
}

type Rests = NonNullable<DecisionPage['rests']>;
type Dated = Pick<Rests, 'name' | 'milestone' | 'start' | 'due' | 'lands' | 'doneOn' | 'started'>;

/** A piece of work in time: from its start to its date, each day past it, and where it lands. */
export function InTime({ of, today }: { of: Dated; today: string }) {
  const to = of.doneOn ?? of.due;
  if (!of.due || !to) return null;
  return <TaskTime today={today} from={of.start ?? of.due} started={of.started} due={of.due} to={of.due} milestone={of.milestone} {...(of.doneOn ? { done: of.doneOn } : of.lands && of.lands > today ? { lands: of.lands } : null)} />;
}

/** What the question rests on: how long its work is in the first plan and now, and the date that waits for it. */
export function RestsOn({ of, today, w }: { of: Rests; today: string; w: DecisionPageWords }) {
  const { days, next } = of;
  const grew = days && days.first !== null && days.first !== days.now ? { first: days.first, now: days.now } : null;
  return (
    <Part title={w.rests.title}>
      <Words weight="500" record="whole">
        {of.name}
      </Words>
      <View style={{ marginTop: 8, maxWidth: 480 }}>
        {of.doneOn ? (
          <Words as="note" tone="mute">
            {interpolate(w.rests.done, { date: w.day(of.doneOn) })}
          </Words>
        ) : grew ? (
          <TwoWaits
            items={[
              { id: 'first', days: grew.first, long: `${grew.first}`, words: w.rests.first },
              { id: 'now', days: grew.now, long: `${grew.now}`, words: w.rests.now, ...(grew.now > grew.first ? { more: { days: grew.now - grew.first, words: w.moreDays(grew.now - grew.first) } } : null) },
            ]}
          />
        ) : (
          <InTime of={of} today={today} />
        )}
      </View>
      {next ? (
        <View style={{ marginTop: 14, gap: 2 }}>
          <Words weight="500" record="whole">
            {next.name}
          </Words>
          <Lands of={next} w={w} />
        </View>
      ) : null}
    </Part>
  );
}

/** "Due 30 April. Lands 30 May if the rest goes to plan, 30 days late." */
function Lands({ of, w }: { of: Pick<Dated, 'due' | 'lands' | 'doneOn'>; w: DecisionPageWords }) {
  const late = of.due && of.lands && of.lands > of.due ? calendarDaysBetween(of.due, of.lands) : 0;
  if (!of.due) return null;
  if (of.doneOn || !of.lands || of.lands < of.due)
    return <Words as="note">{interpolate(of.doneOn ? w.rests.done : w.rests.due, { date: w.day(of.doneOn ?? of.due) })}</Words>;
  if (!late) return <Words as="note">{interpolate(w.rests.dueLands, { date: w.day(of.due), lands: w.day(of.lands) })}</Words>;
  return (
    <Words as="note" balance>
      {`${interpolate(w.rests.due, { date: w.day(of.due) })} `}
      <Words weight="600" tone="lateInk">
        {interpolate(w.rests.lands, { lands: w.day(of.lands) })}
      </Words>
      {` ${w.rests.ifRest} `}
      <Words weight="600" tone="lateInk">
        {interpolate(w.rests.late, { days: w.daysOf(late) })}
      </Words>
      .
    </Words>
  );
}

/** What an option leads to, for whoever reads it: the words written with it, or what Almodeer does with an approval. */
export function thenOf(locale: Locale, read: DecisionRead, option: DecisionOptionView, w: DecisionPageWords): string | null {
  const { rests, ask, today } = read.of;
  if (!option.coded) return option.consequence;
  switch (option.id) {
    case 'approve':
      return w.does.approve[ask?.mine ? 'them' : read.leads ? 'you' : 'any'];
    case 'decline': {
      const next = rests?.next;
      return next?.due && next.lands && next.lands > next.due && next.lands >= today ? w.staysAt(next.name, next.lands, calendarDaysBetween(next.due, next.lands)) : w.does.nothing;
    }
    case 'take_on':
    case 'back_to_project':
      return w.does[option.id];
    default:
      return optionConsequence(locale, option);
  }
}

/** An option worth a note of its own: why it is listed, what it cites, and that Deputy or Almodeer wrote it. */
function noteOf(m: Messages, locale: Locale, option: DecisionOptionView, then: string | null, w: DecisionPageWords): ReactNode {
  const written = option.coded ? null : ('whole' as const);
  const from = option.origin === 'deputy' ? w.from.deputy : option.origin === 'code' && option.cites?.length ? w.from.code : null;
  const cited = option.cites?.length ? interpolate(m.money.decisions.cites, { list: citeList(m, locale, option.cites) }) : null;
  if (!then && !option.why && !from && !cited) return undefined;
  return (
    <View style={{ gap: 4 }}>
      {then ? (
        <Words as="note" {...(written ? { record: written } : null)}>
          {then}
        </Words>
      ) : null}
      {option.why ? (
        <Words as="note" tone="mute" record="whole">
          {option.why}
        </Words>
      ) : null}
      {from || cited ? (
        <Words as="note" tone="mute">
          {[from, cited].filter(Boolean).join(' ')}
        </Words>
      ) : null}
    </View>
  );
}

/** The most an answer's words can hold side by side. */
const SHORT = { words: 44, does: 84 };

/** The options to choose one from: side by side while they are short, and a card each where there is more to say of them. */
export function Options({ read, options, chosen, onChoose, label, w }: { read: DecisionRead; options: readonly DecisionOptionView[]; chosen: string | null; onChoose: (id: string) => void; label: string; w: DecisionPageWords }) {
  const { locale, m } = useLook();
  const said = options.map((o) => ({ o, words: optionLabel(locale, o), then: thenOf(locale, read, o, w) }));
  const short = said.length > 1 && said.length <= 4 && said.every(({ o, words, then }) => !o.why && !o.cites?.length && o.origin !== 'deputy' && words.length <= SHORT.words && (then?.length ?? 0) <= SHORT.does) && (said.every((x) => x.then) || said.every((x) => !x.then));
  if (short) return <Answers label={label} answers={said.map(({ o, words, then }) => ({ id: o.id, words, ...(then ? { does: then } : null) }))} chosen={chosen} onAnswer={onChoose} />;
  return <Choices label={label} choices={said.map(({ o, words, then }) => ({ id: o.id, words, note: noteOf(m, locale, o, then, w) }))} chosen={chosen} onChoose={onChoose} whole />;
}

/** The options to read, each with what follows from it, for whoever doesn't choose between them. */
export function OptionRows({ read, options, w }: { read: DecisionRead; options: readonly DecisionOptionView[]; w: DecisionPageWords }) {
  const { locale, m, c } = useLook();
  const given = options.every((o) => o.coded && o.id in w.ifs);
  return (
    <View role="list">
      {options.map((o, i) => {
        const then = thenOf(locale, read, o, w);
        return (
          <View key={o.id} role="listitem" style={{ paddingVertical: 14, gap: 4, borderTopWidth: i ? 1 : 0, borderColor: c.hair }}>
            {given ? <Words weight="600">{w.ifs[o.id as 'approve']}</Words> : <Words weight="600" {...(o.coded ? null : { record: 'whole' as const })}>{optionLabel(locale, o)}</Words>}
            {given ? then ? <Words tone="mute">{then}</Words> : null : noteOf(m, locale, o, then, w)}
          </View>
        );
      })}
    </View>
  );
}

/** What was chosen, framed, with its reason in the words of whoever decided. */
export function Chosen({ words, own, note, reason }: { words: string; /** Its words are the app's own. */ own: boolean; note: string | null; reason: string | null }) {
  const { c } = useLook();
  return (
    <View style={{ borderWidth: 2, borderColor: c.ink, borderRadius: corners.choice, padding: 18, gap: 6 }}>
      {note ? (
        <Words as="note" tone="mute">
          {note}
        </Words>
      ) : null}
      <Words weight="600" {...(own ? null : { record: 'whole' as const })}>
        {words}
      </Words>
      {reason ? (
        <Words as="note" record="whole">
          {reason}
        </Words>
      ) : null}
    </View>
  );
}

type Near = 'none' | 'first' | 'week' | 'two' | 'day';

const dayOf = (today: string, which: Exclude<Near, 'day'>, first: string | null) => ({ none: null, first, week: later(today, 7), two: later(today, 14) })[which];
const nearOf = (today: string, on: string | null, first: string | null): Near | null => (on ? ((['first', 'week', 'two'] as const).find((near) => dayOf(today, near, first) === on) ?? 'day') : null);

export interface NearDayOf {
  which: Near | null;
  setWhich: (which: Near) => void;
  /** Any other day, once one is chosen on the days. */
  day: string | null;
  setDay: (day: string | null) => void;
  on: string | null;
  /** The first working day of the week that comes, where it is an answer. */
  first: string | null;
}

/** A day near enough to be named by how far it is, or any other on the days. */
export function useNearDay(today: string, start: string | null, first: string | null = null): NearDayOf {
  const [which, setWhich] = useState(() => nearOf(today, start, first));
  const [day, setDay] = useState(start);
  return { which, setWhich, day, setDay, on: which === 'day' ? day : which && dayOf(today, which, first), first };
}

/** The same for a day that is kept elsewhere. */
export function useNearDayOf(today: string, on: string | null, first: string | null, onSet: (on: string | null) => void): NearDayOf {
  const [any, setAny] = useState(false);
  const setWhich = (which: Near) => {
    setAny(which === 'day');
    if (which !== 'day') onSet(dayOf(today, which, first));
  };
  return { which: any ? 'day' : nearOf(today, on, first), setWhich, day: on, setDay: onSet, on, first };
}

/** The first working day of the week that comes, where there is a day off before it. */
export function weekStart(today: string, { isWorkday }: DecisionRead['calendar']): string | null {
  for (let n = 2; n < 7; n++) if (isWorkday(later(today, n)) && !isWorkday(later(today, n - 1))) return later(today, n);
  return null;
}

/** Four days to choose from, the last of them any day at all. `none` is a day that isn't set, where that is an answer too. */
export function NearDay({ of, label, none = false, today, calendar, w }: { of: NearDayOf; label: string; none?: boolean; today: string; calendar: DecisionRead['calendar']; w: DecisionPageWords }) {
  const answers: { id: Near; words: string; does: string }[] = [
    ...(none ? [{ id: 'none' as const, words: w.look.none, does: w.look.noneDoes }] : of.first ? [{ id: 'first' as const, words: w.weekday(of.first), does: w.shortDay(of.first) }] : []),
    { id: 'week', words: w.look.week, does: w.shortDay(later(today, 7)) },
    { id: 'two', words: w.look.two, does: w.shortDay(later(today, 14)) },
    { id: 'day', words: w.look.day, does: of.which === 'day' && of.day ? w.shortDay(of.day) : w.look.dayDoes },
  ];
  const opened = useBringUp(of.which === 'day' ? 'days' : null);
  return (
    <View style={{ gap: 16 }}>
      <Answers label={label} answers={answers} chosen={of.which} onAnswer={of.setWhich} />
      {of.which === 'day' ? (
        <View ref={opened}>
          <DayRuler today={today} value={of.day && of.day >= today ? of.day : null} onChange={of.setDay} {...(of.day && !none ? { onClear: () => of.setDay(null) } : null)} label={label} last={lastDay(today)} calendar={calendar} notes={[]} />
        </View>
      ) : null}
    </View>
  );
}

/** The name of a group of answers, over them. The group itself is heard by the same name. */
export function Label({ children }: { children: string }) {
  return (
    <View aria-hidden style={{ marginBottom: 8 }}>
      <Words as="note" weight="600">
        {children}
      </Words>
    </View>
  );
}
