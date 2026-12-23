/**
 * Delivery and acceptance, in the task sheet of a milestone owed to a party (docs/living-plans.md
 * 6.1). The manager or co-manager records the delivery and any answer received outside Almodeer;
 * only the project manager asks the client to answer in Almodeer, counts a silent client as having
 * accepted under the contract's clause, or removes a delivery recorded in error. Code computes when
 * the review ends and composes the payment request once the delivery is accepted.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { RECORDED_EVIDENCE, type RecordedEvidence } from '@almodeer/domain';
import { interpolate, isolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { enteredDay } from '../lib/dates';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { useTheme } from '../theme/ThemeProvider';
import { Button, ConfirmDialog, DateField, ErrorState, RadioGroup, Segmented, Skeleton, Status, Tag, Text, TextField, useToast } from '../ui';
import { ArrowRightIcon } from '../ui/icons';
import { dayProblemText, livingErrorText, useRefreshLiving, type Delivery, type ForTask } from './data';
import { amountWords as offsetWords, fullDay, sourceWords } from './words';

const NONE = 'none';
type ComposeOutcome = { ok: true; id: string } | { ok: false; problem: keyof ReturnType<typeof useTheme>['m']['payment']['problems'] } | null;

const STATUS_TONE = { delivered: 'amber', defects: 'red', accepted: 'green', deemed: 'green' } as const;

function Line({ label, value, tone }: { label: string; value: string; tone?: 'muted' | 'danger' }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3], alignItems: 'baseline' }}>
      <Text variant="footnote" tone="muted" style={{ width: 132 }}>
        {label}
      </Text>
      <Text variant="footnote" weight="600" tone={tone} style={{ flex: 1, minWidth: 160 }} autoDirection>
        {value}
      </Text>
    </View>
  );
}

/** A small form inside the block: its fields and its two buttons. */
function InlineForm({ children, save, busy, onSave, onCancel, disabled }: { children: ReactNode; save: string; busy: boolean; onSave: () => void; onCancel: () => void; disabled?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ gap: space[3], padding: space[4], borderRadius: radius.m, borderWidth: 1, borderColor: t.c.line, backgroundColor: t.c.surface }}>
      {children}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space[2] }}>
        <Button label={t.m.common.cancel} size="small" variant="quiet" onPress={onCancel} />
        <Button label={save} size="small" variant="primary" loading={busy} disabled={disabled} onPress={onSave} />
      </View>
    </View>
  );
}

/** After an acceptance: the payment request composed, or why it was not. */
function useOutcomeToast() {
  const t = useTheme();
  const toast = useToast();
  const router = useRouter();
  return (payment: ComposeOutcome) => {
    if (!payment) return;
    if (payment.ok) toast.success(t.m.acceptance.paymentComposed, { label: t.m.payment.open, run: () => router.push(`/plan/documents/outgoing/${payment.id}`) });
    else toast.error(interpolate(t.m.acceptance.paymentNotComposed, { reason: t.m.payment.problems[payment.problem] }));
  };
}

export function AcceptanceBlock({ taskId }: { taskId: string }) {
  const t = useTheme();
  const trpc = useTRPC();
  const data = useQuery(trpc.acceptance.forTask.queryOptions({ taskId }));
  if (data.isPending) {
    return (
      <View style={{ gap: space[2] }} aria-busy>
        <Skeleton width="50%" />
        <Skeleton width="70%" />
      </View>
    );
  }
  if (!data.data) return <ErrorState message={livingErrorText(t, data.error)} onRetry={() => void data.refetch()} />;
  const d = data.data;
  return (
    <View style={{ gap: space[3] }}>
      {d.task.partyName ? (
        <Text variant="footnote" tone="muted" autoDirection>
          {interpolate(t.m.acceptance.owedTo, { party: d.task.partyName })}
        </Text>
      ) : null}
      {d.delivery ? <DeliveryView data={d} delivery={d.delivery} /> : <DeliverForm data={d} />}
    </View>
  );
}

