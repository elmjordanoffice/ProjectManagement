/**
 * The sheets of a benefit (docs/closure-and-portfolio.md sections 5.2, 5.3 and 5.5):
 * - "Record a value" «تسجيل قيمة», for the benefit's owner and the managers: the period it is for, picked
 *   from the periods that have ended and hold no value, the oldest first chosen (a month not ended is
 *   never offered, and the server refuses it), the number, where it came from and a note. A period that
 *   already holds a value is its own path, "Correct a value" «تصحيح قيمة», which offers those periods
 *   and asks for a reason: "Correct the value" «تصحيح القيمة». On a phone it rises from the foot.
 * - The verdict: "Mark as realised", "Mark as not realised", "Stop measuring" or "Measure again", with
 *   the latest value and the target shown beside it, and a reason where one is needed.
 * - "Set how it is measured", for the managers: each field typed, never drafted, with step 3b's words
 *   beside the numbers.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { addDays, dueSince, firstPeriodEnd, nextPeriodEnd, periodEnd, periodStart, valueToCorrect, type BenefitValue, type BenefitVerdictKey } from '@almodeer/domain';
import { formatDate, interpolate, pluralise, setApart } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { parseDay } from '../lib/dates';
import { useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, PageSkeleton, RadioGroup, Sheet, Text, TextField, useToast } from '../ui';
import { Notice } from '../plans/Bits';
import { useBenefit, useRefreshBenefits, valueErrorText, verdictErrorText, type BenefitItem, type BenefitPage } from './data';
import { periodOf, valueOf, valueWithUnit } from './words';

/** A typed number as the routes take it: digits with at most two decimals, Eastern Arabic digits and grouping read. */
export function typedNumber(text: string): string | null {
  const t = text
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[٬,\s]/g, '')
    .replace(/٫/g, '.');
  return /^-?\d{1,12}(\.\d{1,2})?$/.test(t) ? t : null;
}

/**
 * The periods a value can be for, newest first: for a value, each that has ended since measuring
 * started; for the starting value, the twelve that ended before it (before today, while it has not
 * started). A benefit measured "when recorded" takes a date instead.
 */
export function periodsFor(b: BenefitItem, kind: 'value' | 'starting', today: string): string[] {
  const every = b.measure.every;
  if (!every || every === 'recorded') return [];
  const back = (end: string) => periodEnd(every, addDays(periodStart(every, end), -1));
  if (kind === 'value') {
    if (!b.startedOn || !b.measureReady) return [];
    const out: string[] = [];
    for (let end = firstPeriodEnd(every, b.startedOn); end < today && out.length < 120; end = nextPeriodEnd(every, end)) out.push(end);
    return out.reverse();
  }
  const limit = b.startedOn && b.startedOn < today ? b.startedOn : today;
  let end = periodEnd(every, addDays(limit, -1));
  while (end >= limit) end = back(end);
  const out: string[] = [];
  for (let i = 0; i < 12; i++, end = back(end)) out.push(end);
  return out;
}

/** The values a benefit holds, as the rules of packages/domain read them: those since measuring started, and its starting value. */
function heldValues(b: BenefitItem): BenefitValue[] {
  const fact = (id: string, kind: 'value' | 'starting', v: { for: string; value: string }): BenefitValue => ({ id, kind, for: v.for, value: v.value, source: 'typed', importId: null, replacesId: null, withdrawn: false });
  return [...b.measured.map((v) => fact(v.id, 'value', v)), ...(b.baseline ? [fact('starting', 'starting', b.baseline)] : [])];
}

/** The periods that have ended since measuring started and hold no value, newest first. */
function freePeriods(b: BenefitItem, today: string): string[] {
  const held = heldValues(b);
  return periodsFor(b, 'value', today).filter((o) => !valueToCorrect(held, 'value', o));
}

export interface RecordOffer {
  /** "Record a value": a period has ended with no value, a value can be dated, or the starting value is not recorded yet. */
  record: boolean;
  /** "Correct a value": a value or the starting value is recorded. */
  correct: boolean;
  /** Every period that has ended holds a value: the next, and the day it can be recorded from. */
  allHeld: { every: 'month' | 'quarter'; period: string; from: string } | null;
}

