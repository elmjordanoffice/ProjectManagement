/** Deputy's sentence about how far a task is, from what its owner wrote in the comments: offered, never saved by itself. */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useDrafts, type Draft } from '../commitments/data';
import { useLook } from '../kit/look';
import { Act, Field, NotSaved } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPC } from '../lib/trpc';
import { DeputyStone } from '../ui';
import { useDraft } from './drafts';
import { useTaskPage } from './useTask';
import type { With } from './useAnswer';
import type { Owner } from './view';

const DEPUTY = 15;

/** The words an answer goes with: what is being written, and Deputy's offer for them. */
export function useWhy(owner: Owner | null) {
  const { task } = useTaskPage();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const drafts = useDrafts(owner?.me ?? false);
  const offer = drafts.data?.find((d) => d.taskId === task.id) ?? null;
  const [words, setWords] = useDraft(`${task.id} why`);
  const [used, setUsed] = useState<Draft | null>(null);
  const aside = useMutation(trpc.commitments.setAsideDraft.mutationOptions({ meta: { saysWhy: true }, onSettled: () => qc.invalidateQueries(trpc.commitments.drafts.pathFilter()) }));
  const given: With = { note: words.trim() || null, ...(used ? { draftId: used.id, percent: used.percent } : null) };
  return {
    words,
    setWords,
    offer,
    used,
    given,
    /** Why the offer couldn't be set aside. */
    error: aside.error,
    use: () => {
      if (!offer) return;
      setUsed(offer);
      setWords(offer.note ?? '');
    },
    leave: () => {
      if (offer) aside.mutate({ draftId: offer.id, version: offer.version });
      if (used) setWords('');
      setUsed(null);
    },
    clear: () => {
      setWords('');
      setUsed(null);
    },
  };
}
export type Why = ReturnType<typeof useWhy>;

/** The field for them, with the offer under it. */
export function WhyField({ why, label, help, placeholder }: { why: Why; label: string; help?: string; placeholder?: string }) {
  return (
    <View>
      <Field kind="lines" label={label} value={why.words} onChange={why.setWords} help={help} placeholder={placeholder} />
      <OfferLine why={why} />
    </View>
  );
}

/** Deputy's offer: that it can write the words, the words themselves, and the ways to take or leave them. */
export function OfferLine({ why }: { why: Why }) {
  const { c, m } = useLook();
  const { w } = useTaskPage();
  const { offer, used } = why;
  const g = w.give;
  if (!offer) return null;
  const share = offer.percent === null ? null : w.fill(g.done, { percent: w.percent(offer.percent) });
  return (
    <View>
      {/* The words begin on the line of what is pressed beside them. */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ paddingTop: 17 }}>
          <DeputyStone size={DEPUTY} />
        </View>
        <Words as="note" tone="mute" style={{ flex: 1, paddingTop: 12 }}>
          {offer.state === 'working' ? g.writing : used ? g.taken : g.write}
        </Words>
        {offer.state === 'ready' ? (
          <Act small onPress={used ? why.leave : why.use}>
            {used ? g.leave : g.use}
          </Act>
        ) : null}
      </View>
      {offer.state === 'ready' && !used ? (
        <View style={{ marginTop: 2, marginStart: 26, paddingStart: 14, borderStartWidth: 2, borderColor: c.hair, gap: 2, alignItems: 'flex-start' }}>
          {offer.note ? (
            <Words as="note" record="whole" weight="400" balance={false}>
              {offer.note}
            </Words>
          ) : null}
          {share ? (
            <Words as="note" tone="mute">
              {share}
            </Words>
          ) : null}
          {offer.handWritten ? (
            <Words as="small" tone="mute">
              {m.plans.handWritten}
            </Words>
          ) : null}
          <Act small onPress={why.leave}>
            {g.leave}
          </Act>
        </View>
      ) : null}
      {why.error ? <NotSaved error={why.error} /> : null}
    </View>
  );
}