/** Records the first delivery: its day, the review rule it runs under and the instalment it releases. */
function DeliverForm({ data }: { data: ForTask }) {
  const t = useTheme();
  const a = t.m.acceptance;
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  // Empty until the manager enters it: the delivery day starts the review clock, so it is never assumed.
  const [on, setOn] = useState('');
  const [rule, setRule] = useState<string>(data.presetRuleId ?? (data.rules.length === 0 ? NONE : ''));
  // Nothing is chosen for the manager: with no payment term there is nothing to choose.
  const [pay, setPay] = useState<string>(data.paymentTerms.length === 0 ? NONE : '');
  const day = enteredDay(on, { today: data.today });
  const deliver = useMutation({
    mutationFn: async () => {
      if (!day.ok) return null;
      return client.acceptance.deliver.mutate({ taskId: data.task.id, deliveredOn: day.day, reviewRuleId: rule && rule !== NONE ? rule : null, payFactId: pay && pay !== NONE ? pay : null });
    },
    onSuccess: async (r) => {
      if (!r) return;
      toast.success(a.recorded);
      setOpen(false);
      await refresh();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });
  if (!open) {
    return (
      <View style={{ gap: space[2], alignItems: 'flex-start' }}>
        <Text variant="footnote" tone="muted">
          {a.notDelivered}
        </Text>
        <Button label={a.recordDelivery} size="small" onPress={() => setOpen(true)} />
      </View>
    );
  }
  return (
    <InlineForm save={a.recordDelivery} busy={deliver.isPending} disabled={!day.ok || !rule || !pay} onSave={() => deliver.mutate()} onCancel={() => setOpen(false)}>
      <DateField label={a.deliveredOn} value={on} onChangeText={setOn} error={dayProblemText(t, day.ok ? null : day.problem)} />
      {data.rules.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {a.noRules}
        </Text>
      ) : (
        <RadioGroup
          label={a.reviewRule}
          value={rule || null}
          options={[
            ...data.rules.map((r) => ({
              value: r.id,
              label: r.label,
              hint: [r.offset ? offsetWords(t.locale, t.m, r.offset) : null, r.clause ? sourceWords(t.locale, t.m, { kind: 'clause', clause: r.clause }) : null].filter(Boolean).join(' · ') || undefined,
            })),
            { value: NONE, label: a.noReviewRule },
          ]}
          onChange={setRule}
        />
      )}
      {data.paymentTerms.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {a.noTerms}
        </Text>
      ) : (
        <View style={{ gap: space[1] }}>
          <Text variant="footnote" tone="muted">
            {a.instalmentHint}
          </Text>
          <RadioGroup
            label={a.instalment}
            value={pay || null}
            options={[
              ...data.paymentTerms.map((p) => ({
                value: p.fact.id,
                label: p.fact.label,
                hint: [p.clause ? sourceWords(t.locale, t.m, { kind: 'clause', clause: p.clause }) : null, p.quotes[0] ? `“${isolate(p.quotes[0].quote)}”` : null].filter(Boolean).join(' · ') || undefined,
              })),
              { value: NONE, label: a.instalmentNone },
            ]}
            onChange={setPay}
          />
        </View>
      )}
    </InlineForm>
  );
}

function answerLine(t: ReturnType<typeof useTheme>, d: Delivery): string | null {
  const a = t.m.acceptance;
  if (d.status === 'accepted' && d.acceptedOn) {
    const date = fullDay(t.locale, d.acceptedOn);
    if (d.evidence === 'in_app') return interpolate(a.acceptedInApp, { date, name: d.answeredBy ?? '' });
    return interpolate(a.acceptedWith, { date, evidence: d.evidence ? a.evidenceKinds[d.evidence] : '' });
  }
  if (d.status === 'defects' && d.defectsOn) return interpolate(a.defectsOn, { date: fullDay(t.locale, d.defectsOn) });
  if (d.status === 'deemed' && d.deemedOn) return interpolate(a.deemedOn, { date: fullDay(t.locale, d.deemedOn) });
  return null;
}

