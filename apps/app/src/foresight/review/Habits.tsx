import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { HABIT_KEYS, habitRecords, numberedFacts, OWN_HABIT_MAX, type HabitKey } from '@almodeer/domain';
import type { ReviewPageWords } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { Act, Acts, Choices, Col, Cols, Demo, Field, Heading, NotSaved, Second, Unfolds, useLook, usePage, Words } from '../../kit';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { DeputyStone } from '../../ui/DeputyStone';
import type { PrivateReview } from '../data';
import { numberedName, recordName } from '../reviewNames';
import { chosenOf } from './read';
import type { Keep } from './useKeep';

const isHabit = (key: string): key is HabitKey => (HABIT_KEYS as readonly string[]).includes(key);

/** One habit to take from it, or none. What was chosen last time is said first, with what has come since that bears on it. */
export function Habits({ review, w, keeping: { keep, going, refused } }: { review: PrivateReview; w: ReviewPageWords; keeping: Keep }) {
  const { layout, locale } = useLook();
  const { wide } = usePage();
  const { facts, suggestion } = review;
  const kept = chosenOf(review);
  // In this tab's memory only, as the reader's own words are.
  const form = useForm<{ own: string | null; writing: boolean }>('habit', review.id, { own: null, writing: false }, { holds: (it) => !!it.own?.trim() && it.own !== review.habitOwn });
  const { writing, own } = form.written;
  const words = own ?? (kept === 'own' ? review.habitOwn! : '');
  /** Whether the field was asked for just now: one that comes back with the page doesn't take the keyboard. */
  const [asked, setAsked] = useState(false);
  const chosen = writing ? 'own' : kept;
  const last = facts.lastHabit;
  const lastWords = last && (last.key ? w.habit(last.key) : last.own);
  const bearing = last ? [...facts.early, ...facts.late].filter((f) => last.bearing.includes(f.id)).map((f) => recordName(locale, f)) : [];
  // The habit chosen last time is already said beside them, unless it is the one kept here too.
  const offered = review.habitsOffered.filter((key) => isHabit(key) && (key !== last?.key || key === review.habitKey));
  const ready = suggestion?.state === 'done' ? suggestion.habit : null;
  const cited = new Map(numberedFacts(facts).map((f) => [f.ref, f]));
  const names = (suggestion?.facts ?? []).flatMap((f) => (cited.has(f.ref) ? [numberedName(locale, cited.get(f.ref)!)] : []));

  const choose = (id: string) => {
    if (id === 'own') return (setAsked(true), form.set({ writing: true }));
    form.set({ writing: false });
    if (id === kept) return;
    void keep('habit', id === 'suggested' ? { habitKey: null, habitOwn: ready } : { habitKey: id as HabitKey, habitOwn: null }, w.next.chose, { suggested: id === 'suggested' });
  };
  const typed = words.trim();
  const keepOwn = async () => {
    if (!typed || typed.length > OWN_HABIT_MAX) return;
    if (await keep('habit', { habitKey: null, habitOwn: typed }, w.next.chose)) form.letGo();
  };
  const none = () => {
    form.set({ writing: false });
    void keep('habit', { habitKey: null, habitOwn: null }, w.next.noneChosen);
  };

  return (
    <Cols apart={layout === 'phone' ? 14 : 24}>
      <Col of={6}>
        <Heading>{w.next.title}</Heading>
        <Words as="note" tone="mute" balance style={{ marginTop: 4, maxWidth: 360 }}>
          {kept ? w.next.kept : w.next.lead}
        </Words>
        {lastWords ? (
          <View style={{ marginTop: 20, maxWidth: wide ? 400 : undefined }}>
            <Words as="note" tone="mute">
              {w.next.last}
            </Words>
            <Words weight="500" record={last.key ? undefined : 'whole'}>
              {lastWords}
            </Words>
            <Words as="note" tone="mute" style={{ marginTop: 10 }}>
              {bearing.length ? w.next.since : w.next.nothing}
            </Words>
            {bearing.map((name, i) => (
              <Words key={i} as="note" record="longer">
                {name}
              </Words>
            ))}
          </View>
        ) : null}
      </Col>
      <Col of={6}>
        <View style={{ gap: 12 }}>
          <Choices
            label={w.next.choices}
            whole
            chosen={chosen}
            onChoose={choose}
            choices={[
              ...offered.map((key) => ({ id: key as string, words: w.habit(key), note: w.drawnFrom(habitRecords(facts, key).map((f) => numberedName(locale, f))) })),
              ...(ready ? [{ id: 'suggested', words: ready, head: <ByDeputy w={w} />, note: suggestion?.reasoning ? <Words record="whole">{suggestion.reasoning}</Words> : undefined }] : []),
              { id: 'own', words: w.next.own },
            ]}
          />
          {ready ? <RestsOn names={names} demo={!!suggestion?.handWritten} w={w} /> : null}
          {chosen === 'own' ? (
            <View style={{ gap: 12 }}>
              <Brought of={form} />
              <Field label={w.next.label} help={w.next.hint} value={words} onChange={(next) => form.set({ own: next, writing: true })} onSubmit={() => void keepOwn()} focused={asked} error={typed.length > OWN_HABIT_MAX ? w.tooLong(typed.length, OWN_HABIT_MAX) : null} />
              {typed && typed !== (kept === 'own' ? review.habitOwn : null) ? (
                <Second onPress={() => void keepOwn()} waiting={going === 'habit'}>
                  {w.next.keep}
                </Second>
              ) : null}
            </View>
          ) : null}
          {refused?.part === 'habit' ? <NotSaved error={refused.error} /> : null}
          <Suggesting review={review} w={w} first={!offered.length} none={kept ? none : null} />
        </View>
      </Col>
    </Cols>
  );
}

