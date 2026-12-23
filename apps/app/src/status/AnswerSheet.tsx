/**
 * The sponsor answers what the project manager asked (docs/reports-and-sponsor.md section 11.2): to
 * approve, "Approve" or "Decline"; escalated, "I will take this on" or "Back to the project, with my
 * guidance"; to decide, one of the decision's options, each with its consequences, read-only except
 * for choosing. Every answer goes with a reason of one line, as every decision does. An answer
 * changes nothing in the project by itself: the project manager then acts on it.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { codeOptionText, interpolate, isolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, RadioGroup, Sheet, Text, TextField, useToast } from '../ui';
import { useRefreshStatus, type SponsorAsk } from './data';

/** An option of a question, worded by code where code worded it, else as the project manager wrote it. */
export function choiceLabel(t: ReturnType<typeof useTheme>, ask: SponsorAsk, option: SponsorAsk['options'][number]): { label: string; consequence: string | null } {
  if (ask.asks !== 'decide') return { label: (t.m.sponsor.home.asks.choices as Record<string, string>)[option.id] ?? option.label, consequence: null };
  if (option.origin === 'code') {
    const coded = codeOptionText(t.locale, option.id);
    if (coded) return coded;
  }
  return { label: option.label, consequence: option.consequence };
}

/** A reason of one line: no line break of any kind. */
export const oneLine = (text: string) => !/[\r\n\u2028\u2029]/.test(text);

/**
 * `projectId`: the question's project, when it is answered from a line of All my projects, whose lines
 * are then asked again (docs/one-today.md section 4.3); the sponsor's own home reads its project anyway.
 */
export function AnswerSheet({ ask, managerName, onClose, projectId }: { ask: SponsorAsk | null; managerName: string | null; onClose: () => void; projectId?: string }) {
  const t = useTheme();
  const client = useTRPCClient();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const refresh = useRefreshStatus();
  const a = t.m.sponsor.home.asks;
  const [choice, setChoice] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const answer = useMutation({
    mutationFn: () => client.sponsor.answer.mutate({ id: ask!.id, version: ask!.version, optionId: choice!, reason: reason.trim() }),
    onSuccess: async () => {
      await refresh();
      if (projectId) await qc.invalidateQueries({ queryKey: trpc.today.project.queryKey({ projectId }) });
      toast.success(managerName ? interpolate(a.answered, { name: managerName }) : a.answeredNoName);
      setChoice(null);
      setReason('');
      onClose();
    },
    onError: (e) => toast.error(errorCode(e) === 'oneLineReason' ? a.oneLine : errorCode(e) === 'notAllowed' ? t.m.common.notAllowed : t.m.common.errorBody),
  });
  if (!ask) return <Sheet open={false} onClose={onClose} title={a.sheetTitle.decide} />;
  const options = ask.options.map((o) => ({ id: o.id, ...choiceLabel(t, ask, o) }));
  const guidance = ask.asks === 'escalate' && choice === 'back_to_project';
  const valid = choice !== null && reason.trim().length > 0 && oneLine(reason);
  return (
    <Sheet
      open
      onClose={onClose}
      title={a.sheetTitle[ask.asks]}
      description={isolate(ask.question)}
      footer={<Button label={answer.isPending ? a.sending : a.send} variant="primary" disabled={!valid || answer.isPending} onPress={() => answer.mutate()} />}
    >
      <View style={{ gap: space[4] }}>
        {ask.why ? (
          <Text variant="body" tone="muted">
            {interpolate(a.why, { why: isolate(ask.why) })}
          </Text>
        ) : null}
        <RadioGroup
          // The sheet's title already names what is asked; the choices are the sponsor's answer.
          label={ask.asks === 'decide' ? a.chooseOption : a.yourAnswer}
          value={choice}
          onChange={setChoice}
          options={options.map((o) => ({ value: o.id, label: o.label, hint: o.consequence ?? undefined }))}
        />
        <TextField
          label={guidance ? a.guidance : a.reason}
          value={reason}
          onChangeText={(text) => setReason(text.replace(/[\r\n\u2028\u2029]+/g, ' '))}
          error={reason.length > 0 && !oneLine(reason) ? a.oneLine : null}
          maxLength={500}
          testID="answer-reason"
        />
      </View>
    </Sheet>
  );
}
