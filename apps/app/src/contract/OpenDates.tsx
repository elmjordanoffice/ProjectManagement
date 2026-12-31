/**
 * The dates that a contract leaves open (docs/delivery-and-agile.md section 4.2): "05/06/2027", which is 5 June or 6 May, "the end of
 * June 2027", which names no day, and what looks like a date and isn't one that can be read. Each stands as the contract writes it, in
 * its sentence, and whoever knows the contract says which day it is, in its place. Until the server has kept that, it is no day.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AppRouterInputs } from '@almodeer/server/router';
import { contractPageWords, formatDate, interpolate, isolate, pluralise, slipDay } from '@almodeer/i18n';
import { Act, Acts, DayField, Lands, NotSaved, Second, useLanding, useLook, useTell, Words } from '../kit';
import { parseDay } from '../lib/dates';
import { errorCode, useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { DATE_WIDTH, InItsWords, useBeside, type SourceOf } from './InItsWords';
import { useRefreshContract } from './useContract';
import type { OpenDate, Written, WrittenPlace } from './written';

/** In the contract's own digits. */
const asItStands = ({ places: [place] }: OpenDate): string => isolate(place!.sentence.slice(...place!.day));

export type DateAnswer = AppRouterInputs['newProject']['sayDate'];

/** Says what an open date is, and how that stands: which one waits for the server, and why one wasn't kept. */
export interface SaysDate {
  /** `at`: where the keyboard goes once it is said. Without it, to its day among the contract's own dates. */
  say: (date: OpenDate, on: string, at?: string) => void;
  busy: { written: string; on: string } | null;
  failed: { written: string; error: unknown } | null;
}

/** One answer settles every day in figures; what isn't read is said by how it is written. */
export const answerOf = ({ written, either }: OpenDate, on: string): DateAnswer => (either ? { order: on === either[0] ? 'day_first' : 'month_first' } : { written, on });
/** What was said of it before, as the server knows it. */
const wasOf = ({ either, on }: OpenDate): string | null => (on && either ? (on === either[0] ? 'day_first' : 'month_first') : on);

/** `asked`: the date that was said last, and its day. */
export const saysOf = (say: SaysDate['say'], asked: SaysDate['busy'], waiting: boolean, error: unknown): SaysDate => ({
  say,
  busy: waiting ? asked : null,
  failed: error && asked ? { written: asked.written, error } : null,
});

/** Once the server has kept an answer, the keyboard goes to `at`, where its day stands then. One that settled or turned others with it says how many. */
export function useAnswered(): (was: Pick<Written, 'open'> | null | undefined, now: Pick<Written, 'open'>, at: string) => void {
  const { locale } = useLook();
  const land = useLanding();
  const tell = useTell();
  const w = contractPageWords(locale).written.open;
  return (was, now, at) => {
    land(at);
    const before = new Map(was?.open.map((d) => [d.written, d.on]));
    const moved = now.open.filter((d) => d.either && d.on && d.on !== before.get(d.written));
    if (moved.length > 1) tell(pluralise(locale, moved.some((d) => before.get(d.written)) ? w.turned : w.settled, moved.length));
  };
}

/** Where a day stands among the contract's own dates. */
export const inItsList = (on: string) => `written:${on}`;

/** For a contract that is in its project. */
export function useSaysDate(): SaysDate {
  const trpc = useTRPC();
  const qc = useQueryClient();
  const { project } = useSession();
  const refresh = useRefreshContract();
  const answered = useAnswered();
  const [asked, setAsked] = useState<SaysDate['busy']>(null);
  const say = useMutation(trpc.reading.sayDate.mutationOptions({ onSettled: () => refresh() }));
  return saysOf(
    (date, on, at = inItsList(on)) => {
      const projectId = project!.id;
      const key = trpc.reading.written.queryKey({ projectId });
      const was = qc.getQueryData(key);
      setAsked({ written: date.written, on });
      say.mutate(
        { projectId, answer: answerOf(date, on), was: wasOf(date) },
        {
          onSuccess: (written) => {
            qc.setQueryData(key, written);
            answered(was, written, at);
          },
        },
      );
    },
    asked,
    say.isPending,
    say.error,
  );
}

/** Why it wasn't kept, where it was said. */
export function Failed({ of, says }: { of: OpenDate; says: SaysDate }) {
  const { locale } = useLook();
  if (says.failed?.written !== of.written) return null;
  return errorCode(says.failed.error) === 'changedElsewhere' ? (
    <Words as="note" weight="500">
      {contractPageWords(locale).written.open.changed}
    </Words>
  ) : (
    <NotSaved error={says.failed.error} />
  );
}

/** Where the button stands beside the field, under its label. */
const UNDER_LABEL = 32;

