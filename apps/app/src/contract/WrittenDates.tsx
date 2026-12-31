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
import { Act, Acts, Band, Choices, Field, Go, Heading, Lands, NotSaved, Panel, SourceLink, useLook, useRest, useTell, Words, type Source } from '../kit';
import { errorCode, useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { DATE_WIDTH, inDocument, InItsWords, useBeside, type SourceOf } from './InItsWords';
import { OpenDates, SaidDate, type SaysDate } from './OpenDates';
import { byDay, nameIn, openWords, waitingOf, type OpenDate, type Written, type WrittenDay } from './written';
import { useRefreshContract } from './useContract';

/** They are read from the files' words alone, so they are there as soon as those are. */
export function useWritten(on: boolean) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.reading.written.queryOptions({ projectId: project?.id ?? '' }, { enabled: on && !!project }));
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

/** Under "The contract names 10 dates": what of them is still open, which is next, and that nobody has added a word. */
export function nextWords(locale: Locale, today: string, written: Pick<Written, 'days' | 'open'>, sourceOf: SourceOf = inDocument): string {
  const w = contractPageWords(locale).written;
  const open = openWords(locale, waitingOf(written));
  const next = byDay(written.days, today).coming[0];
  // One that is open may come before the next that is certain.
  const [withClause, bare] = open.length ? [w.open.next, w.open.nextBare] : [w.next, w.nextBare];
  const clause = next ? sourceOf(locale, next.places[0]!)?.label : null;
  const date = next ? slipDay({ locale, today }, next.on) : '';
  const then = next ? (clause ? interpolate(withClause, { date, clause }) : interpolate(bare, { date })) : written.days.length ? (open.length ? null : w.allPassed) : w.open.none;
  return [...open, then, w.copied].filter(Boolean).join(' ');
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

/** The dates that the contract leaves open, then the others in the order they come, and under them those that have passed. `says` is how one is said, where the reader may. */
export function WrittenDates({ written, today, sourceOf = inDocument, says = null }: { written: Written; today: string; sourceOf?: SourceOf; says?: SaysDate | null }) {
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
      <OpenDates open={waitingOf(written)} today={today} sourceOf={sourceOf} says={says} goesOn={written.days.length > 0} />
      <Days days={first} {...{ open: written.open, today, sourceOf, says }} />
      {last.length ? (
        <View style={{ marginTop: 28 }}>
          <Heading size="name">{w.passed}</Heading>
          <Days days={last} {...{ open: written.open, today, sourceOf, says }} />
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

/**
 * The dates that the contract leaves open, where its others don't stand: those that wait, and those said on this visit, which can still
 * be said differently. `except`: those that stand somewhere else on the page. `band`: they have a band and a name of their own.
 */
export function LeftOpen({ written, today, says, except = () => false, band = false }: { written: Written; today: string; says: SaysDate | null; except?: (date: OpenDate) => boolean; band?: boolean }) {
  const { locale } = useLook();
  const [seen, setSeen] = useState<readonly string[]>([]);
  const those = written.open.filter((d) => !except(d));
  const waiting = waitingOf({ open: those });
  const unseen = waiting.filter((d) => !seen.includes(d.written));
  if (unseen.length) setSeen([...seen, ...unseen.map((d) => d.written)]);
  const said = those.filter((d) => d.on && seen.includes(d.written));
  if (!waiting.length && !said.length) return null;
  const rows = (
    <>
      <OpenDates open={waiting} today={today} sourceOf={inDocument} says={says} goesOn={said.length > 0} />
      {said.length ? <Days days={written.days.filter((day) => said.some((d) => d.on === day.on))} {...{ open: said, today, sourceOf: inDocument, says }} /> : null}
    </>
  );
  if (!band) return rows;
  return (
    <Band ground="quiet">
      <Heading>{contractPageWords(locale).written.open.title}</Heading>
      {rows}
    </Band>
  );
}

function Days({ days, open, today, sourceOf, says }: { days: readonly WrittenDay[]; open: Written['open']; today: string; sourceOf: SourceOf; says: SaysDate | null }) {
  const { c, locale } = useLook();
  const w = contractPageWords(locale).written;
  const beside = useBeside();
  return (
    <View role="list" style={{ marginTop: 6 }}>
      {days.map((d, i) => {
        const [place, ...others] = d.places;
        // Each clause once: the same day may stand in it twice.
        const answered = says ? open.find((o) => o.on === d.on) : undefined;
        const also = [...new Map(others.flatMap((p) => sourceOf(locale, p) ?? []).map((s) => [s.label, s])).values()];
        return (
          <Lands key={d.on} at={`written:${d.on}`} role="listitem" style={[{ paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderColor: c.hair }, beside ? { flexDirection: 'row', columnGap: 28 } : { gap: 4 }]}>
            <Words weight="600" figures piece style={beside ? { width: DATE_WIDTH } : null}>
              {slipDay({ locale, today }, d.on)}
            </Words>
            <View style={beside ? { flex: 1, minWidth: 0, gap: 2 } : { gap: 2 }}>
              {says && answered ? (
                <SaidDate key={`${answered.written} ${answered.on}`} place={place!} of={answered} {...{ today, sourceOf, says }} />
              ) : (
                <InItsWords place={place!} sourceOf={sourceOf} />
              )}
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
