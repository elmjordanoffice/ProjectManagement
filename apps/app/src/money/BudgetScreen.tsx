/**
 * Plan → Budget (docs/spaces-and-registers.md section 6.10): the internal cost budget. It opens on
 * its answer, "SAR 406,500.00 spent of SAR 3,600,000.00, for work worth SAR 374,400.00 by the
 * budget.", as the title of "Budget against work done", with each line beneath it as a bar of spent
 * against its budget and its work done marked; the full table is one tap away, and the costs are the
 * second view, a ledger with the finance imports, each undone as one change. The managers only:
 * anyone else asking for it opens Plan's home.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { budgetAmount, budgetDriverText, budgetSentence, budgetWords, detailLine, formatDate, formatPercent, interpolate, isolate, pluralise } from '@almodeer/i18n';
import { minorToDecimal, toMinor } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import {
  Button,
  Card,
  ConfirmDialog,
  DateField,
  EmptyState,
  ErrorState,
  Group,
  GroupRow,
  PageHeader,
  PageSkeleton,
  RadioGroup,
  Segmented,
  Sheet,
  Text,
  TextField,
  useToast,
} from '../ui';
import { DownloadSimpleIcon, FileArrowUpIcon, PlusIcon, WalletIcon } from '../ui/icons';
import { BudgetBars, LineBars } from '../visuals';
import { parseDay } from '../lib/dates';
import { moneyErrorText, useBudget, useManagesProject, useRefreshMoney, type BudgetCost, type BudgetLine, type BudgetPage } from './data';
import { AnswerCard } from '../registers/Page';
import { useBudgetSummary } from '../status/data';
import { FullTable, type FullColumn } from '../registers/FullTable';
import { ExportSheet } from './ExportSheet';
import { ImportSheet } from './ImportSheet';

type View_ = 'lines' | 'costs';

/** An amount typed as the person writes it ("64,000.00", "-1500") in whole minor units, or null when it cannot be read exactly. */
export function typedMinor(text: string, digits: number): bigint | null {
  const plain = text.replace(/[\s,٬]/g, '').replace(/٫/g, '.');
  const negative = plain.startsWith('-');
  const digitsOnly = negative ? plain.slice(1) : plain;
  if (!/^\d+(\.\d+)?$/.test(digitsOnly)) return null;
  try {
    const minor = toMinor(digitsOnly, digits);
    return negative ? -minor : minor;
  } catch {
    return null;
  }
}

function useMoney(page: BudgetPage) {
  const t = useTheme();
  return (minor: string | bigint) => budgetAmount(t.locale, minor, page.digits, page.currency);
}

export default function BudgetScreen() {
  const t = useTheme();
  const router = useRouter();
  const manages = useManagesProject();
  const budget = useBudget();
  const params = useLocalSearchParams<{ view?: string; line?: string }>();
  const view: View_ = params.view === 'costs' ? 'costs' : 'lines';
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const client = useTRPCClient();
  const { project } = useSession();
  const b = t.m.money.budget;
  if (!manages) return <Redirect href={'/plan' as Href} />;
  if (budget.isPending) return <PageSkeleton rows={3} />;
  if (!budget.data) return <ErrorState message={moneyErrorText(t, budget.error)} onRetry={() => void budget.refetch()} />;
  const page = budget.data;
  return (
    <View>
      <PageHeader
        compact
        title={b.title}
        count={b.noPerson}
        main={{ label: b.importCosts, icon: FileArrowUpIcon, onPress: () => setImporting(true) }}
      />
      <View style={{ marginBottom: space[5] }}>
        <Segmented<View_>
          label={b.title}
          value={view}
          views
          onChange={(v) => router.setParams({ view: v === 'lines' ? undefined : v, line: undefined })}
          segments={[
            { value: 'lines', label: b.views.lines },
            { value: 'costs', label: b.views.costs },
          ]}
        />
      </View>
      {view === 'lines' ? <Lines page={page} onExport={() => setExporting(true)} /> : <Costs page={page} line={params.line ?? null} onExport={() => setExporting(true)} />}
      <ImportSheet open={importing} onClose={() => setImporting(false)} page={page} />
      <ExportSheet
        open={exporting}
        onClose={() => setExporting(false)}
        title={b.exportTitle}
        link={(format, language) => client.budget.exportLink.mutate({ projectId: project!.id, format, language })}
      />
    </View>
  );
}

