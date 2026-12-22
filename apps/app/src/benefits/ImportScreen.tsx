/**
 * "Import values" «استيراد القيم», /plan/scope/benefits/import (docs/closure-and-portfolio.md section 5.3),
 * for the managers: an Excel or CSV file with the columns Benefit, For, Value, From and Note. The preview
 * lists each row: kept, a benefit not on this project, a period not yet ended, a value not a number, a
 * period that already holds a value (kept only with "Correct the values" and one reason for all), the
 * same value already recorded. A period is written as the reader reads it ("February 2027") wherever it
 * parses, whatever the row's benefit. With nothing to add the preview says so in words, never as a
 * count of nought. Nothing changes until the manager imports; applying is one change, and each import is
 * listed with "Undo this import", which withdraws its values and keeps them in each benefit's history
 * marked withdrawn. It is a page, not the sheet section 3.1 first drew, since it holds the list of
 * imports with their undo beside the preview (section 5.11).
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useRouter, type Href } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { importPeriod, isIsoDate } from '@almodeer/domain';
import { benefitPeriod, benefitValue, formatDate, formatNumber, interpolate, isolate, pluralise, type Locale } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { pickDocument } from '../lib/files';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, ErrorState, Group, GroupRow, PageBack, PageHeader, PageSkeleton, Switch, Tag, Text, TextField, useToast } from '../ui';
import { FileArrowUpIcon } from '../ui/icons';
import { readValuesFile, useRefreshBenefits, VALUES_FILE_TYPES, type ImportRow, type SheetError, type StoredValuesFile } from './data';

/**
 * A row's For cell as the reader reads it: its period when its benefit is known, else what it names, a
 * month ("2027-02"), a quarter ("2027-Q1") or a date, and as written only where it names none.
 */
function periodText(locale: Locale, r: ImportRow): string {
  if (r.for) return benefitPeriod(locale, r.every ?? undefined, r.for);
  const text = r.forText.trim();
  if (isIsoDate(text)) return formatDate(locale, text, 'long');
  const quarter = /Q[1-4]$/i.test(text) ? importPeriod(text, 'quarter') : null;
  if (quarter) return benefitPeriod(locale, 'quarter', quarter);
  const month = importPeriod(text, 'month');
  if (month) return benefitPeriod(locale, 'month', month);
  return locale === 'ar' ? isolate(r.forText) : r.forText;
}

function rowText(t: ReturnType<typeof useTheme>, r: ImportRow): { title: string; outcome: string } {
  const i = t.m.benefits.import;
  const period = periodText(t.locale, r);
  const value = r.value ? benefitValue(t.locale, r.value, r.decimals) : '–';
  const benefit = r.label ?? r.benefitText;
  const outcome = r.outcome === 'correct' ? interpolate(i.outcomes.correct, { value: r.replaces ? benefitValue(t.locale, r.replaces.value, r.decimals) : '–' }) : i.outcomes[r.outcome];
  // A row that adds nothing is named by the file's own number for it, so it can be found and put right there.
  const refused = r.outcome !== 'keep' && r.outcome !== 'correct' && r.outcome !== 'same';
  return { title: refused ? interpolate(i.rowNumbered, { n: formatNumber(t.locale, r.row), benefit, period, value }) : interpolate(i.row, { benefit, period, value }), outcome };
}

