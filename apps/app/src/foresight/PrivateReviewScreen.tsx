/**
 * The private milestone review «مراجعتك الخاصة» (docs/foresight.md section 9; decisions E104 and
 * E105): the project manager's own, opened from its Today card, the milestone's task sheet or "Your
 * private reviews" at the foot of Today, and from no space's home, so no one looking over a shoulder
 * learns that it exists. Its sections are lists of records with their dates, naming no one but the
 * reader, with no count, ratio, score or comparison. There is no export, print, copy-all or share.
 * Deletable at any time, on an archived project too.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HABIT_KEYS, OWN_HABIT_MAX, OWN_WORDS_MAX, type HabitKey, type ReviewFact } from '@almodeer/domain';
import { formatDate, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, Icon, ListRow, PageBack, PageHeader, PageSkeleton, RadioGroup, Text, TextField, useToast } from '../ui';
import { LockSimpleIcon, TrashIcon } from '../ui/icons';
import { MoreActions } from '../ui/MoreActions';
import { usePrivateReviews, type PrivateReview } from './data';
import { decisionName, milestoneName, outcomeLine, recordName } from './reviewNames';

const long = (locale: Locale, on: string) => formatDate(locale, on, 'long');

/** A fact as one sentence: a record's sign and its date, never whose. */
export function factSentence(m: Messages, locale: Locale, f: ReviewFact, late: boolean): string {
  const w = m.privateReview.facts;
  const sign = f.signOn ? long(locale, f.signOn) : '';
  const event = long(locale, f.eventOn);
  switch (f.kind) {
    case 'risk_before':
      return interpolate(f.record.kind === 'issue' ? w.risk_before_issue : w.risk_before, { sign, event });
    case 'low_checkin': {
      const level = f.confidence === 'will_miss' ? (late ? w.will_miss_late : w.will_miss) : late ? w.at_risk_late : w.at_risk;
      const first = interpolate(level, { sign, event });
      return f.followedBy ? `${first} ${interpolate(w.followed, { on: long(locale, f.followedBy.on), decision: decisionName(m, locale, f.followedBy) })}` : first;
    }
    case 'asked_before':
      return interpolate(w.asked_before, { sign, event });
    case 'issue_no_risk':
      return interpolate(f.signOn ? w.issue_late_risk : w.issue_no_risk, { sign, event });
    case 'overdue_no_sign':
      return interpolate(w.overdue_no_sign, { event });
    case 'contract_date_missed':
      return interpolate(w.contract_date_missed, { event });
    case 'late_slip':
      return interpolate(w.late_slip, { sign, event });
  }
}

/** The line that says the review is the reader's alone, with its lock. */
function OnlyYou() {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'flex-start', marginBottom: space[5] }}>
      <Icon icon={LockSimpleIcon} size={18} color={t.c.inkMuted} />
      <Text variant="footnote" tone="muted" style={{ flex: 1 }}>
        {t.m.privateReview.onlyYou}
      </Text>
    </View>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card padding={space[5]}>
      <View style={{ gap: space[3] }}>
        <Text variant="headline" level={2}>
          {title}
        </Text>
        {hint ? (
          <Text variant="footnote" tone="muted">
            {hint}
          </Text>
        ) : null}
        {children}
      </View>
    </Card>
  );
}

