/**
 * A decision's page (docs/living-plans.md section 10; docs/spaces-and-registers.md section 10): one
 * page with two addresses, /plan/decisions/[id] and /run/decisions/[id], whose header names the space
 * it was opened from. It holds the question, its options with where each came from and its
 * consequence (Deputy's, asked for on request, carry Deputy's mark on a neutral card, as orange is
 * kept for the one main action and the current place, and recommend none), the choice and its
 * reason, what happened since, what has changed since it was decided, the risks raised from a
 * consequence, and how it turned out, with the lesson that outcome drafts. A decision on an issue of
 * the reading settles that issue only when a manager confirms the resolution it fills in; a slip
 * shows, from code, who waits on its commitment, the critical path and its deadline. Only the
 * project manager decides; the co-manager prepares the options and records outcomes. A general
 * decision can be addressed to the sponsor (docs/reports-and-sponsor.md section 11.2): either
 * manager prepares the question, the project manager asks it, and from then it stays as the sponsor
 * read it and is theirs to answer. Its comments are under it. A client request's decision lives on
 * its request's page.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ASK_CHOICES, DECISION_OUTCOMES, SPONSOR_ASKS, type DecisionOutcome, type SponsorAsk } from '@almodeer/domain';
import { detailLine, formatDate, formatPercent, heldUpText, interpolate, isolate, keptDroppedText, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { WORKING_POLL_MS } from '../commitments/data';
import { parseDay } from '../lib/dates';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { PAGE_HREF } from '../shell/navOrder';
import { CommentThread } from '../status/Comments';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, DateField, ErrorState, Group, GroupRow, PageBack, PageHeader, PageSkeleton, RadioGroup, Sheet, Tag, Text, TextField, useToast } from '../ui';
import { DeputyStone } from '../ui/DeputyStone';
import { PlusIcon, SealCheckIcon, TrashIcon } from '../ui/icons';
import { moneyErrorText, useRefreshMoney, type DecisionOptionView, type DecisionPage } from './data';
import { citeList, decisionState, optionConsequence, optionLabel, questionOf } from './decisionWords';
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
      {/* The back link names the place, so there is no eyebrow; under the question, its state in a few words. */}
      <PageHeader fact={decisionState(t.m, t.locale, p.decision) ?? undefined} factUnder title={questionOf(t.locale, p.decision)} />
      <View style={{ gap: space[6] }}>
        <About page={p} />
        {p.slip ? <SlipFacts page={p} /> : null}
        <Options page={p} />
        <AskSponsor page={p} />
        {p.decision.status === 'decided' ? <Decided page={p} /> : <Deciding page={p} />}
        {p.canManage && p.decision.status === 'open' && p.decision.kind !== 'request' && !p.ask?.askedAt ? <Remove page={p} backHref={backHref} /> : null}
        {project ? <CommentThread target={{ projectId: project.id, subjectType: 'decision', subjectId: p.decision.id, readers: { kind: 'decision' } }} /> : null}
      </View>
    </View>
  );
}

function About({ page }: { page: DecisionPage }) {
  const t = useTheme();
  const w = t.m.money.decisions;
  const d = page.decision;
  if (!d.context && !page.task && d.involved.length === 0 && !page.issue) return null;
  return (
    <Group>
      {page.issue ? <GroupRow title={w.issueTitle} subtitle={detailLine(t.locale, [isolate(page.issue.title), page.issue.kind === 'finding' ? (page.issue.open ? w.issueOpen : w.issueSettled) : page.issue.open ? w.issueLogOpen : w.issueLogResolved])} /> : null}
      {d.context ? <GroupRow title={w.contextTitle} subtitle={d.context} subtitleAuto /> : null}
      {page.task ? <GroupRow title={w.taskTitle} subtitle={page.task.name} subtitleAuto /> : null}
      {d.involved.length > 0 ? <GroupRow title={w.involved} subtitle={d.involved.map((x) => x.name).join(t.locale === 'ar' ? '، ' : ', ')} subtitleAuto /> : null}
    </Group>
  );
}

