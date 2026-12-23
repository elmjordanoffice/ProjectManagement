/**
 * The stand-up (docs/delivery-and-agile.md section 10.1; decisions E54 and E55): the card on each
 * person's own Today, answered in under a minute: each unfinished item's confidence with one tap (a
 * check-in, saved at once, as everywhere), "Stuck" with what holds it up, and a line for the day. The
 * team lead and the managers record an answer for someone, "as told". The summary, for the team,
 * counts the answers in and still to come and never names who has not answered; stuck items first,
 * each can become an issue. The sponsor is never offered any of it.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { asToldText, formatDate, interpolate, isolate, sprintName, standupSummaryText, countPhrase, type Locale } from '@almodeer/i18n';
import type { Confidence } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ErrorState, Sheet, Skeleton, Switch, Text, TextField, domProps, useToast } from '../ui';
import { ConfidenceChips } from '../commitments/CheckIn';
import { ritualsErrorText, useProjectId, useRefreshRituals, type StandupCardView, type StandupSummaryView, type StandupTeamView } from './data';
import { STANDUP_ID } from './todayItems';

const own = (locale: Locale, text: string) => (locale === 'ar' ? isolate(text) : text);
/** An item's name between Arabic quotation marks, the marks inside its own direction, so an English name keeps them at its ends. */
const quoted = (locale: Locale, text: string) => (locale === 'ar' ? isolate(`«${text}»`) : text);

interface AnswerItem {
  id: string;
  name: string;
  done: boolean;
  confidence: Confidence | null;
}

/**
 * The answer's form, for the person or for someone recorded as told: each unfinished item with its
 * confidence and Stuck, the line for the day, and Save. A level is saved with its tap. For someone
 * with an account, recorded as told, their confidence stays theirs to give, so it is not offered.
 */
function AnswerForm({
  sprintId,
  person,
  items,
  initial,
  levels,
  onSaved,
}: {
  /** The sprint the stand-up belongs to; null in continuous flow. */
  sprintId: string | null;
  person: { id: string; recordedFor: boolean };
  items: readonly AnswerItem[];
  initial: { todayLine: string | null; stuck: readonly { taskId: string; line: string }[] } | null;
  levels: boolean;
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
  const [stuck, setStuck] = useState<Record<string, string | null>>(Object.fromEntries((initial?.stuck ?? []).map((s) => [s.taskId, s.line])));
  const [line, setLine] = useState(initial?.todayLine ?? '');
  const open = items.filter((i) => !i.done);
  const level = useMutation({
    mutationFn: (v: { taskId: string; confidence: Confidence }) => client.commitments.checkIn.mutate({ projectId, taskId: v.taskId, personId: person.id, confidence: v.confidence }),
    onSuccess: (_d, v) => setChosen((c) => ({ ...c, [v.taskId]: v.confidence })),
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  const save = useMutation({
    mutationFn: () =>
      client.standup.answer.mutate({
        projectId,
        sprintId,
        personId: person.recordedFor ? person.id : null,
        todayLine: line.trim() || null,
        stuck: Object.entries(stuck).flatMap(([taskId, l]) => (l !== null && l.trim() ? [{ taskId, line: l.trim() }] : [])),
      }),
    onSuccess: async (d) => {
      await refresh();
      onSaved(d.stuck, d.teamLead);
    },
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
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
            {levels ? <ConfidenceChips value={chosen[i.id] ?? null} label={interpolate(r.item, { item: own(t.locale, i.name) })} disabled={level.isPending} onPick={(c) => level.mutate({ taskId: i.id, confidence: c })} /> : null}
            <Switch label={w.stuck} value={stuck[i.id] !== undefined && stuck[i.id] !== null} onChange={(on) => setStuck((s) => ({ ...s, [i.id]: on ? (s[i.id] ?? '') : null }))} row />
            {stuck[i.id] !== undefined && stuck[i.id] !== null ? (
              <TextField label={interpolate(r.stuckLine, { item: quoted(t.locale, i.name) })} value={stuck[i.id] ?? ''} onChangeText={(v) => setStuck((s) => ({ ...s, [i.id]: v }))} maxLength={500} multiline />
            ) : null}
          </View>
        ))
      )}
      <TextField label={w.today} value={line} onChangeText={setLine} maxLength={280} />
      <View style={{ alignItems: t.layout === 'phone' ? 'stretch' : 'flex-start' }}>
        <Button label={w.save} variant="secondary" block={t.layout === 'phone'} loading={save.isPending} onPress={() => save.mutate()} />
      </View>
    </View>
  );
}

/** The person's own card on Today, "Your stand-up for today.", while a sprint runs and they hold an item in it. */
export function StandupCard() {
  const trpc = useTRPC();
  const projectId = useProjectId();
  const mine = useQuery(trpc.standup.mine.queryOptions({ projectId }, { enabled: !!projectId }));
  return mine.data ? (
    <Card>
      <OwnStandup />
    </Card>
  ) : null;
}

