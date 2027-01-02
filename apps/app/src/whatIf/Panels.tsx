import { useState } from 'react';
import { View } from 'react-native';
import { minorToDecimal, toMinor, WHAT_IF_LIMITS, type WhatIfChange, type WhatIfChangeKind } from '@almodeer/domain';
import { isoOfDay, dayNumber } from '@almodeer/charts';
import { currencyName } from '@almodeer/i18n';
import { DayRuler } from '../drawings/chain';
import { useLook } from '../kit/look';
import { Field, Go, ListPanel, NotSaved, Panel, Row, Rows, Second } from '../kit/parts';
import { useStacked } from '../kit/parts/Rows';
import { Words } from '../kit/Words';
import { useTaskSheet } from '../plan/TaskSheet';
import { ahead, calendarOf, dated, GROUPS, leaves, missingFor, newChange, pairs, upstream, western, type Part } from './changes';
import { landsOn, stillLate } from './Rest';
import type { Option, WhatIf } from './useWhatIf';

const FAR = 730;

/** The ten kinds of change, in three groups. One is worked out as soon as it is chosen. */
export function TryPanel({ page, onClose, onPick, adding }: { page: WhatIf; onClose: () => void; onPick: (change: WhatIfChange) => void; /** A second change of the same option. */ adding: boolean }) {
  const { w, plan, full, oldest, options } = page;
  const { m } = useLook();
  const row = (kind: WhatIfChangeKind) => {
    const change = newChange(kind, plan);
    return <Row key={kind} plain name={<>{m.whatIf.kinds[kind]}</>} note={change ? undefined : missingFor(kind, w)} {...(change ? { caret: true, open: { onPress: () => onPick(change) } } : {})} />;
  };
  return (
    <Panel open onClose={onClose} title={adding ? w.trying.addTitle : w.trying.title}>
      <View style={{ gap: 20 }}>
        {!adding && full && oldest ? <Words as="note">{w.named(w.trying.tooMany, oldest.name)}</Words> : null}
        {GROUPS.map(({ id, kinds }) => (
          <View key={id}>
            <Words as="note" tone="mute" heading={3}>
              {w.trying[id]}
            </Words>
            <Rows label={w.trying[id]}>{kinds.map(row)}</Rows>
          </View>
        ))}
        {/* The page under it says so itself while nothing is kept. */}
        {adding || options.length ? (
          <Words as="note" tone="mute">
            {w.trying.foot}
          </Words>
        ) : null}
      </View>
    </Panel>
  );
}

interface PartPanelProps {
  page: WhatIf;
  change: WhatIfChange;
  part: Part;
  onClose: () => void;
  onChange: (next: WhatIfChange) => void;
}

