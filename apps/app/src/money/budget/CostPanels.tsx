import { useState } from 'react';
import { View } from 'react-native';
import { budgetPageWords, formatDate, interpolate, isolate } from '@almodeer/i18n';
import { Act, Acts, DayField, Field, Go, NotSaved, Panel, PickField, Second, useLook, Words, type Did } from '../../kit';
import { parseDay } from '../../lib/dates';
import type { BudgetActs, BudgetCost, BudgetSeen } from './contract';
import { Said, useSums } from './sums';
import { typedMinor, typedOf } from './typed';
import { useSaving } from '../../lib/useSaving';
import { whyNot } from '../why';

interface CostPanelProps {
  seen: BudgetSeen;
  cost: BudgetCost;
  acts: Pick<BudgetActs, 'removeCost'>;
  onClose: () => void;
  onChange: () => void;
  onLine: (id: string) => void;
  onDone: (did: Did) => void;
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
      const undo = await acts.removeCost(cost);
      onDone({ words: interpolate(w.done.costRemoved, { amount }), undo: () => void undo() });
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
  onDone: (did: Did) => void;
}

/** A cost to type: its line, its day, what it was for and never who, the amount, and finance's reference. */
export function CostForm({ seen: { page }, cost, onLine, acts, onClose, onDone }: CostFormProps) {
  const { locale, m } = useLook();
  const b = m.money.budget;
  const w = budgetPageWords(locale);
  const sums = useSums(page);
  const [lineId, setLine] = useState(cost?.lineId ?? onLine ?? (page.lines.length === 1 ? page.lines[0]!.id : null));
  const [on, setOn] = useState(cost?.incurredOn ?? '');
  const [description, setDescription] = useState(cost?.description ?? '');
  const [amount, setAmount] = useState(cost ? typedOf(cost.amountMinor, page.digits) : '');
  const [reference, setReference] = useState(cost?.reference ?? '');
  const { busy, error, save } = useSaving();
  const day = parseDay(on);
  const minor = typedMinor(amount, page.digits);
  const ready = lineId && day && description.trim() && minor;
  const keep = () =>
    save(async () => {
      const input = { lineId: lineId!, amountMinor: minor!.toString(), incurredOn: day!, description: description.trim(), reference: reference.trim() || null };
      if (cost) {
        await acts.saveCost(cost, input);
        onDone({ words: w.done.costSaved });
        return;
      }
      const undo = await acts.addCost(input);
      onDone({ words: interpolate(w.done.costAdded, { amount: sums.exact(minor!) }), undo: () => void undo() });
    });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={cost ? b.costSheet : b.addCost}
      foot={
        <>
          {error ? <NotSaved error={error} why={whyNot(m, error)} /> : null}
          <Go onPress={keep} waiting={busy} notYet={ready ? null : w.cost.missing}>
            {cost ? b.save : b.addCost}
          </Go>
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <PickField label={b.costLine} chosen={lineId} onChoose={setLine} none={w.cost.pick} groups={[page.lines.map((line) => ({ id: line.id, words: line.name, record: true }))]} />
        <Field label={b.description} help={b.descriptionHelp} value={description} onChange={setDescription} />
        <DayField label={b.incurredOn} value={on} onChange={setOn} />
        <Field label={b.amount} kind="number" help={w.cost.credit} end={page.currency} value={amount} onChange={setAmount} />
        <Field label={b.reference} value={reference} onChange={setReference} />
      </View>
    </Panel>
  );
}