/** What code reads beside a slip: who said it will miss, who waits on it, the critical path, and its deadline with where that comes from. */
function SlipFacts({ page }: { page: DecisionPage }) {
  const t = useTheme();
  const w = t.m.money.decisions;
  const f = page.slip!;
  const day = (iso: string) => formatDate(t.locale, iso, 'long');
  const lines = [
    f.saidBy && f.saidOn ? interpolate(w.slipSaid, { name: f.saidBy, date: day(f.saidOn) }) : null,
    f.waiting > 0 ? pluralise(t.locale, w.slipWaiting, f.waiting) : w.slipNoneWaiting,
    f.critical ? w.slipCritical : w.slipNotCritical,
    f.deadline
      ? f.deadline.source
        ? interpolate(w.slipDeadline, { date: day(f.deadline.on), source: f.deadline.source })
        : interpolate(w.slipDeadlineNoSource, { date: day(f.deadline.on) })
      : f.due
        ? interpolate(w.slipDue, { date: day(f.due) })
        : null,
  ].filter((x): x is string => !!x);
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="headline" level={2}>
        {w.slipTitle}
      </Text>
      <Card padding={space[4]}>
        <View role="list" style={{ gap: space[1] }}>
          {lines.map((line) => (
            <Text key={line} role="listitem" variant="body">
              {line}
            </Text>
          ))}
        </View>
      </Card>
    </View>
  );
}

