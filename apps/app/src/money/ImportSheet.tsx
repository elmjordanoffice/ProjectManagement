/**
 * Importing finance's costs (docs/spaces-and-registers.md section 6.10): the manager chooses the
 * Excel export, confirms which column holds each field, and sees every row as the import will read
 * it, matched to a line by name. A row that matches no line is given a line or left out before the
 * import is applied; a row the import cannot read is left out, with why. Nothing is saved until the
 * manager imports, and the import keeps the count of rows read and kept.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { budgetAmount, formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { COST_COLUMNS, mappingComplete, type CostColumn, type CostMapping } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { pickDocument } from '../lib/files';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Notice } from '../plans/Bits';
import { Button, Card, Group, GroupRow, RadioGroup, Segmented, Sheet, Text, useToast } from '../ui';
import { FileArrowUpIcon } from '../ui/icons';
import { FINANCE_FILE_TYPES, moneyErrorText, readFinanceFile, useRefreshMoney, type BudgetPage, type FinanceRead } from './data';

type Read = Extract<FinanceRead, { ok: true }>;
type Choice = { lineId: string } | 'leave';

export function ImportSheet({ open, onClose, page }: { open: boolean; onClose: () => void; page: BudgetPage }) {
  const t = useTheme();
  const b = t.m.money.budget;
  const { project } = useSession();
  const [read, setRead] = useState<Read | null>(null);
  const [mapping, setMapping] = useState<CostMapping>({});
  const [choices, setChoices] = useState<Record<number, Choice>>({});
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    setRead(null);
    setChoices({});
    setError(null);
    onClose();
  };
  const choose = async () => {
    const picked = await pickDocument(FINANCE_FILE_TYPES);
    if (!picked || !project) return;
    setReading(true);
    setError(null);
    const result = await readFinanceFile(project.id, picked);
    setReading(false);
    if (!result.ok) {
      setError(b.importErrors[result.error]);
      return;
    }
    setRead(result);
    setMapping(result.mapping);
    setChoices({});
  };
  return (
    <Sheet open={open} onClose={close} title={b.importTitle} description={read ? undefined : b.importIntro} width={720} detent="full">
      {read ? (
        <Preview read={read} mapping={mapping} onMapping={setMapping} choices={choices} onChoices={setChoices} page={page} onDone={close} />
      ) : (
        <View style={{ gap: space[4], alignItems: 'flex-start' }}>
          <Button label={reading ? b.reading : b.chooseFile} icon={FileArrowUpIcon} variant="primary" loading={reading} onPress={() => void choose()} />
          {error ? (
            <Text variant="body" tone="danger" role="alert">
              {error}
            </Text>
          ) : null}
        </View>
      )}
    </Sheet>
  );
}

function Preview({
  read,
  mapping,
  onMapping,
  choices,
  onChoices,
  page,
  onDone,
}: {
  read: Read;
  mapping: CostMapping;
  onMapping: (m: CostMapping) => void;
  choices: Record<number, Choice>;
  onChoices: (c: Record<number, Choice>) => void;
  page: BudgetPage;
  onDone: () => void;
}) {
  const t = useTheme();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const { project } = useSession();
  const b = t.m.money.budget;
  const complete = mappingComplete(mapping, read.headings.length);
  const input = { projectId: project?.id ?? '', file: read.file, mapping };
  const preview = useQuery(trpc.budget.importPreview.queryOptions(input, { enabled: !!project && complete }));
  const apply = useMutation({
    mutationFn: () => client.budget.importApply.mutate({ ...input, choices: Object.fromEntries(Object.entries(choices).map(([k, v]) => [k, v])) }),
    onSuccess: async (r) => {
      await refresh();
      toast.success(pluralise(t.locale, b.imported, r.rowsKept));
      onDone();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const money = (minor: string) => budgetAmount(t.locale, minor, page.digits, page.currency);
  const lineName = new Map(page.lines.map((l) => [l.id, l.name]));
  const rows = preview.data?.rows ?? [];
  const kept = rows.filter((r) => !r.problem && choices[r.index] !== 'leave' && (r.lineId || (choices[r.index] && choices[r.index] !== 'leave'))).length;
  const undecided = rows.filter((r) => !r.problem && !r.lineId && !choices[r.index]).length;
  const columnOptions = (column: CostColumn) => [
    ...(column === 'reference' ? [{ value: '-1', label: b.noColumn }] : []),
    ...read.headings.map((h, i) => ({ value: String(i), label: h || `${i + 1}` })),
  ];
  return (
    <View style={{ gap: space[5] }}>
      <View style={{ gap: space[3] }}>
        <Text variant="headline" level={2}>
          {b.mapping}
        </Text>
        <Text variant="footnote" tone="muted">
          {b.mappingHelp}
        </Text>
        {COST_COLUMNS.map((column) => (
          <Segmented<string>
            key={column}
            label={b.columnFor[column]}
            value={String(mapping[column] ?? -1)}
            onChange={(v) => onMapping({ ...mapping, [column]: v === '-1' ? undefined : Number(v) })}
            segments={columnOptions(column)}
          />
        ))}
        {!complete ? <Notice tone="warning">{b.mappingIncomplete}</Notice> : null}
      </View>
      {complete && preview.data ? (
        <View style={{ gap: space[3] }}>
          <Text variant="headline" level={2}>
            {b.previewTitle}
          </Text>
          <Text variant="body" testID="import-counts">
            {pluralise(t.locale, b.readsKeeps, rows.length, { kept: String(kept) })}
          </Text>
          {preview.data.alreadyImported ? <Notice tone="warning">{interpolate(b.alreadyImported, { date: formatDate(t.locale, preview.data.alreadyImported.on, 'medium'), name: preview.data.alreadyImported.by })}</Notice> : null}
          {rows.map((r) => {
            const choice = choices[r.index];
            const summary = [r.on ? formatDate(t.locale, r.on, 'medium') : null, r.description, r.amountMinor ? money(r.amountMinor) : null].filter(Boolean).join(' · ');
            if (r.problem) {
              return (
                <Card key={r.index} padding={space[4]}>
                  <Text variant="body">{summary || r.lineName}</Text>
                  <Text variant="footnote" tone="muted">
                    {b.problems[r.problem]}
                  </Text>
                </Card>
              );
            }
            if (r.lineId && !choice) {
              return (
                <Card key={r.index} padding={space[4]}>
                  <Text variant="body">{summary}</Text>
                  <Text variant="footnote" tone="muted">
                    {interpolate(b.matchesLine, { line: lineName.get(r.lineId) ?? '' })}
                  </Text>
                </Card>
              );
            }
            return (
              <Card key={r.index} padding={space[4]}>
                <View style={{ gap: space[3] }}>
                  <Text variant="body">{summary}</Text>
                  {!r.lineId ? (
                    <Text variant="footnote" weight="600" tone={choice ? 'muted' : 'danger'}>
                      {interpolate(b.noMatch, { name: r.lineName })}
                    </Text>
                  ) : null}
                  <RadioGroup<string>
                    label={b.giveLine}
                    value={choice === 'leave' ? 'leave' : choice ? choice.lineId : null}
                    onChange={(v) => onChoices({ ...choices, [r.index]: v === 'leave' ? 'leave' : { lineId: v } })}
                    options={[{ value: 'leave', label: b.leaveOut }, ...page.lines.map((l) => ({ value: l.id, label: l.name }))]}
                  />
                </View>
              </Card>
            );
          })}
          {undecided > 0 ? <Notice tone="warning">{pluralise(t.locale, b.undecided, undecided)}</Notice> : null}
          <Group>
            <GroupRow title={read.file.name} subtitle={pluralise(t.locale, b.readsKeeps, rows.length, { kept: String(kept) })} />
          </Group>
          <Button label={pluralise(t.locale, b.applyImport, kept)} variant="primary" disabled={undecided > 0 || kept === 0} loading={apply.isPending} onPress={() => apply.mutate()} />
        </View>
      ) : null}
    </View>
  );
}
