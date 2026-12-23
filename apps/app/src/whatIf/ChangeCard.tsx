/**
 * One change of a scenario, as a card with its controls (docs/foresight.md sections 6.2 and 6.5): a
 * slider and stepper for working days, the app's date picker for a date (UX-54: on a touch screen a
 * button showing "3 May 2027" that opens the calendar, with a pointer a field that also takes a typed
 * date), a toggle per weekday, a stepper for a share done, an amount and its line. Each control
 * reports every step, so the result follows the finger, and says when it rests, so the server works
 * the result out. Records are picked from a list of their own names in a sheet, on every device.
 */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { interpolate, pluralise } from '@almodeer/i18n';
import type { WhatIfChange, WhatIfPlan } from '@almodeer/domain';
import { createCalendar } from '@almodeer/schedule';
import { radius, space } from '@almodeer/tokens';
import { DateField, weekStartOf, type PickerDays } from '../plan/DatePicker';
import { weekdayName } from '../plan/format';
import { useTheme } from '../theme/ThemeProvider';
import { Card, IconButton, MenuItem, NumberInput, Press, Segmented, Sheet, Switch, Text, TextField } from '../ui';
import { XIcon } from '../ui/icons';
import { Slider } from './Slider';

type M = ReturnType<typeof useTheme>['m']['whatIf'];

/** Picks one record by its name from a sheet. */
function Pick({ label, value, options, onChange }: { label: string; value: string | null; options: { id: string; name: string }[]; onChange: (id: string) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => o.id === value);
  return (
    <View style={{ gap: space[1] }}>
      <Text variant="footnote" weight="600">
        {label}
      </Text>
      {/* A record's name can be long, so it wraps in the field rather than being cut short. */}
      <Press
        role="button"
        aria-label={chosen ? `${label}: ${chosen.name}` : label}
        onPress={() => setOpen(true)}
        style={({ hovered }) => ({
          minHeight: t.touch ? 44 : 36,
          justifyContent: 'center',
          paddingHorizontal: space[3],
          paddingVertical: space[2],
          borderWidth: 1,
          borderColor: t.c.controlLine,
          borderRadius: radius.s,
          backgroundColor: hovered ? t.c.fill : t.c.raised,
        })}
      >
        <Text variant="body" autoDirection>
          {chosen?.name ?? label}
        </Text>
      </Press>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <View role="menu" aria-label={label}>
          {options.map((o) => (
            <MenuItem
              key={o.id}
              label={o.name}
              checked={o.id === value}
              onPress={() => {
                setOpen(false);
                onChange(o.id);
              }}
            />
          ))}
        </View>
      </Sheet>
    </View>
  );
}

/** The calendar's days for the plan: its today, the first day of its working week and its days off. */
const PlanDays = createContext<PickerDays | null>(null);

/** A date of a change, with the app's date picker; it reports the day once one is chosen or typed. */
function PickDay({ label, value, onChange }: { label: string; value: string; onChange: (iso: string) => void }) {
  const days = useContext(PlanDays)!;
  return <DateField label={label} value={value} days={days} onChange={(iso) => (iso ? onChange(iso) : undefined)} />;
}

/** Working days, as a slider and a stepper side by side; the slider reports every step. */
function DaysControl({ label, value, min, max, onChange, testID }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; testID?: string }) {
  const t = useTheme();
  const words = pluralise(t.locale, t.m.whatIf.phrases.workingDays, value);
  return (
    <View style={{ gap: space[1] }}>
      <Text variant="footnote" weight="600">
        {label}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
        <Slider label={label} value={value} min={min} max={max} valueText={words} onChange={onChange} testID={testID} />
        <NumberInput
          label={label}
          value={value}
          min={min}
          max={max}
          onCommit={onChange}
        />
      </View>
    </View>
  );
}

const leaf = (plan: WhatIfPlan) => {
  const parents = new Set(plan.schedule.tasks.map((t) => t.parentId).filter(Boolean));
  return plan.schedule.tasks.filter((t) => !parents.has(t.id));
};