function OptionCard({ page, option }: { page: DecisionPage; option: DecisionOptionView }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const w = t.m.money.decisions;
  const chosen = page.decision.chosen?.id === option.id;
  const consequence = optionConsequence(t.locale, option);
  const [raising, setRaising] = useState(false);
  const remove = useMutation({
    mutationFn: () => client.decisions.removeOption.mutate({ id: page.decision.id, version: page.decision.version, optionId: option.id }),
    onSuccess: () => refresh(),
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  return (
    <Card padding={space[4]}>
      <View style={{ gap: space[2] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
          <Text variant="headline" level={3} style={{ flex: 1, minWidth: 0 }} autoDirection>
            {optionLabel(t.locale, option)}
          </Text>
          {chosen ? <Tag label={w.chosen} /> : null}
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
            {interpolate(w.cites, { list: citeList(t.m, t.locale, option.cites) })}
          </Text>
        ) : null}
        {/* Where it came from, on the card's last line so the option's words keep the row's width; Deputy's with its mark, on a neutral card for all, as orange is kept for the main action and the current place. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {option.origin === 'deputy' ? <DeputyStone size={10} /> : null}
          <Text variant="caption" tone="muted" weight="500">
            {t.m.money.origins[option.origin]}
          </Text>
        </View>
        {/* Only the chosen option's consequence will happen, so only it can raise a risk, once the decision is made. */}
        {page.canRaiseRisk && consequence && chosen && page.decision.status === 'decided' ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={w.raiseRisk} size="small" variant="quiet" onPress={() => setRaising(true)} />
          </View>
        ) : null}
        {raising ? <RaiseRisk page={page} option={option} consequence={consequence!} onClose={() => setRaising(false)} /> : null}
        {page.canManage && page.decision.status === 'open' && option.origin !== 'code' && !page.ask?.askedAt ? (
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
      {deputy && open && page.decision.kind === 'general' && !page.ask?.askedAt ? (
        <View style={{ gap: space[2] }}>
          {deputy.running ? <Notice tone="deputy" busy>{w.deputyAsking}</Notice> : null}
          {deputy.failed && !deputy.running ? <Notice tone="warning">{w.deputyFailed}</Notice> : null}
          {!deputy.available ? (
            <Text variant="footnote" tone="muted">
              {w.deputyOff}
            </Text>
          ) : null}
          {deputy.questions.length > 0 ? (
            <Card padding={space[4]}>
              <View style={{ gap: space[2] }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                  <DeputyStone size={12} />
                  <Text variant="headline" level={3}>
                    {w.questions}
                  </Text>
                </View>
                {deputy.questions.map((q) => (
                  <Text key={q} variant="body" autoDirection>
                    {`• ${q}`}
                  </Text>
                ))}
                <Text variant="footnote" tone="muted">
                  {[deputy.kept !== null ? keptDroppedText(t.locale, deputy.kept, deputy.dropped ?? 0) : null, deputy.handWritten ? w.handWritten : null, w.deputyNever].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </Card>
          ) : null}
        </View>
      ) : null}
      {page.canManage && open && page.decision.kind === 'general' && !page.ask?.askedAt && (!page.ask || page.ask.asks === 'decide') ? (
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
  const [newDue, setNewDue] = useState('');
  const lookBackDay = lookBack.trim() ? parseDay(lookBack) : null;
  // Moving a slip's date takes the new date (docs/living-plans.md section 10.2).
  const moving = page.decision.kind === 'slip' && option === 'move_date';
  const newDueDay = newDue.trim() ? parseDay(newDue) : null;
  const valid = !!option && reason.trim().length > 0 && (lookBack.trim() === '' || (lookBackDay !== null && lookBackDay >= page.today)) && (!moving || newDueDay !== null);
  const decide = useMutation({
    mutationFn: () =>
      client.decisions.decide.mutate({
        id: page.decision.id,
        version: page.decision.version,
        optionId: option!,
        reason: reason.trim(),
        agreedWith: agreed,
        lookBackOn: lookBackDay,
        newDueOn: moving ? newDueDay : null,
        language: t.locale,
      }),
    onSuccess: async () => {
      setOpen(false);
      toast.success(w.decided);
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  if (!page.canDecide) {
    // A question asked of the sponsor is theirs to answer; its section says so.
    return page.canManage && !page.ask?.askedAt ? (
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
        title={interpolate(w.decideTitle, { question: questionOf(t.locale, page.decision) })}
        width={620}
        footer={<Button label={w.decide} variant="primary" disabled={!valid} loading={decide.isPending} onPress={() => decide.mutate()} />}
      >
        <View style={{ gap: space[4] }}>
          <RadioGroup<string> label={w.choose} value={option} onChange={setOption} options={page.options.map((o) => ({ value: o.id, label: optionLabel(t.locale, o), hint: optionConsequence(t.locale, o) ?? undefined }))} />
          {moving ? <DateField label={w.newDue} help={w.newDueHelp} value={newDue} onChangeText={setNewDue} /> : null}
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
            {d.chosen ? optionLabel(t.locale, d.chosen) : ''}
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
              {[
                progressWords(t, page.task, page.today),
                d.newDueOn ? interpolate(w.newDueAgainst, { date: day(d.newDueOn) }) : null,
              ]
                .filter(Boolean)
                .join(' ')}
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
      {page.issue?.kind === 'finding' && page.issue.open && page.canManage ? <SettleIssue page={page} /> : null}
      <Risks page={page} />
      <Outcome page={page} />
    </View>
  );
}

/**
 * "Settle the issue with this decision" (docs/living-plans.md section 10.4): the resolution is filled
 * in from the decision for a manager to read, change and confirm; code never settles an issue alone.
 */
function SettleIssue({ page }: { page: DecisionPage }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const w = t.m.money.decisions;
  const d = page.decision;
  const issue = page.issue!;
  const [open, setOpen] = useState(false);
  const drafted = interpolate(w.settleNote, { date: formatDate(t.locale, d.decidedOn!, 'long'), option: d.chosen ? optionLabel(t.locale, d.chosen).replace(/[.。]$/, '') : '', reason: d.reason ?? '' }).slice(0, 1000);
  const [note, setNote] = useState(drafted);
  const settle = useMutation({
    mutationFn: () => client.reading.setFinding.mutate({ findingId: issue.id, version: issue.version, status: 'resolved', note: note.trim() || undefined }),
    onSuccess: async () => {
      setOpen(false);
      toast.success(w.settled);
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  return (
    <View style={{ alignItems: 'flex-start' }}>
      <Button
        label={w.settleWith}
        variant="secondary"
        onPress={() => {
          setNote(drafted);
          setOpen(true);
        }}
      />
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={interpolate(w.settleTitle, { issue: issue.title })}
        description={w.settleBody}
        width={620}
        footer={<Button label={w.settle} variant="primary" disabled={!note.trim()} loading={settle.isPending} onPress={() => settle.mutate()} />}
      >
        <TextField label={w.settleField} value={note} onChangeText={setNote} multiline maxLength={1000} />
      </Sheet>
    </View>
  );
}

/** "Raise a risk from this consequence": the risk is drafted, linked to the decision, until a manager confirms it. */
function RaiseRisk({ page, option, consequence, onClose }: { page: DecisionPage; option: DecisionOptionView; consequence: string; onClose: () => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const w = t.m.money.decisions;
  const [title, setTitle] = useState(consequence.slice(0, 300));
  const raise = useMutation({
    mutationFn: () => client.decisions.raiseRisk.mutate({ id: page.decision.id, optionId: option.id, title: title.trim(), language: t.locale }),
    onSuccess: async () => {
      toast.success(w.riskDrafted);
      onClose();
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.raiseRiskTitle}
      description={w.raiseRiskBody}
      width={620}
      footer={<Button label={w.riskDraft} variant="primary" disabled={!title.trim()} loading={raise.isPending} onPress={() => raise.mutate()} />}
    >
      <TextField label={w.riskTitleField} value={title} onChangeText={setTitle} multiline maxLength={300} />
    </Sheet>
  );
}

/** The risks raised from the decision's consequences: a draft waits for a manager to confirm it. */
function Risks({ page }: { page: DecisionPage }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const w = t.m.money.decisions;
  const confirm = useMutation({
    mutationFn: (r: DecisionPage['risks'][number]) => client.registers.confirm.mutate({ table: 'register_entry', id: r.id, version: r.version }),
    onSuccess: async () => {
      toast.success(w.riskConfirmed);
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  if (page.risks.length === 0) return null;
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="headline" level={2}>
        {w.risksTitle}
      </Text>
      {page.risks.map((r) =>
        r.state === 'draft' ? (
          <Notice key={r.id} tone="info" action={<Button label={w.confirmRisk} variant="secondary" size="small" loading={confirm.isPending} onPress={() => confirm.mutate(r)} />}>
            {interpolate(w.riskWaiting, { title: r.title })}
          </Notice>
        ) : (
          <Text key={r.id} variant="body" autoDirection>
            {interpolate(w.riskRecorded, { label: r.label ?? '', title: r.title })}
          </Text>
        ),
      )}
    </View>
  );
}

/** How far its task is: a planned finish that has passed is said as what was planned, and a done task by the day it was done. */
function progressWords(t: ReturnType<typeof useTheme>, task: NonNullable<DecisionPage['task']>, today: string): string {
  const w = t.m.money.decisions;
  if (task.status === 'done') return task.doneOn ? interpolate(w.taskDone, { task: task.name, date: formatDate(t.locale, task.doneOn, 'long') }) : interpolate(w.taskDoneNoDate, { task: task.name });
  const passed = task.finish !== null && task.finish < today;
  return interpolate(passed ? w.taskNotDone : w.taskProgress, { task: task.name, percent: formatPercent(t.locale, task.percent / 100), date: task.finish ? formatDate(t.locale, task.finish, 'long') : '' });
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
    case 'passed': {
      const held = heldUpText(t.locale, c.heldUpBy);
      return `${interpolate(w.passed[c.field], { name, date: day(c.on) })}${held ? ` ${held}.` : ''}`;
    }
    case 'heldUp':
      return interpolate(w.heldUp, { name, reason: heldUpText(t.locale, c.heldUpBy) ?? '' });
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

/** The options a question to the sponsor would offer as their own: those not worded by code for an approval or an escalation. */
const ownOptions = (page: DecisionPage) => page.options.filter((o) => !(o.origin === 'code' && ([...ASK_CHOICES.approve, ...ASK_CHOICES.escalate] as string[]).includes(o.id)));

/**
 * The question for the sponsor (docs/reports-and-sponsor.md section 11.2): either manager addresses
 * an open general decision to the project's sponsor, saying what is asked and by when, and saves it
 * as prepared, which the sponsor reads nothing of; the project manager asks it. Once asked it says
 * who asked and when, stays as the sponsor read it, and waits for the sponsor's answer, which they
 * give on their home.
 */
function AskSponsor({ page }: { page: DecisionPage }) {
  const t = useTheme();
  const router = useRouter();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const { projectRole } = useSession();
  const w = t.m.money.ask;
  const d = page.decision;
  const ask = page.ask;
  const [editing, setEditing] = useState(false);
  const own = (name: string) => (t.locale === 'ar' ? isolate(name) : name);
  const pm = projectRole === 'manager';
  const withdraw = useMutation({
    mutationFn: () => client.decisions.withdrawAsk.mutate({ id: d.id, version: d.version }),
    onSuccess: () => refresh(),
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const askNow = useMutation({
    mutationFn: () => client.decisions.addressSponsor.mutate({ id: d.id, version: d.version, personId: ask!.person.id, asks: ask!.asks, decideBy: d.decideBy, ask: true }),
    onSuccess: async () => {
      toast.success(interpolate(w.askedToast, { name: own(ask!.person.name) }));
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  if (d.kind !== 'general') return null;
  const preparing = page.canManage && d.status === 'open' && !ask?.askedAt;
  if (!ask && !preparing) return null;
  const first = page.sponsors[0] ?? null;
  return (
    <View style={{ gap: space[3] }} testID="decision-ask">
      <Text variant="headline" level={2}>
        {w.title}
      </Text>
      {!ask ? (
        first ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={interpolate(w.action, { name: own(first.name) })} variant="secondary" onPress={() => setEditing(true)} />
          </View>
        ) : (
          <Text variant="body" tone="muted">
            {w.noSponsor}
          </Text>
        )
      ) : ask.askedAt ? (
        <Card padding={space[4]}>
          <View style={{ gap: space[2] }}>
            <Text variant="body">
              {[interpolate(w.asked[ask.asks], { name: own(ask.person.name), by: own(ask.askedBy ?? '') }), d.status === 'open' ? w.waiting : null].filter(Boolean).join(' ')}
            </Text>
            <Text variant="footnote" tone="muted">
              {interpolate(w.frozen, { name: own(ask.person.name) })}
            </Text>
            {ask.mine && d.status === 'open' ? (
              <View style={{ alignItems: 'flex-start' }}>
                <Button label={w.answerHome} variant="secondary" size="small" onPress={() => router.push(PAGE_HREF.sponsorHome as Href)} />
              </View>
            ) : null}
          </View>
        </Card>
      ) : (
        <Card padding={space[4]}>
          <View style={{ gap: space[3] }}>
            <Text variant="body">{interpolate(w.prepared[ask.asks], { name: own(ask.person.name) })}</Text>
            {!pm ? (
              <Text variant="footnote" tone="muted">
                {w.onlyPm}
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
              {pm ? <Button label={interpolate(w.action, { name: own(ask.person.name) })} variant="secondary" loading={askNow.isPending} onPress={() => askNow.mutate()} /> : null}
              <Button label={w.change} variant="quiet" onPress={() => setEditing(true)} />
              <Button label={w.withdraw} icon={TrashIcon} variant="quiet" loading={withdraw.isPending} onPress={() => withdraw.mutate()} />
            </View>
          </View>
        </Card>
      )}
      {preparing && editing ? <AskSheet page={page} pm={pm} onClose={() => setEditing(false)} /> : null}
    </View>
  );
}

/** What is asked of the sponsor, of whom and by when; saved as prepared, or asked by the project manager. */
function AskSheet({ page, pm, onClose }: { page: DecisionPage; pm: boolean; onClose: () => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const w = t.m.money.ask;
  const d = page.decision;
  const own = (name: string) => (t.locale === 'ar' ? isolate(name) : name);
  const [person, setPerson] = useState<string>(page.ask?.person.id ?? page.sponsors[0]?.personId ?? '');
  const [asks, setAsks] = useState<SponsorAsk>(page.ask?.asks ?? (ownOptions(page).length > 0 ? 'decide' : 'approve'));
  const [decideBy, setDecideBy] = useState(d.decideBy ?? '');
  const day = decideBy.trim() ? parseDay(decideBy) : null;
  const name = page.sponsors.find((x) => x.personId === person)?.name ?? '';
  // A question to decide offers the decision's own options; an approval or an escalation offers code's choices, so it needs none of its own.
  const optionsProblem = asks === 'decide' ? (ownOptions(page).length === 0 ? t.m.money.errors.askOptions : null) : ownOptions(page).length > 0 ? t.m.money.errors.askOwnOptions : null;
  const valid = !!person && !optionsProblem && (decideBy.trim() === '' || day !== null);
  const save = useMutation({
    mutationFn: (now: boolean) => client.decisions.addressSponsor.mutate({ id: d.id, version: d.version, personId: person, asks, decideBy: day, ask: now }),
    onSuccess: async (_, now) => {
      toast.success(now ? interpolate(w.askedToast, { name: own(name) }) : w.preparedToast);
      onClose();
      await refresh();
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(w.action, { name: own(name) })}
      width={560}
      footer={
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], justifyContent: 'flex-end' }}>
          <Button label={w.prepare} variant={pm ? 'secondary' : 'primary'} disabled={!valid} loading={save.isPending && !save.variables} onPress={() => save.mutate(false)} />
          {pm ? <Button label={interpolate(w.action, { name: own(name) })} variant="primary" disabled={!valid} loading={save.isPending && !!save.variables} onPress={() => save.mutate(true)} /> : null}
        </View>
      }
    >
      <View style={{ gap: space[4] }}>
        {page.sponsors.length > 1 ? (
          <RadioGroup<string> label={w.who} value={person} onChange={setPerson} options={page.sponsors.map((x) => ({ value: x.personId, label: x.name }))} />
        ) : null}
        <RadioGroup<SponsorAsk> label={w.what} value={asks} onChange={setAsks} options={SPONSOR_ASKS.map((x) => ({ value: x, label: w.asks[x], hint: w.hints[x] }))} />
        {optionsProblem ? (
          <Text variant="footnote" tone="danger" role="alert">
            {optionsProblem}
          </Text>
        ) : null}
        <DateField label={t.m.money.decisions.decideByField} value={decideBy} onChangeText={setDecideBy} />
        {!pm ? (
          <Text variant="footnote" tone="muted">
            {w.onlyPm}
          </Text>
        ) : null}
      </View>
    </Sheet>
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
