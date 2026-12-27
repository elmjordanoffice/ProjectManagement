import { View } from 'react-native';
import { BENEFIT_LIMITS } from '@almodeer/domain';
import { benefitAmount, benefitName, benefitPageWords, benefitWhen, formatDate, interpolate, type SlipReader } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Answers, Field, Go, Panel, useLook, Words } from '../kit';
import { DayField } from '../kit/parts/DayField';
import { PickField } from '../kit/parts/PickField';
import { parseDay } from '../lib/dates';
import { useSaving } from '../lib/useSaving';
import type { ValueInput } from './contract';
import type { BenefitItem } from './data';
import { NotDone } from './NotDone';
import { heldFor, kindsOffered, periodFirst, periodsOffered, typedNumber, type Kind } from './recording';

/** What a value is being recorded for: a new one, one that is there and wrong, or the one from before measuring started. */
export interface Recording {
  correcting: boolean;
  kind?: Kind;
  for?: string;
}

interface RecordPanelProps {
  benefit: BenefitItem;
  today: string;
  of: Recording;
  onSave: (input: ValueInput) => Promise<void>;
  onClose: () => void;
  /** Told once it is recorded, in the page's words. */
  onDone: (words: string) => void;
}

/** One value of one benefit: which period it is for, the figure, and where it came from. A value that is there already is corrected, with a reason. */
export function RecordPanel({ benefit, today, of, onSave, onClose, onDone }: RecordPanelProps) {
  const { locale } = useLook();
  const w = benefitPageWords(locale).record;
  const { measure } = benefit;
  const at: SlipReader = { locale, today };
  const kinds = kindsOffered(benefit, today, of.correcting);
  const first: Kind = of.kind && kinds.includes(of.kind) ? of.kind : (kinds[0] ?? 'value');
  const starts = { kind: first, chosen: of.for ?? periodFirst(benefit, first, today, of.correcting), typedDay: '', value: '', from: '', note: '', why: '' };
  const { set, ...form } = useForm('benefitValue', [benefit.id, of.correcting ? 'correct' : 'record', of.kind, of.for].filter(Boolean).join(' '), starts, {
    // The kind and the period alone are chosen again as they were; one that can no longer be recorded isn't.
    holds: ({ kind: _, chosen: __, ...typed }) => Object.values(typed).some((words) => words.trim() !== ''),
    brings: (was) => (kinds.includes(was.kind) && (was.chosen === null || periodsOffered(benefit, was.kind, today, of.correcting).includes(was.chosen)) ? was : { ...was, kind: starts.kind, chosen: starts.chosen }),
  });
  const { kind, chosen, typedDay, value, from, note, why } = form.written;
  const { busy, error, save } = useSaving();
  // A value someone records when they choose is for a day; the others are for a month or a quarter that has ended.
  const every = measure.every ?? 'recorded';
  const byDay = every === 'recorded' && !(of.correcting && kind === 'value');
  const offered = periodsOffered(benefit, kind, today, of.correcting);
  const day = byDay ? (typedDay.trim() ? parseDay(typedDay) : of.correcting ? chosen : null) : chosen;
  const held = kind === 'starting' ? benefit.baseline : day ? heldFor(benefit, kind, day) : null;
  const figure = typedNumber(value);
  const decimals = measure.decimals;
  const tooFine = figure !== null && decimals !== undefined && (figure.split('.')[1]?.length ?? 0) > decimals;
  const named = (on: string) => (every === 'recorded' ? formatDate(locale, on) : benefitWhen(at, every, on));
  const missing = !day ? (byDay ? w.missing.day : w.missing.period) : figure === null || tooFine ? w.missing.value : held && !why.trim() ? w.missing.why : null;
  const changeKind = (next: Kind) => set({ kind: next, chosen: periodFirst(benefit, next, today, of.correcting), typedDay: '' });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={of.correcting ? w.titleCorrect : w.title}
      about={benefitName(benefit.title)}
      foot={
        <>
          {error ? <NotDone error={error} /> : null}
          <Go
            wide
            waiting={busy}
            notYet={missing}
            onPress={() =>
              save(async () => {
                await onSave({ kind, for: day!, value: figure!, from: from.trim() || null, note: note.trim() || null, why: held ? why.trim() : null });
                form.letGo();
                onDone(interpolate(held ? w.corrected : w.recorded, { period: named(day!) }));
              })
            }
          >
            {held ? w.saveCorrection : w.save}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <Brought of={form} />
        <View style={{ gap: 4 }}>
          <Words weight="600" record="whole">
            {benefitName(benefit.title)}
          </Words>
          {benefit.words.measure ? (
            <Words as="note" tone="mute" record="whole">
              {benefitName(benefit.words.measure)}
            </Words>
          ) : null}
        </View>
        {kinds.length > 1 ? (
          <View>
            <Words as="note" weight="600" hidden style={{ marginBottom: 8 }}>
              {w.which}
            </Words>
            <Answers label={w.which} answers={kinds.map((id) => ({ id, words: id === 'value' ? w.since : w.before }))} chosen={kind} onAnswer={changeKind} />
          </View>
        ) : kind === 'starting' ? (
          <Words tone="mute">{w.before}</Words>
        ) : null}
        {byDay ? (
          <DayField label={w.day} value={typedDay} onChange={(words) => set({ typedDay: words })} />
        ) : (
          <PickField label={every === 'quarter' ? w.quarter : every === 'month' ? w.month : w.day} chosen={chosen} onChoose={(id) => set({ chosen: id })} none={w.missing.period} groups={[offered.map((id) => ({ id, words: named(id) }))]} />
        )}
        <Field
          label={w.value}
          kind="number"
          value={value}
          onChange={(words) => set({ value: words })}
          end={measure.unit ? <Words as="note" tone="mute" record={1}>{measure.unit}</Words> : undefined}
          help={[held ? interpolate(w.now, { value: benefitAmount(locale, held.value, measure) }) : null, decimals === undefined ? null : w.keeps[decimals]].filter(Boolean).join(' ')}
          error={tooFine ? w.keeps[decimals!] : null}
        />
        {held ? <Field label={w.why} kind="lines" value={why} onChange={(words) => set({ why: words.slice(0, BENEFIT_LIMITS.reason) })} /> : null}
        <Field label={w.from} value={from} onChange={(words) => set({ from: words.slice(0, BENEFIT_LIMITS.fromWords) })} placeholder={measure.valuesFrom} />
        <Field label={w.note} kind="lines" value={note} onChange={(words) => set({ note: words.slice(0, BENEFIT_LIMITS.note) })} />
      </View>
    </Panel>
  );
}
