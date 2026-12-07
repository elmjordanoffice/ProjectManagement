/**
 * Adding a task from a phone or the outline (UX-09): its name, the phase it belongs to, who does it
 * and when it is due, in one short sheet and one change that a single undo takes back. It is
 * planned from today, so it does not land in the past; links and the rest are set in the task.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Sheet, Text, TextField, useToast } from '../ui';
import { usePlanActions } from './actions';
import { useCalendar, type PlanSnapshot } from './data';
import { DateField, weekStartOf } from './DatePicker';
import { day } from './format';
import { todayRow } from './outline';
import { Chip } from './TaskSheet';
import { phaseOf } from '../tasks/TaskRow';

export function QuickAddSheet({ open, onClose, snapshot, onAdded }: { open: boolean; onClose: () => void; snapshot: PlanSnapshot; onAdded: (taskId: string) => void }) {
  const t = useTheme();
  const q = t.m.handheld.quickAdd;
  const actions = usePlanActions();
  const toast = useToast();
  const calendar = useCalendar(snapshot)!;
  const phases = useMemo(() => snapshot.tasks.filter((x) => x.summary && x.parentId === null), [snapshot.tasks]);
  // The phase today's work is in, as that is where a task added now most likely belongs.
  const today = todayRow(snapshot.tasks, snapshot.today);
  const usual = today ? (phaseOf(snapshot, today)?.id ?? null) : null;
  const [name, setName] = useState('');
  const [phase, setPhase] = useState<string | null>(usual);
  const [person, setPerson] = useState<string | null>(null);
  const [due, setDue] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  // The task just added, handed on once the sheet has closed: focus going back to the Add task
  // button would otherwise scroll the page away from the new row.
  const added = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setPhase(usual);
    setPerson(null);
    setDue(null);
    setMissing(false);
  }, [open, usual]);

  const from = snapshot.today > snapshot.projectStart ? snapshot.today : snapshot.projectStart;
  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setMissing(true);
      return;
    }
    setSaving(true);
    const id = await actions.addTask({
      name: trimmed,
      parentId: phase,
      start: from,
      ...(due ? { deadline: due } : {}),
      ...(person ? { assignees: [{ personId: person, allocation: 100 }] } : {}),
    });
    setSaving(false);
    if (!id) return;
    added.current = id;
    onClose();
    toast.success(interpolate(q.added, { name: trimmed }));
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      onDismiss={() => {
        if (!added.current) return;
        onAdded(added.current);
        added.current = null;
      }}
      title={q.title}
      description={interpolate(q.planned, { date: day(t.locale, from) })}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={t.layout === 'phone'} />
          <Button label={q.add} variant="primary" loading={saving} onPress={() => void submit()} block={t.layout === 'phone'} />
        </>
      }
    >
      <TextField
        label={q.name}
        value={name}
        onChangeText={(text) => {
          setName(text);
          if (text.trim()) setMissing(false);
        }}
        placeholder={q.namePlaceholder}
        error={missing ? q.nameNeeded : null}
        autoFocus={t.layout !== 'phone'}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        maxLength={300}
      />
      {phases.length > 0 ? (
        <ChipGroup label={q.phase}>
          {phases.map((p) => (
            <Chip key={p.id} label={p.name} selected={phase === p.id} onPress={() => setPhase(p.id)} />
          ))}
          <Chip label={q.noPhase} selected={phase === null} onPress={() => setPhase(null)} />
        </ChipGroup>
      ) : null}
      {snapshot.people.length > 0 ? (
        <ChipGroup label={q.person}>
          {snapshot.people.map((p) => (
            <Chip key={p.id} label={p.name} selected={person === p.id} onPress={() => setPerson(p.id)} />
          ))}
          <Chip label={q.noOne} selected={person === null} onPress={() => setPerson(null)} />
        </ChipGroup>
      ) : null}
      <DateField
        label={q.due}
        value={due}
        onChange={setDue}
        placeholder={q.dueNone}
        help={q.dueHelp}
        days={{ today: snapshot.today, weekStart: weekStartOf(snapshot.calendar.workingWeekdays), workday: (iso) => calendar.isWorkday(iso) }}
      />
      {due ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={q.noDue} variant="quiet" size="small" onPress={() => setDue(null)} />
        </View>
      ) : null}
    </Sheet>
  );
}

function ChipGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="footnote" weight="600">
        {label}
      </Text>
      <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        {children}
      </View>
    </View>
  );
}
