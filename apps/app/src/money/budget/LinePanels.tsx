import { useState } from 'react';
import { View } from 'react-native';
import { budgetDay, budgetExtra, budgetPageWords, currencyName, interpolate, isolate, slipShare } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { Act, Acts, Field, Go, Heading, NotSaved, Panel, PickField, Row, Rows, Second, useLook, Words } from '../../kit';
import type { BudgetActs, BudgetLine, BudgetSeen, OnDone } from './contract';
import { Amount, Said, useSums } from './sums';
import { typedMinor, typedOf } from './typed';
import { httpStatus } from '../../lib/trpc';
import { useSaving } from '../../lib/useSaving';
import { useStands } from '../../registers/Stands';
import { useCorrection } from '../../registers/useCorrection';
import { whyNot } from '../why';

interface LinePanelProps {
  seen: BudgetSeen;
  line: BudgetLine;
  onClose: () => void;
  onChange: () => void;
  onAddCost: () => void;
  onCost: (id: string) => void;
}

/** A line opened from its name: its figures, what its progress counts, and its costs. */
export function LinePanel({ seen: { page, readOnly, today }, line, onClose, onChange, onAddCost, onCost }: LinePanelProps) {
  const { locale, m } = useLook();
  const b = m.money.budget;
  const w = budgetPageWords(locale);
  const sums = useSums(page);
  const costs = page.costs.filter((cost) => cost.lineId === line.id);
  const [planned, spent] = [BigInt(line.plannedMinor), BigInt(line.spentMinor)];
  const over = spent > planned;
  const { done, says, late } = budgetExtra(locale, line, page);
  const begun = spent !== 0n || line.percent > 0;
  return (
    <Panel
      open
      onClose={onClose}
      title={line.name}
      foot={
        readOnly ? undefined : (
          <Acts>
            <Second onPress={onAddCost}>{b.addCost}</Second>
            <Act onPress={onChange}>{w.line.change}</Act>
          </Acts>
        )
      }
    >
      <View style={{ gap: 26 }}>
        <Said
          of={[
            { name: b.columns.budget, value: sums.exact(planned) },
            { name: b.columns.spent, value: sums.exact(spent) },
            over ? { name: w.line.over, value: sums.exact(spent - planned), late: true } : { name: w.line.left, value: sums.exact(planned - spent) },
            { name: w.line.worth, value: sums.exact(line.earnedMinor), note: line.percent > 0 && line.percent < 100 ? interpolate(b.percentDone, { percent: slipShare(locale, line.percent / 100) }) : done },
          ]}
          under={
            begun ? (
              <Words as="note" weight={late ? '600' : '400'} tone={late ? 'lateInk' : 'mute'}>
                {says}
              </Words>
            ) : null
          }
        />
        <Said
          of={[
            { name: b.columns.counts, value: line.countsRest ? b.countsRest : isolate(line.taskName ?? ''), quiet: true },
            ...(line.category ? [{ name: b.columns.category, value: isolate(line.category), quiet: true }] : []),
            ...(line.role ? [{ name: b.columns.role, value: isolate(line.role), quiet: true }] : []),
          ]}
        />
        <View>
          <Heading size="name">{w.line.costs}</Heading>
          {costs.length ? (
            <Rows label={w.line.costs}>
              {costs.map((cost) => (
                <Row key={cost.id} name={cost.description} plain note={budgetDay(locale, cost.incurredOn, today)} end={<Amount>{sums.exact(cost.amountMinor)}</Amount>} open={{ onPress: () => onCost(cost.id) }} />
              ))}
            </Rows>
          ) : (
            <Words tone="mute">{b.noCosts}</Words>
          )}
        </View>
      </View>
    </Panel>
  );
}

interface LineFormProps {
  seen: BudgetSeen;
  /** The line to change; a new one where there is none. */
  line: BudgetLine | null;
  acts: Pick<BudgetActs, 'addLine' | 'saveLine' | 'removeLine'>;
  onClose: () => void;
  /** It was kept: what to say in the page. */
  onDone: OnDone;
}

/** What is typed of a line. */
interface LineDraft {
  name: string;
  planned: string;
  category: string;
  role: string;
  task: string;
}

const REST = 'rest';
const draftOf = (line: BudgetLine | null, digits: number): LineDraft => ({
  name: line?.name ?? '',
  planned: line ? typedOf(line.plannedMinor, digits) : '',
  category: line?.category ?? '',
  role: line?.role ?? '',
  task: line?.taskId ?? REST,
});

