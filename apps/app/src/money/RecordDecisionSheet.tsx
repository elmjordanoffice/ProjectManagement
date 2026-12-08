/**
 * "Record a decision" (docs/living-plans.md section 10.2): a general decision, its question and
 * context, a date to decide by, its task, the people involved, who can read it in the app, and any
 * options the manager has already. Deputy's options can be asked for on its page.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { parseDay } from '../lib/dates';
import { useTRPCClient } from '../lib/trpc';
import { usePlan } from '../plan/data';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, RadioGroup, Sheet, TextField, useToast } from '../ui';
import { PlusIcon } from '../ui/icons';
import { moneyErrorText, useRefreshMoney } from './data';
import { PeoplePicker } from './PeoplePicker';

export function RecordDecisionSheet({ open, onClose, space: where }: { open: boolean; onClose: () => void; space: 'plan' | 'run' }) {
  const t = useTheme();
  const w = t.m.money.decisions;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshMoney();
  const router = useRouter();
  const plan = usePlan();
  const { project } = useSession();
  const [question, setQuestion] = useState('');
  const [context, setContext] = useState('');
  const [decideBy, setDecideBy] = useState('');
  const [task, setTask] = useState<string>('none');
  const [involved, setInvolved] = useState<string[]>([]);
  const [options, setOptions] = useState<{ label: string; consequence: string }[]>([]);
  const day = decideBy.trim() ? parseDay(decideBy) : null;
  const valid = question.trim().length > 0 && (decideBy.trim() === '' || day !== null) && options.every((o) => o.label.trim().length > 0);
  const save = useMutation({
    mutationFn: () =>
      client.decisions.create.mutate({
        projectId: project!.id,
        question: question.trim(),
        context: context.trim() || null,
        decideBy: day,
        taskId: task === 'none' ? null : task,
        involved,
        options: options.map((o) => ({ label: o.label.trim(), consequence: o.consequence.trim() || null })),
      }),
    onSuccess: async (created) => {
      await refresh();
      toast.success(w.created);
      onClose();
      router.push(`/${where}/decisions/${created.id}` as Href);
    },
    onError: (e) => toast.error(moneyErrorText(t, e)),
  });
  const tasks = (plan.data?.tasks ?? []).filter((x) => !x.summary);
  return (
    <Sheet open={open} onClose={onClose} title={w.record} width={620} footer={<Button label={w.create} variant="primary" disabled={!valid} loading={save.isPending} onPress={() => save.mutate()} />}>
      <View style={{ gap: space[4] }}>
        <TextField label={w.question} help={w.questionHelp} value={question} onChangeText={setQuestion} maxLength={500} />
        <TextField label={w.context} value={context} onChangeText={setContext} multiline maxLength={4000} />
        <DateField label={w.decideByField} value={decideBy} onChangeText={setDecideBy} />
        <RadioGroup<string> label={w.task} value={task} onChange={setTask} options={[{ value: 'none', label: w.noTask }, ...tasks.map((x) => ({ value: x.id, label: x.name }))]} />
        <PeoplePicker label={w.involved} value={involved} onChange={setInvolved} />
        {options.map((o, i) => (
          <View key={i} style={{ gap: space[2] }}>
            <TextField label={w.optionLabel} value={o.label} onChangeText={(v) => setOptions(options.map((x, j) => (j === i ? { ...x, label: v } : x)))} maxLength={500} />
            <TextField label={w.optionConsequence} value={o.consequence} onChangeText={(v) => setOptions(options.map((x, j) => (j === i ? { ...x, consequence: v } : x)))} maxLength={1000} />
          </View>
        ))}
        {options.length < 8 ? <Button label={w.addAnother} icon={PlusIcon} variant="quiet" onPress={() => setOptions([...options, { label: '', consequence: '' }])} /> : null}
      </View>
    </Sheet>
  );
}