function FactList({ facts, late, none }: { facts: readonly ReviewFact[]; late: boolean; none: string }) {
  const t = useTheme();
  if (facts.length === 0) {
    return (
      <Text variant="body" tone="muted">
        {none}
      </Text>
    );
  }
  return (
    <View role="list" style={{ gap: space[3] }}>
      {facts.map((f) => (
        <View key={f.id} role="listitem" style={{ gap: 2 }}>
          <Text variant="body" weight="600" autoDirection>
            {recordName(t.m, t.locale, f)}
          </Text>
          <Text variant="body" tone="muted">
            {factSentence(t.m, t.locale, f, late)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** "Your private reviews": the holder's own, the newest first. */
export function PrivateReviewsScreen() {
  const t = useTheme();
  const w = t.m.privateReview;
  const router = useRouter();
  const reviews = usePrivateReviews(false);
  if (reviews.isPending) return <PageSkeleton rows={3} />;
  if (!reviews.data) return <ErrorState onRetry={() => void reviews.refetch()} detail={reviews.error?.message} />;
  return (
    <View>
      <PageBack label={t.m.nav.spaces.today} onPress={() => router.push('/today' as Href)} />
      <PageHeader compact title={w.listTitle} />
      {/* The list's own sentence says they are the reader's alone; with none, the lock line says it. */}
      {reviews.data.length === 0 ? <OnlyYou /> : null}
      {reviews.data.length === 0 ? (
        <EmptyState icon={LockSimpleIcon} title={w.listTitle} body={w.listEmpty} />
      ) : (
        <Card padding={space[2]}>
          <Text variant="footnote" tone="muted" style={{ padding: space[3] }}>
            {pluralise(t.locale, w.listSentence, reviews.data.length)}
          </Text>
          <View role="list">
            {reviews.data.map((r) => (
              <View key={r.id} role="listitem">
                <ListRow
                  title={milestoneName(t.m, t.locale, { name: r.milestone, on: r.milestoneOn })}
                  subtitle={interpolate(r.occasion === 'done' ? w.listDone : w.listPassed, { date: long(t.locale, r.milestoneOn) })}
                  href={`/today/review/${r.id}`}
                />
              </View>
            ))}
          </View>
        </Card>
      )}
    </View>
  );
}

/** One review. */
export function PrivateReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const trpc = useTRPC();
  const review = useQuery(trpc.privateReview.get.queryOptions({ id: id ?? '' }, { enabled: !!id }));
  if (review.isPending) return <PageSkeleton rows={4} />;
  if (!review.data) {
    if (errorCode(review.error) === 'NOT_FOUND') return <Redirect href={'/today' as Href} />;
    return <ErrorState onRetry={() => void review.refetch()} detail={review.error?.message} />;
  }
  return <ReviewBody review={review.data} key={review.data.id} />;
}

function ReviewBody({ review }: { review: PrivateReview }) {
  const t = useTheme();
  const w = t.m.privateReview;
  const router = useRouter();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useToast();
  const [habit, setHabit] = useState<HabitKey | 'own' | null>(review.habitKey ?? (review.habitOwn ? 'own' : null));
  const [own, setOwn] = useState(review.habitOwn ?? '');
  const [words, setWords] = useState(review.ownWords ?? '');
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    // Opening it marks it read: Today's card for it goes.
    void qc.invalidateQueries(trpc.privateReview.list.pathFilter());
  }, [qc, trpc]);
  const save = useMutation({
    mutationFn: () =>
      client.privateReview.save.mutate({
        id: review.id,
        habitKey: habit && habit !== 'own' ? habit : null,
        habitOwn: habit === 'own' && own.trim() ? own.trim() : null,
        ownWords: words.length > 0 ? words : null,
      }),
    onSuccess: () => {
      toast.success(w.saved);
      void qc.invalidateQueries(trpc.privateReview.pathFilter());
    },
    onError: () => toast.error(t.m.notHeard.failed),
  });
  const remove = useMutation({
    mutationFn: () => client.privateReview.remove.mutate({ id: review.id }),
    onSuccess: () => {
      toast.success(w.deleted);
      void qc.invalidateQueries(trpc.privateReview.pathFilter());
      router.replace('/today' as Href);
    },
    onError: () => toast.error(t.m.notHeard.failed),
  });

  const f = review.facts;
  const last = f.from === f.milestone.on ? w.projectStart : long(t.locale, f.from);
  const sentence = interpolate(f.milestone.occasion === 'done' ? w.sentenceDone : f.milestone.occasion === 'passed' ? w.sentencePassed : w.sentenceClosing, {
    last,
    milestone: milestoneName(t.m, t.locale, f.milestone),
    date: long(t.locale, f.milestone.on),
  });
  const offered = review.habitsOffered.filter((k): k is HabitKey => (HABIT_KEYS as readonly string[]).includes(k));
  const lastHabit = f.lastHabit ? (f.lastHabit.key ? w.habits[f.lastHabit.key] : f.lastHabit.own) : null;
  const bearing = f.lastHabit ? [...f.early, ...f.late].filter((x) => f.lastHabit!.bearing.includes(x.id)) : [];
  const valid = habit !== 'own' || (own.trim().length > 0 && own.trim().length <= OWN_HABIT_MAX);

  return (
    <View>
      <PageBack label={w.listTitle} onPress={() => router.push('/today/review' as Href)} />
      <PageHeader
        compact
        title={w.title}
        fact={milestoneName(t.m, t.locale, f.milestone)}
        main={{ label: w.save, onPress: () => valid && save.mutate() }}
        action={<MoreActions label={w.delete} actions={[{ key: 'delete', label: w.delete, icon: TrashIcon, destructive: true, onPress: () => setDeleting(true) }]} />}
      />
      <OnlyYou />
      {review.archived ? (
        <Text variant="footnote" tone="muted" style={{ marginBottom: space[3] }}>
          {w.archivedNote}
        </Text>
      ) : null}
      <Text variant="title2" role="status" autoDirection style={{ marginBottom: space[5] }}>
        {sentence}
      </Text>
      <View style={{ gap: space[4] }}>
        {lastHabit ? (
          <Section title={interpolate(w.lastTime, { habit: lastHabit })}>
            {bearing.length > 0 ? (
              <>
                <Text variant="body" tone="muted">
                  {w.lastTimeBearing}
                </Text>
                <FactList facts={bearing} late={f.late.some((x) => bearing.includes(x))} none="" />
              </>
            ) : (
              <Text variant="body" tone="muted">
                {w.lastTimeNothing}
              </Text>
            )}
          </Section>
        ) : null}
        <Section title={w.sections.early} hint={w.hints.early}>
          <FactList facts={f.early} late={false} none={w.none.early} />
        </Section>
        <Section title={w.sections.late} hint={w.hints.late}>
          <FactList facts={f.late} late none={w.none.late} />
        </Section>
        <Section title={w.sections.decisions}>
          {f.decisions.length === 0 ? (
            <Text variant="body" tone="muted">
              {w.none.decisions}
            </Text>
          ) : (
            <View role="list" style={{ gap: space[3] }}>
              {f.decisions.map((d) => (
                <View key={d.id} role="listitem" style={{ gap: 2 }}>
                  <Text variant="body" weight="600" autoDirection>
                    {decisionName(t.m, t.locale, { name: d.question, on: d.decidedOn })}
                  </Text>
                  <Text variant="body" tone="muted">
                    {[
                      interpolate(w.decision, { date: long(t.locale, d.decidedOn) }),
                      outcomeLine(t.m, t.locale, d),
                      d.lookBackOn && !d.outcomeOn ? interpolate(w.lookBack, { date: long(t.locale, d.lookBackOn) }) : null,
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  </Text>
                  {/* Its decisions open only while its holder still sees the project. */}
                  {!d.outcomeOn && !review.archived && review.onProject ? (
                    <View style={{ alignItems: 'flex-start' }}>
                      <Button size="small" variant="quiet" label={w.recordOutcome} onPress={() => router.push(`/run/decisions/${d.id}` as Href)} />
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          )}
        </Section>
        <Section title={w.sections.habit} hint={offered.length > 0 ? w.habitIntro : w.habitNoneOffered}>
          <RadioGroup<HabitKey | 'own'>
            label={w.sections.habit}
            value={habit}
            onChange={setHabit}
            options={[...offered.map((k) => ({ value: k, label: w.habits[k] })), { value: 'own' as const, label: w.habitOwn }]}
          />
          {habit === 'own' ? <TextField label={w.habitOwn} help={w.habitOwnHint} value={own} onChangeText={setOwn} maxLength={OWN_HABIT_MAX} /> : null}
        </Section>
        <Section title={w.sections.ownWords} hint={w.ownWordsHint}>
          <TextField label={w.sections.ownWords} labelHidden value={words} onChangeText={setWords} maxLength={OWN_WORDS_MAX} multiline numberOfLines={6} />
        </Section>
      </View>
      <ConfirmDialog
        open={deleting}
        title={w.delete}
        body={interpolate(w.deleteConfirm, { milestone: milestoneName(t.m, t.locale, f.milestone) })}
        confirmLabel={w.delete}
        destructive
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setDeleting(false)}
      />
    </View>
  );
}
