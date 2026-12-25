/**
 * The payment request for a share of the fee that no delivery releases, such as the one on signature (docs/living-plans.md
 * 6.3). The project manager says on which day it happened and what happened; code never works that day out. The request is
 * composed as a draft, for their approval.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { formatMoneyMinor, interpolate, isolate, ofHundred } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Act, Acts, DayField, Done, Field, Go, NotSaved, Panel, useLook, useTell, Words } from '../kit';
import { enteredDay } from '../lib/dates';
import { useTRPCClient } from '../lib/trpc';
import type { ManagerPage, PaymentProblem } from '../living/data';
import { PAGE_HREF } from '../shell/nav';
import { useSession } from '../state/session';
import { Ask, useRefusal } from './RulePanel';
import { useRefreshContract } from './useContract';

type Method = 'percentage' | 'amount';
type MethodChoice = Omit<NonNullable<ManagerPage['methodChoice']>, 'chosen'>;

interface EventPanelProps {
  factId: string;
  label: string;
  /** What was given for the request that was cancelled, where a new one takes its place. */
  was?: { on: string; note: string };
  today: string;
  onClose: () => void;
}

export function EventPanel({ factId, label, was, today, onClose }: EventPanelProps) {
  const { m, locale } = useLook();
  const p = m.payment;
  const client = useTRPCClient();
  const router = useRouter();
  const refresh = useRefreshContract();
  const refusal = useRefusal();
  const tell = useTell();
  const { project } = useSession();
  const form = useForm('contractEvent', factId, was ?? { on: '', note: '' });
  const { on, note } = form.written;
  const [method, setMethod] = useState<Method | null>(null);
  const [problem, setProblem] = useState<PaymentProblem | null>(null);
  const [choice, setChoice] = useState<MethodChoice | null>(null);
  const [made, setMade] = useState<string | null>(null);
  const day = enteredDay(on, { today });
  const prepare = useMutation({
    mutationFn: () => client.payments.fromEvent.mutate({ projectId: project!.id, payFactId: factId, on: day.ok ? day.day : '', note: note.trim(), method: method ?? undefined }),
    onSuccess: async (outcome) => {
      if (!outcome.ok) {
        setProblem(outcome.problem);
        setChoice(outcome.choice ?? null);
        return;
      }
      form.letGo();
      tell(p.prepared);
      setMade(outcome.id);
      await refresh();
    },
  });
  const methodWords = (id: Method) => {
    const minor = choice?.[id] ?? null;
    return choice && minor !== null ? interpolate(m.outgoing.methodChoices[id], { percent: ofHundred(locale, choice.percent), amount: formatMoneyMinor(locale, minor, choice.digits, choice.currency) }) : m.outgoing.methods[id];
  };
  const open = `${PAGE_HREF.documents}/outgoing/${made}`;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={interpolate(p.prepareTitle, { label: isolate(label) })}
      foot={
        made ? (
          <Acts>
            <Go onPress={() => router.push(open as Href)}>{p.open}</Go>
          </Acts>
        ) : (
          <>
            <Acts>
              <Go waiting={prepare.isPending} notYet={!day.ok ? p.happenedOn : !note.trim() ? p.noteNeeded : problem === 'choose_method' && !method ? m.outgoing.method : null} onPress={() => prepare.mutate()}>
                {p.prepare}
              </Go>
              <Act onPress={onClose}>{m.common.cancel}</Act>
            </Acts>
            {prepare.error ? <NotSaved error={prepare.error} why={refusal(prepare.error)} /> : null}
          </>
        )
      }
    >
      {made ? (
        <Done words={p.prepared} />
      ) : (
        <View style={{ gap: 20 }}>
          <Words tone="mute">{p.prepareBody}</Words>
          <Brought of={form} />
          <DayField label={p.happenedOn} value={on} onChange={(typed) => form.set({ on: typed })} error={!day.ok && day.problem === 'future' ? m.contractErrors.dateInFuture : null} />
          <Field label={p.note} kind="lines" value={note} onChange={(words) => form.set({ note: words.slice(0, 500) })} />
          {problem ? (
            <View role="alert">
              <Words weight="600">{p.problems[problem]}</Words>
            </View>
          ) : null}
          {problem === 'choose_method' ? <Ask label={m.outgoing.method} answers={(['percentage', 'amount'] as const).map((id) => ({ id, words: methodWords(id) }))} chosen={method} onAnswer={setMethod} /> : null}
        </View>
      )}
    </Panel>
  );
}