/** What a benefit's page offers its owner and the managers, on the project's today (section 5.3). */
export function recordOffer(b: BenefitItem, today: string): RecordOffer {
  const every = b.measure.every;
  const started = b.startedOn !== null && b.measureReady;
  const free = freePeriods(b, today);
  const periodic = every === 'month' || every === 'quarter' ? every : null;
  return {
    record: b.baseline === null || (started && (every === 'recorded' || free.length > 0)),
    correct: b.baseline !== null || b.measured.length > 0,
    allHeld: started && periodic && free.length === 0 && b.measured.length > 0 ? { every: periodic, period: periodEnd(periodic, today), from: dueSince(periodEnd(periodic, today)) } : null,
  };
}

export function RecordSheet({ benefitId, period, mode = 'record', onClose }: { benefitId: string; period?: string | null; mode?: 'record' | 'correct'; onClose: () => void }) {
  const t = useTheme();
  const page = useBenefit(benefitId);
  const r = t.m.benefits.record;
  if (!page.data) {
    return (
      <Sheet open onClose={onClose} title={mode === 'correct' ? r.correctTitle : r.title} width={520} detent="full">
        <PageSkeleton rows={3} />
      </Sheet>
    );
  }
  return <RecordForm page={page.data} period={period ?? null} mode={mode} onClose={onClose} />;
}

function RecordForm({ page, period, mode, onClose }: { page: BenefitPage; period: string | null; mode: 'record' | 'correct'; onClose: () => void }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const r = t.m.benefits.record;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshBenefits();
  const phone = t.layout === 'phone';
  const b = page.benefit;
  const correcting = mode === 'correct';
  const recorded = b.measure.every === 'recorded';
  const started = b.startedOn !== null && b.measureReady;
  const held = heldValues(b);
  const heldFor = (k: 'value' | 'starting', on: string) => valueToCorrect(held, k, on);
  // Recording offers the periods that hold no value; correcting, those that hold one, and the starting value's.
  const offeredFor = (k: 'value' | 'starting'): string[] => {
    if (k === 'starting') {
      const before = periodsFor(b, 'starting', page.today);
      return correcting && b.baseline && !before.includes(b.baseline.for) ? [b.baseline.for, ...before] : before;
    }
    return correcting ? [...b.measured].reverse().map((v) => v.for) : freePeriods(b, page.today);
  };
  const kinds: ('value' | 'starting')[] = correcting
    ? [...(b.measured.length > 0 ? (['value'] as const) : []), ...(b.baseline ? (['starting'] as const) : [])]
    : [...(started && (recorded || freePeriods(b, page.today).length > 0) ? (['value'] as const) : []), ...(b.baseline ? [] : (['starting'] as const))];
  const [kind, setKind] = useState<'value' | 'starting'>(kinds[0] ?? 'value');
  // The period first chosen: the one asked for; when recording, else the oldest that holds no value; when correcting, the newest value, or the starting value's own period.
  const firstFor = (k: 'value' | 'starting'): string | null => {
    const offered = offeredFor(k);
    if (correcting) return k === 'starting' ? (b.baseline?.for ?? null) : (offered[0] ?? null);
    return k === 'starting' ? null : (offered.at(-1) ?? null);
  };
  const options = offeredFor(kind);
  const [forOn, setForOn] = useState<string | null>(period ?? firstFor(kind));
  const [dateText, setDateText] = useState('');
  const [value, setValue] = useState('');
  const [fromWords, setFromWords] = useState('');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const typed = recorded && !correcting;
  const chosen = typed ? parseDay(dateText) : forOn && options.includes(forOn) ? forOn : null;
  // A value typed for a day that holds one is corrected, as a period chosen to correct is.
  const replaces = chosen ? heldFor(kind, chosen) : null;
  const save = useMutation({
    mutationFn: async () => {
      const number = typedNumber(value);
      if (!number) throw new Error('invalid');
      if (!chosen) throw new Error('notPeriodEnd');
      const base = { id: b.id, kind, for: chosen, value: number, fromWords: fromWords.trim() || null, note: note.trim() || null };
      if (replaces) return client.benefits.correctValue.mutate({ ...base, reason: reason.trim() });
      return client.benefits.recordValue.mutate(base);
    },
    onSuccess: async () => {
      await refresh();
      toast.success(replaces ? r.corrected : r.recorded);
      onClose();
    },
    onError: (e) => setError(e instanceof Error && e.message in r.refusals && !('data' in e) ? r.refusals[e.message as keyof typeof r.refusals] : valueErrorText(t, e)),
  });
  const decimals = b.measure.decimals ?? 0;
  const keeps = decimals === 0 ? r.keepsWhole : pluralise(t.locale, r.keeps, decimals);
  const periodLabel = b.measure.every === 'quarter' ? r.quarter : r.month;
  return (
    <Sheet
      open
      onClose={onClose}
      title={correcting || replaces ? r.correctTitle : r.title}
      description={t.locale === 'ar' ? setApart(b.title) : b.title}
      width={520}
      detent="full"
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button
            label={replaces ? r.saveCorrection : r.save}
            variant="primary"
            loading={save.isPending}
            block={phone}
            disabled={!chosen || !value.trim() || (replaces !== null && !reason.trim())}
            onPress={() => {
              setError(null);
              save.mutate();
            }}
          />
        </>
      }
    >
      <View style={{ gap: space[4] }} testID="record-value">
        {kinds.length > 1 ? (
          <RadioGroup
            label={r.kind}
            value={kind}
            options={kinds.map((k) => ({ value: k, label: r.kinds[k] }))}
            onChange={(k) => {
              setKind(k);
              setForOn(firstFor(k));
            }}
          />
        ) : null}
        {typed ? (
          <DateField label={r.date} value={dateText} onChangeText={setDateText} />
        ) : options.length > 0 ? (
          <RadioGroup label={recorded ? r.date : periodLabel} value={chosen} options={options.slice(0, 12).map((o) => ({ value: o, label: periodOf(w, b, o) }))} onChange={setForOn} />
        ) : (
          <Notice tone="info">{r.refusals.notMeasuringYet}</Notice>
        )}
        {replaces && chosen ? (
          <Notice tone="info">{interpolate(kind === 'starting' ? r.heldStarting : r.held, { period: periodOf(w, b, replaces.for), value: valueWithUnit(w, b, replaces.value) })}</Notice>
        ) : null}
        <TextField label={r.value} value={value} onChangeText={setValue} keyboardType="decimal-pad" inputMode="decimal" help={keeps} error={error} testID="record-value-number" />
        {replaces ? <TextField label={r.reason} value={reason} onChangeText={setReason} maxLength={500} multiline /> : null}
        <TextField label={r.fromWords} value={fromWords} onChangeText={setFromWords} maxLength={300} placeholder={b.measure.valuesFrom ?? undefined} />
        <TextField label={r.note} value={note} onChangeText={setNote} maxLength={500} multiline />
      </View>
    </Sheet>
  );
}