/** What a part of the sentence can be: a record of the plan, a number, a day or an amount. */
export function PartPanel(props: PartPanelProps) {
  const { page, change, part, onClose, onChange } = props;
  const { w, plan } = page;
  const pick = (next: WhatIfChange) => () => {
    onChange(next);
    onClose();
  };
  const names = new Map(plan.schedule.tasks.map((t) => [t.id, t.name]));
  const inPhase = (id: string) => {
    const phase = plan.schedule.tasks.find((t) => t.id === id)?.parentId;
    return phase ? names.get(phase) : undefined;
  };
  const list = (title: string, items: readonly { id: string; name: string; note?: string; here: boolean; next: WhatIfChange }[], note?: string) => (
    <ListPanel open onClose={onClose} title={title} note={note} groups={[{ id: 'all', items: items.map(({ next, here, ...item }) => ({ ...item, state: here ? ('done' as const) : undefined, open: { onPress: pick(next) } })) }]} />
  );
  if (part === 'task') {
    if (change.kind === 'overlap')
      return list(
        w.choose.pair,
        pairs(plan).map(({ linkId, task, waits, from }) => ({ id: linkId, name: task.name, note: w.named(w.choose.waits, waits.name), here: linkId === change.linkId, next: { ...change, linkId, fromTaskId: from.id, percent: Math.max(change.percent, from.percentComplete) } })),
        w.choose.pairNote,
      );
    const tasks = change.kind === 'defer' ? leaves(plan).filter((t) => t.status !== 'done') : dated(plan).filter((t) => change.kind !== 'duration' || t.duration > 0);
    if (change.kind === 'duration' || change.kind === 'start' || change.kind === 'defer' || change.kind === 'duty')
      return list(
        w.choose.task,
        tasks.map((t) => ({ id: t.id, name: t.name, note: inPhase(t.id), here: t.id === change.taskId, next: change.kind === 'duration' ? { ...change, taskId: t.id, days: t.duration + 5 } : { ...change, taskId: t.id } })),
      );
  }
  if (part === 'from' && change.kind === 'overlap') {
    const link = plan.schedule.links.find((l) => l.id === change.linkId);
    return list(
      w.choose.from,
      upstream(plan, link?.predecessorId ?? null)
        .filter((t) => t.status !== 'done')
        .map((t) => ({ id: t.id, name: t.name, note: inPhase(t.id), here: t.id === change.fromTaskId, next: { ...change, fromTaskId: t.id, percent: Math.max(change.percent, t.percentComplete) } })),
    );
  }
  if (part === 'entry' && (change.kind === 'dependency' || change.kind === 'assumption')) {
    const entries = change.kind === 'dependency' ? ahead(plan, plan.dependencies) : ahead(plan, plan.assumptions);
    return list(
      change.kind === 'dependency' ? w.choose.entry : w.choose.assumption,
      entries.map((x) => ({ id: x.id, name: x.title, note: names.get(x.taskId!), here: x.id === change.entryId, next: { ...change, entryId: x.id } })),
    );
  }
  if (part === 'duty' && change.kind === 'duty') return list(w.choose.duty, plan.clientDuties.map((x) => ({ id: x.id, name: x.label, here: x.id === change.itemId, next: { ...change, itemId: x.id } })));
  if (part === 'line' && change.kind === 'cost') return list(w.choose.line, plan.lines.map((x) => ({ id: x.id, name: x.name, here: x.id === change.lineId, next: { ...change, lineId: x.id } })));
  if (part === 'days' && (change.kind === 'duration' || change.kind === 'assumption')) return <DaysPanel {...props} change={change} />;
  if (part === 'amount' && change.kind === 'cost') return <AmountPanel {...props} change={change} />;
  return <DayPanel {...props} />;
}

function DaysPanel({ page: { w, plan }, change, onClose, onChange }: PartPanelProps & { change: Extract<WhatIfChange, { kind: 'duration' | 'assumption' }> }) {
  const [text, setText] = useState(String(change.days));
  const [wrong, setWrong] = useState<string | null>(null);
  const planned = change.kind === 'duration' ? plan.schedule.tasks.find((t) => t.id === change.taskId)?.duration : undefined;
  const to = change.kind === 'duration' ? 1000 : 365;
  const use = () => {
    const days = Number(western(text.trim()));
    if (!Number.isInteger(days) || days < 1 || days > to) return setWrong(w.fill(w.choose.daysError, { from: 1, to }));
    onChange({ ...change, days });
    onClose();
  };
  return (
    <Panel open fills onClose={onClose} title={w.choose.days} foot={<Go wide onPress={use}>{w.choose.use}</Go>}>
      <Field label={w.choose.days} unlabelled focused kind="number" value={text} onChange={(next) => (setText(next), setWrong(null))} onSubmit={use} error={wrong} help={planned === undefined ? undefined : w.fill(w.means.planned, { days: w.count(w.workdays, planned) })} />
    </Panel>
  );
}

