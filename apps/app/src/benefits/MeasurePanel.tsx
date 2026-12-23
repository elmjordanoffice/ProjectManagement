import { useState } from 'react';
import { View } from 'react-native';
import { BENEFIT_LIMITS, MEASURE_FIELDS, type BenefitMeasure, type MeasureChange } from '@almodeer/domain';
import { benefitName, benefitPageWords, benefitPlain, formatDate, formatNumber, interpolate, isolateName } from '@almodeer/i18n';
import { Answers, Field, Go, Panel, useLook, Words } from '../kit';
import { DayField } from '../kit/parts/DayField';
import { PickField } from '../kit/parts/PickField';
import { parseDay } from '../lib/dates';
import { useSaving } from '../lib/useSaving';
import type { BenefitSeen } from './contract';
import { NotDone } from './NotDone';
import { typedNumber } from './recording';

const ON_A_DAY = 'day';
const WAYS = ['down', 'up'] as const;
const DECIMALS = ['0', '1', '2'] as const;
const EVERY = ['month', 'quarter', 'recorded'] as const;

interface MeasurePanelProps {
  seen: Pick<BenefitSeen, 'benefit' | 'milestones'>;
  onSave: (change: MeasureChange) => Promise<void>;
  onClose: () => void;
}

/** What the server is asked to change: only what somebody changed, so that every other field keeps who set it and when. */
function changed(now: BenefitMeasure, next: { [K in keyof BenefitMeasure]-?: BenefitMeasure[K] | null }): MeasureChange {
  return Object.fromEntries(MEASURE_FIELDS.filter((key) => JSON.stringify(next[key]) !== JSON.stringify(now[key] ?? null)).map((key) => [key, next[key]]));
}

/** How a benefit is measured: what its figures count and where they come from, which way is better, its target, and from when and how often. */
export function MeasurePanel({ seen: { benefit, milestones }, onSave, onClose }: MeasurePanelProps) {
  const { locale } = useLook();
  const words = benefitPageWords(locale).measure;
  const w = words.form;
  const { measure: now, words: written, start } = benefit;
  // The contract's own go-live is the one milestone that has a day in it.
  const live = milestones.find(({ deadline }) => deadline !== null)?.id ?? null;
  const from = now.measureFrom;
  const undated = start !== null && 'undated' in start && !!start.undated;
  const [unit, setUnit] = useState(now.unit ?? '');
  const [better, setBetter] = useState(now.better ?? null);
  const [decimals, setDecimals] = useState<(typeof DECIMALS)[number]>(String(now.decimals ?? 0) as (typeof DECIMALS)[number]);
  const [target, setTarget] = useState(now.targetValue === undefined ? '' : benefitPlain(locale, now.targetValue, now));
  const [starts, setStarts] = useState<string>(undated ? ON_A_DAY : from && 'date' in from ? ON_A_DAY : ((from && 'milestone' in from ? from.milestone : live) ?? ON_A_DAY));
  const [day, setDay] = useState(from && 'date' in from ? formatDate(locale, from.date) : '');
  const [every, setEvery] = useState(now.every ?? null);
  const [valuesFrom, setValuesFrom] = useState(now.valuesFrom ?? '');
  const { busy, error, save } = useSaving();
  const figure = target.trim() ? typedNumber(target) : null;
  const on = starts === ON_A_DAY ? parseDay(day) : null;
  const badTarget = target.trim() !== '' && figure === null;
  const missing = badTarget ? w.badTarget : starts === ON_A_DAY && !on ? w.badDay : null;
  const next = () => ({
    unit: unit.trim() || null,
    better,
    decimals: Number(decimals) as 0 | 1 | 2,
    targetValue: figure === null ? null : Number(figure),
    measureFrom: starts === ON_A_DAY ? { date: on! } : { milestone: starts },
    every,
    valuesFrom: valuesFrom.trim() || null,
  });
  const asked = (label: string, answers: React.ReactNode) => (
    <View>
      <Words as="note" weight="600" hidden style={{ marginBottom: 8 }}>
        {label}
      </Words>
      {answers}
    </View>
  );
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      foot={
        <>
          {error ? <NotDone error={error} /> : null}
          <Go wide waiting={busy} notYet={missing} onPress={() => save(() => onSave(changed(now, next())))}>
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
        <Field label={w.unit} value={unit} onChange={(typed) => setUnit(typed.slice(0, BENEFIT_LIMITS.unit))} help={w.unitHelp} />
        {asked(w.every, <Answers label={w.every} answers={EVERY.map((id) => ({ id, words: words.often[id] }))} chosen={every} onAnswer={setEvery} />)}
        <PickField
          label={w.starts}
          chosen={starts}
          onChoose={setStarts}
          groups={[
            milestones.map(({ id, name }) => ({ id, words: id === live ? w.onLive : interpolate(w.on, { milestone: isolateName(locale, name) }) })),
            [{ id: ON_A_DAY, words: w.onDay }],
          ]}
        />
        {starts === ON_A_DAY ? <DayField label={w.day} value={day} onChange={setDay} /> : null}
        {asked(w.better, <Answers label={w.better} answers={WAYS.map((id) => ({ id, words: words.ways[id] }))} chosen={better} onAnswer={setBetter} />)}
        <Field label={w.target} kind="number" value={target} onChange={setTarget} help={written.target ? interpolate(w.targetWritten, { words: isolateName(locale, benefitName(written.target)) }) : undefined} error={badTarget ? w.badTarget : null} />
        {asked(w.decimals, <Answers label={w.decimals} answers={DECIMALS.map((id) => ({ id, words: formatNumber(locale, Number(id)) }))} chosen={decimals} onAnswer={setDecimals} />)}
        <Field label={w.from} value={valuesFrom} onChange={(typed) => setValuesFrom(typed.slice(0, BENEFIT_LIMITS.valuesFrom))} help={w.fromHelp} />
      </View>
    </Panel>
  );
}
