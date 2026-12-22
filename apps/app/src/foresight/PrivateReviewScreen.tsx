/**
 * The private milestone review «مراجعتك الخاصة» (docs/foresight.md section 9; decisions E104 and
 * E105): the project manager's own, opened from its Today card, the milestone's task sheet or "Your
 * private reviews" at the foot of Today, and from no space's home, so no one looking over a shoulder
 * learns that it exists. Its sections are lists of records with their dates, naming no one but the
 * reader, with no count, ratio, score or comparison. There is no export, print, copy-all or share.
 * Deletable at any time, on an archived project too.
 *
 * On a phone it is one section per screen (section 3.4), paged with Back and Next buttons that name the
 * section they go to and a line saying which section of how many is shown; the page moves focus to the
 * section it opens, so a keyboard or a screen reader follows. Tablet and desktop show every section.
 *
 * "Suggest a habit" (section 9.3) asks Deputy, only when pressed, for one habit from the review's facts;
 * the habit it suggests is offered among the habits, chosen as one's own. It is offered with Deputy on,
 * to the project's manager, on a project not archived, when the review has something caught late or a
 * decision.
 */
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HABIT_KEYS, habitRecords, numberedFacts, OWN_HABIT_MAX, OWN_WORDS_MAX, type HabitKey, type ReviewFact } from '@almodeer/domain';
import { formatDate, formatNumber, interpolate, isolate, pluralise, reviewDecisionShown, reviewFactSentence, reviewPassedSentence, type Locale } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, Icon, ListRow, PageBack, PageHeader, PageSkeleton, RadioGroup, Spinner, Text, TextField, useBarActions, useToast } from '../ui';
import { ArrowLeftIcon, ArrowRightIcon, CaretRightIcon, DotsThreeIcon, LockSimpleIcon, TrashIcon } from '../ui/icons';
import { MoreActions } from '../ui/MoreActions';
import { usePrivateReviews, type PrivateReview } from './data';
import { decisionName, milestoneInSentence, milestoneName, numberedName, recordName } from './reviewNames';

const long = (locale: Locale, on: string) => formatDate(locale, on, 'long');
/** While Deputy works on a suggestion, the review is read again this often. */
const POLL_MS = 1000;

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
            {recordName(t.locale, f)}
          </Text>
          <Text variant="body" tone="muted">
            {reviewFactSentence(t.locale, f, late)}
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
  if (!reviews.data) return <ErrorState message={w.listLoadError} onRetry={() => void reviews.refetch()} detail={reviews.error?.message} />;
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
                  leading={<Icon icon={LockSimpleIcon} size={18} color={t.c.inkMuted} />}
                  title={milestoneName(t.locale, { name: r.milestone, on: r.milestoneOn })}
                  subtitle={interpolate(r.occasion === 'done' ? w.listDone : w.listPassed, { date: long(t.locale, r.milestoneOn) })}
                  trailing={<Icon icon={CaretRightIcon} size={16} color={t.c.inkMuted} directional />}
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

/** One review. While Deputy works on its suggested habit, it is read again until the suggestion is there. */
export function PrivateReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const trpc = useTRPC();
  const review = useQuery(
    trpc.privateReview.get.queryOptions({ id: id ?? '' }, { enabled: !!id, refetchInterval: (q) => (q.state.data?.suggestion?.state === 'waiting' ? POLL_MS : false) }),
  );
  if (review.isPending) return <PageSkeleton rows={4} />;
  if (!review.data) {
    if (errorCode(review.error) === 'NOT_FOUND') return <Redirect href={'/today' as Href} />;
    return <ErrorState message={t.m.privateReview.loadError} onRetry={() => void review.refetch()} detail={review.error?.message} />;
  }
  return <ReviewBody review={review.data} key={review.data.id} />;
}

/**
 * On a phone, one section per screen: Back and Next name the section they open, a line says which
 * section of how many is shown, and focus moves to the section opened.
 */
