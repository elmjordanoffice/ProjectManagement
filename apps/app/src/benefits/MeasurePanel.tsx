import type { ReactNode } from 'react';
import { View } from 'react-native';
import { BENEFIT_LIMITS, type MeasureChange } from '@almodeer/domain';
import { benefitName, benefitPageWords, formatDate, formatNumber, interpolate, isolateName } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { Answers, Field, Go, Panel, useLook, Words } from '../kit';
import { DayField } from '../kit/parts/DayField';
import { PickField } from '../kit/parts/PickField';
import { useSaving } from '../lib/useSaving';
import { useWrittenOver } from '../registers/Stands';
import type { BenefitSeen } from './contract';
import { DECIMALS, measureChange, measureForm, measureLacks, ON_A_DAY, type MeasureForm } from './measuring';
import { NotDone } from './NotDone';

const WAYS = ['down', 'up'] as const;
const EVERY = ['month', 'quarter', 'recorded'] as const;

interface MeasurePanelProps {
  seen: Pick<BenefitSeen, 'benefit' | 'milestones'>;
  /** Over this version of the benefit. */
  onSave: (change: MeasureChange, version: number) => Promise<void>;
  onClose: () => void;
}

/** How a benefit is measured: what its figures count and where they come from, which way is better, its target, and from when and how often. */
export function MeasurePanel({ seen: { benefit, milestones }, onSave, onClose }: MeasurePanelProps) {
  const { locale } = useLook();
  const words = benefitPageWords(locale).measure;
  const w = words.form;
  const { words: written } = benefit;
  // The contract's own go-live is the one milestone that has a day in it.
  const live = milestones.find(({ deadline }) => deadline !== null)?.id ?? null;
  const startsWith = (id: string) => (id === live ? w.onLive : interpolate(w.on, { milestone: isolateName(locale, milestones.find((one) => one.id === id)?.name ?? '') }));
  const now = measureForm(locale, benefit, live);
  const form = useWrittenOver<MeasureForm>('benefit', `${benefit.id} measure`, benefit.version, now, {
    unit: { label: w.unit, said: now.unit || null },
    every: { label: w.every, said: now.every ? words.often[now.every] : null },
    starts: { label: w.starts, said: now.starts === ON_A_DAY ? w.onDay : startsWith(now.starts) },
    day: { label: w.day, said: now.day ? formatDate(locale, now.day) : null },
    better: { label: w.better, said: now.better ? words.ways[now.better] : null },
    target: { label: w.target, said: now.target || null },
    decimals: { label: w.decimals, said: formatNumber(locale, Number(now.decimals)) },
    valuesFrom: { label: w.from, said: now.valuesFrom || null },
  });
  const { draft, set } = form;
  const { busy, error, save } = useSaving();
  const lacks = measureLacks(draft);
  const badTarget = lacks === 'target';
  const keep = async () => {
    try {
      await onSave(measureChange(benefit.measure, draft), form.version);
      form.done();
    } catch (refused) {
      form.failed(refused);
      throw refused;
    }
  };
  const asked = (label: string, answers: ReactNode, under: ReactNode) => (
    <View>
      <Words as="note" weight="600" hidden style={{ marginBottom: 8 }}>
        {label}
      </Words>
      {answers}
      {under}
    </View>
  );
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      about={benefitName(benefit.title)}
      foot={
        <>
          {error ? <NotDone error={error} why={form.why} /> : null}
          <Go wide waiting={busy} notYet={badTarget ? w.badTarget : lacks ? w.badDay : null} onPress={() => save(keep)}>
            {w.save}
          </Go>
        </>
      }
    >
      <View style={{ gap: 22 }}>
        <View style={{ gap: 4 }}>
          <Words weight="600" record="whole">
            {benefitName(benefit.title)}
          </Words>
          {written.measure ? (
            <Words as="note" tone="mute" record="whole">
              {benefitName(written.measure)}
            </Words>
          ) : null}
        </View>
        <Brought of={form} changed={form.clashes.length > 0} />
        <View>
          <Field label={w.unit} value={draft.unit} onChange={(typed) => set({ unit: typed.slice(0, BENEFIT_LIMITS.unit) })} help={form.help('unit') ?? w.unitHelp} />
          {form.under('unit', true)}
        </View>
        {asked(w.every, <Answers label={w.every} answers={EVERY.map((id) => ({ id, words: words.often[id] }))} chosen={draft.every ?? null} onAnswer={(every) => set({ every })} />, form.under('every'))}
        <View>
          <PickField label={w.starts} chosen={draft.starts} onChoose={(starts) => set({ starts })} groups={[milestones.map(({ id }) => ({ id, words: startsWith(id) })), [{ id: ON_A_DAY, words: w.onDay }]]} />
          {form.under('starts')}
        </View>
        {draft.starts === ON_A_DAY ? (
          <View>
            <DayField label={w.day} value={draft.day} onChange={(day) => set({ day })} />
            {form.under('day')}
          </View>
        ) : null}
        {asked(w.better, <Answers label={w.better} answers={WAYS.map((id) => ({ id, words: words.ways[id] }))} chosen={draft.better ?? null} onAnswer={(better) => set({ better })} />, form.under('better'))}
        <View>
          <Field
            label={w.target}
            kind="number"
            value={draft.target}
            onChange={(target) => set({ target })}
            help={form.help('target') ?? (written.target ? interpolate(w.targetWritten, { words: isolateName(locale, benefitName(written.target)) }) : undefined)}
            error={badTarget ? w.badTarget : null}
          />
          {form.under('target', true)}
        </View>
        {asked(w.decimals, <Answers label={w.decimals} answers={DECIMALS.map((id) => ({ id, words: formatNumber(locale, Number(id)) }))} chosen={draft.decimals} onAnswer={(decimals) => set({ decimals })} />, form.under('decimals'))}
        <View>
          <Field label={w.from} value={draft.valuesFrom} onChange={(typed) => set({ valuesFrom: typed.slice(0, BENEFIT_LIMITS.valuesFrom) })} help={form.help('valuesFrom') ?? w.fromHelp} />
          {form.under('valuesFrom', true)}
        </View>
      </View>
    </Panel>
  );
}
