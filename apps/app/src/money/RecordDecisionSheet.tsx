/**
 * "Record a decision" (docs/living-plans.md section 10.2): a general decision, its question and
 * context, a date to decide by, its task, the people involved, who can read it in the app, and any
 * options the manager has already. Deputy's options can be asked for on its page. It can be
 * addressed to the sponsor as it is recorded (docs/reports-and-sponsor.md section 11.2): saved as
 * prepared, for the project manager to ask from its page. An approval or an escalation offers the
 * choices code words, so it takes no options of its own.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { SPONSOR_ASKS, type SponsorAsk } from '@almodeer/domain';
import { interpolate, isolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { parseDay } from '../lib/dates';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { usePlan } from '../plan/data';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, RadioGroup, Sheet, Text, TextField, useToast } from '../ui';
import { PlusIcon } from '../ui/icons';
import { moneyErrorText, useRefreshMoney } from './data';
import { PeoplePicker } from './PeoplePicker';

export function RecordDecisionSheet({ open, onClose, space: where }: { open: boolean; onClose: () => void; space: 'plan' | 'run' }) {
  const t = useTheme();
  const w = t.m.money.decisions;
  const a = t.m.money.ask;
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
  const [asks, setAsks] = useState<'none' | SponsorAsk>('none');
  const trpc = useTRPC();
  const sponsors = useQuery(trpc.decisions.sponsors.queryOptions({ projectId: project?.id ?? '' }, { enabled: open && !!project }));
  const sponsor = sponsors.data?.[0] ?? null;
  const day = decideBy.trim() ? parseDay(decideBy) : null;
  // A question to decide needs options to choose between; an approval or an escalation takes code's choices instead.
  const choices = asks === 'approve' || asks === 'escalate';
  const askProblem = asks === 'decide' && options.length === 0 ? t.m.money.errors.askOptions : null;
  const valid = question.trim().length > 0 && (decideBy.trim() === '' || day !== null) && options.every((o) => o.label.trim().length > 0) && !askProblem;
  const save = useMutation({
    mutationFn: () =>
      client.decisions.create.mutate({
        projectId: project!.id,
        question: question.trim(),
        context: context.trim() || null,
        decideBy: day,
        taskId: task === 'none' ? null : task,
        involved,
        options: choices ? [] : options.map((o) => ({ label: o.label.trim(), consequence: o.consequence.trim() || null })),
        ask: asks !== 'none' && sponsor ? { personId: sponsor.personId, asks } : null,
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
        {sponsor ? (
          <View style={{ gap: space[1] }}>
            <RadioGroup<'none' | SponsorAsk>
              label={interpolate(a.action, { name: t.locale === 'ar' ? isolate(sponsor.name) : sponsor.name })}
              value={asks}
              onChange={setAsks}
              options={[{ value: 'none', label: a.recordNone }, ...SPONSOR_ASKS.map((x) => ({ value: x, label: a.asks[x], hint: a.hints[x] }))]}
            />
            <Text variant="footnote" tone="muted">
              {a.recordHelp}
            </Text>
          </View>
        ) : null}
        {askProblem ? (
          <Text variant="footnote" tone="danger" role="alert">
            {askProblem}
          </Text>
        ) : null}
        {choices ? null : options.map((o, i) => (
          <View key={i} style={{ gap: space[2] }}>
            <TextField label={w.optionLabel} value={o.label} onChangeText={(v) => setOptions(options.map((x, j) => (j === i ? { ...x, label: v } : x)))} maxLength={500} />
            <TextField label={w.optionConsequence} value={o.consequence} onChangeText={(v) => setOptions(options.map((x, j) => (j === i ? { ...x, consequence: v } : x)))} maxLength={1000} />
          </View>
        ))}
        {!choices && options.length < 8 ? <Button label={w.addAnother} icon={PlusIcon} variant="quiet" onPress={() => setOptions([...options, { label: '', consequence: '' }])} /> : null}
      </View>
    </Sheet>
  );
}
