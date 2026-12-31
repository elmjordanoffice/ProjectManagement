/**
 * The dates a contract writes, shown in its own words before anybody has read it: the sentence each stands in, with the
 * clause a press away. Where there is no Deputy to read it, a person goes through them one by one and keeps those that
 * matter, and each is then a fact that they have checked.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { Side } from '@almodeer/domain';
import { contractPageWords, formatNumber, interpolate, joinList, pluralise, slipDay, type Locale } from '@almodeer/i18n';
import { Act, Acts, Choices, Field, Go, Heading, Lands, NotSaved, Panel, Quote, SourceLink, useLook, usePage, useRest, useTell, Words, type Source } from '../kit';
import { errorCode, useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { clauseSource } from './clauses';
import { byDay, nameIn, wordsOf, type Written, type WrittenDay, type WrittenPlace } from './written';
import { useRefreshContract } from './useContract';

/** They are read from the files' words alone, so they are there as soon as those are. */
export function useWritten(on: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.reading.written.queryOptions({ projectId: project?.id ?? '' }, { enabled: on && !!project }));
}

/** Where a date's clause is read: in its document, unless the page has another way to it. */
export type SourceOf = (locale: Locale, place: WrittenPlace) => Source | null;
export const inDocument: SourceOf = (locale, p) => clauseSource(locale, wordsOf(p));

/** A sentence with its date set apart and held on one line, and the clause it stands in. */
export function InItsWords({ place, sourceOf = inDocument }: { place: WrittenPlace; sourceOf?: SourceOf | undefined }) {
  const { locale } = useLook();
  const source = sourceOf(locale, place);
  const { sentence, day, language, cut } = place;
  return <Quote of={{ before: `${cut[0] ? '…\u00a0' : ''}${sentence.slice(0, day[0])}`, key: sentence.slice(...day).replace(/\s/g, '\u00a0'), after: `${sentence.slice(day[1])}${cut[1] ? '\u00a0…' : ''}`, language }} {...(source ? { source } : {})} />;
}

/** A line with each of its sources pressed where it is named. */
function pressed(line: string, sources: readonly Source[]): ReactNode[] {
  let rest = line;
  const parts = sources.flatMap((source) => {
    const [before = '', ...after] = rest.split(source.label);
    rest = after.join(source.label);
    return [before, <SourceLink key={source.id} source={source} />];
  });
  return [...parts, rest];
}

/** Under "The contract names 10 dates": which of them is next, and that nobody has added a word. */
export function nextWords(locale: Locale, today: string, days: readonly WrittenDay[], sourceOf: SourceOf = inDocument): string {
  const w = contractPageWords(locale).written;
  const next = byDay(days, today).coming[0];
  if (!next) return `${w.allPassed} ${w.copied}`;
  const clause = sourceOf(locale, next.places[0]!)?.label;
  const date = slipDay({ locale, today }, next.on);
  return `${clause ? interpolate(w.next, { date, clause }) : interpolate(w.nextBare, { date })} ${w.copied}`;
}

/** The dates that weren't converted are said, never passed over. */
function Hijri({ places, sourceOf }: { places: Written['hijri']; sourceOf: SourceOf }) {
  const { locale } = useLook();
  const w = contractPageWords(locale).written;
  if (!places.length) return null;
  const clauses = [...new Set(places.flatMap((p) => sourceOf(locale, p)?.label ?? []))];
  return (
    <Words as="note" tone="mute" style={{ marginTop: 16, maxWidth: 640 }}>
      {clauses.length ? pluralise(locale, w.hijri, places.length, { clauses: joinList(locale, clauses) }) : pluralise(locale, w.hijriBare, places.length)}
    </Words>
  );
}

/** The dates in the order they come, and under them those that have passed. */
export function WrittenDates({ written, today, sourceOf = inDocument }: { written: Written; today: string; sourceOf?: SourceOf }) {
  const { locale, layout } = useLook();
  const w = contractPageWords(locale).written;
  const [all, setAll] = useState(false);
  const rest = useRest();
  const { coming, passed } = byDay(written.days, today);
  // Two or three more are shown with the rest: a button for them would be as tall as they are.
  const some = layout === 'phone' ? 4 : 8;
  const most = written.days.length <= some + (layout === 'phone' ? 1 : 3) ? written.days.length : some;
  const first = all ? coming : coming.slice(0, most);
  const last = all ? passed : passed.slice(0, Math.max(0, most - first.length));
  return (
    <View>
      <Heading>{w.title}</Heading>
      <Days days={first} today={today} sourceOf={sourceOf} />
      {last.length ? (
        <View style={{ marginTop: 28 }}>
          <Heading size="name">{w.passed}</Heading>
          <Days days={last} today={today} sourceOf={sourceOf} />
        </View>
      ) : null}
      {first.length + last.length < written.days.length ? (
        <View style={{ marginTop: 14 }}>
          <Act small onPress={() => rest(`written:${(coming[first.length] ?? passed[last.length])!.on}`, () => setAll(true))}>
            {interpolate(w.showAll, { count: formatNumber(locale, written.days.length) })}
          </Act>
        </View>
      ) : null}
      <Hijri places={written.hijri} sourceOf={sourceOf} />
    </View>
  );
}

