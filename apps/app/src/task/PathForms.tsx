/** What is filled in on the way to acceptance: the day of a delivery, what the party answered, the day it counts as accepted. */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RECORDED_EVIDENCE, type RecordedEvidence, type TakenBack } from '@almodeer/domain';
import { clauseLabel, clauseNumber, isolate, paperStateWithin, scopeWithin } from '@almodeer/i18n';
import { rereadCommitments } from '../commitments/reread';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Act, Acts, Answers, Choices, DayField, Field, Go, NotSaved, useTell } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { useRefreshLiving, type Delivery, type ForTask, type PaymentProblem } from '../living/data';
import { amountWords } from '../living/words';
import { enteredDay } from '../lib/dates';
import { ConfirmRule } from '../shell/parts';
import { refused, useTRPC, useTRPCClient } from '../lib/trpc';
import { Clause } from './clause';
import { useLivingWhy } from './Path';
import { Block } from './parts';
import { useSpots, type Spots } from './spots';
import { useTaskPage, type PartyAnswer } from './useTask';

type Form = 'deliver' | 'again' | 'record' | 'count' | 'undeliver';
const NONE = 'none';
interface Typed {
  on: string;
  rule: string | null;
  pay: string | null;
  kind: 'accepted' | 'defects' | null;
  evidence: RecordedEvidence | null;
  note: string;
}
const NOTHING: Typed = { on: '', rule: null, pay: null, kind: null, evidence: null, note: '' };
/** What came of drafting its payment request, where a payment rests on it. */
type Payment = { ok: true; id: string | null } | { ok: false; problem: PaymentProblem } | null | undefined;
interface Kept {
  payment?: Payment;
  /** What the party answered, where that is what was written down. */
  answered?: PartyAnswer;
}

const Label = ({ children }: { children: ReactNode }) => (
  <Words as="note" weight="600" style={{ marginBottom: 8 }}>
    {children}
  </Words>
);

const Part = ({ at, spot, children }: { at: string; spot: Spots['spot']; children: ReactNode }) => (
  <View ref={spot(at)} style={{ marginTop: 24 }}>
    {children}
  </View>
);