/** The tasks whose own days a change can move: an item in a sprint takes its sprint's days, and a phase in sprints lasts until its releases, so neither is offered. */
const dated = (plan: WhatIfPlan) => {
  const inSprints = new Set([...(plan.agile?.items ?? []), ...(plan.agile?.phases ?? [])].map((x) => x.id));
  return leaf(plan).filter((t) => !inSprints.has(t.id));
};

/** The controls of one change. `onChange` gives the change as it now is, at every step of a control. */
export function ChangeCard({
  change,
  plan,
  onChange,
  onRemove,
  index,
}: {
  change: WhatIfChange;
  plan: WhatIfPlan;
  onChange: (next: WhatIfChange) => void;
  onRemove: () => void;
  index: number;
}) {
  const t = useTheme();
  const m = t.m.whatIf;
  const c = m.controls;
  const tasks = dated(plan);
  const work = tasks.filter((x) => x.duration > 0 && x.status !== 'done');
  const named = (id: string) => plan.schedule.tasks.find((x) => x.id === id)?.name ?? '';
  const calendar = plan.schedule.calendar;
  const days = useMemo<PickerDays>(() => {
    const cal = createCalendar({ workingWeekdays: calendar.workingWeekdays, holidays: calendar.holidays });
    return { today: plan.today, weekStart: weekStartOf(calendar.workingWeekdays), workday: (iso) => cal.isWorkday(iso) };
  }, [plan.today, calendar]);
  return (
    <PlanDays.Provider value={days}>
      <Card padding={space[4]}>
        <View style={{ gap: space[3] }} testID={`change-${index}`}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <Text variant="headline" level={3} style={{ flex: 1 }}>
              {m.kinds[change.kind]}
            </Text>
            <IconButton icon={XIcon} label={m.page.removeChange} onPress={onRemove} />
          </View>
          <Controls change={change} plan={plan} c={c} work={work} tasks={tasks} named={named} set={onChange} index={index} />
        </View>
      </Card>
    </PlanDays.Provider>
  );
}