function AmountPanel({ page: { w, plan }, change, onClose, onChange }: PartPanelProps & { change: Extract<WhatIfChange, { kind: 'cost' }> }) {
  const { locale } = useLook();
  const digits = plan.money?.digits ?? 2;
  const [text, setText] = useState(minorToDecimal(BigInt(change.amountMinor), digits));
  const [wrong, setWrong] = useState<string | null>(null);
  const use = () => {
    const plain = western(text).replace(/[,\s٬]/g, '').replace('٫', '.');
    const minor = /^\d+(\.\d+)?$/.test(plain) ? toMinor(plain, digits) : null;
    if (!minor || minor <= 0n) return setWrong(w.choose.amountError);
    onChange({ ...change, amountMinor: String(minor) });
    onClose();
  };
  const label = w.fill(w.choose.amount, { currency: plan.money ? currencyName(locale, plan.money.currency) : '' }).replace(' ()', '');
  return (
    <Panel open fills onClose={onClose} title={label} foot={<Go wide onPress={use}>{w.choose.use}</Go>}>
      <Field label={label} unlabelled focused kind="number" value={text} onChange={(next) => (setText(next), setWrong(null))} onSubmit={use} error={wrong} />
    </Panel>
  );
}

function DayPanel({ page: { w, plan, dates }, change, part, onClose, onChange }: PartPanelProps) {
  const { layout } = useLook();
  const calendar = calendarOf(plan);
  const { today } = dates;
  const last = isoOfDay(dayNumber(today) + FAR);
  const now = part === 'offFrom' && change.kind === 'daysOff' ? change.from : part === 'offTo' && change.kind === 'daysOff' ? change.to : 'on' in change ? change.on : today;
  const [day, setDay] = useState(now);
  const label = part === 'offFrom' ? w.hold.offFrom : part === 'offTo' ? w.hold.offTo : change.kind === 'start' ? w.named(w.hold.start, plan.schedule.tasks.find((t) => t.id === change.taskId)?.name ?? '') : w.hold.arrives;
  const needed = change.kind === 'dependency' ? plan.dependencies.find((x) => x.id === change.entryId)?.neededBy : null;
  const use = () => {
    if (change.kind === 'daysOff') onChange(part === 'offFrom' ? { ...change, from: day, to: change.to < day ? day : change.to } : { ...change, to: day, from: change.from > day ? day : change.from });
    else if ('on' in change) onChange({ ...change, on: day });
    onClose();
  };
  return (
    <Panel open fills onClose={onClose} title={label} foot={<Go wide onPress={use}>{w.long(day)}</Go>}>
      <DayRuler today={today} value={day} onChange={setDay} label={label} first={today} last={last} calendar={calendar} centred={layout === 'phone'} notes={needed && needed >= today ? [{ on: needed, words: w.fill(w.drawing.needed, { date: '' }).trim() }] : []} />
    </Panel>
  );
}

/** A due day, with the contract's own where that is a day off. */
const dueDay = ({ w, plan }: Pick<WhatIf, 'w' | 'plan'>, taskId: string, on: string): string => {
  const off = plan.off?.[taskId];
  return off && (off.by === on || off.on === on) ? w.schedule.dueDays({ on, off }, true) : w.day(on);
};

/** Every commitment that would still land after its day, with whose it is and to whom. */
export function LatePanel({ page, onClose }: { page: WhatIf; onClose: () => void }) {
  const { w, base, plan } = page;
  const { open } = useTaskSheet();
  return (
    <ListPanel
      open
      onClose={onClose}
      title={w.rest.lateTitle}
      note={base === 'pace' ? `${w.answer.pace}.` : w.rest.lateNote}
      groups={[
        {
          id: 'late',
          items: stillLate(page, base).map((c) => {
            const { owners = [], owedTo = null } = plan.people[c.taskId] ?? {};
            return {
              id: c.taskId,
              name: c.name,
              note: [w.fill(w.rest.due, { date: dueDay(page, c.taskId, c.due) }), owners.length ? w.names(owners) : null, owedTo ? w.fill(w.rest.owed, { party: w.name1(owedTo) }) : null].filter(Boolean).join(' · '),
              end: (
                <Words as="note" weight="600" tone="lateInk" piece align="end">
                  {w.day(landsOn(c.dates, base))}
                </Words>
              ),
              open: { onPress: () => open(c.taskId) },
            };
          }),
        },
      ]}
    />
  );
}

