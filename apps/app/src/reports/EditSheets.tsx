/**
 * A draft report's hand edits (docs/reports-and-sponsor.md section 12.4): one figure changed by hand,
 * which keeps the value Almodeer computed beside it, or taken back to it; and the summary and points
 * a manager writes or edits, which then carry their name.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { interpolate, projectStatusWord } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, IconButton, RadioGroup, Sheet, Text, TextField, domProps, useToast } from '../ui';
import { PlusIcon, TrashIcon } from '../ui/icons';
import { reportsErrorText, useRefreshReports, type LaidFigure, type ReportWords } from './data';
import { figureInputOf, readFigureInput, type FigureUnit } from './figures';

export function FigureSheet({ id, version, digits, figure, onClose }: { id: string; version: number; digits: number; figure: LaidFigure; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.reports.report;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshReports();
  const phone = t.layout === 'phone';
  const unit = figure.unit as FigureUnit;
  const [text, setText] = useState(figureInputOf(unit, figure.raw, digits));
  const value = readFigureInput(unit, text, digits);
  const save = useMutation({
    mutationFn: (v: string | number | null) => client.reports.editFigure.mutate({ id, version, key: figure.key, value: v }),
    onSuccess: async () => {
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(reportsErrorText(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(w.editTitle, { label: figure.label })}
      description={w.editHelp}
      width={480}
      footer={
        <>
          {figure.edited ? <Button label={w.useComputed} onPress={() => save.mutate(null)} block={phone} /> : <Button label={t.m.common.cancel} onPress={onClose} block={phone} />}
          <Button label={w.save} variant="primary" disabled={value === null} loading={save.isPending} block={phone} onPress={() => save.mutate(value)} />
        </>
      }
    >
      <Text variant="footnote" tone="muted">
        {interpolate(w.nowComputed, { value: figure.computedText })}
      </Text>
      {unit === 'date' ? (
        <DateField label={w.newValue} value={text} onChangeText={setText} />
      ) : unit === 'status' ? (
        <RadioGroup
          label={w.newValue}
          value={text === 'on_track' || text === 'at_risk' || text === 'off_track' ? text : null}
          options={(['on_track', 'at_risk', 'off_track'] as const).map((s) => ({ value: s, label: projectStatusWord(t.locale, s) }))}
          onChange={setText}
        />
      ) : (
        <TextField label={w.newValue} value={text} onChangeText={setText} keyboardType={unit === 'text' ? 'default' : 'decimal-pad'} error={text.trim() && value === null ? t.m.reports.errors.badValue : undefined} />
      )}
    </Sheet>
  );
}

export function WordsSheet({ id, version, language, words, onClose }: { id: string; version: number; language: 'en' | 'ar'; words: ReportWords | null; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.reports.report;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshReports();
  const phone = t.layout === 'phone';
  const [summary, setSummary] = useState(words?.summary?.text ?? '');
  const [points, setPoints] = useState<string[]>(words?.points.map((p) => p.text) ?? []);
  const save = useMutation({
    mutationFn: () => client.reports.editWords.mutate({ id, version, language, summary: summary.trim() || null, points: points.map((p) => p.trim()).filter(Boolean) }),
    onSuccess: async () => {
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(reportsErrorText(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={words?.summary ? w.editSummary : w.writeSummary}
      width={600}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={w.save} variant="primary" loading={save.isPending} block={phone} onPress={() => save.mutate()} />
        </>
      }
    >
      <View {...domProps({ lang: language, dir: language === 'ar' ? 'rtl' : 'ltr' })}>
        <TextField label={w.summaryLabel} value={summary} onChangeText={setSummary} multiline maxLength={2000} />
      </View>
      <View style={{ gap: space[2] }} {...domProps({ lang: language, dir: language === 'ar' ? 'rtl' : 'ltr' })}>
        <Text variant="footnote" weight="600">
          {w.pointsLabel}
        </Text>
        {points.map((p, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space[2] }}>
            <View style={{ flex: 1 }}>
              <TextField label={interpolate(w.pointN, { n: i + 1 })} labelHidden value={p} onChangeText={(v) => setPoints((list) => list.map((x, j) => (j === i ? v : x)))} multiline maxLength={2000} />
            </View>
            <IconButton icon={TrashIcon} label={interpolate(w.removePoint, { n: i + 1 })} onPress={() => setPoints((list) => list.filter((_, j) => j !== i))} />
          </View>
        ))}
        {points.length < 8 ? <Button label={w.addPoint} size="small" icon={PlusIcon} onPress={() => setPoints((list) => [...list, ''])} /> : null}
      </View>
    </Sheet>
  );
}