function DeliveryView({ data, delivery: d }: { data: ForTask; delivery: Delivery }) {
  const t = useTheme();
  const a = t.m.acceptance;
  const router = useRouter();
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const [form, setForm] = useState<'record' | 'again' | 'deemed' | null>(null);
  const [removing, setRemoving] = useState(false);
  const party = data.task.partyName ?? '';
  const rule = data.rules.find((r) => r.id === d.reviewRuleId);
  const answer = answerLine(t, d);
  const frozen = d.request !== null && d.request.status !== 'draft';

  const share = useMutation({
    mutationFn: () => client.acceptance.share.mutate({ id: d.id, version: d.version }),
    onSuccess: async () => {
      toast.success(a.sharedToast);
      await refresh();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });
  const remove = useMutation({
    mutationFn: () => client.acceptance.remove.mutate({ id: d.id, version: d.version }),
    onSuccess: async () => {
      toast.success(a.removed);
      setRemoving(false);
      await refresh();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });

  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
        <Tag label={interpolate(a.round, { round: String(d.round) })} />
        <Status tone={STATUS_TONE[d.status]} label={a.statuses[d.status]} />
      </View>
      <View style={{ gap: space[2] }}>
        <Line label={a.deliveredOn} value={fullDay(t.locale, d.deliveredOn)} />
        <Line label={a.reviewRule} value={rule ? rule.label : a.noReviewRule} />
        {d.status === 'delivered' && d.reviewState !== 'answered' ? (
          <Line
            label={a.review}
            value={interpolate(a.reviewStates[d.reviewState], { date: d.reviewDue ? fullDay(t.locale, d.reviewDue) : '' })}
            tone={d.reviewState === 'ended' ? 'danger' : undefined}
          />
        ) : null}
        {d.instalment ? <Line label={a.instalment} value={d.instalment.fact.label} /> : null}
        {answer ? <Line label={a.answerKind} value={answer} /> : null}
        {d.defectsNote && d.status === 'defects' ? (
          <Text variant="footnote" autoDirection>
            {d.defectsNote}
          </Text>
        ) : null}
        {d.evidenceNote && d.status === 'accepted' ? (
          <Text variant="footnote" tone="muted" autoDirection>
            {d.evidenceNote}
          </Text>
        ) : null}
      </View>
      {d.instalment?.state === 'changed' ? <Notice tone="warning">{a.instalmentChanged}</Notice> : null}
      {d.shared && d.status === 'delivered' ? <Notice>{interpolate(a.shared, { party })}</Notice> : null}
      {d.request ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
          <Text variant="footnote">
            {interpolate(a.request, { number: String(d.request.sequence), status: t.m.outgoing.statuses[d.request.status as keyof typeof t.m.outgoing.statuses] ?? d.request.status })}
          </Text>
          <Button label={t.m.payment.open} size="small" variant="quiet" icon={ArrowRightIcon} iconEnd iconDirectional onPress={() => router.push(`/plan/documents/outgoing/${d.request!.id}`)} />
        </View>
      ) : null}
      {frozen ? (
        <Text variant="footnote" tone="muted">
          {a.frozen}
        </Text>
      ) : null}

      {d.status === 'delivered' && d.reviewState === 'ended' && d.silence ? (
        <DeemedPrompt data={data} delivery={d} onRecord={() => setForm('deemed')} />
      ) : null}

      {form === 'record' ? <RecordForm delivery={d} today={data.today} onDone={() => setForm(null)} /> : null}
      {form === 'again' ? <AgainForm delivery={d} today={data.today} onDone={() => setForm(null)} /> : null}
      {form === 'deemed' ? <DeemedForm delivery={d} today={data.today} onDone={() => setForm(null)} /> : null}

      {form === null ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {d.actions.share ? <Button label={interpolate(a.share, { party })} size="small" loading={share.isPending} onPress={() => share.mutate()} /> : null}
          {d.actions.record ? <Button label={a.recordAnswer} size="small" onPress={() => setForm('record')} /> : null}
          {d.actions.deliverAgain ? <Button label={a.deliverAgain} size="small" onPress={() => setForm('again')} /> : null}
          {d.actions.remove ? <Button label={a.remove} size="small" variant="quiet" onPress={() => setRemoving(true)} /> : null}
        </View>
      ) : null}
      {d.actions.share && form === null ? (
        <Text variant="caption" tone="muted">
          {a.shareBody}
        </Text>
      ) : null}
      <ConfirmDialog
        open={removing}
        title={interpolate(a.removeTitle, { task: isolate(data.task.name) })}
        body={a.removeBody}
        confirmLabel={a.remove}
        destructive
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setRemoving(false)}
      />
    </View>
  );
}

/** The review ended without an answer: the clause that makes silence count as acceptance, quoted. */
function DeemedPrompt({ data, delivery: d, onRecord }: { data: ForTask; delivery: Delivery; onRecord: () => void }) {
  const t = useTheme();
  const a = t.m.acceptance;
  const s = d.silence!;
  const quote = s.quotes[0];
  return (
    <View role="note" style={{ gap: space[2], padding: space[4], borderRadius: radius.m, backgroundColor: t.c.surface, borderStartWidth: 3, borderStartColor: t.c.amber }}>
      <Text variant="footnote" weight="600" autoDirection>
        {interpolate(a.deemedPrompt, { party: data.task.partyName ?? '', date: d.reviewDue ? fullDay(t.locale, d.reviewDue) : '' })}
      </Text>
      {quote ? (
        <Text variant="footnote" lang={quote.language}>
          {interpolate(a.deemedClause, { clause: s.clause ?? quote.clauseRef ?? '', quote: isolate(quote.quote) })}
        </Text>
      ) : null}
      {s.state === 'changed' ? <Notice tone="warning">{a.silenceChanged}</Notice> : null}
      {d.actions.countAsAccepted ? (
        <View style={{ flexDirection: 'row' }}>
          <Button label={a.recordDeemed} size="small" onPress={onRecord} />
        </View>
      ) : null}
    </View>
  );
}

