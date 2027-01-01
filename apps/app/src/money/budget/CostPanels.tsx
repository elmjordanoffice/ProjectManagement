import { useState } from 'react';
import { View } from 'react-native';
import { budgetPageWords, currencyName, formatDate, interpolate, isolate } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { Act, Acts, DayField, Field, Go, NotSaved, Panel, PickField, Second, useLook, Words } from '../../kit';
import { enteredDay } from '../../lib/dates';
import type { BudgetActs, BudgetCost, BudgetSeen, OnDone } from './contract';
import { Said, useSums } from './sums';
import { typedMinor, typedOf } from './typed';
import { httpStatus } from '../../lib/trpc';
import { useSaving } from '../../lib/useSaving';
import { useStands } from '../../registers/Stands';
import { useCorrection } from '../../registers/useCorrection';
import { whyNot } from '../why';

interface CostPanelProps {
  seen: BudgetSeen;
  cost: BudgetCost;
  acts: Pick<BudgetActs, 'removeCost'>;
  onClose: () => void;
  onChange: () => void;
  onLine: (id: string) => void;
  onDone: OnDone;
}

/** A cost opened from its name: what it was for, when, how much, and who entered it or which file it came from. */
export function CostPanel({ seen: { page, readOnly }, cost, acts, onClose, onChange, onLine, onDone }: CostPanelProps) {
  const { locale, m } = useLook();
  const b = m.money.budget;
  const w = budgetPageWords(locale);
  const sums = useSums(page);
  const { busy, error, save } = useSaving();
  const typed = cost.source === 'typed';
  const line = page.lines.find(({ id }) => id === cost.lineId);
  const amount = sums.exact(cost.amountMinor);
  const remove = () =>
    save(async () => {
      const back = await acts.removeCost(cost);
      onDone(interpolate(w.done.costRemoved, { amount }), back);
    });
  return (
    <Panel
      open
      onClose={onClose}
      title={cost.description}
      foot={
        typed && !readOnly ? (
          <>
            {error ? <NotSaved error={error} why={whyNot(m, error)} /> : null}
            <Acts>
              <Second onPress={onChange}>{w.line.change}</Second>
              <Act onPress={remove} waiting={busy}>
                {b.removeCost}
              </Act>
            </Acts>
          </>
        ) : undefined
      }
    >
      <View style={{ gap: 18 }}>
        <Said
          of={[
            { name: b.amount, value: amount },
            { name: b.incurredOn, value: formatDate(locale, cost.incurredOn, 'long') },
            ...(line ? [{ name: b.costLine, value: <Act small onPress={() => onLine(line.id)}>{isolate(line.name)}</Act> }] : []),
            ...(cost.reference ? [{ name: b.columns.reference, value: isolate(cost.reference) }] : []),
          ]}
        />
        <Words as="note" tone="mute">
          {typed ? interpolate(b.typedBy, { name: isolate(cost.typedBy ?? '') }) : `${interpolate(b.fromImport, { file: isolate(cost.importName ?? '') })}. ${w.cost.from}`}
        </Words>
      </View>
    </Panel>
  );
}

interface CostFormProps {
  seen: BudgetSeen;
  cost: BudgetCost | null;
  /** The line a new cost starts on. */
  onLine: string | null;
  acts: Pick<BudgetActs, 'addCost' | 'saveCost'>;
  onClose: () => void;
  onDone: OnDone;
}

/** What is typed of a cost. */
interface CostDraft {
  lineId: string | null;
  on: string;
  description: string;
  amount: string;
  reference: string;
}

const draftOf = (cost: BudgetCost | null, line: string | null, digits: number): CostDraft => ({
  lineId: cost?.lineId ?? line,
  on: cost?.incurredOn ?? '',
  description: cost?.description ?? '',
  amount: cost ? typedOf(cost.amountMinor, digits) : '',
  reference: cost?.reference ?? '',
});

