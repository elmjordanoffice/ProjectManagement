/**
 * Plan → Contract → Dates (docs/living-plans.md 4.1; docs/spaces-and-registers.md 3.3): every date the contract sets, in its
 * groups, with where it comes from, who owes it and when its reminder starts. Dates are computed by
 * the server on every read; nothing here works one out. The manager and co-manager mark, set and
 * stop rules; keeping a fact off the calendar is the project manager's call.
 */
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { CALENDAR_GROUPS, type CalendarGroup, type DueMarkStatus, type DueRule, type FactLink } from '@almodeer/domain';
import { formatNumber, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { isolate } from '../plan/format';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  MenuItem,
  MenuSection,
  Popover,
  Sheet,
  Skeleton,
  Status,
  Tag,
  Text,
  TextField,
  useToast,
  type PressRef,
} from '../ui';
import {
  ArrowCounterClockwiseIcon,
  ArrowRightIcon,
  CalendarDotsIcon,
  CheckCircleIcon,
  DotsThreeIcon,
  MinusCircleIcon,
  PencilSimpleIcon,
  PlusIcon,
  ScrollIcon,
  TrashIcon,
} from '../ui/icons';
import { ClauseRuleSheet } from './ClauseRuleSheet';
import { ContractSetupSheet } from './ContractSetupSheet';
import { livingErrorText, useDatesView, useDeliveries, useManages, usePrepareOnOpen, useRefreshLiving, type CalendarRowView, type DatesView as DatesData } from './data';
import { PaymentEventSheet } from './PaymentEventSheet';
import { IssueNotice } from './IssueNotice';
import { EditRuleSheet, FactRuleSheet } from './RuleSheet';
import { markTarget } from './rules';
import { calendarLine, fullDay, monthWords, readsAs, reminderWords, rowTitle, rowWhen, sourceWords, stateWords } from './words';

type Open =
  | { kind: 'fact'; factId: string; label: string; ruleId?: string; version?: number; issueIds?: readonly string[] }
  | { kind: 'edit'; rule: DueRule; version: number; issueIds: readonly string[] }
  | { kind: 'clause' }
  | { kind: 'contract' }
  | { kind: 'mark'; rule: DueRule; on: string; status: DueMarkStatus }
  | { kind: 'stop'; rule: DueRule; version: number }
  | { kind: 'keepOff'; factId: string; label: string }
  | { kind: 'payment'; fact: FactLink };

