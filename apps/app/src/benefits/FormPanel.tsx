import { useState } from 'react';
import { View } from 'react-native';
import { ENTRY_LIMITS, SHARINGS, type Sharing } from '@almodeer/domain';
import { benefitPageWords, formatDate } from '@almodeer/i18n';
import { Answers, Field, Go, Panel, useLook, Words } from '../kit';
import { DayField } from '../kit/parts/DayField';
import { PickField } from '../kit/parts/PickField';
import { parseDay } from '../lib/dates';
import { useSaving } from '../lib/useSaving';
import type { Entry } from '../registers/data';
import type { Answerer, BenefitInput } from './contract';
import { NotDone } from './NotDone';

const NOBODY = 'nobody';

export interface FormPanelProps {
  /** The benefit whose words change; a new one where there is none. */
  entry: Entry | null;
  answerers: readonly Answerer[];
  onSave: (input: BenefitInput) => Promise<void>;
  onClose: () => void;
}

const wordsIn = (entry: Entry | null, key: string): string => {
  const value = (entry?.fields as Record<string, unknown> | undefined)?.[key];
  return typeof value === 'string' ? value : '';
};
const orNull = (words: string) => words.trim() || null;

/** A benefit in a person's words: what gets better, by how much and by when, and who answers for it. How it is measured is set on its own page. */
export function FormPanel({ entry, answerers, onSave, onClose }: FormPanelProps) {
  const { locale } = useLook();
  const w = benefitPageWords(locale).form;
  const [title, setTitle] = useState(entry?.title ?? '');
  const [description, setDescription] = useState(entry?.description ?? '');
  const [measure, setMeasure] = useState(wordsIn(entry, 'measure'));
  const [starting, setStarting] = useState(wordsIn(entry, 'startingValue'));
  const [target, setTarget] = useState(wordsIn(entry, 'target'));
  const dated = wordsIn(entry, 'targetDate');
  const [by, setBy] = useState(dated ? formatDate(locale, dated) : '');
  const [touched, setTouched] = useState(false);
  const [owner, setOwner] = useState(entry?.owner?.id ?? NOBODY);
  const [sharing, setSharing] = useState<Sharing>(entry?.sharing ?? 'internal');
  const { busy, error, save } = useSaving();
  // A day that was there stays as it is until somebody types another.
  const day = touched ? (by.trim() ? parseDay(by) : null) : dated || null;
  const badDay = touched && by.trim() !== '' && !day;
  // Whoever answers for it now can stay, though they left the team that is offered.
  const offered = entry?.owner && !answerers.some(({ id }) => id === entry.owner!.id) ? [{ id: entry.owner.id, name: entry.owner.name, party: '' }, ...answerers] : answerers;
  const parties = [...new Set(offered.map(({ party }) => party))];
  const field = (label: string, value: string, set: (value: string) => void, most: number, more: { help?: string; lines?: boolean } = {}) => (
    <Field label={label} value={value} onChange={(words) => set(words.slice(0, most))} {...(more.help ? { help: more.help } : {})} {...(more.lines ? { kind: 'lines' as const } : {})} />
  );
  const input = (): BenefitInput => ({
    title: title.trim(),
    description: orNull(description),
    measure: orNull(measure),
    startingValue: orNull(starting),
    target: orNull(target),
    targetDate: day,
    ownerId: owner === NOBODY ? null : owner,
    sharing,
  });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={entry ? w.change : w.add}
      foot={
        <>
          {error ? <NotDone error={error} /> : null}
          <Go wide waiting={busy} notYet={!title.trim() ? w.missing : badDay ? w.badDay : null} onPress={() => save(() => onSave(input()))}>
            {entry ? w.keep : w.save}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        {field(w.title, title, setTitle, ENTRY_LIMITS.title, { help: w.titleHelp, lines: true })}
        {field(w.measure, measure, setMeasure, ENTRY_LIMITS.text, { lines: true })}
        {field(w.starting, starting, setStarting, ENTRY_LIMITS.label)}
        {field(w.target, target, setTarget, ENTRY_LIMITS.label, { help: w.targetHelp })}
        <DayField label={w.by} value={by} onChange={(words) => (setTouched(true), setBy(words))} error={badDay ? w.badDay : null} />
        <PickField
          label={w.owner}
          chosen={owner}
          onChoose={setOwner}
          groups={[[{ id: NOBODY, words: w.nobody }], ...parties.map((party) => offered.filter((one) => one.party === party).map(({ id, name }) => ({ id, words: name, record: true })))]}
        />
        {field(w.description, description, setDescription, ENTRY_LIMITS.description, { lines: true })}
        <View>
          <Words as="note" weight="600" hidden style={{ marginBottom: 8 }}>
            {w.sharing}
          </Words>
          <Answers label={w.sharing} answers={SHARINGS.map((id) => ({ id, words: id === 'internal' ? w.inside : w.outside }))} chosen={sharing} onAnswer={setSharing} />
        </View>
      </View>
    </Panel>
  );
}