function Controls({
  change,
  plan,
  c,
  work,
  tasks,
  named,
  set,
  index,
}: {
  change: WhatIfChange;
  plan: WhatIfPlan;
  c: M['controls'];
  work: WhatIfPlan['schedule']['tasks'][number][];
  tasks: WhatIfPlan['schedule']['tasks'][number][];
  named: (id: string) => string;
  set: (next: WhatIfChange) => void;
  index: number;
}) {
  const t = useTheme();
  const options = (list: { id: string; name: string }[]) => list.map((x) => ({ id: x.id, name: x.name }));
  switch (change.kind) {
    case 'duration': {
      const was = plan.schedule.tasks.find((x) => x.id === change.taskId)?.duration ?? change.days;
      return (
        <>
          <Pick label={c.task} value={change.taskId} options={options(work)} onChange={(taskId) => set({ ...change, taskId, days: plan.schedule.tasks.find((x) => x.id === taskId)?.duration ?? change.days })} />
          <DaysControl
            label={interpolate(c.daysOf, { task: named(change.taskId) })}
            value={change.days}
            min={1}
            max={Math.max(was * 3, was + 20)}
            onChange={(days) => set({ ...change, days })}
            testID={`days-${index}`}
          />
        </>
      );
    }
    case 'start':
      return (
        <>
          <Pick label={c.task} value={change.taskId} options={options(tasks)} onChange={(taskId) => set({ ...change, taskId })} />
          <PickDay label={c.startsOn} value={change.on} onChange={(on) => set({ ...change, on })} />
        </>
      );
    case 'dependency': {
      const list = plan.dependencies.filter((d) => d.taskId).map((d) => ({ id: d.id, name: d.title }));
      return (
        <>
          <Pick label={c.dependency} value={change.entryId} options={list} onChange={(entryId) => set({ ...change, entryId })} />
          <PickDay label={c.arrivesOn} value={change.on} onChange={(on) => set({ ...change, on })} />
        </>
      );
    }
    case 'assumption': {
      const list = plan.assumptions.filter((a) => a.taskId).map((a) => ({ id: a.id, name: a.title }));
      const entry = plan.assumptions.find((a) => a.id === change.entryId);
      return (
        <>
          <Pick label={c.assumption} value={change.entryId} options={list} onChange={(entryId) => set({ ...change, entryId })} />
          <DaysControl label={interpolate(c.slip, { task: entry?.taskId ? named(entry.taskId) : '' })} value={change.days} min={1} max={60} onChange={(days) => set({ ...change, days })} />
        </>
      );
    }
    case 'duty':
      return (
        <>
          <Pick label={c.duty} value={change.itemId} options={plan.clientDuties.map((d) => ({ id: d.id, name: d.label }))} onChange={(itemId) => set({ ...change, itemId })} />
          <Pick label={c.waits} value={change.taskId} options={options(tasks)} onChange={(taskId) => set({ ...change, taskId })} />
          <PickDay label={c.arrivesOn} value={change.on} onChange={(on) => set({ ...change, on })} />
        </>
      );
    case 'overlap': {
      const links = plan.schedule.links.filter((l) => l.type === 'FS').map((l) => ({ id: l.id, name: `${named(l.predecessorId)} → ${named(l.successorId)}` }));
      const link = plan.schedule.links.find((l) => l.id === change.linkId);
      const before = upstream(plan, link?.predecessorId ?? null);
      return (
        <>
          <Pick
            label={c.link}
            value={change.linkId}
            options={links}
            onChange={(linkId) => {
              const l = plan.schedule.links.find((x) => x.id === linkId)!;
              const from = upstream(plan, l.predecessorId)[0]?.id ?? l.predecessorId;
              set({ ...change, linkId, fromTaskId: from });
            }}
          />
          <Pick label={c.startWhen} value={change.fromTaskId} options={options(before)} onChange={(fromTaskId) => set({ ...change, fromTaskId })} />
          <DaysControl
            label={interpolate(c.percent, { task: named(change.fromTaskId), percent: change.percent })}
            value={change.percent}
            min={0}
            max={100}
            onChange={(percent) => set({ ...change, percent })}
          />
        </>
      );
    }
    case 'daysOff':
      return (
        <View style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', gap: space[3] }}>
          <View style={{ flex: 1 }}>
            <PickDay label={c.from} value={change.from} onChange={(from) => set({ ...change, from, to: change.to < from ? from : change.to })} />
          </View>
          <View style={{ flex: 1 }}>
            <PickDay label={c.to} value={change.to} onChange={(to) => set({ ...change, to, from: change.from > to ? to : change.from })} />
          </View>
        </View>
      );
    case 'weekdays':
      return (
        <View role="group" aria-label={c.weekdays} style={{ gap: space[1] }}>
          {[0, 1, 2, 3, 4, 5, 6].map((d) => (
            <Switch
              key={d}
              label={weekdayName(t.locale, d)}
              value={change.workingWeekdays.includes(d)}
              onChange={(on) => {
                const next = on ? [...change.workingWeekdays, d].sort((a, b) => a - b) : change.workingWeekdays.filter((x) => x !== d);
                if (next.length > 0) set({ ...change, workingWeekdays: next });
              }}
            />
          ))}
        </View>
      );
    case 'defer':
      return (
        <>
          <Pick label={c.task} value={change.taskId} options={options(leaf(plan).filter((x) => x.status !== 'done'))} onChange={(taskId) => set({ ...change, taskId })} />
          <Text variant="footnote" tone="muted">
            {c.deferred}
          </Text>
        </>
      );
    case 'cost':
      return <CostControls change={change} plan={plan} c={c} set={set} />;
  }
}

function CostControls({ change, plan, c, set }: { change: Extract<WhatIfChange, { kind: 'cost' }>; plan: WhatIfPlan; c: M['controls']; set: (next: WhatIfChange) => void }) {
  const digits = plan.money?.digits ?? 2;
  const shown = (Number(change.amountMinor) / 10 ** digits).toFixed(digits);
  const [text, setText] = useState(shown);
  useEffect(() => setText(shown), [shown]);
  return (
    <>
      <Pick label={c.line} value={change.lineId} options={plan.lines.map((l) => ({ id: l.id, name: l.name }))} onChange={(lineId) => set({ ...change, lineId })} />
      <TextField
        label={interpolate(c.amount, { currency: plan.money?.currency ?? '' })}
        value={text}
        keyboardType="decimal-pad"
        onChangeText={setText}
        onBlur={() => {
          const n = Number(text.replace(/[^0-9.]/g, ''));
          const minor = Math.round(n * 10 ** digits);
          if (Number.isFinite(minor) && minor >= 1) set({ ...change, amountMinor: String(minor) });
          else setText(shown);
        }}
      />
    </>
  );
}