/** The day that somebody gives to what isn't read: typed, and kept with a press that is there once it is one. */
function TakesDay({ of, says, children }: { of: OpenDate; says: SaysDate; children?: ReactNode }) {
  const { locale, scale } = useLook();
  const w = contractPageWords(locale).written.open;
  const [typed, setTyped] = useState(of.on ? formatDate(locale, of.on, 'long') : '');
  const day = parseDay(typed);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 }}>
      <View style={{ width: 240 * Math.min(scale, 1.4), maxWidth: '100%' }}>
        <DayField label={w.day} example="short" value={typed} onChange={setTyped} />
      </View>
      <View style={{ marginTop: scale < 1.5 ? UNDER_LABEL * scale : 0 }}>
        <Acts>
          {day ? (
            <Second small waiting={says.busy?.written === of.written} onPress={() => says.say(of, day)}>
              {w.take}
            </Second>
          ) : null}
          {children}
        </Acts>
      </View>
    </View>
  );
}

/** The two days that one in figures can be: a press on either says it. */
export function TwoDays({ of, today, says }: { of: OpenDate; today: string; says: SaysDate }) {
  const { locale } = useLook();
  const written = asItStands(of);
  return (
    <>
      <View role="group" aria-label={interpolate(contractPageWords(locale).written.open.which, { written })} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {of.either!.map((on) => (
          <Second key={on} small waiting={says.busy?.written === of.written && says.busy.on === on} said={`${written}: ${formatDate(locale, on, 'long')}`} onPress={() => says.say(of, on)}>
            {slipDay({ locale, today }, on)}
          </Second>
        ))}
      </View>
      <Failed of={of} says={says} />
    </>
  );
}

/** The other day of one that somebody has said, as a quiet way after its clause. */
export function useOtherDay(of: OpenDate | null, today: string, says: SaysDate | null) {
  const { locale } = useLook();
  const other = of?.on ? of.either?.find((on) => on !== of.on) : null;
  return of && other && says ? { words: interpolate(contractPageWords(locale).written.open.instead, { date: slipDay({ locale, today }, other) }), waiting: says.busy?.written === of.written, onPress: () => says.say(of, other) } : null;
}

/** Each as the contract writes it, with its answers in its place. `goesOn`: the other dates come right under them. */
export function OpenDates({ open, today, sourceOf, says, goesOn }: { open: readonly OpenDate[]; today: string; sourceOf: SourceOf; says: SaysDate | null; goesOn: boolean }) {
  const { c, locale } = useLook();
  const w = contractPageWords(locale).written.open;
  const beside = useBeside();
  if (!open.length) return null;
  return (
    <View role="list" style={{ marginTop: 6 }}>
      {open.map((d, i) => {
        const written = asItStands(d);
        return (
          <Lands key={d.written} at={`open:${d.written}`} role="listitem" style={[{ paddingVertical: 14, borderBottomWidth: goesOn || i < open.length - 1 ? 1 : 0, borderColor: c.hair }, beside ? { flexDirection: 'row', columnGap: 28 } : { gap: 8 }]}>
            <View style={beside ? { width: DATE_WIDTH } : null}>
              <Words weight="600" figures>
                {written}
              </Words>
              <Words as="note" tone="mute">
                {w.because[d.because]}
              </Words>
            </View>
            <View style={beside ? { flex: 1, minWidth: 0, gap: 12 } : { gap: 12 }}>
              <InItsWords place={d.places[0]!} sourceOf={sourceOf} />
              {!says ? null : d.either ? (
                <TwoDays of={d} today={today} says={says} />
              ) : (
                <>
                  <TakesDay of={d} says={says} />
                  <Failed of={d} says={says} />
                </>
              )}
            </View>
          </Lands>
        );
      })}
    </View>
  );
}

/** A day that somebody has said, in its words as every other, and after its clause the way to say it differently. */
export function SaidDate({ place, of, today, sourceOf, says }: { place: WrittenPlace; of: OpenDate; today: string; sourceOf: SourceOf; says: SaysDate }) {
  const { locale } = useLook();
  const w = contractPageWords(locale).written.open;
  const [changing, setChanging] = useState(false);
  const way = useOtherDay(of, today, says) ?? { words: w.change, said: `${w.change}: ${asItStands(of)}`, onPress: () => setChanging(true) };
  return (
    <>
      <InItsWords place={place} sourceOf={sourceOf} way={changing ? null : way} />
      {changing ? (
        <View style={{ marginTop: 10 }}>
          <TakesDay of={of} says={{ ...says, say: (date, on) => (on === of.on ? setChanging(false) : says.say(date, on)) }}>
            <Act small onPress={() => setChanging(false)}>
              {w.leave}
            </Act>
          </TakesDay>
        </View>
      ) : null}
      <Failed of={of} says={says} />
    </>
  );
}