function Lines({ page, onExport }: { page: BudgetPage; onExport: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const money = useMoney(page);
  const b = t.m.money.budget;
  const [table, setTable] = useState(false);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<BudgetLine | null>(null);
  const summary = useBudgetSummary();
  const sentence = budgetSentence(t.locale, { ...page, lines: page.lines.length });
  if (page.lines.length === 0) {
    return (
      <>
        <EmptyState icon={WalletIcon} title={sentence} body={b.workDoneRule} action={{ label: b.addLine, onPress: () => setAdding(true) }} />
        <LineSheet open={adding} onClose={() => setAdding(false)} page={page} line={null} />
      </>
    );
  }
  const planned = BigInt(page.plannedMinor);
  const spent = BigInt(page.spentMinor);
  const earned = BigInt(page.earnedMinor);
  const atRate = summary.data && summary.data.forecast.case === 'forecast' ? summary.data.forecast.atRateMinor : null;
  const forecastWords = summary.data ? { case: summary.data.forecast.case, ...budgetWords(t.locale, summary.data.forecast, summary.data.money, 'manager') } : null;
  const over = (l: BudgetLine) => BigInt(l.overMinor) > 0n;
  const columns: FullColumn<BudgetLine>[] = [
    { key: 'name', label: b.columns.name, text: (l) => l.name },
    { key: 'category', label: b.columns.category, text: (l) => l.category ?? '' },
    { key: 'role', label: b.columns.role, text: (l) => l.role ?? '' },
    { key: 'budget', label: b.columns.budget, text: (l) => money(l.plannedMinor), compare: (a, c) => Number(BigInt(a.plannedMinor) - BigInt(c.plannedMinor)), width: 150 },
    { key: 'spent', label: b.columns.spent, text: (l) => money(l.spentMinor), compare: (a, c) => Number(BigInt(a.spentMinor) - BigInt(c.spentMinor)), late: over, width: 150 },
    { key: 'left', label: b.columns.left, text: (l) => money(BigInt(l.plannedMinor) - BigInt(l.spentMinor)), width: 150 },
    { key: 'earned', label: b.columns.earned, text: (l) => money(l.earnedMinor), width: 150 },
    { key: 'counts', label: b.columns.counts, text: (l) => (l.countsRest ? b.countsRest : (l.taskName ?? '')) },
  ];
  // Above the budget by the forecast alone, the line that drives it most stands beside it.
  const driver = summary.data?.forecast.overMinor ? budgetDriverText(t.locale, page.lines, page) : null;
  const linesTitle = page.overLines > 0 ? pluralise(t.locale, b.overLines, page.overLines) : driver ? b.linesTitle : b.noneOver;
  return (
    <View style={{ gap: space[6] }}>
      <AnswerCard sentence={sentence} sentenceTestID="budget-sentence" onTable={() => setTable(true)} onExport={onExport}>
        {page.overLines > 0 ? (
          <Text variant="body" tone="danger">
            {pluralise(t.locale, b.overLines, page.overLines)}
          </Text>
        ) : null}
        <BudgetBars
          planned={planned}
          spent={spent}
          earned={earned}
          forecast={atRate}
          title={b.visualTitle}
          words={{
            spent: interpolate(b.spentLabel, { amount: money(spent) }),
            earned: interpolate(b.earnedLabel, { amount: money(earned) }),
            budget: interpolate(b.budgetLabel, { amount: money(planned) }),
            forecast: atRate !== null ? interpolate(t.m.sponsor.visuals.budgetForecast, { amount: money(atRate) }) : null,
            over: forecastWords ? forecastWords.overBy : spent > planned ? interpolate(b.overBy, { amount: money(spent - planned) }) : null,
            summary: sentence,
          }}
          onSpent={() => router.setParams({ view: 'costs' })}
        />
        {/* The forecast to completion, both ways, with the newest cost date (docs/reports-and-sponsor.md section 7). The title gives what is spent and what the work done is worth, so the line under the bars gives the forecast's answer alone. */}
        {forecastWords ? (
          <View style={{ gap: space[1] }} testID="budget-forecast">
            {forecastWords.case === 'forecast' && forecastWords.forecastLine ? <Text variant="body">{forecastWords.forecastLine}</Text> : null}
            {driver ? (
              <Text variant="body" testID="budget-driver">
                {driver}
              </Text>
            ) : null}
            {[forecastWords.asBudgeted, forecastWords.rate, forecastWords.costsTo, forecastWords.case === 'too_early' ? t.m.reporting.budget.tooEarly : null]
              .filter((x): x is string => !!x)
              .map((line) => (
                <Text key={line} variant="footnote" tone="muted" tabular>
                  {line}
                </Text>
              ))}
          </View>
        ) : null}
        <Text variant="footnote" tone="muted">
          {b.workDoneRule}
        </Text>
      </AnswerCard>
      <View style={{ gap: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3], flexWrap: 'wrap' }}>
          <Text variant="headline" level={2} style={{ flexShrink: 1 }}>
            {linesTitle}
          </Text>
          <Button label={b.addLine} icon={PlusIcon} size="small" onPress={() => setAdding(true)} />
        </View>
        <Card padding={t.layout === 'phone' ? space[4] : space[5]}>
          <LineBars
            title={linesTitle === b.linesTitle ? linesTitle : `${linesTitle} ${b.linesTitle}`}
            onOpen={(id) => setOpen(page.lines.find((l) => l.id === id) ?? null)}
            rows={page.lines.map((l) => {
              const params = { name: l.name, spent: money(l.spentMinor), budget: money(l.plannedMinor), earned: money(l.earnedMinor), over: money(l.overMinor) };
              return {
                id: l.id,
                name: l.name,
                planned: BigInt(l.plannedMinor),
                spent: BigInt(l.spentMinor),
                earned: BigInt(l.earnedMinor),
                value: interpolate(b.ofBudget, { spent: params.spent, budget: params.budget }),
                over: over(l) ? interpolate(b.over, { amount: params.over }) : null,
                more: interpolate(b.lineEarned, params),
              };
            })}
          />
        </Card>
      </View>
      <FullTable
        open={table}
        onClose={() => setTable(false)}
        title={interpolate(t.m.registerPages.fullTableOf, { name: b.views.lines })}
        columns={columns}
        rows={page.lines}
        rowKey={(l) => l.id}
        onRow={(l) => (setTable(false), setOpen(l))}
      />
      <LineSheet open={adding} onClose={() => setAdding(false)} page={page} line={null} />
      {open ? <LineDetail page={page} line={open} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}

/** A line opened from its bar: its figures, what its progress counts, and its costs. */
function LineDetail({ page, line, onClose }: { page: BudgetPage; line: BudgetLine; onClose: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const money = useMoney(page);
  const b = t.m.money.budget;
  const [editing, setEditing] = useState(false);
  const costs = page.costs.filter((c) => c.lineId === line.id);
  return (
    <>
      <Sheet
        open={!editing}
        onClose={onClose}
        title={line.name}
        placement="end"
        footer={
          <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
            <Button label={b.editLine} variant="secondary" onPress={() => setEditing(true)} />
            <Button
              label={interpolate(b.costsOfLine, { line: line.name })}
              variant="quiet"
              onPress={() => {
                onClose();
                router.setParams({ view: 'costs', line: line.id });
              }}
            />
          </View>
        }
      >
        <View style={{ gap: space[4] }}>
          <Group>
            <GroupRow title={b.columns.budget} trailing={<Text variant="body" tabular>{money(line.plannedMinor)}</Text>} description={money(line.plannedMinor)} />
            <GroupRow title={b.columns.spent} trailing={<Text variant="body" tabular tone={BigInt(line.overMinor) > 0n ? 'danger' : 'primary'}>{money(line.spentMinor)}</Text>} description={money(line.spentMinor)} />
            <GroupRow title={b.columns.left} trailing={<Text variant="body" tabular>{money(BigInt(line.plannedMinor) - BigInt(line.spentMinor))}</Text>} description={money(BigInt(line.plannedMinor) - BigInt(line.spentMinor))} />
            <GroupRow
              title={b.columns.earned}
              subtitle={interpolate(b.percentDone, { percent: formatPercent(t.locale, line.percent / 100) })}
              trailing={<Text variant="body" tabular>{money(line.earnedMinor)}</Text>}
              description={money(line.earnedMinor)}
            />
          </Group>
          <Text variant="footnote" tone="muted">
            {line.countsRest ? b.countsRest : interpolate(b.counts, { task: line.taskName ?? '' })}
          </Text>
          <Group title={interpolate(b.costsOfLine, { line: line.name })}>
            {costs.length === 0 ? (
              <GroupRow title={b.noCosts} />
            ) : (
              costs.map((c) => <GroupRow key={c.id} title={c.description} subtitle={formatDate(t.locale, c.incurredOn, 'medium')} trailing={<Text variant="body" tabular>{money(c.amountMinor)}</Text>} description={money(c.amountMinor)} />)
            )}
          </Group>
        </View>
      </Sheet>
      <LineSheet open={editing} onClose={() => setEditing(false)} page={page} line={line} />
    </>
  );
}

/** Adding or editing a line: a phase, a role or a supplier, never a person, with the task whose progress counts as its work done. */
function LineSheet({ open, onClose, page, line }: { open: boolean; onClose: () => void; page: BudgetPage; line: BudgetLine | null }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const { project } = useSession();
  const b = t.m.money.budget;
  const [name, setName] = useState(line?.name ?? '');
  const [category, setCategory] = useState(line?.category ?? '');
  const [role, setRole] = useState(line?.role ?? '');
  const [planned, setPlanned] = useState(line ? minorToDecimal(BigInt(line.plannedMinor), page.digits) : '');
  const [task, setTask] = useState<string>(line?.taskId ?? 'rest');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const minor = typedMinor(planned, page.digits);
  const valid = name.trim().length > 0 && minor !== null && minor >= 0n;
  const save = useMutation({
    mutationFn: () => {
      const input = { name: name.trim(), category: category.trim() || null, role: role.trim() || null, plannedMinor: minor!.toString(), taskId: task === 'rest' ? null : task };
      return line ? client.budget.updateLine.mutate({ id: line.id, version: line.version, line: input }) : client.budget.addLine.mutate({ projectId: project!.id, line: input });
    },
    onSuccess: async () => {
      await refresh();
      toast.success(b.saved);
      onClose();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const remove = useMutation({
    mutationFn: () => client.budget.removeLine.mutate({ id: line!.id, version: line!.version }),
    onSuccess: async () => {
      await refresh();
      toast.success(b.removed);
      setConfirmRemove(false);
      onClose();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const taken = new Set(page.lines.filter((l) => l.id !== line?.id && l.taskId).map((l) => l.taskId));
  return (
    <>
      <Sheet
        open={open && !confirmRemove}
        onClose={onClose}
        title={line ? b.editLine : b.addLine}
        footer={
          <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
            <Button label={b.save} variant="primary" disabled={!valid} loading={save.isPending} onPress={() => save.mutate()} />
            {line && BigInt(line.spentMinor) === 0n && page.costs.every((c) => c.lineId !== line.id) ? <Button label={b.removeLine} variant="destructive" onPress={() => setConfirmRemove(true)} /> : null}
          </View>
        }
      >
        <View style={{ gap: space[4] }}>
          <TextField label={b.lineName} help={b.lineNameHelp} value={name} onChangeText={setName} maxLength={200} />
          <TextField label={b.planned} help={interpolate(b.amountHelp, { currency: page.currency })} value={planned} onChangeText={setPlanned} inputMode="decimal" />
          <TextField label={b.category} value={category} onChangeText={setCategory} maxLength={100} />
          <TextField label={b.role} help={b.roleHelp} value={role} onChangeText={setRole} maxLength={200} />
          <RadioGroup<string>
            label={b.countsField}
            value={task}
            onChange={setTask}
            options={[
              { value: 'rest', label: b.countsRest, hint: b.countsHelp },
              ...page.tasks.filter((x) => x.level <= 2 && !taken.has(x.id)).map((x) => ({ value: x.id, label: x.level > 1 ? `· ${x.name}` : x.name })),
            ]}
          />
        </View>
      </Sheet>
      <ConfirmDialog open={confirmRemove} title={b.removeLine} confirmLabel={b.removeLine} destructive busy={remove.isPending} onConfirm={() => remove.mutate()} onCancel={() => setConfirmRemove(false)} />
    </>
  );
}

function Costs({ page, line, onExport }: { page: BudgetPage; line: string | null; onExport: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const money = useMoney(page);
  const b = t.m.money.budget;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<BudgetCost | null>(null);
  const [undoing, setUndoing] = useState<BudgetPage['imports'][number] | null>(null);
  const names = new Map(page.lines.map((l) => [l.id, l.name]));
  const shown = line ? page.costs.filter((c) => c.lineId === line) : page.costs;
  const undo = useMutation({
    mutationFn: (id: string) => client.budget.undoImport.mutate({ id }),
    onSuccess: async () => {
      await refresh();
      toast.success(b.undone);
      setUndoing(null);
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const source = (c: BudgetCost) => (c.source === 'import' ? interpolate(b.fromImport, { file: isolate(c.importName ?? '') }) : interpolate(b.typedBy, { name: c.typedBy ?? '' }));
  return (
    <View style={{ gap: space[6] }}>
      {/* The page's header already says costs are by line, never by person. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
        <Button label={b.addCost} icon={PlusIcon} size="small" onPress={() => setAdding(true)} />
        {page.costs.length > 0 ? <Button label={t.m.registerPages.export} icon={DownloadSimpleIcon} size="small" onPress={onExport} /> : null}
        {line ? <Button label={b.allLines} variant="quiet" size="small" onPress={() => router.setParams({ line: undefined })} /> : null}
      </View>
      {page.imports.length > 0 ? (
        <Group title={b.imports}>
          {page.imports.map((i) => (
            <GroupRow
              key={i.id}
              title={interpolate(b.importLine, { file: isolate(i.fileName), kept: String(i.rowsKept), read: String(i.rowsRead), total: money(i.totalMinor) })}
              titleLang={t.locale}
              subtitle={interpolate(b.importBy, { name: i.importedBy, date: formatDate(t.locale, i.importedOn, 'medium') })}
              trailing={<Text variant="body" tone="link">{b.undoImport}</Text>}
              description={b.undoImport}
              onPress={() => setUndoing(i)}
            />
          ))}
        </Group>
      ) : null}
      <Group title={line ? interpolate(b.costsOfLine, { line: names.get(line) ?? '' }) : b.views.costs}>
        {shown.length === 0 ? (
          <GroupRow title={line ? b.noCosts : b.noCostsAll} />
        ) : (
          shown.map((c) => (
            <GroupRow
              key={c.id}
              title={c.description}
              subtitle={detailLine(t.locale, [names.get(c.lineId), formatDate(t.locale, c.incurredOn, 'medium'), source(c)])}
              // Beside the amount a phone's row is narrow, so the details wrap in full rather than being cut.
              subtitleLines={t.layout === 'phone' ? 4 : 2}
              trailing={<Text variant="body" tabular tone={c.amountMinor.startsWith('-') ? 'muted' : 'primary'}>{money(c.amountMinor)}</Text>}
              description={money(c.amountMinor)}
              onPress={c.source === 'typed' ? () => setEditing(c) : undefined}
            />
          ))
        )}
      </Group>
      <CostSheet open={adding} onClose={() => setAdding(false)} page={page} cost={null} defaultLine={line} />
      {editing ? <CostSheet open onClose={() => setEditing(null)} page={page} cost={editing} defaultLine={null} /> : null}
      <ConfirmDialog
        open={!!undoing}
        title={undoing ? interpolate(b.undoTitle, { file: isolate(undoing.fileName) }) : ''}
        body={undoing ? interpolate(b.undoBody, { count: String(undoing.rowsKept) }) : ''}
        confirmLabel={b.undoImport}
        destructive
        busy={undo.isPending}
        onConfirm={() => undoing && undo.mutate(undoing.id)}
        onCancel={() => setUndoing(null)}
      />
    </View>
  );
}

/** Typing a cost: its line, the day it was incurred, what it was for (never who), the amount and finance's reference. */
function CostSheet({ open, onClose, page, cost, defaultLine }: { open: boolean; onClose: () => void; page: BudgetPage; cost: BudgetCost | null; defaultLine: string | null }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const { project } = useSession();
  const b = t.m.money.budget;
  const [lineId, setLineId] = useState(cost?.lineId ?? defaultLine ?? page.lines[0]?.id ?? '');
  const [on, setOn] = useState(cost?.incurredOn ?? '');
  const [description, setDescription] = useState(cost?.description ?? '');
  const [amount, setAmount] = useState(cost ? minorToDecimal(BigInt(cost.amountMinor), page.digits) : '');
  const [reference, setReference] = useState(cost?.reference ?? '');
  const day = parseDay(on);
  const minor = typedMinor(amount, page.digits);
  const valid = !!lineId && !!day && description.trim().length > 0 && minor !== null && minor !== 0n;
  const save = useMutation({
    mutationFn: () => {
      const input = { lineId, amountMinor: minor!.toString(), incurredOn: day!, description: description.trim(), reference: reference.trim() || null };
      return cost ? client.budget.updateCost.mutate({ id: cost.id, version: cost.version, cost: input }) : client.budget.addCost.mutate({ projectId: project!.id, cost: input });
    },
    onSuccess: async () => {
      await refresh();
      toast.success(b.saved);
      onClose();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const remove = useMutation({
    mutationFn: () => client.budget.removeCost.mutate({ id: cost!.id, version: cost!.version }),
    onSuccess: async () => {
      await refresh();
      toast.success(b.removed);
      onClose();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={cost ? b.costSheet : b.addCost}
      footer={
        <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
          <Button label={b.save} variant="primary" disabled={!valid} loading={save.isPending} onPress={() => save.mutate()} />
          {cost ? <Button label={b.removeCost} variant="destructive" loading={remove.isPending} onPress={() => remove.mutate()} /> : null}
        </View>
      }
    >
      <View style={{ gap: space[4] }}>
        <RadioGroup<string> label={b.costLine} value={lineId} onChange={setLineId} options={page.lines.map((l) => ({ value: l.id, label: l.name }))} />
        <DateField label={b.incurredOn} value={on} onChangeText={setOn} />
        <TextField label={b.description} help={b.descriptionHelp} value={description} onChangeText={setDescription} maxLength={500} />
        <TextField label={b.amount} help={interpolate(b.amountHelp, { currency: page.currency })} value={amount} onChangeText={setAmount} inputMode="decimal" />
        <TextField label={b.reference} value={reference} onChangeText={setReference} maxLength={100} />
      </View>
    </Sheet>
  );
}