/** Their own answer for today, or a line that it was given with the way to change it. */
export function OwnStandup({ onSaved }: { onSaved?: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const projectId = useProjectId();
  const toast = useToast();
  const mine = useQuery(trpc.standup.mine.queryOptions({ projectId }, { enabled: !!projectId }));
  const [changing, setChanging] = useState(false);
  if (!mine.data) return null;
  const view: StandupCardView = mine.data;
  const w = t.m.agile.standup;
  const r = t.m.rituals.standup;
  const s = view.sprint;
  const sprint = s ? (s.name ? own(t.locale, s.name) : sprintName(t.locale, s.number)) : null;
  const answered = view.answer !== null && !changing;
  return (
    // Today's Next step and the ring's list bring the card into view, as their items open it.
    <View testID="standup-card" role="region" aria-label={w.card} nativeID={STANDUP_ID} {...domProps({ tabIndex: -1 })} style={{ gap: space[3] }}>
      <View style={{ gap: space[1] }}>
        <Text variant="headline" level={2}>
          {answered ? r.answered : w.card}
        </Text>
        <Text variant="footnote" tone="muted">
          {/* In continuous flow the stand-up belongs to no sprint: it asks everyone with an item in progress. */}
          {!s || !sprint ? t.m.flow.standup.asked : s.daysToGo <= 1 ? interpolate(r.sprintLastDay, { sprint }) : interpolate(r.sprintLine, { sprint, days: countPhrase(t.locale, 'workingDays', s.daysToGo) })}
        </Text>
      </View>
      {answered ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={r.change} variant="quiet" size="small" onPress={() => setChanging(true)} />
        </View>
      ) : (
        <AnswerForm
          sprintId={s?.id ?? null}
          person={{ id: view.personId, recordedFor: false }}
          items={view.items}
          initial={view.answer}
          levels
          onSaved={(stuck, lead) => {
            setChanging(false);
            onSaved?.();
            // Saying something is stuck is help, thanked in words (principle 5).
            toast.success(stuck > 0 && lead ? interpolate(w.thanks, { lead: own(t.locale, lead) }) : r.saved);
          }}
        />
      )}
    </View>
  );
}

/** "Record an answer for {name}": the team lead or a manager chooses the person, then answers for them as told. */
function RecordSheet({ open, onClose, team }: { open: boolean; onClose: () => void; team: StandupTeamView }) {
  const t = useTheme();
  const toast = useToast();
  const r = t.m.rituals.standup;
  const [who, setWho] = useState<string | null>(null);
  const person = team.people.find((p) => p.id === who) ?? null;
  return (
    <Sheet open={open} onClose={onClose} title={person ? interpolate(t.m.agile.standup.recordFor, { name: own(t.locale, person.name) }) : r.recordTitle} description={r.recordIntro}>
      {person && (team.sprint || team.flow) ? (
        <AnswerForm
          key={person.id}
          sprintId={team.sprint?.id ?? null}
          person={{ id: person.id, recordedFor: true }}
          items={person.items}
          initial={null}
          levels={!person.hasAccount}
          onSaved={() => {
            toast.success(r.recorded);
            setWho(null);
            onClose();
          }}
        />
      ) : (
        <View role="list" aria-label={r.whoFor} style={{ gap: space[2] }}>
          {team.people.map((p) => (
            <View key={p.id} role="listitem">
              <Button label={interpolate(t.m.agile.standup.recordFor, { name: own(t.locale, p.name) })} variant="secondary" block onPress={() => setWho(p.id)} />
            </View>
          ))}
        </View>
      )}
    </Sheet>
  );
}

/** Makes a stuck item an issue, its title the caller's own, prefilled; the stuck line stays in the stand-up. */
function IssueSheet({ open, onClose, answerId, item }: { open: boolean; onClose: () => void; answerId: string; item: { taskId: string; name: string } }) {
  const t = useTheme();
  const client = useTRPCClient();
  const projectId = useProjectId();
  const toast = useToast();
  const refresh = useRefreshRituals();
  const [title, setTitle] = useState(interpolate(t.m.agile.standup.issueTitle, { item: item.name }));
  const make = useMutation({
    mutationFn: () => client.standup.stuckToIssue.mutate({ projectId, answerId, taskId: item.taskId, title: title.trim() }),
    onSuccess: async (d) => {
      await refresh();
      toast.success(d.confirmed ? t.m.rituals.standup.issueMade : t.m.rituals.standup.issueDraft);
      onClose();
    },
    onError: (e) => toast.error(ritualsErrorText(t.m, e)),
  });
  return (
    <Sheet open={open} onClose={onClose} title={t.m.agile.standup.makeIssue} footer={<Button label={t.m.agile.standup.makeIssue} variant="primary" disabled={!title.trim()} loading={make.isPending} onPress={() => make.mutate()} />}>
      <TextField label={t.m.rituals.standup.issueTitleLabel} value={title} onChangeText={setTitle} maxLength={300} />
    </Sheet>
  );
}