/** The link's predecessor and the work it waits on, nearest first: the tasks a side-by-side start can follow. */
function upstream(plan: WhatIfPlan, from: string | null): WhatIfPlan['schedule']['tasks'][number][] {
  if (!from) return [];
  const out: string[] = [];
  const queue = [from];
  while (queue.length > 0 && out.length < 12) {
    const id = queue.shift()!;
    if (out.includes(id)) continue;
    out.push(id);
    for (const l of plan.schedule.links) if (l.successorId === id) queue.push(l.predecessorId);
  }
  return out.map((id) => plan.schedule.tasks.find((t) => t.id === id)!).filter((t) => t && t.duration > 0);
}

/** A new change of a kind, filled in from the plan so it can be worked out at once; null when the plan holds nothing it could change. */
export function newChange(kind: WhatIfChange['kind'], plan: WhatIfPlan): WhatIfChange | null {
  const open = leaf(plan).filter((x) => x.status !== 'done' && x.duration > 0);
  const work = dated(plan).find((x) => x.status !== 'done' && x.duration > 0);
  const today = plan.today;
  switch (kind) {
    case 'duration':
      return work ? { kind, taskId: work.id, days: work.duration } : null;
    case 'start':
      return work ? { kind, taskId: work.id, on: today } : null;
    case 'dependency': {
      const d = plan.dependencies.find((x) => x.taskId);
      return d ? { kind, entryId: d.id, on: d.neededBy ?? today } : null;
    }
    case 'assumption': {
      const a = plan.assumptions.find((x) => x.taskId);
      return a ? { kind, entryId: a.id, days: 5 } : null;
    }
    case 'duty': {
      const d = plan.clientDuties[0];
      return d && work ? { kind, itemId: d.id, taskId: work.id, on: today } : null;
    }
    case 'overlap': {
      const l = plan.schedule.links.find((x) => x.type === 'FS' && plan.schedule.tasks.find((t) => t.id === x.predecessorId)?.duration);
      return l ? { kind, linkId: l.id, fromTaskId: l.predecessorId, percent: 50 } : null;
    }
    case 'daysOff':
      return { kind, from: today, to: today };
    case 'weekdays':
      return { kind, workingWeekdays: [...plan.schedule.calendar.workingWeekdays] };
    case 'defer':
      return open[0] ? { kind, taskId: open[0].id } : null;
    case 'cost': {
      const line = plan.lines[0];
      return line ? { kind, lineId: line.id, amountMinor: String(10 ** (plan.money?.digits ?? 2) * 1000) } : null;
    }
  }
}

/** What the plan holds no record for, so the change cannot be offered: said in the menu instead. */
export function missingFor(kind: WhatIfChange['kind'], m: M): string | null {
  if (kind === 'dependency') return m.controls.noDependency;
  if (kind === 'assumption') return m.controls.noAssumption;
  if (kind === 'duty') return m.controls.noDuty;
  if (kind === 'cost') return m.controls.noLine;
  return null;
}

/** The base toggle: if the rest goes to plan, or at the pace so far (section 6.2). */
export function BaseToggle({ value, pace, onChange }: { value: 'plan' | 'pace'; pace: boolean; onChange: (v: 'plan' | 'pace') => void }) {
  const t = useTheme();
  const m = t.m.whatIf.page;
  return (
    <View style={{ gap: space[1] }}>
      <Segmented
        label={m.base}
        value={value}
        segments={[
          { value: 'plan', label: m.bases.plan },
          { value: 'pace', label: m.bases.pace },
        ]}
        onChange={onChange}
      />
      {!pace ? (
        <Text variant="caption" tone="muted">
          {t.m.whatIf.sentence.noPace}
        </Text>
      ) : null}
    </View>
  );
}