export function DatesView() {
  const t = useTheme();
  const manages = useManages();
  const view = useDatesView();
  const [open, setOpen] = useState<Open | null>(null);
  usePrepareOnOpen();

  if (!manages) return <EmptyState icon={CalendarDotsIcon} title={t.m.dates.hiddenTitle} body={t.m.dates.hiddenBody} />;
  if (view.isPending) {
    return (
      <Card padding={space[4]}>
        <View style={{ gap: space[3] }} aria-busy>
          <Skeleton width="50%" />
          <Skeleton width="80%" />
          <Skeleton width="65%" />
        </View>
      </Card>
    );
  }
  if (!view.data) return <ErrorState onRetry={() => void view.refetch()} detail={view.error?.message} />;
  const data = view.data;
  const shown = CALENDAR_GROUPS.filter((g) => data.groups[g].length > 0 || (g === 'when_it_happens' && hasPayment(data)));
  const empty = shown.length === 0 && data.offCalendar.length === 0;
  const pm = data.isProjectManager;
  // A repeating rule that relies on an open issue would repeat the same notice on every date: the
  // first date of each rule carries it, and the later ones keep the "Open issue" label.
  const noticeOn = new Set<CalendarRowView>();
  const seen = new Set<string>();
  for (const g of shown) {
    for (const row of data.groups[g]) {
      if (row.issueIds.length === 0) continue;
      const key = `${row.rule?.id ?? row.fact?.id ?? row.label}:${row.issueIds.join(',')}`;
      if (seen.has(key)) continue;
      seen.add(key);
      noticeOn.add(row);
    }
  }

  return (
    <View style={{ gap: space[6] }}>
      <Header data={data} onContract={() => setOpen({ kind: 'contract' })} onClause={() => setOpen({ kind: 'clause' })} />
      {empty ? (
        <EmptyState icon={CalendarDotsIcon} title={t.m.dates.noneTitle} body={t.m.dates.noneBody} />
      ) : (
        shown.map((g) => (
          <Group key={g} group={g} data={data}>
            {g === 'when_it_happens' && hasPayment(data) ? <Instalments data={data} onPrepare={(fact) => setOpen({ kind: 'payment', fact })} /> : null}
            {data.groups[g].length > 0 ? <Rows group={g} data={data} noticeOn={noticeOn} onOpen={setOpen} /> : null}
          </Group>
        ))
      )}
      {data.offCalendar.length > 0 ? (
        <OffCalendar data={data} onPut={(o) => o.factId && setOpen({ kind: 'fact', factId: o.factId, label: o.label, ruleId: o.id, version: o.version })} />
      ) : null}
      {open?.kind === 'fact' ? (
        <FactRuleSheet factId={open.factId} label={open.label} ruleId={open.ruleId} version={open.version} issueIds={open.issueIds} onClose={() => setOpen(null)} />
      ) : null}
      {open?.kind === 'edit' ? <EditRuleSheet rule={open.rule} version={open.version} issueIds={open.issueIds} onClose={() => setOpen(null)} /> : null}
      {open?.kind === 'clause' ? <ClauseRuleSheet onClose={() => setOpen(null)} /> : null}
      {open?.kind === 'contract' ? <ContractSetupSheet onClose={() => setOpen(null)} /> : null}
      {open?.kind === 'mark' ? <MarkSheet rule={open.rule} on={open.on} status={open.status} onClose={() => setOpen(null)} /> : null}
      {open?.kind === 'stop' ? <StopDialog rule={open.rule} version={open.version} onClose={() => setOpen(null)} /> : null}
      {open?.kind === 'keepOff' && pm ? <KeepOffSheet factId={open.factId} label={open.label} onClose={() => setOpen(null)} /> : null}
      {open?.kind === 'payment' && pm ? <PaymentEventSheet fact={open.fact} today={data.today} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}

/** The payment terms sit under "When it happens": the instalments, and how long there is to pay. */
const hasPayment = (data: DatesData) => data.instalments.length + data.paymentPeriods.length > 0;

/** The calendar line, About the contract, and a date from a clause. */
function Header({ data, onContract, onClause }: { data: DatesData; onContract: () => void; onClause: () => void }) {
  const t = useTheme();
  // Side by side only on a desktop: on a tablet the two buttons would squeeze the text into a narrow column.
  const wide = t.layout === 'desktop';
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'center' : 'stretch', gap: space[3] }}>
        <View style={{ flex: wide ? 1 : undefined, gap: space[1] }}>
          <Text variant="body" tone="muted">
            {t.m.dates.subtitle}
          </Text>
          <Text variant="footnote" tone="muted">
            {calendarLine(t.locale, t.m, data.workingWeekdays, data.holidays)}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          <Button label={t.m.dates.aboutContract} icon={ScrollIcon} onPress={onContract} />
          <Button label={t.m.dates.fromClause} icon={PlusIcon} variant="quiet" onPress={onClause} />
        </View>
      </View>
      {!data.setupConfirmed ? (
        <Notice action={<Button label={t.m.contractSetup.open} size="small" onPress={onContract} />}>{t.m.contractSetup.confirmFirst}</Notice>
      ) : null}
    </View>
  );
}

function Group({ group, data, children }: { group: CalendarGroup; data: DatesData; children: ReactNode }) {
  const t = useTheme();
  const count = data.groups[group].length;
  return (
    <View role="region" aria-label={t.m.dates.groups[group]} style={{ gap: space[3] }}>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Text variant="title2" level={2}>
            {t.m.dates.groups[group]}
          </Text>
          {count > 0 ? <Tag label={formatNumber(t.locale, count)} /> : null}
        </View>
        <Text variant="footnote" tone="muted">
          {t.m.dates.groupHints[group]}
        </Text>
      </View>
      {children}
    </View>
  );
}

