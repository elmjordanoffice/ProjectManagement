/** Deputy's sentence about how far a task is, from what its owner wrote in the comments: offered, never saved by itself. */
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useDrafts } from '../commitments/data';
import { useForm } from '../drafts/useDraft';
import { useLook } from '../kit/look';
import { Act, Acts, Field, NotSaved } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPC } from '../lib/trpc';
import { DeputyStone } from '../ui';
import { MOST, NOTHING, withOffer, withoutOffer } from './answering';
import { useTaskPage } from './useTask';
import type { With } from './useAnswer';
import type { Owner } from './view';
import { answeringOf } from './waiting';

const DEPUTY = 15;

/** The words an answer goes with, and Deputy's offer for them. They are about one owner's word on one task, and stay in this tab's memory. */
export function useWhy(owner: Owner | null) {
  const { task } = useTaskPage();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const drafts = useDrafts(owner?.me ?? false);
  const offer = drafts.data?.find((d) => d.taskId === task.id) ?? null;
  const form = useForm('checkIn', answeringOf(task.id, owner?.id ?? ''), NOTHING);
  const { words, on, percent } = form.written;
  const used = offer && form.written.used?.id === offer.id ? form.written.used : null;
  const aside = useMutation(trpc.commitments.setAsideDraft.mutationOptions({ meta: { saysWhy: true }, onSettled: () => qc.invalidateQueries(trpc.commitments.drafts.pathFilter()) }));
  const given: With = { note: words.trim() || null, ...(used ? { draftId: used.id, percent: used.percent } : null) };
  return {
    form,
    words,
    setWords: (next: string) => form.set({ words: next.slice(0, MOST) }),
    on,
    percent,
    offer,
    used,
    given,
    /** Why the offer couldn't be set aside. */
    error: aside.error,
    use: () => {
      if (offer) form.set(withOffer(form.written, offer));
    },
    leave: () => {
      if (offer) aside.mutate({ draftId: offer.id, version: offer.version });
      if (used) form.set(withoutOffer(form.written));
    },
    clear: form.letGo,
  };
}
export type Why = ReturnType<typeof useWhy>;

/** The field for them, with the offer under it. */
export function WhyField({ why, label, help, placeholder }: { why: Why; label: string; help?: string; placeholder?: string }) {
  return (
    <View>
      <Field kind="lines" label={label} value={why.words} onChange={why.setWords} help={help} placeholder={placeholder} />
      <OfferLine why={why} field />
    </View>
  );
}

/** Deputy's offer: what its words are for, the words themselves, and the ways to take or leave them, beside each other. `field`: once taken they stand in the field over it. */
export function OfferLine({ why, field = false }: { why: Why; field?: boolean }) {
  const { c, m } = useLook();
  const { w } = useTaskPage();
  const { offer, used } = why;
  const g = w.give;
  if (!offer) return null;
  const share = offer.percent === null ? null : w.fill(g.done, { percent: w.percent(offer.percent) });
  const quoted = offer.state === 'ready' && !(used && field);
  const leave = (
    <Act small onPress={why.leave}>
      {g.leave}
    </Act>
  );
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
        {offer.state === 'ready' && !quoted ? leave : null}
      </View>
      {quoted ? (
        <View style={{ marginTop: 6, marginStart: 26, paddingStart: 14, borderStartWidth: 2, borderColor: c.hair, gap: 2, alignItems: 'flex-start' }}>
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
          <Acts>
            {used ? null : (
              <Act small onPress={why.use}>
                {g.use}
              </Act>
            )}
            {leave}
          </Acts>
        </View>
      ) : null}
      {why.error ? <NotSaved error={why.error} /> : null}
    </View>
  );
}