function SectionPager({ sections }: { sections: readonly { key: string; title: string; node: ReactNode }[] }) {
  const t = useTheme();
  const w = t.m.privateReview.pager;
  const [at, setAt] = useState(0);
  const here = useRef<ComponentRef<typeof View>>(null);
  const moved = useRef(false);
  const shown = Math.min(at, sections.length - 1);
  useEffect(() => {
    if (moved.current) (here.current as unknown as { focus?: () => void } | null)?.focus?.();
  }, [shown]);
  const go = (n: number) => {
    moved.current = true;
    setAt(n);
  };
  const section = sections[shown]!;
  const before = sections[shown - 1];
  const after = sections[shown + 1];
  return (
    <View role="region" aria-label={w.label} style={{ gap: space[3] }}>
      <Text variant="footnote" tone="muted" aria-live="polite" testID="review-position">
        {interpolate(w.position, { n: formatNumber(t.locale, shown + 1), total: formatNumber(t.locale, sections.length) })}
      </Text>
      <View ref={here} tabIndex={-1} aria-label={section.title} testID="review-section" style={{ outlineStyle: 'none' } as object}>
        {section.node}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], justifyContent: 'space-between' }}>
        {before ? <Button label={interpolate(w.back, { section: before.title })} icon={ArrowLeftIcon} iconDirectional onPress={() => go(shown - 1)} /> : <View />}
        {after ? <Button label={interpolate(w.next, { section: after.title })} icon={ArrowRightIcon} iconEnd iconDirectional onPress={() => go(shown + 1)} /> : null}
      </View>
    </View>
  );
}

type Suggestion = NonNullable<PrivateReview['suggestion']>;

/**
 * Deputy's suggested habit, under the habits: the button, while it works, when it stopped, when code
 * dropped what it suggested, and the habit it suggested with its reasoning and the facts it rests on.
 */
function HabitSuggestion({ review, onAsk, asking, askFailed }: { review: PrivateReview; onAsk: () => void; asking: boolean; askFailed: boolean }) {
  const t = useTheme();
  const w = t.m.privateReview.suggest;
  const s: Suggestion | null = review.suggestion;
  const offered = review.suggestOffered;
  if (!s && !offered) return null;
  // The facts it cites, named as the review names them: by kind and date where a name would name someone.
  const cited = new Map(numberedFacts(review.facts).map((f) => [f.ref, f]));
  // Asking itself failed (the server did not take it): said here, with the way to ask again.
  if (askFailed && s?.state !== 'waiting') {
    return (
      <View style={{ gap: space[2], paddingTop: space[3], borderTopWidth: 1, borderTopColor: t.c.line }} testID="habit-suggestion">
        <Text role="alert" variant="body">
          {w.notAsked}
        </Text>
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={w.retry} size="small" loading={asking} onPress={onAsk} />
        </View>
      </View>
    );
  }
  const ask = (label: string, variant: 'secondary' | 'quiet' = 'secondary') =>
    offered ? (
      <View style={{ alignItems: 'flex-start' }}>
        <Button label={label} size="small" variant={variant} loading={asking} onPress={onAsk} />
      </View>
    ) : null;
  return (
    <View style={{ gap: space[2], paddingTop: space[3], borderTopWidth: 1, borderTopColor: t.c.line }} testID="habit-suggestion">
      {!s ? (
        <>
          <Text variant="footnote" tone="muted">
            {w.intro}
          </Text>
          {ask(w.button)}
        </>
      ) : s.state === 'waiting' ? (
        <View role="status" style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
          <Spinner label={w.working} />
          <Text variant="body">{w.working}</Text>
        </View>
      ) : s.state === 'failed' ? (
        <>
          <Text role="alert" variant="body">
            {w.failed}
          </Text>
          {ask(w.retry)}
        </>
      ) : s.state === 'dropped' ? (
        <>
          <Text role="status" variant="body">
            {w.dropped}
          </Text>
          {ask(w.again)}
        </>
      ) : (
        <>
          <Text variant="footnote" weight="600">
            {w.title}
          </Text>
          <Text variant="body" weight="600" autoDirection>
            {s.habit}
          </Text>
          <Text variant="body" autoDirection>
            {s.reasoning}
          </Text>
          {s.facts.length > 0 ? (
            <Text variant="footnote" tone="muted" autoDirection>
              {interpolate(w.from, { facts: s.facts.flatMap((f) => (cited.has(f.ref) ? [isolate(numberedName(t.locale, cited.get(f.ref)!))] : [])).join(' · ') })}
            </Text>
          ) : null}
          {s.handWritten ? (
            <Text variant="footnote" tone="muted" testID="habit-hand-written">
              {w.handWritten}
            </Text>
          ) : null}
          {ask(w.again, 'quiet')}
        </>
      )}
    </View>
  );
}