/** A line to add or change: a phase, a role or a supplier, never a person, with the task whose progress counts as its work done. */
export function LineForm({ seen: { page }, line, acts, onClose, onDone }: LineFormProps) {
  const { locale, m } = useLook();
  const b = m.money.budget;
  const w = budgetPageWords(locale);
  const sums = useSums(page);
  const correction = useCorrection<LineDraft>('budgetLine', line?.id ?? null, line?.version ?? 0, draftOf(line, page.digits));
  const { draft, set } = correction;
  const { name, planned, category, role, task } = draft;
  const stands = useStands<LineDraft>(correction, {
    name: { label: b.lineName, said: line?.name ?? null },
    planned: { label: b.planned, said: line && sums.exact(line.plannedMinor) },
    category: { label: b.category, said: line?.category ?? null },
    role: { label: b.role, said: line?.role ?? null },
    task: { label: b.countsField, said: line && (line.countsRest ? b.countsRest : line.taskName) },
  });
  const [removing, setRemoving] = useState(false);
  const { busy, error, save } = useSaving();
  const minor = typedMinor(planned, page.digits);
  const wants = name.trim() === '' ? w.line.name : minor === null || minor < 0n ? w.line.amount : null;
  const own = name.trim();
  const counted = new Set(page.lines.filter((other) => other.id !== line?.id).map((other) => other.taskId));
  const costless = !!line && page.costs.every((cost) => cost.lineId !== line.id);
  /** Somebody else changed the line meanwhile: what they changed is told, and nothing of theirs is written over. */
  const refused = (why: unknown): never => {
    if (httpStatus(why) === 409) correction.refused();
    throw why;
  };
  const keep = () =>
    save(async () => {
      const input = { name: own, category: category.trim() || null, role: role.trim() || null, plannedMinor: minor!.toString(), taskId: task === REST ? null : task };
      await (line ? acts.saveLine({ id: line.id, version: correction.version }, input).catch(refused) : acts.addLine(input));
      correction.done();
      onDone(interpolate(line ? w.done.lineSaved : w.done.lineAdded, { line: isolate(own) }));
    });
  const remove = () =>
    save(async () => {
      await acts.removeLine(line!);
      correction.done();
      onDone(interpolate(w.done.lineRemoved, { line: isolate(line!.name) }));
    });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={line ? b.editLine : b.addLine}
      about={line?.name}
      foot={
        <>
          {error ? <NotSaved error={error} why={stands.why ?? whyNot(m, error)} /> : null}
          {removing ? (
            <View style={{ gap: 6 }}>
              <Words weight="600" landing>
                {interpolate(w.line.remove, { line: isolate(line!.name) })}
              </Words>
              <Words as="note" tone="mute">
                {w.line.removeWhy}
              </Words>
              <Acts>
                <Second onPress={remove} waiting={busy} landing="remove-line">
                  {b.removeLine}
                </Second>
                <Act onPress={() => setRemoving(false)}>{w.line.keep}</Act>
              </Acts>
            </View>
          ) : (
            <Acts>
              <Go onPress={keep} waiting={busy} notYet={wants}>
                {line ? b.save : b.addLine}
              </Go>
              {costless ? (
                <Act onPress={() => setRemoving(true)} landing="remove-line">
                  {b.removeLine}
                </Act>
              ) : null}
            </Acts>
          )}
        </>
      }
    >
      <View style={{ gap: 20 }}>
        <Brought of={correction} changed={correction.clashes.length > 0} />
        <View>
          <Field label={b.lineName} help={stands.help('name') ?? b.lineNameHelp} value={name} onChange={(text) => set({ name: text })} />
          {stands.under('name', true)}
        </View>
        <View>
          <Field label={b.planned} kind="number" end={currencyName(locale, page.currency)} help={stands.help('planned')} value={planned} onChange={(text) => set({ planned: text })} />
          {stands.under('planned', true)}
        </View>
        <View>
          <PickField
            label={b.countsField}
            help={stands.help('task') ?? b.countsHelp}
            chosen={task}
            onChoose={(id) => set({ task: id })}
            groups={[[{ id: REST, words: b.countsRest }], page.tasks.filter((one) => one.level <= 2 && !counted.has(one.id)).map((one) => ({ id: one.id, words: one.name, record: true, under: one.level > 1 }))]}
          />
          {stands.under('task', true)}
        </View>
        <View>
          <Field label={b.category} help={stands.help('category')} value={category} onChange={(text) => set({ category: text })} />
          {stands.under('category', true)}
        </View>
        <View>
          <Field label={b.role} help={stands.help('role') ?? b.roleHelp} value={role} onChange={(text) => set({ role: text })} />
          {stands.under('role', true)}
        </View>
      </View>
    </Panel>
  );
}
