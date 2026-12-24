/**
 * A person's own stand-up, in the panel that Today opens it in (docs/delivery-and-agile.md section 10.1; decisions E54
 * and E55), answered in under a minute: each unfinished item's confidence with one tap (a check-in, saved at once, as
 * everywhere), "Stuck" with what holds it up, and a line for the day. The team's page of it, with the answers given for
 * someone and what is stuck, is apps/app/src/sprints/StandupView.tsx. The sponsor is never offered any of it.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { countPhrase, interpolate, isolate, sprintName, type Locale } from '@almodeer/i18n';
import type { Confidence } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Switch, Text, TextField, useToast } from '../ui';
import { ConfidenceChips } from '../commitments/CheckIn';
import { NOTHING_SAID, saidMeanwhile, whyOf, withTyped, type SaidToday } from './answer';
import { ritualsErrorText, useProjectId, useRefreshRituals, type StandupCardView } from './data';

const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
/** An item's name between Arabic quotation marks, the marks inside its own direction, so an English name keeps them at its ends. */
const quoted = (locale: Locale, text: string) => (locale === 'ar' ? isolate(`«${text}»`) : text);

interface AnswerItem {
  id: string;
  name: string;
  done: boolean;
  confidence: Confidence | null;
}

/** The answer's form: each unfinished item with its confidence and Stuck, the line for the day, and Save. A level is saved with its tap. */
function AnswerForm({
  sprintId,
  personId,
  items,
  initial,
  onSaved,
}: {
  /** The sprint the stand-up belongs to; null in continuous flow. */
  sprintId: string | null;
  personId: string;
  items: readonly AnswerItem[];
  /** The answer as it is now, which this one is saved over; null when there is none yet. */
  initial: SaidToday | null;
  onSaved: (stuck: number, lead: string | null) => void;
}) {
  const t = useTheme();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const toast = useToast();
  const refresh = useRefreshRituals();
  const w = t.m.agile.standup;
  const r = t.m.rituals.standup;
  const [chosen, setChosen] = useState<Record<string, Confidence | null>>(Object.fromEntries(items.map((i) => [i.id, i.confidence])));
  const now = initial ?? NOTHING_SAID;
  /** The answer as it stood when the form opened, and what was typed since; a field nobody touched follows the answer. */
  const [before] = useState(now);
  const [stuck, setStuck] = useState<Record<string, string | null>>({});
  const [line, setLine] = useState<string | null>(null);
  const whyNow = (taskId: string) => (stuck[taskId] === undefined ? whyOf(now, taskId) : stuck[taskId]);
  const open = items.filter((i) => !i.done);
  const level = useMutation({
    mutationFn: (v: { taskId: string; confidence: Confidence }) => client.commitments.checkIn.mutate({ projectId, taskId: v.taskId, personId, confidence: v.confidence }),
    onSuccess: (_d, v) => setChosen((c) => ({ ...c, [v.taskId]: v.confidence })),
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  const save = useMutation({
    mutationFn: () => {
      const answer = withTyped(now, { line, stuck });
      return client.standup.answer.mutate({ projectId, sprintId, personId: null, todayLine: answer.todayLine, stuck: [...answer.stuck], version: answer.version });
    },
    onSuccess: async (d) => {
      await refresh();
      onSaved(d.stuck, d.teamLead);
    },
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  /** What somebody else wrote in a field meanwhile, under what is being typed over it. */
  const meanwhile = (words: string | null) =>
    words ? (
      <Text variant="footnote" tone="muted" autoDirection>
        {interpolate(r.stuckWhy, { line: words })}
      </Text>
    ) : null;
  return (
    <View style={{ gap: space[4] }}>
      {open.length === 0 ? (
        <Text variant="body" tone="muted">
          {w.itemsDone}
        </Text>
      ) : (
        open.map((i) => (
          <View key={i.id} role="group" aria-label={i.name} style={{ gap: space[2] }}>
            <Text variant="body" weight="500" autoDirection>
              {i.name}
            </Text>
            <ConfidenceChips value={chosen[i.id] ?? null} label={interpolate(r.item, { item: own(t.locale, i.name) })} disabled={level.isPending} onPick={(c) => level.mutate({ taskId: i.id, confidence: c })} />
            <Switch label={w.stuck} value={whyNow(i.id) !== null} onChange={(on) => setStuck((s) => ({ ...s, [i.id]: on ? (s[i.id] ?? '') : null }))} row />
            {whyNow(i.id) !== null ? (
              <TextField label={interpolate(r.stuckLine, { item: quoted(t.locale, i.name) })} value={whyNow(i.id) ?? ''} onChangeText={(v) => setStuck((s) => ({ ...s, [i.id]: v }))} maxLength={500} multiline />
            ) : null}
            {meanwhile(saidMeanwhile(whyOf(now, i.id), whyOf(before, i.id), stuck[i.id] === null ? '' : (stuck[i.id] ?? null)))}
          </View>
        ))
      )}
      <TextField label={w.today} value={line ?? now.todayLine ?? ''} onChangeText={setLine} maxLength={280} />
      {meanwhile(saidMeanwhile(now.todayLine, before.todayLine, line))}
      <View style={{ alignItems: t.layout === 'phone' ? 'stretch' : 'flex-start' }}>
        <Button label={w.save} variant="secondary" block={t.layout === 'phone'} loading={save.isPending} onPress={() => save.mutate()} />
      </View>
    </View>
  );
}

/** Their own answer for today, to give or to change until the day ends, in the panel that names the stand-up. */
export function OwnStandup({ onSaved }: { onSaved: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const projectId = useProjectId();
  const toast = useToast();
  const mine = useQuery(trpc.standup.mine.queryOptions({ projectId }, { enabled: !!projectId }));
  if (!mine.data) return null;
  const view: StandupCardView = mine.data;
  const r = t.m.rituals.standup;
  const s = view.sprint;
  const sprint = s ? (s.name ? own(t.locale, s.name) : sprintName(t.locale, s.number)) : null;
  return (
    <View testID="standup-card" style={{ gap: space[3] }}>
      <Text variant="footnote" tone="muted">
        {/* In continuous flow the stand-up belongs to no sprint: it asks everyone with an item in progress. */}
        {!s || !sprint ? t.m.flow.standup.asked : s.daysToGo <= 1 ? interpolate(r.sprintLastDay, { sprint }) : interpolate(r.sprintLine, { sprint, days: countPhrase(t.locale, 'workingDays', s.daysToGo) })}
      </Text>
      <AnswerForm
        sprintId={s?.id ?? null}
        personId={view.personId}
        items={view.items}
        initial={view.answer}
        onSaved={(stuck, lead) => {
          onSaved();
          // Saying something is stuck is help, thanked in words (principle 5).
          toast.success(stuck > 0 && lead ? interpolate(t.m.agile.standup.thanks, { lead: own(t.locale, lead) }) : r.saved);
        }}
      />
    </View>
  );
}
