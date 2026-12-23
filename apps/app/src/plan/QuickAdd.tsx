/**
 * Adding a task from a phone (UX-09): its name, the phase it belongs to, who does it and when it is due, in one short
 * panel and one change that a single undo takes back. It is planned from today, so it doesn't land in the past; links and
 * the rest are set in the task.
 */
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { interpolate } from '@almodeer/i18n';
import { Act, DayField, Field, Go, Panel, PickField } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { phaseOf } from '../tasks/phase';
import { usePlanActions } from './actions';
import type { PlanSnapshot } from './data';
import { day, parseDay } from './format';
import { todayRow } from './outline';
import { useSaid } from './said';

const NONE = '';

export function QuickAddSheet({ open, ...rest }: { open: boolean; onClose: () => void; snapshot: PlanSnapshot; onAdded: (taskId: string) => void }) {
  return open ? <Opened {...rest} /> : null;
}

function Opened({ onClose, snapshot, onAdded }: { onClose: () => void; snapshot: PlanSnapshot; onAdded: (taskId: string) => void }) {
  const { locale, m } = useLook();
  const q = m.handheld.quickAdd;
  const actions = usePlanActions();
  const say = useSaid();
  const phases = useMemo(() => snapshot.tasks.filter((x) => x.summary && x.parentId === null), [snapshot.tasks]);
  const [name, setName] = useState('');
  // The phase today's work is in, as that is where a task added now most likely belongs.
  const [phase, setPhase] = useState<string>(() => {
    const today = todayRow(snapshot.tasks, snapshot.today);
    return (today && phaseOf(snapshot, today)?.id) ?? NONE;
  });
  const [person, setPerson] = useState<string>(NONE);
  const [due, setDue] = useState('');
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const from = snapshot.today > snapshot.projectStart ? snapshot.today : snapshot.projectStart;
  const on = due.trim() ? parseDay(due) : null;

  const submit = async () => {
    const trimmed = name.trim();
    setTried(true);
    if (!trimmed || (due.trim() && !on)) return;
    setSaving(true);
    const id = await actions.addTask({ name: trimmed, parentId: phase || null, start: from, ...(on ? { deadline: on } : {}), ...(person ? { assignees: [{ personId: person, allocation: 100 }] } : {}) });
    setSaving(false);
    if (!id) return;
    onClose();
    say.success(interpolate(q.added, { name: trimmed }));
    onAdded(id);
  };

  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={q.title}
      foot={
        <Go wide waiting={saving} onPress={() => void submit()}>
          {q.add}
        </Go>
      }
    >
      <View style={{ gap: 20 }}>
        <Field label={q.name} value={name} onChange={setName} placeholder={q.namePlaceholder} error={tried && !name.trim() ? q.nameNeeded : null} onSubmit={() => void submit()} />
        {phases.length ? <PickField label={q.phase} groups={[phases.map((p) => ({ id: p.id, words: p.name, record: true })), [{ id: NONE, words: q.noPhase }]]} chosen={phase} onChoose={setPhase} /> : null}
        {snapshot.people.length ? <PickField label={q.person} groups={[snapshot.people.map((p) => ({ id: p.id, words: p.name, record: true })), [{ id: NONE, words: q.noOne }]]} chosen={person} onChoose={setPerson} /> : null}
        <View>
          <DayField label={q.due} value={due} onChange={setDue} help={q.dueHelp} />
          {due ? (
            <Act small onPress={() => setDue('')}>
              {q.noDue}
            </Act>
          ) : null}
        </View>
        <Words as="note" tone="mute">
          {interpolate(q.planned, { date: day(locale, from) })}
        </Words>
      </View>
    </Panel>
  );
}