/** Every task the change gives other dates, and the ones among them that would miss a date of their own. */
export function TasksPanel({ page, onClose }: { page: WhatIf; onClose: () => void }) {
  const { w, result, chosen } = page;
  const { open } = useTaskSheet();
  const stacked = useStacked();
  const moved = (result?.tasks ?? []).filter((t) => t.start !== t.asIsStart || t.finish !== t.asIsFinish);
  const missed = moved.filter((t) => t.deadline && t.finish > t.deadline);
  const calendar = chosen?.changes.some((c) => c.kind === 'daysOff' || c.kind === 'weekdays');
  const item = (late: boolean) => (t: (typeof moved)[number]) => ({
    id: t.taskId,
    name: t.name,
    note: late ? w.fill(w.rest.due, { date: dueDay(page, t.taskId, t.deadline!) }) : w.wasSpan(t.asIsStart, t.asIsFinish),
    end: (
      <Words as="note" weight="600" tone={late ? 'lateInk' : 'ink'} piece={!stacked} align={stacked ? 'start' : 'end'}>
        {late ? w.day(t.finish) : w.span(t.start, t.finish)}
      </Words>
    ),
    open: { onPress: () => open(t.taskId) },
  });
  return (
    <ListPanel
      open
      onClose={onClose}
      title={w.rest.tasksTitle}
      note={calendar ? w.rest.calendar : undefined}
      groups={[
        { id: 'moved', items: moved.map(item(false)) },
        { id: 'missed', title: w.rest.missedTitle, items: missed.map(item(true)) },
      ].filter((group) => group.items.length)}
    />
  );
}

/** A change's own name, given by whoever keeps it. */
export function RenamePanel({ page, option, onClose }: { page: WhatIf; option: Option; onClose: () => void }) {
  const { w, rename } = page;
  const [text, setText] = useState(option.name);
  const [wrong, setWrong] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);
  const save = async () => {
    const name = text.trim();
    if (!name) return setWrong(w.menu.nameNeeded);
    setBusy(true);
    const saved = await rename(option, name, setFailed);
    setBusy(false);
    if (saved) onClose();
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.menu.renameTitle}
      about={option.name}
      foot={
        <>
          {failed ? <NotSaved error={failed} /> : null}
          <Go wide waiting={busy} onPress={() => void save()}>
            {w.menu.save}
          </Go>
        </>
      }
    >
      <View style={{ gap: 12 }}>
        <Field label={w.menu.nameField} focused value={text} onChange={(next) => (setText(next.slice(0, WHAT_IF_LIMITS.nameLength)), setWrong(null))} onSubmit={() => void save()} error={wrong} />
      </View>
    </Panel>
  );
}

/** Asked before a change is deleted: what stays in the plan, and what can no longer be undone. */
export function DeletePanel({ page, option, onClose }: { page: WhatIf; option: Option; onClose: () => void }) {
  const { w, remove, busy } = page;
  const go = async () => {
    await remove(option);
    onClose();
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={w.named(w.menu.deleteTitle, option.name)}
      foot={
        <>
          <Go wide waiting={busy === 'delete'} onPress={() => void go()}>
            {w.menu.delete}
          </Go>
          <Second wide onPress={onClose}>
            {w.schedule.remove.keep}
          </Second>
        </>
      }
    >
      <Words>{option.state === 'moved' ? w.menu.deleteMoved : w.menu.deleteKept}</Words>
    </Panel>
  );
}
