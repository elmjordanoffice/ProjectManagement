/**
 * Adding a task or a milestone from a phone (UX-09): its name, the phase it belongs to, who does it and when it is due, in one short
 * panel and one change that a single undo takes back. It is planned from today, so it doesn't land in the past; links and
 * the rest are set in the task.
 */
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { formatDate, interpolate } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { DayRuler } from '../drawings/chain';
import { Field, Go, Panel, PickField } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { toChoose } from '../lib/toChoose';
import { FromChange, useSignedChange } from '../registers/scope/change/carry';
import { phaseOf } from '../tasks/phase';
import { usePlanActions } from './actions';
import { calendarOf, type PlanSnapshot } from './data';
import { day } from './format';
import { todayRow } from './outline';
import { useSaid } from './said';
import { dayNumber, isoOf } from './scale';

const NONE = '';
/** How far ahead a task can be due, in days. */
const FAR = 1500;

interface QuickAddProps {
  /** A milestone rather than a task. */
  milestone?: boolean;
  snapshot: PlanSnapshot;
  onClose: () => void;
  onAdded: (taskId: string) => void;
  /** The signed change whose work it is, which the plan then has. */
  change?: string | null;
}

export function QuickAddSheet({ open, ...rest }: QuickAddProps & { open: boolean }) {
  return open ? <Opened {...rest} /> : null;
}

function Opened({ milestone = false, snapshot, onClose, onAdded, change: asked = null }: QuickAddProps) {
  const { locale, m } = useLook();
  const q = m.handheld.quickAdd;
  const its = milestone ? q.milestone : q;
  const actions = usePlanActions();
  const say = useSaid();
  const { change } = useSignedChange(asked, 'work');
  const phases = useMemo(() => snapshot.tasks.filter((x) => x.summary && x.parentId === null), [snapshot.tasks]);
  const from = snapshot.today > snapshot.projectStart ? snapshot.today : snapshot.projectStart;
  // The phase today's work is in, as that is where a task added now most likely belongs.
  const [usual] = useState<string>(() => {
    const today = todayRow(snapshot.tasks, snapshot.today);
    return (today && phaseOf(snapshot, today)?.id) ?? NONE;
  });
  const form = useForm('newTask', asked ?? (milestone ? 'milestone' : null), { name: '', phase: usual, person: NONE, due: null as string | null }, {
    holds: (it) => !!it.name.trim() || it.person !== NONE || it.due !== null,
    // A phase or a person that has left the project since, or a day that has passed, can't be chosen any more.
    brings: (was) => ({
      ...was,
      phase: was.phase === NONE || phases.some((p) => p.id === was.phase) ? was.phase : usual,
      person: snapshot.people.some((p) => p.id === was.person) ? was.person : NONE,
      due: was.due && was.due >= from ? was.due : null,
    }),
  });
  const { name, phase, person, due } = form.written;
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const calendar = useMemo(() => calendarOf(snapshot), [snapshot]);

  const submit = async () => {
    const trimmed = name.trim();
    setTried(true);
    if (!trimmed) return;
    setSaving(true);
    const id = await actions.addTask({ name: trimmed, milestone, parentId: phase || null, start: from, ...(due ? { deadline: due } : {}), ...(person ? { assignees: [{ personId: person, allocation: 100 }] } : {}), ...(change ? { changeId: change.id } : {}) });
    setSaving(false);
    if (!id) return;
    form.letGo();
    onClose();
    say.success(interpolate(its.added, { name: trimmed }));
    onAdded(id);
  };

  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={its.title}
      foot={
        <Go wide waiting={saving} onPress={() => void submit()}>
          {its.add}
        </Go>
      }
    >
      <View style={{ gap: 20 }}>
        <FromChange change={change} />
        <Brought of={form} />
        <Field label={its.name} value={name} onChange={(to) => form.set({ name: to })} placeholder={its.namePlaceholder} error={tried && !name.trim() ? its.nameNeeded : null} onSubmit={() => void submit()} />
        {phases.length ? <PickField label={q.phase} groups={[phases.map((p) => ({ id: p.id, words: p.name, record: true })), [{ id: NONE, words: q.noPhase }]]} chosen={phase} onChoose={(to) => form.set({ phase: to })} /> : null}
        {snapshot.people.length ? <PickField label={q.person} groups={[toChoose(snapshot.people).map((p) => ({ id: p.id, words: p.name, record: true })), [{ id: NONE, words: q.noOne }]]} chosen={person} onChoose={(to) => form.set({ person: to })} /> : null}
        <View>
          <Words as="note" weight="600" style={{ marginBottom: 6 }}>
            {q.due}
          </Words>
          <DayRuler
            label={q.due}
            today={snapshot.today}
            value={due}
            onChange={(to) => form.set({ due: to })}
            onClear={() => form.set({ due: null })}
            first={from}
            last={isoOf(dayNumber(from) + FAR)}
            says={(on) => formatDate(locale, on, 'full')}
            calendar={calendar}
            notes={[]}
          />
          <Words as="small" tone="mute" style={{ marginTop: 4 }}>
            {q.dueHelp}
          </Words>
        </View>
        <Words as="note" tone="mute">
          {interpolate(its.planned, { date: day(locale, from) })}
        </Words>
      </View>
    </Panel>
  );
}