function AnswerRow({ answer, canIssue }: { answer: StandupSummaryView['answers'][number]; canIssue: boolean }) {
  const t = useTheme();
  const w = t.m.agile.standup;
  const r = t.m.rituals.standup;
  const [issueFor, setIssueFor] = useState<{ taskId: string; name: string } | null>(null);
  const time = new Intl.DateTimeFormat(t.locale === 'ar' ? 'ar' : 'en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(answer.at));
  return (
    <View role="listitem" style={{ gap: space[2], paddingVertical: space[2] }}>
      <Text variant="body" weight="600">
        {interpolate(r.by, { name: own(t.locale, answer.name), time })}
      </Text>
      {answer.asTold ? (
        <Text variant="footnote" tone="muted">
          {asToldText(t.locale, answer.asTold)}
        </Text>
      ) : null}
      {answer.stuck.map((s) => (
        <View key={s.taskId} style={{ gap: space[1] }}>
          <Text variant="body" weight="600">
            {interpolate(r.stuckItem, { item: own(t.locale, s.item) })}
          </Text>
          <Text variant="footnote" tone="muted" autoDirection>
            {interpolate(r.stuckWhy, { line: s.line })}
          </Text>
          {canIssue ? (
            <View style={{ alignItems: 'flex-start' }}>
              <Button label={w.makeIssue} variant="quiet" size="small" onPress={() => setIssueFor({ taskId: s.taskId, name: s.item })} />
            </View>
          ) : null}
        </View>
      ))}
      {answer.items
        .filter((i) => !i.done)
        .map((i) => (
          <Text key={i.id} variant="footnote" tone="muted">
            {i.confidence ? interpolate(r.level, { item: own(t.locale, i.name), level: t.m.confidence[i.confidence] }) : interpolate(r.noLevel, { item: own(t.locale, i.name) })}
          </Text>
        ))}
      {answer.todayLine ? (
        <Text variant="footnote" autoDirection>
          {interpolate(w.todayLine, { line: answer.todayLine })}
        </Text>
      ) : null}
      {issueFor ? <IssueSheet open onClose={() => setIssueFor(null)} answerId={answer.id} item={issueFor} /> : null}
    </View>
  );
}

/**
 * Run → Sprint → Stand-up: the summary, in counts, then the answers given, stuck ones first. In
 * continuous flow (`flow`), on Run → Flow's board: it asks everyone with an item in progress.
 */
export function StandupView({ flow = false }: { flow?: boolean }) {
  const t = useTheme();
  const trpc = useTRPC();
  const projectId = useProjectId();
  const summary = useQuery(trpc.standup.summary.queryOptions({ projectId }, { enabled: !!projectId, retry: false }));
  const canRecord = summary.data?.canRecord ?? false;
  const team = useQuery(trpc.standup.team.queryOptions({ projectId }, { enabled: !!projectId && canRecord }));
  const [recording, setRecording] = useState(false);
  if (summary.isPending) {
    return (
      <Card>
        <View aria-busy style={{ gap: space[3] }}>
          <Skeleton width="70%" height={22} />
          <Skeleton height={60} />
        </View>
      </Card>
    );
  }
  if (!summary.data) return <ErrorState onRetry={() => void summary.refetch()} detail={summary.error?.message} />;
  const s = summary.data;
  return (
    <View style={{ gap: space[4] }}>
      <Card>
        <View style={{ gap: space[3] }}>
          <Text variant="title2" level={2} testID="standup-summary">
            {flow && (s.summary.case === 'not_running' || s.summary.asked === 0) ? t.m.flow.standup.nobody : standupSummaryText(t.locale, s.summary)}
          </Text>
          <Text variant="footnote" tone="muted">
            {formatDate(t.locale, s.today, 'full')}
          </Text>
          {canRecord && team.data && team.data.people.length > 0 ? (
            <View style={{ alignItems: t.layout === 'phone' ? 'stretch' : 'flex-start' }}>
              <Button label={t.m.rituals.standup.recordTitle} variant="secondary" block={t.layout === 'phone'} onPress={() => setRecording(true)} />
            </View>
          ) : null}
        </View>
      </Card>
      {s.answers.length > 0 ? (
        <Card>
          <View style={{ gap: space[2] }}>
            <Text variant="headline" level={2}>
              {t.m.rituals.standup.answers}
            </Text>
            <View role="list">
              {s.answers.map((a) => (
                <AnswerRow key={a.id} answer={a} canIssue={canRecord} />
              ))}
            </View>
          </View>
        </Card>
      ) : null}
      {team.data ? <RecordSheet open={recording} onClose={() => setRecording(false)} team={team.data} /> : null}
    </View>
  );
}