/** An answer received outside Almodeer: accepted with its evidence, or the defects listed. */
function RecordForm({ delivery: d, today, onDone }: { delivery: Delivery; today: string; onDone: () => void }) {
  const t = useTheme();
  const a = t.m.acceptance;
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const outcome = useOutcomeToast();
  const [kind, setKind] = useState<'accepted' | 'defects'>('accepted');
  const [on, setOn] = useState('');
  const [evidence, setEvidence] = useState<RecordedEvidence | null>(null);
  const [note, setNote] = useState('');
  const day = enteredDay(on, { today, from: d.deliveredOn });
  const save = useMutation({
    mutationFn: async () => {
      if (!day.ok) return null;
      const answer = kind === 'accepted' ? { kind, on: day.day, evidence: evidence!, note: note.trim() || null } : { kind, on: day.day, note: note.trim() || null };
      return client.acceptance.record.mutate({ id: d.id, version: d.version, answer });
    },
    onSuccess: async (r) => {
      if (!r) return;
      toast.success(a.answerSaved);
      outcome(r.payment as ComposeOutcome);
      onDone();
      await refresh();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });
  return (
    <InlineForm save={a.recordAnswer} busy={save.isPending} disabled={!day.ok || (kind === 'accepted' && !evidence)} onSave={() => save.mutate()} onCancel={onDone}>
      <Text variant="headline" level={4}>
        {a.answerTitle}
      </Text>
      <Text variant="footnote" tone="muted">
        {a.answerBody}
      </Text>
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {a.answerKind}
        </Text>
        <Segmented label={a.answerKind} value={kind} onChange={setKind} segments={(['accepted', 'defects'] as const).map((k) => ({ value: k, label: a.answerKinds[k] }))} />
      </View>
      <DateField label={a.answerOn} value={on} onChangeText={setOn} error={dayProblemText(t, day.ok ? null : day.problem, t.m.contractErrors.beforeDelivery)} />
      {kind === 'accepted' ? (
        <RadioGroup label={a.evidence} value={evidence} options={RECORDED_EVIDENCE.map((e) => ({ value: e, label: a.evidenceKinds[e] }))} onChange={setEvidence} />
      ) : null}
      <TextField label={kind === 'accepted' ? a.evidenceNote : a.defectsNote} value={note} onChangeText={setNote} maxLength={kind === 'accepted' ? 500 : 2000} multiline />
    </InlineForm>
  );
}

function AgainForm({ delivery: d, today, onDone }: { delivery: Delivery; today: string; onDone: () => void }) {
  const t = useTheme();
  const a = t.m.acceptance;
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const [on, setOn] = useState('');
  const day = enteredDay(on, { today, from: d.defectsOn });
  const save = useMutation({
    mutationFn: async () => {
      if (!day.ok) return null;
      return client.acceptance.deliverAgain.mutate({ id: d.id, version: d.version, deliveredOn: day.day });
    },
    onSuccess: async (r) => {
      if (!r) return;
      toast.success(a.deliveredAgain);
      onDone();
      await refresh();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });
  return (
    <InlineForm save={a.deliverAgain} busy={save.isPending} disabled={!day.ok} onSave={() => save.mutate()} onCancel={onDone}>
      <Text variant="headline" level={4}>
        {a.deliverAgainTitle}
      </Text>
      <Text variant="footnote" tone="muted">
        {a.deliverAgainBody}
      </Text>
      <DateField label={a.deliveredOn} value={on} onChangeText={setOn} error={dayProblemText(t, day.ok ? null : day.problem, t.m.contractErrors.beforeDefects)} />
    </InlineForm>
  );
}

/** The project manager's decision: the day the delivery counts as accepted, after the review ended and no later than today. */
function DeemedForm({ delivery: d, today, onDone }: { delivery: Delivery; today: string; onDone: () => void }) {
  const t = useTheme();
  const a = t.m.acceptance;
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const outcome = useOutcomeToast();
  // Almodeer never picks this day: the field starts empty and the project manager enters it.
  const [on, setOn] = useState('');
  const reviewEnded = d.reviewDue ? fullDay(t.locale, d.reviewDue) : '';
  const day = enteredDay(on, { today, after: d.reviewDue });
  const save = useMutation({
    mutationFn: async () => {
      if (!day.ok) return null;
      return client.acceptance.countAsAccepted.mutate({ id: d.id, version: d.version, deemedOn: day.day });
    },
    onSuccess: async (r) => {
      if (!r) return;
      toast.success(a.deemedSaved);
      outcome(r.payment as ComposeOutcome);
      onDone();
      await refresh();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });
  return (
    <InlineForm save={a.countAsAccepted} busy={save.isPending} disabled={!day.ok} onSave={() => save.mutate()} onCancel={onDone}>
      <Text variant="headline" level={4}>
        {a.deemedTitle}
      </Text>
      <Text variant="footnote" tone="muted">
        {interpolate(a.deemedBody, { date: reviewEnded })}
      </Text>
      <DateField label={a.deemedField} value={on} onChangeText={setOn} error={dayProblemText(t, day.ok ? null : day.problem, interpolate(a.deemedBefore, { date: reviewEnded }))} />
    </InlineForm>
  );
}