function Preview({ file, onAnother, onDone }: { file: StoredValuesFile; onAnother: () => void; onDone: () => void }) {
  const t = useTheme();
  const i = t.m.benefits.import;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshBenefits();
  const { project } = useSession();
  const [correct, setCorrect] = useState(false);
  const [reason, setReason] = useState('');
  const input = { projectId: project?.id ?? '', file };
  // Read afresh each time a file is chosen, so the same file chosen after an import or an undo says what it would add now.
  const preview = useQuery(trpc.benefits.importPreview.queryOptions(input, { enabled: !!project, staleTime: 0, gcTime: 0 }));
  const apply = useMutation({
    mutationFn: () => client.benefits.importApply.mutate({ ...input, correct, reason: correct ? reason.trim() : null }),
    onSuccess: async (r) => {
      await refresh();
      toast.success(pluralise(t.locale, i.applied, r.kept));
      onDone();
    },
    onError: (e) => toast.error(errorCode(e) === 'reasonRequired' ? t.m.benefits.record.refusals.reasonRequired : i.errors.failed),
  });
  if (preview.isPending) return <PageSkeleton rows={4} />;
  if (!preview.data) return <ErrorState message={i.errors.failed} onRetry={() => void preview.refetch()} detail={preview.error?.message} />;
  const p = preview.data;
  const adding = p.keep + (correct ? p.correct : 0);
  return (
    <View style={{ gap: space[4] }} testID="import-preview">
      <Text variant="headline" level={2} role="status" testID="import-summary">
        {adding > 0 ? pluralise(t.locale, i.summary, p.read, { kept: String(adding) }) : pluralise(t.locale, i.summaryNone, p.read)}
      </Text>
      {p.alreadyImported ? <Notice tone="info">{interpolate(i.already, { date: formatDate(t.locale, p.alreadyImported.on, 'long'), name: p.alreadyImported.by })}</Notice> : null}
      <Group label={i.title}>
        {p.rows.map((r) => {
          const x = rowText(t, r);
          const kept = r.outcome === 'keep' || (r.outcome === 'correct' && correct);
          return <GroupRow key={r.index} title={x.title} subtitle={kept ? null : x.outcome} subtitleLines={2} trailing={kept ? <Tag label={i.outcomes.keep} /> : undefined} description={kept ? i.outcomes.keep : undefined} />;
        })}
      </Group>
      {p.correct > 0 ? (
        <View style={{ gap: space[3] }}>
          <Switch label={i.correct} value={correct} onChange={setCorrect} />
          {correct ? <TextField label={i.correctReason} value={reason} onChangeText={setReason} maxLength={500} multiline /> : null}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        {adding > 0 ? (
          <Button label={pluralise(t.locale, i.apply, adding)} variant="primary" loading={apply.isPending} disabled={correct && p.correct > 0 && !reason.trim()} onPress={() => apply.mutate()} />
        ) : null}
        <Button label={i.another} variant="secondary" onPress={onAnother} />
      </View>
    </View>
  );
}

function Imports() {
  const t = useTheme();
  const i = t.m.benefits.import;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshBenefits();
  const { project } = useSession();
  const [asking, setAsking] = useState<string | null>(null);
  const imports = useQuery(trpc.benefits.imports.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const undo = useMutation({
    mutationFn: (id: string) => client.benefits.undoImport.mutate({ id }),
    onSuccess: async () => {
      setAsking(null);
      await refresh();
      toast.success(i.undone);
    },
    onError: () => toast.error(i.errors.failed),
  });
  const day = (d: string) => formatDate(t.locale, d, 'long');
  return (
    <Card padding={space[5]}>
      <View style={{ gap: space[3] }} testID="benefit-imports">
        <Text variant="headline" level={2}>
          {i.imports}
        </Text>
        {imports.isPending ? (
          <PageSkeleton rows={1} />
        ) : !imports.data || imports.data.length === 0 ? (
          <Text variant="body" tone="muted">
            {i.noImports}
          </Text>
        ) : (
          <View role="list" aria-label={i.imports} style={{ gap: space[4] }}>
            {imports.data.map((x) => (
              <View key={x.id} role="listitem" style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', alignItems: t.layout === 'phone' ? 'flex-start' : 'center', gap: space[3] }} testID="benefit-import">
                <View style={{ flex: t.layout === 'phone' ? undefined : 1, gap: 2 }}>
                  <Text variant="body" weight="600" autoDirection>
                    {x.fileName}
                  </Text>
                  <Text variant="footnote" tone="muted">
                    {[interpolate(i.importLine, { date: day(x.on), name: x.by ?? '' }), pluralise(t.locale, i.kept, x.kept), x.undone ? interpolate(i.undoneLine, { date: day(x.undone.on), name: x.undone.by ?? '' }) : null].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                {x.undone ? null : <Button label={i.undo} size="small" onPress={() => setAsking(x.id)} />}
              </View>
            ))}
          </View>
        )}
      </View>
      <ConfirmDialog open={asking !== null} title={i.undoTitle} body={i.undoBody} confirmLabel={i.undo} busy={undo.isPending} onConfirm={() => asking && undo.mutate(asking)} onCancel={() => setAsking(null)} />
    </Card>
  );
}

export default function ImportScreen() {
  const t = useTheme();
  const i = t.m.benefits.import;
  const router = useRouter();
  const { project, projectRole } = useSession();
  const [file, setFile] = useState<StoredValuesFile | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<SheetError | null>(null);
  const manages = projectRole === 'manager' || projectRole === 'co_manager';
  if (!manages) return <Redirect href={'/plan/scope?view=benefits' as Href} />;
  const choose = async () => {
    const picked = await pickDocument(VALUES_FILE_TYPES);
    if (!picked || !project) return;
    setReading(true);
    setError(null);
    const result = await readValuesFile(project.id, picked);
    setReading(false);
    if (!result.ok) return setError(result.error);
    setFile(result.file);
  };
  return (
    <View>
      <PageBack label={t.m.benefits.page.back} onPress={() => router.push('/plan/scope?view=benefits' as Href)} style={{ marginBottom: space[3] }} />
      <PageHeader title={i.title} subtitle={i.body} />
      <View style={{ gap: space[5] }}>
        <Card padding={space[5]}>
          {file ? (
            <Preview file={file} onAnother={() => setFile(null)} onDone={() => setFile(null)} />
          ) : (
            <View style={{ gap: space[4], alignItems: 'flex-start' }}>
              {t.layout === 'phone' ? (
                <Text variant="body" tone="muted">
                  {i.body}
                </Text>
              ) : null}
              <Button label={reading ? i.reading : i.choose} icon={FileArrowUpIcon} variant="primary" loading={reading} onPress={() => void choose()} />
              {error ? (
                <Text variant="body" tone="danger" role="alert">
                  {i.errors[error]}
                </Text>
              ) : null}
            </View>
          )}
        </Card>
        <Imports />
      </View>
    </View>
  );
}
