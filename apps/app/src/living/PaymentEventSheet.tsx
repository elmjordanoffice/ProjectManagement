/**
 * The payment request for an instalment no delivery releases (docs/living-plans.md 6.3), from
 * Contract dates → When it happens. The project manager enters the day the event happened and what
 * happened; code never works that day out. The request is composed as a draft for their approval.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import type { FactLink } from '@almodeer/domain';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { enteredDay } from '../lib/dates';
import { useTRPCClient } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, RadioGroup, Sheet, TextField, useToast } from '../ui';
import { dayProblemText, livingErrorText, useRefreshLiving, type PaymentProblem } from './data';

export function PaymentEventSheet({ fact, today, onClose }: { fact: FactLink; today: string; onClose: () => void }) {
  const t = useTheme();
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const router = useRouter();
  const { project } = useSession();
  const p = t.m.payment;
  const phone = t.layout === 'phone';
  const [on, setOn] = useState('');
  const [note, setNote] = useState('');
  const [method, setMethod] = useState<'percentage' | 'amount' | null>(null);
  const [problem, setProblem] = useState<PaymentProblem | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);
  // The event happened, so its day is no later than today; the field says so before anything is sent.
  const day = enteredDay(on, { today });

  const prepare = useMutation({
    mutationFn: async () => {
      setNoteError(note.trim() ? null : p.noteNeeded);
      if (!day.ok || !note.trim()) return null;
      return client.payments.fromEvent.mutate({ projectId: project!.id, payFactId: fact.id, on: day.day, note: note.trim(), method: method ?? undefined });
    },
    onSuccess: async (outcome) => {
      if (!outcome) return;
      if (!outcome.ok) {
        setProblem(outcome.problem);
        return;
      }
      toast.success(p.prepared, { label: p.open, run: () => router.push(`/documents/outgoing/${outcome.id}`) });
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });

  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(p.prepareTitle, { label: fact.label })}
      description={p.prepareBody}
      width={520}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={p.prepare} variant="primary" loading={prepare.isPending} disabled={!day.ok || (problem === 'choose_method' && !method)} block={phone} onPress={() => prepare.mutate()} />
        </>
      }
    >
      <DateField label={p.happenedOn} value={on} onChangeText={setOn} error={dayProblemText(t, day.ok ? null : day.problem)} />
      <TextField label={p.note} value={note} onChangeText={setNote} maxLength={500} multiline error={noteError} />
      {problem ? <Notice tone="warning">{p.problems[problem]}</Notice> : null}
      {problem === 'choose_method' ? (
        <View style={{ gap: space[2] }}>
          <RadioGroup
            label={t.m.outgoing.method}
            value={method}
            options={(['percentage', 'amount'] as const).map((m) => ({ value: m, label: t.m.outgoing.methods[m] }))}
            onChange={setMethod}
          />
        </View>
      ) : null}
    </Sheet>
  );
}