/** A cost to type: its line, its day, what it was for and never who, the amount, and finance's reference. */
export function CostForm({ seen: { page, today }, cost, onLine, acts, onClose, onDone }: CostFormProps) {
  const { locale, m } = useLook();
  const b = m.money.budget;
  const w = budgetPageWords(locale);
  const sums = useSums(page);
  const correction = useCorrection<CostDraft>('cost', cost?.id ?? null, cost?.version ?? 0, draftOf(cost, onLine ?? (page.lines.length === 1 ? page.lines[0]!.id : null), page.digits));
  const { draft, set } = correction;
  const { lineId, on, description, amount, reference } = draft;
  const stands = useStands<CostDraft>(correction, {
    lineId: { label: b.costLine, said: page.lines.find(({ id }) => id === cost?.lineId)?.name ?? null },
    on: { label: b.incurredOn, said: cost && formatDate(locale, cost.incurredOn, 'long') },
    description: { label: b.description, said: cost?.description ?? null },
    amount: { label: b.amount, said: cost && sums.exact(cost.amountMinor) },
    reference: { label: b.reference, said: cost?.reference ?? null },
  });
  const { busy, error, save } = useSaving();
  const day = enteredDay(on, { today });
  const notYet = !day.ok && day.problem === 'future' ? m.contractErrors.dateInFuture : null;
  const minor = typedMinor(amount, page.digits);
  const unread = !amount.trim() || minor ? null : minor === null ? w.cost.amount : w.cost.notZero;
  // An amount is named as unread once its field is left: half of one is no number yet.
  const [left, setLeft] = useState(false);
  const ready = lineId && day.ok && description.trim() && minor;
  /** Somebody else changed the cost meanwhile: what they changed is told, and nothing of theirs is written over. */
  const refused = (why: unknown): never => {
    if (httpStatus(why) === 409) correction.refused();
    throw why;
  };
  const keep = () =>
    save(async () => {
      const input = { lineId: lineId!, amountMinor: minor!.toString(), incurredOn: day.ok ? day.day : '', description: description.trim(), reference: reference.trim() || null };
      if (cost) {
        await acts.saveCost({ id: cost.id, version: correction.version }, input).catch(refused);
        correction.done();
        onDone(w.done.costSaved);
        return;
      }
      const back = await acts.addCost(input);
      correction.done();
      onDone(interpolate(w.done.costAdded, { amount: sums.exact(minor!) }), back);
    });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={cost ? b.costSheet : b.addCost}
      about={cost?.description}
      foot={
        <>
          {error ? <NotSaved error={error} why={stands.why ?? whyNot(m, error)} /> : null}
          <Go onPress={keep} waiting={busy} notYet={ready ? null : (notYet ?? unread ?? w.cost.missing)}>
            {cost ? b.save : b.addCost}
          </Go>
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <Brought of={correction} changed={correction.clashes.length > 0} />
        <View>
          <PickField label={b.costLine} help={stands.help('lineId')} chosen={lineId} onChoose={(id) => set({ lineId: id })} none={w.cost.pick} groups={[page.lines.map((line) => ({ id: line.id, words: line.name, record: true }))]} />
          {stands.under('lineId', true)}
        </View>
        <View>
          <Field label={b.description} help={stands.help('description') ?? b.descriptionHelp} value={description} onChange={(text) => set({ description: text })} />
          {stands.under('description', true)}
        </View>
        <View>
          <DayField label={b.incurredOn} help={stands.help('on')} error={notYet} value={on} onChange={(text) => set({ on: text })} />
          {stands.under('on', true)}
        </View>
        <View>
          <Field label={b.amount} kind="number" help={stands.help('amount') ?? w.cost.credit} end={currencyName(locale, page.currency)} error={left ? unread : null} value={amount} onChange={(text) => set({ amount: text })} onLeave={() => setLeft(true)} />
          {stands.under('amount', true)}
        </View>
        <View>
          <Field label={b.reference} help={stands.help('reference')} value={reference} onChange={(text) => set({ reference: text })} />
          {stands.under('reference', true)}
        </View>
      </View>
    </Panel>
  );
}