export function VerdictSheet({ b, verdict, onClose }: { b: BenefitItem; verdict: BenefitVerdictKey; onClose: () => void }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const v = t.m.benefits.verdict;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshBenefits();
  const phone = t.layout === 'phone';
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const needsReason = verdict === 'not_realised' || verdict === 'stopped';
  const save = useMutation({
    mutationFn: () => client.benefits.verdict.mutate({ id: b.id, verdict, reason: reason.trim() || null }),
    onSuccess: async () => {
      await refresh();
      toast.success(v.recorded);
      onClose();
    },
    onError: (e) => setError(verdictErrorText(t, e)),
  });
  const target = b.measure.targetValue !== undefined ? valueOf(w, b, b.measure.targetValue) : '–';
  const facts = b.latest ? interpolate(v.facts, { latest: `${valueWithUnit(w, b, b.latest.value)} · ${periodOf(w, b, b.latest.for)}`, target }) : interpolate(v.factsNoValue, { target });
  return (
    <Sheet
      open
      onClose={onClose}
      title={v[verdict]}
      description={t.locale === 'ar' ? setApart(b.title) : b.title}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={v.save} variant="primary" loading={save.isPending} block={phone} disabled={needsReason && !reason.trim()} onPress={() => (setError(null), save.mutate())} />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        <Text variant="body">{facts}</Text>
        <TextField label={needsReason ? v.reason : v.reasonOptional} value={reason} onChangeText={setReason} maxLength={500} multiline error={error} />
      </View>
    </Sheet>
  );
}

const FIELDS = ['unit', 'better', 'decimals', 'targetValue', 'measureFrom', 'every', 'valuesFrom'] as const;