/** A form of the path, as the panel shows it: what it is called, its fields, its button. Null while no form is open. */
export function usePathForm(at: Form | null): { title: string; body: ReactNode; foot: ReactNode; /** What stands in its place until it is closed: a rule of the contract to confirm. */ over: ReactNode } | null {
  const { m, locale } = useLook();
  const { w, task, acceptance, today, go, say, hush, close, onAnswered } = useTaskPage();
  const tell = useTell();
  const client = useTRPCClient();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const refresh = useRefreshLiving();
  const why = useLivingWhy();
  const { spot, goTo } = useSpots();
  const f = w.path.form;
  const data = acceptance?.data ?? null;
  const d = data?.delivery ?? null;
  // Empty until someone enters it: the day of a delivery starts the review, so it is never assumed.
  const form = useForm('delivery', `${task.id} ${at ?? ''}`, NOTHING);
  const { on, kind, evidence, note } = form.written;
  const rule = form.written.rule ?? data?.presetRuleId ?? (data?.rules.length === 0 ? NONE : null);
  /** What this delivery can release: a share that another delivery releases is that one's. */
  const payable = (data?.paymentTerms ?? []).filter((x) => !x.releasedWith);
  const pay = form.written.pay ?? data?.presetPayId ?? (data && payable.length === 0 ? NONE : null);
  /** A rule of the contract that waits to be confirmed, open in the place of the form. */
  const [confirming, setConfirming] = useState<ForTask['unconfirmed'][number] | null>(null);
  /** The milestone that the contract ties the chosen payment to, where that is another: said over the button, in sight whatever is scrolled. */
  const names = at === 'deliver' ? data?.paymentTerms.find((x) => x.fact.id === pay)?.namesAnother : null;
  const goes: 'remove' | TakenBack = d?.actions.takeBack ?? 'remove';
  /**
   * `back`: what goes, the whole of a first delivery or what was recorded last; it stays what was asked, whatever comes of the
   * delivery meanwhile. `tried`: its button was pressed before it was whole.
   */
  const [opened, setOpened] = useState({ at, back: goes, tried: false });
  if (opened.at !== at) setOpened({ at, back: goes, tried: false });
  const { back, tried } = opened;
  const day = enteredDay(on, { today, ...(at === 'record' ? { from: d?.deliveredOn } : at === 'again' ? { from: d?.defectsOn } : at === 'count' ? { after: d?.reviewDue } : null) });

  // The first thing that is still to be given: why it has to be, and the part of the form it is in.
  const lacking =
    !at || at === 'undeliver'
      ? null
      : at === 'record' && !kind
        ? { why: f.kindFirst, spot: 'kind' }
        : !day.ok
          ? { why: f.first, spot: 'day' }
          : at === 'deliver' && !rule
            ? { why: f.ruleFirst, spot: 'rule' }
            : at === 'deliver' && !pay
              ? { why: f.payFirst, spot: 'pay' }
              : at === 'record' && kind === 'accepted' && !evidence
                ? { why: f.evidenceFirst, spot: 'evidence' }
                : null;
  const save = useMutation({
    mutationFn: async (): Promise<Kept> => {
      if (at === 'deliver' && day.ok) await client.acceptance.deliver.mutate({ taskId: data!.task.id, deliveredOn: day.day, reviewRuleId: rule === NONE ? null : rule, payFactId: pay === NONE ? null : pay });
      if (at === 'deliver' || !at) return {};
      const of = { id: d!.id, version: d!.version };
      if (at === 'undeliver') await (back === 'remove' ? client.acceptance.remove.mutate(of) : client.acceptance.takeBack.mutate({ ...of, what: back }));
      if (at === 'undeliver' || !day.ok) return {};
      if (at === 'again') {
        await client.acceptance.deliverAgain.mutate({ ...of, deliveredOn: day.day });
        return {};
      }
      if (at === 'count') {
        const { version, payment } = await client.acceptance.countAsAccepted.mutate({ ...of, deemedOn: day.day });
        return { payment: payment as Payment, answered: { id: of.id, version, answer: { kind: 'counted', on: day.day } } };
      }
      const words = note.trim() || null;
      const answer = kind === 'accepted' ? { kind, on: day.day, evidence: evidence!, note: words } : { kind: 'defects' as const, on: day.day, note: words };
      const { version, payment } = await client.acceptance.record.mutate({ ...of, answer });
      return { payment: payment as Payment, answered: { id: of.id, version, answer } };
    },
    meta: { saysWhy: true },
    onSuccess: async ({ payment, answered }) => {
      const reread = Promise.all([refresh(), qc.invalidateQueries(trpc.plan.pathFilter()), rereadCommitments(qc, trpc)]);
      const drafted = !!payment?.ok && payment.id !== null;
      if (answered && onAnswered) {
        form.letGo();
        onAnswered(answered, drafted);
        close();
        return;
      }
      // The panel says how it stands from the plan, and its way from the delivery: both are read again first, so that the two never say different things.
      await reread;
      // What was said of it as it was recorded goes with it.
      if (at === 'undeliver') hush();
      // An answer on a delivery that no payment rests on drafts no request, and says nothing of one. Why none could be drafted stands on the way itself.
      if (drafted) say('delivered', { tone: 'success', words: w.path.composed });
      else if (at === 'deliver' || at === 'again') say('delivered', { tone: 'success', words: m.acceptance.recorded });
      else tell(at === 'undeliver' ? w.path.back[back].told : m.acceptance.answerSaved);
      go({ at: 'task' });
    },
  });
  if (!at || !data) return null;
  const party = w.record(data.task.partyName ?? '');
  const early = day.ok || day.problem !== 'early' ? null : at === 'record' ? m.contractErrors.beforeDelivery : at === 'again' ? m.contractErrors.beforeDefects : m.contractErrors.reviewNotEnded;
  const dayError = day.ok ? null : day.problem === 'future' ? m.contractErrors.dateInFuture : (early ?? (tried && day.problem === 'missing' ? f.first : null));
  const field = (label: string, help?: string) => (
    <View ref={spot('day')}>
      <DayField label={label} value={on} onChange={(next) => form.set({ on: next })} help={help} error={dayError} />
    </View>
  );
  const complete = () => {
    setOpened({ ...opened, tried: true });
    if (lacking) goTo(lacking.spot);
  };
  const titles: Record<Form, string> = { deliver: f.deliver, again: f.again, record: w.fill(f.record, { party }), count: f.count, undeliver: w.path.back[back].title };
  const button = at === 'undeliver' ? w.path.back[back].words : at === 'record' ? f.saveAnswer : at === 'count' ? w.path.count : day.ok ? w.fill(f.saveDay, { date: w.long(day.day) }) : f.save;
  const fields =
    at === 'deliver' ? (
      <>
        {field(f.day, f.dayWhy)}
        <Part at="rule" spot={spot}>
          <Label>{f.rule}</Label>
          {data.rules.length ? (
            <Choices
              label={f.rule}
              chosen={rule}
              onChoose={(next) => form.set({ rule: next })}
              choices={[...data.rules.map((r) => ({ id: r.id, words: isolate(r.label), note: [r.offset ? amountWords(locale, m, r.offset) : null, r.clause ? w.fill(m.dates.source.clause, { clause: clauseNumber(r.clause) }) : null].filter(Boolean).join(w.comma) || undefined })), { id: NONE, words: f.noRule }]}
            />
          ) : data.unconfirmed.length ? (
            data.unconfirmed.map((r) => (
              <View key={r.factId} style={{ gap: 4 }}>
                <Words as="note">{w.fill(f.ruleWaits, { clause: r.clause ? clauseLabel(locale, r.clause) : isolate(r.label), days: scopeWithin(locale, r.offset) })}</Words>
                <Acts>
                  <Act onPress={() => setConfirming(r)}>{f.confirmRule}</Act>
                </Acts>
              </View>
            ))
          ) : (
            <Words as="note" tone="mute">
              {f.noRules}
            </Words>
          )}
        </Part>
        <Part at="pay" spot={spot}>
          <Label>{f.pay}</Label>
          {payable.length ? (
            <Choices
              label={f.pay}
              chosen={pay}
              onChoose={(next) => form.set({ pay: next })}
              choices={[...payable.map((x) => ({ id: x.fact.id, words: isolate(x.fact.label), note: [x.clause ? w.fill(m.dates.source.clause, { clause: clauseNumber(x.clause) }) : null, x.asked ? w.fill(w.path.request, { number: w.number(x.asked.sequence), status: paperStateWithin({ locale, today }, x.asked) }) : null].filter(Boolean).join(' · ') || undefined })), { id: NONE, words: f.noPay }]}
            />
          ) : data.paymentTerms.length ? null : (
            <Words as="note" tone="mute">
              {f.noTerms}
            </Words>
          )}
          {payable.some((x) => x.fact.id === pay && x.asked) ? (
            <Words as="note" weight="600" style={{ marginTop: 8 }}>
              {f.payAsked}
            </Words>
          ) : null}
          {data.paymentTerms.map((x) =>
            x.releasedWith ? (
              <Words key={x.fact.id} as="note" tone="mute" style={{ marginTop: 8 }}>
                {w.fill(f.payWith, { payment: isolate(x.fact.label), name: w.record(x.releasedWith) })}
              </Words>
            ) : null,
          )}
        </Part>
      </>
    ) : at === 'again' ? (
      <>
        {d ? <Asked delivery={d} /> : null}
        {field(f.day, f.dayWhy)}
      </>
    ) : at === 'count' ? (
      <>
        {d ? <Silence data={d} /> : null}
        {field(f.day, d?.reviewDue ? w.fill(f.countNote, { date: w.long(d.reviewDue) }) : undefined)}
      </>
    ) : (
      <>
        <View ref={spot('kind')}>
          <Answers label={titles.record} answers={(['accepted', 'defects'] as const).map((id) => ({ id, words: f.kinds[id] }))} chosen={kind} onAnswer={(next) => form.set({ kind: next })} />
        </View>
        {kind ? (
          <>
            <Block>{field(f.on)}</Block>
            {kind === 'accepted' ? (
              <Part at="evidence" spot={spot}>
                <Label>{f.evidence}</Label>
                <Choices label={f.evidence} chosen={evidence} onChoose={(next) => form.set({ evidence: next })} choices={RECORDED_EVIDENCE.map((id) => ({ id, words: m.acceptance.evidenceKinds[id] }))} />
              </Part>
            ) : null}
            <Block>
              <Field kind="lines" label={kind === 'accepted' ? f.note : f.changes} placeholder={f.optional} value={note} onChange={(words) => form.set({ note: words.slice(0, kind === 'accepted' ? 500 : 2000) })} />
            </Block>
          </>
        ) : null}
      </>
    );
  return {
    title: titles[at],
    over: at === 'deliver' && confirming ? <ConfirmRule key={confirming.factId} factId={confirming.factId} label={confirming.label} onClose={() => setConfirming(null)} /> : null,
    foot: (
      <View style={{ gap: 10 }}>
        {save.error ? <NotSaved {...why(save.error)} /> : null}
        {names ? (
          <Words as="note" weight="600">
            {w.fill(f.payNames, { name: w.record(names) })}
          </Words>
        ) : null}
        <Go wide onPress={() => void save.mutateAsync().then(form.letGo, () => undefined)} waiting={save.isPending} notYet={lacking?.why} missing={complete}>
          {save.error && !refused(save.error) ? w.question.again : button}
        </Go>
      </View>
    ),
    body:
      at === 'undeliver' ? (
        <Words>{w.path.back[back].body}</Words>
      ) : (
        <>
          <Brought of={form} />
          {fields}
        </>
      ),
  };
}

/** What had to change, over the day of the new delivery. */
function Asked({ delivery: d }: { delivery: Delivery }) {
  const { w } = useTaskPage();
  if (!d.defectsOn) return null;
  return (
    <View style={{ marginBottom: 20 }}>
      <Words as="note" tone="mute">
        {w.fill(w.path.changes, { date: w.long(d.defectsOn) })}
      </Words>
      {d.defectsNote ? (
        <Words record="whole" weight="400" balance={false}>
          {d.defectsNote}
        </Words>
      ) : null}
    </View>
  );
}

function Silence({ data: d }: { data: NonNullable<ForTask['delivery']> }) {
  const { w } = useTaskPage();
  if (!d.silence) return null;
  return (
    <Words as="note" tone="mute" style={{ marginBottom: 16 }}>
      {w.path.form.clause} <Clause clause={d.silence.clause} quotes={d.silence.quotes} />
    </Words>
  );
}