function ReviewBody({ review }: { review: PrivateReview }) {
  const t = useTheme();
  const w = t.m.privateReview;
  const router = useRouter();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useToast();
  const suggested = review.suggestion?.state === 'done' && !!review.suggestion.habit && review.habitOwn === review.suggestion.habit;
  const initial = { habit: review.habitKey ?? (suggested ? 'suggested' : review.habitOwn ? 'own' : null), own: suggested ? '' : (review.habitOwn ?? ''), words: review.ownWords ?? '' } as const;
  const [habit, setHabit] = useState<HabitKey | 'own' | 'suggested' | null>(initial.habit);
  const [own, setOwn] = useState<string>(initial.own);
  const [words, setWords] = useState<string>(initial.words);
  const [kept, setKept] = useState(initial);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    // Opening it marks it read: Today's card for it goes.
    void qc.invalidateQueries(trpc.privateReview.list.pathFilter());
  }, [qc, trpc]);
  // With no habit of the list and no suggestion to choose, the habit is written in the project manager's own words, with no lone choice to tick.
  const offered = review.habitsOffered.filter((k): k is HabitKey => (HABIT_KEYS as readonly string[]).includes(k));
  const suggestion = review.suggestion?.state === 'done' && review.suggestion.habit ? review.suggestion.habit : null;
  const ownOnly = offered.length === 0 && !suggestion;
  const chosen = ownOnly ? (own.trim() ? 'own' : null) : habit;
  const changed = chosen !== (ownOnly ? (kept.own.trim() ? 'own' : null) : kept.habit) || (chosen === 'own' && own.trim() !== kept.own.trim()) || words !== kept.words;
  const save = useMutation({
    mutationFn: () =>
      client.privateReview.save.mutate({
        id: review.id,
        habitKey: chosen && chosen !== 'own' && chosen !== 'suggested' ? chosen : null,
        habitOwn: chosen === 'own' && own.trim() ? own.trim() : null,
        ownWords: words.length > 0 ? words : null,
        suggested: chosen === 'suggested',
      }),
    onSuccess: () => {
      setKept({ habit: chosen, own, words });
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
  const ask = useMutation({
    mutationFn: () => client.privateReview.suggestHabit.mutate({ id: review.id, language: t.locale }),
    onSuccess: () => void qc.invalidateQueries(trpc.privateReview.get.queryFilter({ id: review.id })),
  });

  const f = review.facts;
  const last = f.from === f.milestone.on ? w.projectStart : long(t.locale, f.from);
  const milestone = milestoneInSentence(t.locale, f.milestone);
  const sentence =
    f.milestone.occasion === 'passed'
      ? reviewPassedSentence(t.locale, { last, milestone, on: f.milestone.on, stillOpen: review.milestoneOpen })
      : interpolate(f.milestone.occasion === 'done' ? w.sentenceDone : w.sentenceClosing, { last, milestone, date: long(t.locale, f.milestone.on) });
  const lastHabit = f.lastHabit ? (f.lastHabit.key ? w.habits[f.lastHabit.key] : f.lastHabit.own) : null;
  const bearing = f.lastHabit ? [...f.early, ...f.late].filter((x) => f.lastHabit!.bearing.includes(x.id)) : [];
  const valid = chosen !== 'own' || (own.trim().length > 0 && own.trim().length <= OWN_HABIT_MAX);
  const phone = t.layout === 'phone';
  // On a phone the page's rare action, deleting the review, is a "⋯" in the navigation bar.
  const moreInBar = useBarActions([{ key: 'more', label: w.delete, icon: DotsThreeIcon, menu: [{ key: 'delete', label: w.delete, onPress: () => setDeleting(true) }] }]);
  const habitSection = {
    key: 'habit',
    title: w.sections.habit,
    node: (
      <Section title={w.sections.habit} hint={offered.length > 0 ? w.habitIntro : w.habitNoneOffered}>
        {ownOnly ? (
          <TextField label={w.habitOwn} help={w.habitOwnHint} value={own} onChangeText={setOwn} maxLength={OWN_HABIT_MAX} />
        ) : (
          <>
            <RadioGroup<HabitKey | 'own' | 'suggested'>
              label={w.habitChoose}
              value={habit}
              onChange={setHabit}
              options={[
                // Each habit offered names the records of this review it is drawn from.
                ...offered.map((k) => ({ value: k, label: w.habits[k], hint: interpolate(w.habitFrom, { records: habitRecords(review.facts, k).map((f) => isolate(numberedName(t.locale, f))).join(' · ') }) })),
                ...(suggestion ? [{ value: 'suggested' as const, label: suggestion, hint: w.suggest.option }] : []),
                { value: 'own' as const, label: w.habitOwn },
              ]}
            />
            {habit === 'own' ? <TextField label={w.habitOwn} help={w.habitOwnHint} value={own} onChangeText={setOwn} maxLength={OWN_HABIT_MAX} /> : null}
          </>
        )}
        <HabitSuggestion review={review} asking={ask.isPending} askFailed={ask.isError} onAsk={() => ask.mutate()} />
      </Section>
    ),
  };

  const sections: { key: string; title: string; node: ReactNode }[] = [
    ...(lastHabit
      ? [
          {
            key: 'last',
            title: w.sections.lastTime,
            node: (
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
            ),
          },
        ]
      : []),
    // The habit, the part that looks forward, comes first; what was caught, early and late, and the decisions are the facts it is drawn from.
    habitSection,
    {
      key: 'early',
      title: w.sections.early,
      node: (
        <Section title={w.sections.early} hint={w.hints.early}>
          <FactList facts={f.early} late={false} none={w.none.early} />
        </Section>
      ),
    },
    {
      key: 'late',
      title: w.sections.late,
      node: (
        <Section title={w.sections.late} hint={w.hints.late}>
          <FactList facts={f.late} late none={w.none.late} />
        </Section>
      ),
    },
    {
      key: 'decisions',
      title: w.sections.decisions,
      node: (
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
                    {decisionName(t.locale, { name: d.question, on: d.decidedOn })}
                  </Text>
                  <Text variant="body" tone="muted">
                    {reviewDecisionShown(t.locale, d, review.today)}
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
      ),
    },
    {
      key: 'ownWords',
      title: w.sections.ownWords,
      node: (
        <Section title={w.sections.ownWords} hint={w.ownWordsHint}>
          <TextField label={w.sections.ownWords} labelHidden value={words} onChangeText={setWords} maxLength={OWN_WORDS_MAX} multiline numberOfLines={6} />
        </Section>
      ),
    },
  ];

  return (
    <View>
      <PageBack label={w.listTitle} onPress={() => router.push('/today/review' as Href)} />
      <PageHeader
        compact
        title={w.title}
        fact={milestoneName(t.locale, f.milestone)}
        main={{ label: w.save, disabled: !changed || !valid, onPress: () => changed && valid && save.mutate() }}
        action={moreInBar ? undefined : <MoreActions label={w.delete} actions={[{ key: 'delete', label: w.delete, icon: TrashIcon, destructive: true, onPress: () => setDeleting(true) }]} />}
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
      {phone ? (
        <SectionPager sections={sections} />
      ) : (
        <View style={{ gap: space[4] }}>
          {sections.map((x) => (
            <View key={x.key}>{x.node}</View>
          ))}
        </View>
      )}
      <ConfirmDialog
        open={deleting}
        title={w.delete}
        body={interpolate(w.deleteConfirm, { milestone: milestoneInSentence(t.locale, f.milestone) })}
        confirmLabel={w.delete}
        destructive
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setDeleting(false)}
      />
    </View>
  );
}