/** At the head of the habit that Deputy suggested. */
function ByDeputy({ w }: { w: ReviewPageWords }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <DeputyStone size={16} />
      <Words as="small" weight="500" tone="mute">
        {w.next.by}
      </Words>
    </View>
  );
}

/** The records that Deputy's habit rests on, on a press; and that it was written by hand, where it was. */
function RestsOn({ names, demo, w }: { names: readonly string[]; demo: boolean; w: ReviewPageWords }) {
  const [open, setOpen] = useState(false);
  if (!names.length && !demo) return null;
  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
        {names.length ? (
          <Act small opens={{ id: 'habit-rests', open }} onPress={() => setOpen(!open)}>
            {w.next.rests}
          </Act>
        ) : null}
        {demo ? <Demo /> : null}
      </View>
      <Unfolds open={open} id="habit-rests">
        {names.map((name, i) => (
          <Words key={i} as="note" record="longer">
            {name}
          </Words>
        ))}
      </Unfolds>
    </View>
  );
}

/** Deputy's one habit, asked for by a press: on its way, or not to be had this time. Once there it is one of the choices, with why and what it rests on. And the way to choose none. */
function Suggesting({ review, w, first, none }: { review: PrivateReview; w: ReviewPageWords; first: boolean; none: (() => void) | null }) {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const says = m.privateReview.suggest;
  const { id, suggestion: s } = review;
  const ask = useMutation({
    mutationFn: () => client.privateReview.suggestHabit.mutate({ id, language: locale }),
    onSuccess: () => void qc.invalidateQueries(trpc.privateReview.get.queryFilter({ id })),
  });
  const waiting = s?.state === 'waiting';
  const missed = waiting ? null : ask.isError ? says.notAsked : s?.state === 'failed' ? says.failed : s?.state === 'dropped' ? says.dropped : null;
  const asks = review.suggestOffered && !waiting;
  return (
    <View testID="habit-suggestion" style={{ gap: 8 }}>
      {waiting ? (
        <View role="status">
          <Words as="note" tone="mute">
            {w.next.working}
          </Words>
        </View>
      ) : null}
      {missed ? (
        <View role="alert">
          <Words as="note" weight="500">
            {missed}
          </Words>
        </View>
      ) : null}
      {asks || none ? (
        <Acts>
          {asks ? (
            <Act small onPress={() => ask.mutate()} waiting={ask.isPending} landing="habit-ask">
              {missed ? m.common.retry : s ? w.next.again : first ? w.next.suggestOne : w.next.suggest}
            </Act>
          ) : null}
          {none ? (
            <Act small onPress={none}>
              {w.next.none}
            </Act>
          ) : null}
        </Acts>
      ) : null}
    </View>
  );
}
