/**
 * A decision's page (docs/living-plans.md section 10; docs/spaces-and-registers.md section 10): one
 * page with two addresses, /plan/decisions/[id] and /run/decisions/[id], whose header names the space
 * it was opened from. It holds the question, its options with where each came from and its
 * consequence (Deputy's, asked for on request, sit in Deputy's edge and recommend none), the choice
 * and its reason, what happened since, what has changed since it was decided, and how it turned out,
 * with the lesson that outcome drafts. Only the project manager decides; the co-manager prepares the
 * options and records outcomes. A client request's decision lives on its request's page.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { DECISION_OUTCOMES, type DecisionOutcome } from '@almodeer/domain';
import { formatDate, formatPercent, interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { WORKING_POLL_MS } from '../commitments/data';
import { parseDay } from '../lib/dates';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, DateField, ErrorState, Group, GroupRow, PageBack, PageHeader, PageSkeleton, RadioGroup, Sheet, Tag, Text, TextField, useToast } from '../ui';
import { PlusIcon, SealCheckIcon, TrashIcon } from '../ui/icons';
import { moneyErrorText, useRefreshMoney, type DecisionOptionView, type DecisionPage } from './data';
import { decisionLine, optionConsequence, optionLabel } from './decisionWords';
import { PeoplePicker } from './PeoplePicker';

export default function DecisionScreen({ space: where }: { space: 'plan' | 'run' }) {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const { project } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const w = t.m.money.decisions;
  const page = useQuery(trpc.decisions.get.queryOptions({ projectId: project?.id ?? '', id: id ?? '' }, { enabled: !!project && !!id, refetchInterval: (q) => (q.state.data?.deputy?.running ? WORKING_POLL_MS : false) }));
  const backHref = (where === 'plan' ? '/plan/decisions' : '/run/decisions') as Href;
  const back = <PageBack label={w.back[where]} onPress={() => router.push(backHref)} style={{ marginBottom: space[3] }} />;
  if (page.isPending) return <PageSkeleton rows={4} />;
  if (!page.data) {
    return (
      <View>
        {back}
        <ErrorState message={moneyErrorText(t, page.error) || w.notFound} onRetry={() => void page.refetch()} />
      </View>
    );
  }
  const p = page.data;
  if (p.decision.changeRequestId) return <Redirect href={`/plan/scope/changes/${p.decision.changeRequestId}` as Href} />;
  return (
    <View>
      {back}
      <PageHeader eyebrow={w.eyebrow[where]} fact={decisionLine(t.m, t.locale, p.decision)} title={p.decision.question} />
      <View style={{ gap: space[6] }}>
        <About page={p} />
        <Options page={p} />
        {p.decision.status === 'decided' ? <Decided page={p} /> : <Deciding page={p} />}
        {p.canManage && p.decision.status === 'open' && p.decision.kind === 'general' ? <Remove page={p} backHref={backHref} /> : null}
      </View>
    </View>
  );
}

function About({ page }: { page: DecisionPage }) {
  const t = useTheme();
  const w = t.m.money.decisions;
  const d = page.decision;
  if (!d.context && !page.task && d.involved.length === 0) return null;
  return (
    <Group>
      {d.context ? <GroupRow title={w.contextTitle} subtitle={d.context} /> : null}
      {page.task ? <GroupRow title={w.taskTitle} subtitle={page.task.name} /> : null}
      {d.involved.length > 0 ? <GroupRow title={w.involved} subtitle={d.involved.map((x) => x.name).join(t.locale === 'ar' ? '، ' : ', ')} /> : null}
    </Group>
  );
}

function OptionCard({ page, option }: { page: DecisionPage; option: DecisionOptionView }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const w = t.m.money.decisions;
  const chosen = page.decision.chosen?.id === option.id;
  const consequence = optionConsequence(t.m, option);
  const remove = useMutation({
    mutationFn: () => client.decisions.removeOption.mutate({ id: page.decision.id, version: page.decision.version, optionId: option.id }),
    onSuccess: () => refresh(),
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  return (
    <Card deputy={option.origin === 'deputy'} padding={space[4]}>
      <View style={{ gap: space[2] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
          <Text variant="headline" level={3} style={{ flex: 1, minWidth: 0 }} autoDirection>
            {optionLabel(t.m, option)}
          </Text>
          {chosen ? <Tag label={w.chosen} /> : null}
          <Tag label={t.m.money.origins[option.origin]} outline />
        </View>
        {consequence ? (
          <Text variant="body" autoDirection>
            {consequence}
          </Text>
        ) : null}
        {option.why ? (
          <Text variant="footnote" tone="muted" autoDirection>
            {interpolate(w.why, { why: option.why })}
          </Text>
        ) : null}
        {option.cites && option.cites.length > 0 ? (
          <Text variant="footnote" tone="muted">
            {interpolate(w.cites, { list: option.cites.map((c) => c.label).join(t.locale === 'ar' ? '، ' : '; ') })}
          </Text>
        ) : null}
        {page.canManage && page.decision.status === 'open' && option.origin !== 'code' ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={w.removeOption} icon={TrashIcon} size="small" variant="quiet" loading={remove.isPending} onPress={() => remove.mutate()} />
          </View>
        ) : null}
      </View>
    </Card>
  );
}

function Options({ page }: { page: DecisionPage }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const w = t.m.money.decisions;
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [consequence, setConsequence] = useState('');
  const open = page.decision.status === 'open';
  const ask = useMutation({
    mutationFn: () => client.decisions.askDeputy.mutate({ id: page.decision.id, language: t.locale }),
    onSuccess: async () => {
      toast.success(w.deputyQueued);
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const add = useMutation({
    mutationFn: () => client.decisions.addOption.mutate({ id: page.decision.id, version: page.decision.version, label: label.trim(), consequence: consequence.trim() || null }),
    onSuccess: async () => {
      setAdding(false);
      setLabel('');
      setConsequence('');
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const deputy = page.deputy;
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="headline" level={2}>
        {w.options}
      </Text>
      {page.options.length === 0 ? (
        <Text variant="body" tone="muted">
          {w.noOptions}
        </Text>
      ) : (
        page.options.map((o) => <OptionCard key={o.id} page={page} option={o} />)
      )}
      {deputy && open ? (
        <View style={{ gap: space[2] }}>
          {deputy.running ? <Notice tone="deputy" busy>{w.deputyAsking}</Notice> : null}
          {deputy.failed && !deputy.running ? <Notice tone="warning">{w.deputyFailed}</Notice> : null}
          {!deputy.available ? (
            <Text variant="footnote" tone="muted">
              {w.deputyOff}
            </Text>
          ) : null}
          {deputy.questions.length > 0 ? (
            <Card deputy padding={space[4]}>
              <View style={{ gap: space[2] }}>
                <Text variant="headline" level={3}>
                  {w.questions}
                </Text>
                {deputy.questions.map((q) => (
                  <Text key={q} variant="body" autoDirection>
                    {`• ${q}`}
                  </Text>
                ))}
                <Text variant="footnote" tone="muted">
                  {[deputy.kept !== null ? interpolate(w.keptDropped, { kept: String(deputy.kept), dropped: String(deputy.dropped ?? 0) }) : null, deputy.handWritten ? w.handWritten : null, w.deputyNever].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </Card>
          ) : null}
        </View>
      ) : null}
      {page.canManage && open ? (
        <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
          <Button label={w.addOption} icon={PlusIcon} variant="secondary" onPress={() => setAdding(true)} />
          {deputy?.available ? <Button label={page.options.some((o) => o.origin === 'deputy') ? w.askDeputyAgain : w.askDeputy} variant="secondary" loading={ask.isPending || deputy.running} onPress={() => ask.mutate()} /> : null}
        </View>
      ) : null}
      <Sheet open={adding} onClose={() => setAdding(false)} title={w.addOption} footer={<Button label={t.m.money.budget.save} variant="primary" disabled={!label.trim()} loading={add.isPending} onPress={() => add.mutate()} />}>
        <View style={{ gap: space[4] }}>
          <TextField label={w.optionLabel} value={label} onChangeText={setLabel} maxLength={500} />
          <TextField label={w.optionConsequence} value={consequence} onChangeText={setConsequence} multiline maxLength={1000} />
        </View>
      </Sheet>
    </View>
  );
}

/** The project manager decides: one option, a reason, who agreed and when to look back. */
function Deciding({ page }: { page: DecisionPage }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const w = t.m.money.decisions;
  const [open, setOpen] = useState(false);
  const [option, setOption] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [agreed, setAgreed] = useState<string[]>([]);
  const [lookBack, setLookBack] = useState('');
  const lookBackDay = lookBack.trim() ? parseDay(lookBack) : null;
  const valid = !!option && reason.trim().length > 0 && (lookBack.trim() === '' || (lookBackDay !== null && lookBackDay >= page.today));
  const decide = useMutation({
    mutationFn: () =>
      client.decisions.decide.mutate({ id: page.decision.id, version: page.decision.version, optionId: option!, reason: reason.trim(), agreedWith: agreed, lookBackOn: lookBackDay, language: t.locale }),
    onSuccess: async () => {
      setOpen(false);
      toast.success(w.decided);
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  if (!page.canDecide) {
    return page.canManage ? (
      <Text variant="footnote" tone="muted">
        {w.onlyPm}
      </Text>
    ) : null;
  }
  return (
    <View style={{ alignItems: 'flex-start' }}>
      <Button label={w.decide} icon={SealCheckIcon} variant="primary" disabled={page.options.length === 0} onPress={() => setOpen(true)} />
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={interpolate(w.decideTitle, { question: page.decision.question })}
        width={620}
        footer={<Button label={w.decide} variant="primary" disabled={!valid} loading={decide.isPending} onPress={() => decide.mutate()} />}
      >
        <View style={{ gap: space[4] }}>
          <RadioGroup<string> label={w.choose} value={option} onChange={setOption} options={page.options.map((o) => ({ value: o.id, label: optionLabel(t.m, o), hint: optionConsequence(t.m, o) ?? undefined }))} />
          <TextField label={w.reason} help={w.reasonHelp} value={reason} onChangeText={setReason} multiline maxLength={2000} />
          <PeoplePicker label={w.agreedWith} value={agreed} onChange={setAgreed} />
          <DateField label={w.lookBackField} help={w.lookBackHelp} value={lookBack} onChangeText={setLookBack} />
        </View>
      </Sheet>
    </View>
  );
}

function Decided({ page }: { page: DecisionPage }) {
  const t = useTheme();
  const w = t.m.money.decisions;
  const d = page.decision;
  const day = (iso: string) => formatDate(t.locale, iso, 'long');
  return (
    <View style={{ gap: space[5] }}>
      <Card padding={space[5]}>
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" tone="muted">
            {w.chosen}
          </Text>
          <Text variant="headline" level={2} autoDirection>
            {d.chosen ? optionLabel(t.m, d.chosen) : ''}
          </Text>
          <Text variant="body" autoDirection>
            {d.reason}
          </Text>
          <Text variant="footnote" tone="muted">
            {[interpolate(w.decidedBy, { name: d.decidedBy ?? '', date: day(d.decidedOn!) }), d.agreed.length > 0 ? interpolate(w.agreed, { names: d.agreed.map((x) => x.name).join(t.locale === 'ar' ? '، ' : ', ') }) : null, d.lookBackOn ? interpolate(w.lookBackOn, { date: day(d.lookBackOn) }) : null]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      </Card>
      {page.task || page.change ? (
        <View style={{ gap: space[2] }}>
          <Text variant="headline" level={2}>
            {w.happened}
          </Text>
          {page.task ? (
            <Text variant="body">
              {interpolate(w.taskProgress, { task: page.task.name, percent: formatPercent(t.locale, page.task.percent / 100), date: page.task.finish ? day(page.task.finish) : '' })}
            </Text>
          ) : null}
        </View>
      ) : null}
      {page.changed ? (
        <View style={{ gap: space[2] }}>
          <Text variant="headline" level={2}>
            {w.changed}
          </Text>
          {page.changed.length === 0 ? (
            <Text variant="body" tone="muted">
              {w.noChange}
            </Text>
          ) : (
            page.changed.map((c, i) => (
              <Text key={i} variant="body">
                {changeWords(t, c)}
              </Text>
            ))
          )}
        </View>
      ) : null}
      <Outcome page={page} />
    </View>
  );
}

function changeWords(t: ReturnType<typeof useTheme>, c: NonNullable<DecisionPage['changed']>[number]): string {
  const w = t.m.money.decisions.changes;
  const day = (iso: string | null) => (iso ? formatDate(t.locale, iso, 'medium') : '');
  const name = c.name ?? '';
  switch (c.kind) {
    case 'fact':
      return interpolate(c.state === 'gone' ? w.factGone : w.factChanged, { name });
    case 'due':
      return c.to ? interpolate(w.dueMoved, { name, from: day(c.from), to: day(c.to) }) : interpolate(w.dueGone, { name });
    case 'task':
      return c.to ? interpolate(w.taskMoved[c.field], { name, from: day(c.from), to: day(c.to) }) : interpolate(w.taskCleared, { name, field: t.m.money.decisions.fields[c.field] });
    case 'taskGone':
      return w.taskGone;
  }
}

/** How it turned out: recorded by a manager once decided; an outcome other than as expected drafts a lesson to confirm. */
function Outcome({ page }: { page: DecisionPage }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const w = t.m.money.decisions;
  const d = page.decision;
  const [outcome, setOutcome] = useState<DecisionOutcome | null>(null);
  const [note, setNote] = useState('');
  const record = useMutation({
    mutationFn: () => client.decisions.recordOutcome.mutate({ id: d.id, version: d.version, outcome: outcome!, note: note.trim() || null }),
    onSuccess: async () => {
      toast.success(w.outcomeSaved);
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const confirm = useMutation({
    mutationFn: () => client.registers.confirm.mutate({ table: 'register_entry', id: page.lesson!.id, version: page.lesson!.version }),
    onSuccess: async () => {
      toast.success(w.lessonDone);
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="headline" level={2}>
        {w.outcome}
      </Text>
      {d.outcome ? (
        <Card padding={space[4]}>
          <View style={{ gap: space[1] }}>
            <Text variant="body" weight="600">
              {w.outcomes[d.outcome]}
            </Text>
            {d.outcomeNote ? (
              <Text variant="body" autoDirection>
                {d.outcomeNote}
              </Text>
            ) : null}
            {d.outcomeOn ? (
              <Text variant="footnote" tone="muted">
                {[d.outcomeBy, formatDate(t.locale, d.outcomeOn, 'long')].filter(Boolean).join(' · ')}
              </Text>
            ) : null}
          </View>
        </Card>
      ) : page.canManage ? (
        <View style={{ gap: space[3] }}>
          <RadioGroup<DecisionOutcome> label={w.outcomeField} value={outcome} onChange={setOutcome} options={DECISION_OUTCOMES.map((o) => ({ value: o, label: w.outcomes[o] }))} />
          <TextField label={w.outcomeNote} value={note} onChangeText={setNote} multiline maxLength={2000} />
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={w.recordOutcome} variant="secondary" disabled={!outcome} loading={record.isPending} onPress={() => record.mutate()} />
          </View>
        </View>
      ) : null}
      {page.lesson ? (
        page.lesson.state === 'draft' ? (
          <Notice tone="info" action={page.canManage ? <Button label={w.confirmLesson} variant="secondary" size="small" loading={confirm.isPending} onPress={() => confirm.mutate()} /> : undefined}>
            {`${w.lessonDrafted}: ${page.lesson.title}. ${w.lessonDraftedBody}`}
          </Notice>
        ) : (
          <Text variant="body">{interpolate(w.lessonConfirmed, { label: page.lesson.label ?? '' })}</Text>
        )
      ) : null}
    </View>
  );
}

function Remove({ page, backHref }: { page: DecisionPage; backHref: Href }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const router = useRouter();
  const w = t.m.money.decisions;
  const [confirming, setConfirming] = useState(false);
  const remove = useMutation({
    mutationFn: () => client.decisions.remove.mutate({ id: page.decision.id, version: page.decision.version }),
    onSuccess: async () => {
      toast.success(w.removed);
      await refresh();
      router.push(backHref);
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  return (
    <View style={{ alignItems: 'flex-start' }}>
      <Button label={w.remove} icon={TrashIcon} variant="quiet" onPress={() => setConfirming(true)} />
      <ConfirmDialog open={confirming} title={w.removeTitle} body={w.removeBody} confirmLabel={w.remove} destructive busy={remove.isPending} onConfirm={() => remove.mutate()} onCancel={() => setConfirming(false)} />
    </View>
  );
}