/** The rows of a group; "Later" is split by month so a long calendar stays easy to scan. */
function Rows({ group, data, noticeOn, onOpen }: { group: CalendarGroup; data: DatesData; noticeOn: ReadonlySet<CalendarRowView>; onOpen: (o: Open) => void }) {
  const t = useTheme();
  const rows = data.groups[group];
  const months = group === 'later' ? [...new Set(rows.map((r) => r.month ?? ''))] : [''];
  return (
    <Card padding={space[2]}>
      {months.map((month) => (
        <View key={month || 'all'}>
          {month ? (
            <Text variant="caption" weight="600" tone="muted" level={3} style={{ paddingHorizontal: space[3], paddingTop: space[3], paddingBottom: space[1] }}>
              {monthWords(t.locale, month)}
            </Text>
          ) : null}
          <View role="list" aria-label={month ? monthWords(t.locale, month) : t.m.dates.groups[group]}>
            {rows
              .filter((r) => !month || r.month === month)
              .map((row, i) => (
                <DateRow
                  key={`${row.rule?.id ?? row.fact?.id ?? row.label}-${row.occurrence?.on ?? i}-${row.occurrence?.subject?.id ?? ''}`}
                  row={row}
                  data={data}
                  issueNotice={noticeOn.has(row)}
                  onOpen={onOpen}
                />
              ))}
          </View>
        </View>
      ))}
    </Card>
  );
}

