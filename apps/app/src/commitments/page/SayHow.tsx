import { CONFIDENCE_LEVELS, type Confidence } from '@almodeer/domain';
import { dueDayText, formatPercent, interpolate } from '@almodeer/i18n';
import { useState } from 'react';
import { View } from 'react-native';
import { Answers, Field, Go, NotSaved, Panel, Stepper, useLook, Words } from '../../kit';
import { useDraft } from '../../task/drafts';
import { sharesAround } from './shares';

/** Where what would help is kept until it is sent. */
export const helpNote = (id: string) => `${id} helps`;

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
  onSay: (said: HowSure) => void;
  onClose: () => void;
}

/** How sure the owner is that it lands on its date, how much is done, and what would help where it is at risk. Nothing is kept until it is saved. */
export function SayHow({ about, ...rest }: SayHowProps) {
  return about ? <Open key={about.id} about={about} {...rest} /> : null;
}

function Open({ about, managerName, saving, error, onSay, onClose }: SayHowProps & { about: NonNullable<SayHowProps['about']> }) {
  const { locale, m } = useLook();
  const w = m.commitments;
  const [level, setLevel] = useState(about.confidence);
  const [percent, setPercent] = useState(about.percent);
  const [draft, setDraft] = useDraft(helpNote(about.id));
  const [help, setHelp] = useState(draft || (about.note ?? ''));
  const type = (words: string) => {
    setHelp(words);
    setDraft(words);
  };
  const low = level !== null && LOW.includes(level);
  const said = (value: number) => formatPercent(locale, value / 100);
  const steps = sharesAround(about.percent);
  const save = () => level && onSay({ confidence: level, percent: percent === about.percent ? null : percent, note: low ? help.trim() || null : null });
  return (
    <Panel
      open
      onClose={onClose}
      title={about.due ? interpolate(w.howSure, { date: dueDayText(locale, about.due, about.otherDue, 'short') }) : about.name}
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
        <Words weight="600" record="whole">
          {about.name}
        </Words>
        <Answers label={about.name} answers={CONFIDENCE_LEVELS.map((id) => ({ id, words: m.confidence[id] }))} chosen={level} onAnswer={setLevel} />
        <Stepper label={w.doneSoFar} value={steps.indexOf(percent)} from={0} to={steps.length - 1} sayOf={(i) => said(steps[i]!)} onChange={(i) => setPercent(steps[i]!)} />
        {low ? <Field label={w.whatHelps} value={help} onChange={type} kind="lines" help={managerName ? interpolate(w.whatHelpsFor, { name: managerName }) : w.whatHelpsForManager} /> : null}
      </View>
    </Panel>
  );
}
