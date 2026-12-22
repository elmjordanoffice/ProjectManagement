/**
 * Where a deadline comes from, and a second date while the contract gives two (UX-79). The
 * milestone shows both, "Due 15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, M4); the contract
 * gives two dates" (`contractDateText` in packages/i18n/src/finishWords.ts), until the project
 * manager keeps one. While a second date is open, Stages does not count the contract's
 * issues as settled. Phase 3's dates view will take this over once it shows contract conflicts.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { contractDateText, interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Text, TextField, useToast } from '../ui';
import { usePlanActions } from './actions';
import type { PlanSnapshot, PlanTask } from './data';
import { day, parseDay } from './format';
import { refLabel } from '../plans/refLabel';
import { SaveField } from './TaskSheet';

export function DeadlineTerms({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  const actions = usePlanActions();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [other, setOther] = useState('');
  const [source, setSource] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!task.deadline) return null;
  const can = snapshot.canEdit;
  const conflict = task.altDeadline ? contractDateText(t.locale, { due: task.deadline, source: task.deadlineSource, other: task.altDeadline }, { sources: true, start: true }) : null;

  const record = async () => {
    const iso = parseDay(other);
    if (!iso) return setError(t.m.plan.errors.badDate);
    if (iso === task.deadline) return setError(t.m.plan.errors.badDate);
    setError(null);
    const saved = await actions.updateTask(task, { altDeadline: { date: iso, source: source.trim() || null } });
    if (saved) {
      setAdding(false);
      setOther('');
      setSource('');
    }
  };

  const keep = async (date: string, from: string | null) => {
    const saved = await actions.updateTask(task, date === task.deadline ? { altDeadline: null } : { deadline: date, deadlineSource: from, altDeadline: null });
    if (saved) toast.success(interpolate(t.m.task.conflictSettled, { date: day(t.locale, date) }), { label: t.m.plan.undo, run: saved.undo });
  };

  return (
    <View style={{ gap: space[2] }}>
      {can ? (
        <SaveField
          label={t.m.task.deadlineSource}
          value={task.deadlineSource ?? ''}
          version={task.version}
          placeholder={t.m.task.deadlineSourcePlaceholder}
          parse={(text) => (text.trim().length > 80 ? { ok: false, error: t.m.plan.errors.generic } : { ok: true, value: text.trim() || null })}
          onSave={(deadlineSource, version) => actions.updateTask({ ...task, version }, { deadlineSource })}
        />
      ) : task.deadlineSource && !conflict ? (
        <Text variant="footnote" tone="muted" autoDirection>
          {`${t.m.task.deadlineSource}: ${refLabel(t.locale, t.m, task.deadlineSource)}`}
        </Text>
      ) : null}
      {conflict && task.altDeadline ? (
        <View role="group" aria-label={conflict} style={{ gap: space[2], padding: space[3], borderRadius: radius.m, backgroundColor: t.c.surface, borderStartWidth: 3, borderStartColor: t.c.amber }}>
          <Text variant="footnote" weight="600" autoDirection>
            {conflict}
          </Text>
          <Text variant="caption" tone="muted">
            {t.m.task.conflictHelp}
          </Text>
          {can ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
              <Button
                label={interpolate(t.m.task.keepDate, { date: day(t.locale, task.deadline, 'short') })}
                size="small"
                variant="secondary"
                onPress={() => void keep(task.deadline!, task.deadlineSource)}
              />
              <Button
                label={interpolate(t.m.task.keepDate, { date: day(t.locale, task.altDeadline.date, 'short') })}
                size="small"
                variant="secondary"
                onPress={() => void keep(task.altDeadline!.date, task.altDeadline!.source)}
              />
            </View>
          ) : null}
        </View>
      ) : can && adding ? (
        <View style={{ gap: space[2] }}>
          <TextField label={t.m.task.conflictDate} value={other} onChangeText={setOther} error={error} placeholder={day(t.locale, task.deadline)} />
          <TextField label={t.m.task.conflictSource} value={source} onChangeText={setSource} maxLength={80} placeholder={t.m.task.deadlineSourcePlaceholder} />
          <Text variant="caption" tone="muted">
            {t.m.task.conflictHelp}
          </Text>
          <View style={{ flexDirection: 'row', gap: space[2] }}>
            <Button label={t.m.task.saveConflict} size="small" onPress={() => void record()} disabled={!other.trim()} />
            <Button label={t.m.common.cancel} size="small" variant="quiet" onPress={() => setAdding(false)} />
          </View>
        </View>
      ) : can ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={t.m.task.recordConflict} variant="quiet" size="small" onPress={() => setAdding(true)} />
        </View>
      ) : null}
    </View>
  );
}