function DateRow({ row, data, issueNotice, onOpen }: { row: CalendarRowView; data: DatesData; issueNotice: boolean; onOpen: (o: Open) => void }) {
  const t = useTheme();
  const router = useRouter();
  const sheet = useTaskSheet();
  const deliveries = useDeliveries();
  const phone = t.layout === 'phone';
  const anchor = useRef<PressRef | null>(null);
  const [menu, setMenu] = useState(false);
  const unmark = useUnmark();
  const title = rowTitle(t.m, row);
  const o = row.occurrence;
  const tasks = useMemo(() => new Map(row.planTask ? [[row.planTask.id, row.planTask.name]] : []), [row.planTask]);
  const reminder = reminderWords(t.locale, t.m, row);
  const state = o ? stateWords(t.locale, t.m, o) : null;
  const version = row.rule ? data.versions[row.rule.id] : undefined;
  const pm = data.isProjectManager;

  // A review window opens the milestone it follows; a delivery's id is not a task's.
  const reviewTask = o?.subject?.kind === 'acceptance' ? deliveries.data?.deliveries.find((d) => d.id === o.subject!.id)?.task.id : undefined;
  const planTask = row.planTask?.id ?? (o?.subject?.kind === 'task' ? o.subject.id : undefined) ?? reviewTask;
  const request = o?.subject?.kind === 'payment' ? o.subject.id : undefined;
  const rule = row.source === 'fact' || row.source === 'rule' ? row.rule : null;
  const target = markTarget(row);
  const read = row.group === 'needs_a_date' && row.fact ? data.reads[row.fact.id] : undefined;
  const when = rowWhen(t.locale, t.m, row, tasks, read ? readsAs(t.locale, t.m, read, data.today) : null);
  // A rule's row that stands for a task of the plan under another name says which; a rule counted from a task already names it.
  const planName = row.planTask && row.planTask.name !== title && row.rule?.anchor?.kind !== 'task_start' && row.rule?.anchor?.kind !== 'task_finish' ? row.planTask.name : null;
  const needsRule = row.group === 'needs_a_date' && !rule && row.fact;

  const close = (then: () => void) => () => {
    setMenu(false);
    then();
  };
  const items: ReactNode[] = [];
  if (target && !o?.mark) {
    items.push(<MenuItem key="done" icon={CheckCircleIcon} label={t.m.dates.markDone} onPress={close(() => onOpen({ kind: 'mark', ...target, status: 'done' }))} />);
    items.push(<MenuItem key="nn" icon={MinusCircleIcon} label={t.m.dates.markNotNeeded} onPress={close(() => onOpen({ kind: 'mark', ...target, status: 'not_needed' }))} />);
  }
  if (target && o?.mark) {
    items.push(<MenuItem key="undo" icon={ArrowCounterClockwiseIcon} label={t.m.dates.undo} onPress={close(() => unmark.mutate({ ruleId: target.rule.id, occursOn: target.on }))} />);
  }
  if (planTask) items.push(<MenuItem key="task" icon={ArrowRightIcon} label={t.m.dates.openTask} onPress={close(() => sheet.open(planTask))} />);
  if (request) items.push(<MenuItem key="req" icon={ArrowRightIcon} label={t.m.dates.openRequest} onPress={close(() => router.push(`/plan/documents/outgoing/${request}`))} />);
  if (rule && version !== undefined) {
    items.push(<MenuItem key="change" icon={PencilSimpleIcon} label={t.m.dates.changeRule} onPress={close(() => onOpen({ kind: 'edit', rule, version, issueIds: row.issueIds }))} />);
    items.push(<MenuItem key="stop" icon={TrashIcon} destructive label={t.m.dates.stopRule} onPress={close(() => onOpen({ kind: 'stop', rule, version }))} />);
  }
  const menuLabel = interpolate(t.m.dates.actionsFor, { label: title });

  return (
    <View role="listitem" style={{ paddingVertical: space[3], paddingHorizontal: space[3], gap: space[2], borderRadius: radius.s }}>
      <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
            <Text variant="body" weight="600" autoDirection style={{ flexShrink: 1 }}>
              {title}
            </Text>
            {state ? <Status tone="ink" label={state} /> : null}
            {row.linkState === 'changed' ? <Status tone="amber" label={t.m.dates.checkAgain} /> : null}
            {row.issueIds.length > 0 ? <Status tone="amber" label={t.m.dates.openIssue} /> : null}
          </View>
          <Text variant="footnote" weight="500" tone={row.group === 'needs_a_date' ? 'muted' : 'primary'}>
            {when.when}
          </Text>
          {when.rule ? (
            <Text variant="caption" tone="muted">
              {when.rule}
            </Text>
          ) : null}
          {planName ? (
            <Text variant="caption" tone="muted">
              {interpolate(t.m.dates.inPlanAs, { name: planName })}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
            <Tag label={sourceWords(t.locale, t.m, row.sourceLabel)} />
            {row.owedBy ? (
              <Text variant="caption" tone="muted">
                {t.m.dates.owedBy[row.owedBy]}
              </Text>
            ) : null}
            {reminder ? (
              <Text variant="caption" tone={reminder.late ? 'danger' : 'muted'} weight={reminder.late ? '600' : '400'}>
                {reminder.text}
              </Text>
            ) : null}
          </View>
          {o?.mark?.note ? (
            <Text variant="caption" tone="muted" autoDirection>
              {o.mark.note}
            </Text>
          ) : null}
          {row.linkState === 'changed' ? (
            <Text variant="caption" tone="muted">
              {t.m.dates.checkAgainHint}
            </Text>
          ) : null}
        </View>
        {items.length > 0 ? (
          <>
            <IconButton ref={anchor} icon={DotsThreeIcon} label={menuLabel} aria-haspopup="menu" onPress={() => setMenu(true)} />
            <Popover open={menu} onClose={() => setMenu(false)} anchor={anchor} label={menuLabel} width={260}>
              <MenuSection>{items}</MenuSection>
            </Popover>
          </>
        ) : null}
      </View>
      {needsRule ? (
        <View style={{ flexDirection: phone ? 'column' : 'row', gap: space[2], alignItems: phone ? 'stretch' : 'center' }}>
          {/* Every row has these two buttons, so each is named with its row for someone moving from button to button. */}
          <Button
            label={t.m.dates.setRule}
            aria-label={interpolate(t.m.common.rowAction, { action: t.m.dates.setRule, label: title })}
            size="small"
            variant="secondary"
            icon={CalendarDotsIcon}
            onPress={() => onOpen({ kind: 'fact', factId: row.fact!.id, label: row.label, issueIds: row.issueIds })}
          />
          {pm ? (
            <Button
              label={t.m.dates.keepOff}
              aria-label={interpolate(t.m.common.rowAction, { action: t.m.dates.keepOff, label: title })}
              size="small"
              variant="quiet"
              onPress={() => onOpen({ kind: 'keepOff', factId: row.fact!.id, label: row.label })}
            />
          ) : null}
        </View>
      ) : null}
      {issueNotice ? <IssueNotice ids={row.issueIds} /> : null}
    </View>
  );
}

/**
 * The instalments and what released each one, then the days the contract gives to pay, which is no
 * instalment and takes no request; the project manager prepares a request for an event.
 */
function Instalments({ data, onPrepare }: { data: DatesData; onPrepare: (fact: FactLink) => void }) {
  const t = useTheme();
  return (
    <Card padding={space[4]}>
      <View style={{ gap: space[3] }}>
        {data.instalments.length > 0 ? <InstalmentList data={data} onPrepare={onPrepare} /> : null}
        {data.paymentPeriods.length > 0 ? (
          <View style={{ gap: space[1], paddingTop: data.instalments.length > 0 ? space[3] : 0, borderTopWidth: data.instalments.length > 0 ? 1 : 0, borderTopColor: t.c.line }}>
            <Text variant="headline" level={3}>
              {t.m.dates.paymentPeriodTitle}
            </Text>
            {data.paymentPeriods.map((p) => (
              <View key={p.id} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
                <Text variant="body" autoDirection style={{ flexShrink: 1 }}>
                  {pluralise(t.locale, t.m.dates.paymentPeriod, p.days, { trigger: isolate(t.locale, p.trigger) })}
                </Text>
                <Tag label={sourceWords(t.locale, t.m, { kind: 'clause', clause: p.clause })} />
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </Card>
  );
}

function InstalmentList({ data, onPrepare }: { data: DatesData; onPrepare: (fact: FactLink) => void }) {
  const t = useTheme();
  const router = useRouter();
  return (
    <>
      <View style={{ gap: 2 }}>
        <Text variant="headline" level={3}>
          {t.m.dates.instalmentsTitle}
        </Text>
        <Text variant="footnote" tone="muted">
          {t.m.dates.instalmentsHint}
        </Text>
      </View>
      <View role="list" style={{ gap: space[3] }}>
        {data.instalments.map((ins) => {
          const live = ins.requests.filter((r) => r.status !== 'cancelled');
          return (
            <View key={ins.fact.id} role="listitem" style={{ gap: space[1], paddingTop: space[3], borderTopWidth: 1, borderTopColor: t.c.line }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
                <Text variant="body" weight="500" autoDirection style={{ flexShrink: 1 }}>
                  {ins.fact.label}
                </Text>
                <Tag label={sourceWords(t.locale, t.m, { kind: 'clause', clause: ins.clause })} />
              </View>
              {live.map((r) => (
                <View key={r.id} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
                  <Text variant="footnote" tone="muted">
                    {interpolate(t.m.dates.requestLine, { number: String(r.sequence), status: t.m.outgoing.statuses[r.status as keyof typeof t.m.outgoing.statuses] ?? r.status })}
                    {r.fromDelivery ? ` · ${t.m.dates.fromDelivery}` : ''}
                  </Text>
                  <Button
                    label={t.m.dates.openRequest}
                    aria-label={interpolate(t.m.common.rowAction, { action: t.m.dates.openRequest, label: ins.fact.label })}
                    size="small"
                    variant="quiet"
                    icon={ArrowRightIcon}
                    iconEnd
                    iconDirectional
                    onPress={() => router.push(`/plan/documents/outgoing/${r.id}`)}
                  />
                </View>
              ))}
              {live.length === 0 && data.isProjectManager ? (
                data.setupConfirmed ? (
                  <View style={{ flexDirection: 'row' }}>
                    <Button
                      label={t.m.dates.prepareRequest}
                      aria-label={interpolate(t.m.common.rowAction, { action: t.m.dates.prepareRequest, label: ins.fact.label })}
                      size="small"
                      onPress={() => onPrepare(ins.fact)}
                    />
                  </View>
                ) : (
                  <Text variant="footnote" tone="muted">
                    {t.m.dates.setupFirst}
                  </Text>
                )
              ) : null}
            </View>
          );
        })}
      </View>
    </>
  );
}

function OffCalendar({ data, onPut }: { data: DatesData; onPut: (o: DatesData['offCalendar'][number]) => void }) {
  const t = useTheme();
  return (
    <View role="region" aria-label={t.m.dates.offCalendarTitle} style={{ gap: space[3] }}>
      <Text variant="title2" level={2}>
        {t.m.dates.offCalendarTitle}
      </Text>
      <Card padding={space[2]}>
        <View role="list">
          {data.offCalendar.map((o) => (
            <View key={o.id} role="listitem" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3], padding: space[3] }}>
              <View style={{ flex: 1, minWidth: 200, gap: 2 }}>
                <Text variant="body" weight="500" autoDirection>
                  {o.label}
                </Text>
                {o.note ? (
                  <Text variant="footnote" tone="muted" autoDirection>
                    {o.note}
                  </Text>
                ) : null}
              </View>
              {data.isProjectManager && o.factId ? (
                <Button label={t.m.dates.offCalendarPut} aria-label={interpolate(t.m.common.rowAction, { action: t.m.dates.offCalendarPut, label: o.label })} size="small" onPress={() => onPut(o)} />
              ) : null}
            </View>
          ))}
        </View>
      </Card>
    </View>
  );
}

function useUnmark() {
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const t = useTheme();
  return useMutation({
    mutationFn: (input: { ruleId: string; occursOn: string }) => client.dates.unmark.mutate(input),
    onSuccess: async () => {
      toast.success(t.m.dates.unmarked);
      await refresh();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });
}

/** Marks one date done or not needed, with an optional note. */
function MarkSheet({ rule, on, status, onClose }: { rule: DueRule; on: string; status: DueMarkStatus; onClose: () => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const phone = t.layout === 'phone';
  const [note, setNote] = useState('');
  const save = useMutation({
    mutationFn: () => client.dates.mark.mutate({ ruleId: rule.id, occursOn: on, status, note: note.trim() || null }),
    onSuccess: async () => {
      toast.success(t.m.dates.markSaved);
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(t.m.dates.markTitle[status], { label: rule.label })}
      description={interpolate(t.m.dates.markOn, { date: fullDay(t.locale, on) })}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={t.m.dates.markSave} variant="primary" loading={save.isPending} block={phone} onPress={() => save.mutate()} />
        </>
      }
    >
      <TextField label={t.m.dates.markNote} value={note} onChangeText={setNote} maxLength={500} multiline />
    </Sheet>
  );
}

function StopDialog({ rule, version, onClose }: { rule: DueRule; version: number; onClose: () => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const stop = useMutation({
    mutationFn: () => client.dates.stop.mutate({ id: rule.id, version }),
    onSuccess: async () => {
      toast.success(t.m.dates.stopped);
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });
  return (
    <ConfirmDialog
      open
      title={interpolate(t.m.dates.stopTitle, { label: rule.label })}
      body={t.m.dates.stopBody}
      confirmLabel={t.m.dates.stopRule}
      destructive
      busy={stop.isPending}
      onConfirm={() => stop.mutate()}
      onCancel={onClose}
    />
  );
}

/** The project manager keeps a confirmed fact off the calendar, saying why. */
function KeepOffSheet({ factId, label, onClose }: { factId: string; label: string; onClose: () => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const { project } = useSession();
  const phone = t.layout === 'phone';
  const [note, setNote] = useState('');
  const save = useMutation({
    mutationFn: () => client.dates.keepOff.mutate({ projectId: project!.id, factId, note: note.trim() }),
    onSuccess: async () => {
      toast.success(t.m.dates.keptOff);
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(t.m.dates.keepOffTitle, { label })}
      description={t.m.dates.keepOffBody}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={t.m.dates.keepOff} variant="primary" disabled={!note.trim()} loading={save.isPending} block={phone} onPress={() => save.mutate()} />
        </>
      }
    >
      <TextField label={t.m.dates.keepOffNote} value={note} onChangeText={setNote} maxLength={500} multiline />
    </Sheet>
  );
}