export function MeasureSheet({ page, onClose }: { page: BenefitPage; onClose: () => void }) {
  const t = useTheme();
  const m = t.m.benefits.measure;
  const pg = t.m.benefits.page;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshBenefits();
  const phone = t.layout === 'phone';
  const b = page.benefit;
  const now = b.measure;
  const key = page.milestones.find((x) => x.deadline !== null)?.id ?? null;
  const [unit, setUnit] = useState(now.unit ?? '');
  const [better, setBetter] = useState<'up' | 'down' | null>(now.better ?? null);
  const [decimals, setDecimals] = useState<'0' | '1' | '2'>(String(now.decimals ?? 0) as '0' | '1' | '2');
  const [target, setTarget] = useState(now.targetValue !== undefined ? String(now.targetValue) : '');
  const fromNow = now.measureFrom && 'date' in now.measureFrom ? 'date' : (now.measureFrom && 'milestone' in now.measureFrom ? now.measureFrom.milestone : key) ?? 'date';
  const [from, setFrom] = useState<string>(fromNow);
  const [fromDate, setFromDate] = useState(now.measureFrom && 'date' in now.measureFrom ? formatDate(t.locale, now.measureFrom.date, 'long') : '');
  const [every, setEvery] = useState<'month' | 'quarter' | 'recorded' | null>(now.every ?? null);
  const [valuesFrom, setValuesFrom] = useState(now.valuesFrom ?? '');
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const targetValue = target.trim() ? typedNumber(target) : null;
      if (target.trim() && targetValue === null) throw new Error('invalid');
      const day = from === 'date' ? parseDay(fromDate) : null;
      if (from === 'date' && !day) throw new Error('invalid');
      const next = {
        unit: unit.trim() || null,
        better,
        decimals: Number(decimals) as 0 | 1 | 2,
        targetValue: targetValue === null ? null : Number(targetValue),
        measureFrom: from === 'date' ? { date: day! } : { milestone: from },
        every,
        valuesFrom: valuesFrom.trim() || null,
      };
      // Only the fields that change, so each keeps who set it and when.
      const change = Object.fromEntries(FIELDS.filter((f) => JSON.stringify(next[f] ?? null) !== JSON.stringify(now[f] ?? null)).map((f) => [f, next[f]]));
      return client.benefits.setMeasure.mutate({ id: b.id, version: b.version, change });
    },
    onSuccess: async () => {
      await refresh();
      toast.success(m.saved);
      onClose();
    },
    onError: (e) => setError(e instanceof Error && e.message === 'changedElsewhere' ? m.conflict : m.invalid),
  });
  const asWritten = (words: string | null) => (words ? `${pg.asWritten}: ${words}` : undefined);
  return (
    <Sheet
      open
      onClose={onClose}
      title={m.set}
      description={t.locale === 'ar' ? setApart(b.title) : b.title}
      width={560}
      detent="full"
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={m.save} variant="primary" loading={save.isPending} block={phone} onPress={() => (setError(null), save.mutate())} />
        </>
      }
    >
      <View style={{ gap: space[4] }} testID="measure-form">
        {error ? <Notice tone="warning">{error}</Notice> : null}
        <TextField label={m.fields.unit} value={unit} onChangeText={setUnit} maxLength={40} help={m.hints.unit} />
        <RadioGroup label={m.fields.better} value={better} options={(['down', 'up'] as const).map((x) => ({ value: x, label: m.better[x] }))} onChange={setBetter} />
        <RadioGroup label={m.fields.decimals} value={decimals} options={(['0', '1', '2'] as const).map((x) => ({ value: x, label: m.decimals[x] }))} onChange={setDecimals} />
        <TextField label={m.fields.targetValue} value={target} onChangeText={setTarget} keyboardType="decimal-pad" inputMode="decimal" help={asWritten(b.words.target) ?? m.hints.targetValue} />
        <RadioGroup
          label={m.fields.measureFrom}
          value={from}
          options={[
            ...page.milestones.map((x) => ({ value: x.id, label: x.id === key ? m.fromGoLive : interpolate(m.fromMilestone, { milestone: x.name }) })),
            { value: 'date', label: m.onADate },
          ]}
          onChange={setFrom}
        />
        {from === 'date' ? <DateField label={m.fields.measureFrom} value={fromDate} onChangeText={setFromDate} /> : null}
        <RadioGroup label={m.fields.every} value={every} options={(['month', 'quarter', 'recorded'] as const).map((x) => ({ value: x, label: m.every[x] }))} onChange={setEvery} />
        <TextField label={m.fields.valuesFrom} value={valuesFrom} onChangeText={setValuesFrom} maxLength={300} help={m.hints.valuesFrom} />
        {b.words.measure ? (
          <Text variant="footnote" tone="muted" autoDirection>
            {`${pg.measureWords} · ${pg.asWritten}: ${b.words.measure}`}
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}
