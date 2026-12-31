import { CONFIDENCE_LEVELS, type Confidence } from '@almodeer/domain';
import { dueDayText, formatPercent, interpolate } from '@almodeer/i18n';
import { View } from 'react-native';
import { Brought } from '../../drafts/Brought';
import { Answers, Field, Go, NotSaved, Panel, Stepper, useLook, Words } from '../../kit';
import { useCorrection } from '../../registers/useCorrection';
import { sharesAround } from './shares';

/** The levels that say something is wrong: what would help is asked beside them. */
export const LOW: readonly Confidence[] = ['at_risk', 'will_miss'];

export interface HowSure {
  confidence: Confidence;
  /** Null while it stays as it was. */
  percent: number | null;
  note: string | null;
}

interface SayHowProps {
  /** What is asked about; null while the panel is closed. */
  about: { id: string; name: string; due: string | null; otherDue: string | null; percent: number; confidence: Confidence | null; note: string | null } | null;
  /** Who reads what would help. */
  managerName: string | null;
  saving: boolean;
  error: unknown;
  /** `sent` is called once the server has it. */
  onSay: (said: HowSure, sent: () => void) => void;
  onClose: () => void;
}

/** How sure the owner is that it lands on its date, how much is done, and what would help where it is at risk. Nothing is said until it is saved. */
export function SayHow({ about, ...rest }: SayHowProps) {
  return about ? <Open key={about.id} about={about} {...rest} /> : null;
}

function Open({ about, managerName, saving, error, onSay, onClose }: SayHowProps & { about: NonNullable<SayHowProps['about']> }) {
  const { locale, m } = useLook();
  const w = m.commitments;
  const own = useCorrection('checkIn', about.id, 0, { level: about.confidence, percent: about.percent, help: about.note ?? '' });
  const { level, percent, help } = own.draft;
  const low = level !== null && LOW.includes(level);
  const said = (value: number) => formatPercent(locale, value / 100);
  const steps = sharesAround(about.percent, percent);
  const save = () => level && onSay({ confidence: level, percent: percent === about.percent ? null : percent, note: low ? help.trim() || null : null }, own.done);
  return (
    <Panel
      open
      onClose={onClose}
      title={about.due ? interpolate(w.howSure, { date: dueDayText(locale, about.due, about.otherDue, 'short') }) : about.name}
      about={about.name}
      foot={
        <>
          <Go wide onPress={save} waiting={saving} notYet={level ? null : w.setThenTap}>
            {level ? interpolate(w.saveAs, { level: m.confidence[level] }) : m.common.done}
          </Go>
          {error ? <NotSaved error={error} /> : null}
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <Brought of={own} sends />
        <Words weight="600" record="whole">
          {about.name}
        </Words>
        <Answers label={about.name} answers={CONFIDENCE_LEVELS.map((id) => ({ id, words: m.confidence[id] }))} chosen={level} onAnswer={(next) => own.set({ level: next })} />
        <Stepper label={w.doneSoFar} value={steps.indexOf(percent)} from={0} to={steps.length - 1} sayOf={(i) => said(steps[i]!)} onChange={(i) => own.set({ percent: steps[i]! })} />
        {low ? <Field label={w.whatHelps} value={help} onChange={(next) => own.set({ help: next })} kind="lines" help={managerName ? interpolate(w.whatHelpsFor, { name: managerName }) : w.whatHelpsForManager} /> : null}
      </View>
    </Panel>
  );
}
