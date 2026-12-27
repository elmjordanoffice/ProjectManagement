import { calendarDaysBetween } from '@almodeer/domain';
import { formatPercent, interpolate, type CommitmentPageWords } from '@almodeer/i18n';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Brought } from '../../drafts/Brought';
import { DayRuler, Face, type DayRulerProps } from '../../drawings';
import { Field, Go, NotSaved, Panel, Stepper, useLook, Words, type Day, type Person } from '../../kit';
import { useCorrection } from '../../registers/useCorrection';
import { sharesAround } from './shares';

export interface Landing {
  on: Day;
  note: string | null;
  /** Null while it stays as it was, or isn't asked here. */
  percent: number | null;
}

export interface LandingAsked {
  id: string;
  name: string;
  who: Person | null;
  /** How it stands, in a line. */
  state: ReactNode;
  /** The first day its work can be finished; null where the reader isn't told it. */
  first: Day | null;
  /** What was said last. */
  expected: Day | null;
  /** How much is done, where that is said here too. */
  percent?: number;
}

interface SayWhenProps {
  w: CommitmentPageWords;
  /** What is asked about; null while the panel is closed. */
  about: LandingAsked | null;
  today: Day;
  /** The last day that can be given. */
  last: Day;
  calendar: DayRulerProps['calendar'];
  saving: boolean;
  error: unknown;
  /** `sent` is called once the server has it. */
  onSay: (said: Landing, sent: () => void) => void;
  onClose: () => void;
}

/** Says the day a late piece is expected to land. It opens on the first day its work can be finished; an earlier one can be given, and says that it is. */
export function SayWhen({ about, ...rest }: SayWhenProps) {
  return about ? <Open key={about.id} about={about} {...rest} /> : null;
}

function Open({ w, about, today, last, calendar, saving, error, onSay, onClose }: SayWhenProps & { about: LandingAsked }) {
  const { locale, m } = useLook();
  const first = about.first && about.first > today ? about.first : null;
  const said = useCorrection('landing', about.id, 0, { on: about.expected && about.expected >= today ? about.expected : first, note: '', percent: about.percent ?? 0 });
  const { on, note, percent } = said.draft;
  const off = on && first ? calendarDaysBetween(first, on) : null;
  const shares = sharesAround(about.percent ?? 0, percent);
  const save = () => on && onSay({ on, note: note.trim() || null, percent: about.percent === undefined || percent === about.percent ? null : percent }, said.done);
  return (
    <Panel
      open
      onClose={onClose}
      title={w.land.title}
      about={about.name}
      foot={
        <>
          <Go wide onPress={save} waiting={saving} notYet={on ? null : w.land.label}>
            {on ? interpolate(w.land.save, { date: w.longDay(on) }) : w.say}
          </Go>
          {error ? <NotSaved error={error} /> : null}
        </>
      }
    >
      <Brought of={said} sends />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <Face size="small" side={about.who?.side ?? 'none'} {...(about.who ? { initials: about.who.initials } : null)} />
        <View style={{ flexShrink: 1 }}>
          <Words weight="600" record="whole">
            {about.name}
          </Words>
          <Words as="note">{about.state}</Words>
        </View>
      </View>
      <DayRuler key={locale} today={today} value={on} onChange={(on) => said.set({ on })} label={w.land.label} last={last} calendar={calendar} notes={first ? [{ on: first, words: w.land.mark }] : []} />
      {off === null ? null : (
        <Words as="note" tone="mute" style={{ marginTop: 8 }}>
          {off < 0 ? w.land.before : off === 0 ? w.land.earliest : w.afterEarliest(off)}
        </Words>
      )}
      <View style={{ gap: 20, marginTop: 24 }}>
        {about.percent === undefined ? null : (
          <Stepper label={m.commitments.doneSoFar} value={shares.indexOf(percent)} from={0} to={shares.length - 1} sayOf={(i) => formatPercent(locale, shares[i]! / 100)} onChange={(i) => said.set({ percent: shares[i]! })} />
        )}
        <Field label={m.commitments.expectedNote} value={note} onChange={(note) => said.set({ note })} kind="lines" />
      </View>
    </Panel>
  );
}