function Days({ days, today, sourceOf }: { days: readonly WrittenDay[]; today: string; sourceOf: SourceOf }) {
  const { c, locale, scale } = useLook();
  const { width } = usePage();
  const w = contractPageWords(locale).written;
  const beside = width >= 640 && scale < 1.5;
  return (
    <View role="list" style={{ marginTop: 6 }}>
      {days.map((d, i) => {
        const [place, ...others] = d.places;
        // Each clause once: the same day may stand in it twice.
        const also = [...new Map(others.flatMap((p) => sourceOf(locale, p) ?? []).map((s) => [s.label, s])).values()];
        return (
          <Lands key={d.on} at={`written:${d.on}`} role="listitem" style={[{ paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderColor: c.hair }, beside ? { flexDirection: 'row', columnGap: 28 } : { gap: 4 }]}>
            <Words weight="600" figures piece style={beside ? { width: 150 } : null}>
              {slipDay({ locale, today }, d.on)}
            </Words>
            <View style={beside ? { flex: 1, minWidth: 0, gap: 2 } : { gap: 2 }}>
              <InItsWords place={place!} sourceOf={sourceOf} />
              {also.length ? (
                <Words as="note" tone="mute">
                  {pressed(interpolate(w.also, { clause: joinList(locale, also.map((s) => s.label)) }), also)}
                </Words>
              ) : null}
            </View>
          </Lands>
        );
      })}
    </View>
  );
}

type As = 'milestone' | 'delivery' | 'owed';
const AS: readonly As[] = ['milestone', 'delivery', 'owed'];
const SIDES = ['supplier', 'client', 'other'] as const satisfies readonly Side[];

/** One date after another: its words, what it is, and whether it is kept. */
export function KeepDates({ days, today, onClose }: { days: readonly WrittenDay[]; today: string; onClose: () => void }) {
  const { locale } = useLook();
  const w = contractPageWords(locale).keep;
  const trpc = useTRPC();
  const { project } = useSession();
  const refresh = useRefreshContract();
  const tell = useTell();
  // Those that wait when it opens, what is still to come before what has passed. One that is answered moves none of the others.
  const [waiting] = useState(() => {
    const { coming, passed } = byDay(days, today);
    return [...coming, ...passed].filter((d) => !d.said);
  });
  const [at, setAt] = useState(0);
  const [kept, setKept] = useState(0);
  const [as, setAs] = useState<As | null>(null);
  const [name, setName] = useState(() => (waiting[0] ? nameIn(waiting[0].places[0]!) : ''));
  const [side, setSide] = useState<(typeof SIDES)[number] | null>(null);
  const [asked, setAsked] = useState(false);
  const keep = useMutation(trpc.reading.keepDate.mutationOptions({ onSettled: () => refresh() }));
  const day = waiting[at];
  if (!day) return null;

  const next = (was: boolean) => {
    const n = kept + (was ? 1 : 0);
    const then = waiting[at + 1];
    if (!then) {
      tell(n ? pluralise(locale, w.done, n) : w.doneNone);
      return onClose();
    }
    setKept(n);
    setAt(at + 1);
    setAs(null);
    setName(nameIn(then.places[0]!));
    setSide(null);
    setAsked(false);
    keep.reset();
  };
  const send = (what: As | 'none') =>
    keep.mutate(
      { projectId: project!.id, passageId: day.places[0]!.passageId, on: day.on, as: what, name: what === 'none' ? '' : name.trim(), ...(what === 'owed' && side ? { owedBy: side } : {}) },
      // One that somebody else answered a moment ago needs no second answer.
      { onSuccess: () => next(what !== 'none'), onError: (error) => errorCode(error) === 'changedElsewhere' && next(false) },
    );
  const missing = !as ? w.needsWhat : as === 'owed' && !side ? w.needsWho : null;
  const save = () => {
    setAsked(true);
    if (as && !missing && name.trim()) send(as);
  };
  const none = keep.variables?.as === 'none';
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={interpolate(w.title, { date: slipDay({ locale, today }, day.on) })}
      sub={interpolate(w.at, { n: formatNumber(locale, at + 1), count: formatNumber(locale, waiting.length) })}
      step={day.on}
      foot={
        <>
          {keep.error && errorCode(keep.error) !== 'changedElsewhere' ? <NotSaved error={keep.error} /> : null}
          <Acts>
            <Go waiting={keep.isPending && !none} notYet={missing} onPress={save}>
              {w.keep}
            </Go>
            <Act waiting={keep.isPending && none} onPress={() => send('none')}>
              {w.not}
            </Act>
          </Acts>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <View style={{ gap: 10 }}>
          {day.places.map((p) => (
            <InItsWords key={`${p.passageId} ${p.start}`} place={p} />
          ))}
        </View>
        <Choices label={w.what} choices={AS.map((id) => ({ id, words: w.as[id] }))} chosen={as} onChoose={setAs} />
        {as === 'owed' ? (
          <View style={{ gap: 8 }}>
            <Words as="note" weight="600">
              {w.who}
            </Words>
            <Choices label={w.who} choices={SIDES.map((id) => ({ id, words: w.side[id] }))} chosen={side} onChoose={setSide} />
          </View>
        ) : null}
        {as ? <Field label={as === 'owed' ? w.owedName : w.name} value={name} onChange={setName} onSubmit={save} error={asked && !name.trim() ? w.needsName : null} /> : null}
      </View>
    </Panel>
  );
}
