import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { radius, space } from '@almodeer/tokens';
import { formatDate, formatNumber, interpolate, reviewDoneText } from '@almodeer/i18n';
import { CONTRACT_ITEM_KINDS, itemTitle, type ReviewRejectionReason } from '@almodeer/domain';
import { errorCode, useTRPC } from '../../../../src/lib/trpc';
import { useReadingState } from '../../../../src/screens/hooks';
import { asItem, CorrectSheet, FactCard, FactStatus, RejectSheet, type Fact } from '../../../../src/screens/reading/Facts';
import { FindingCard, QuestionCard, SettleSheet, type Finding, type Question } from '../../../../src/screens/reading/Issues';
import { ReadingPanel, useStartReading } from '../../../../src/screens/reading/ReadingPanel';
import { useSession } from '../../../../src/state/session';
import { useTheme } from '../../../../src/theme/ThemeProvider';
import { Button, Card, EmptyState, ErrorState, Icon, IconButton, PageBack, PageHeader, PageSkeleton, Press, Segmented, Skeleton, Text, domProps, useToast } from '../../../../src/ui';
import { CaretLeftIcon, CaretRightIcon, CheckCircleIcon, ListChecksIcon, LockSimpleIcon, QuestionIcon, WarningIcon } from '../../../../src/ui/icons';

type Tab = 'facts' | 'issues' | 'questions';

/** A thin bar showing how much of the reading has been reviewed. */
function Progress({ done, total }: { done: number; total: number }) {
  const t = useTheme();
  const share = total === 0 ? 0 : done / total;
  return (
    <View role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={interpolate(t.m.review.progress, { done, total })} style={{ gap: space[2] }}>
      <Text variant="footnote" tone="muted" tabular>
        {interpolate(t.m.review.progress, { done: formatNumber(t.locale, done), total: formatNumber(t.locale, total) })}
      </Text>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: t.c.fill, overflow: 'hidden' }}>
        <View style={{ width: `${share * 100}%`, height: 6, borderRadius: 3, backgroundColor: t.c.green }} />
      </View>
    </View>
  );
}

/** Stands in for a tab's cards while they load, so an empty tab is never shown before its answer. */
function TabSkeleton() {
  const t = useTheme();
  return (
    <View aria-busy aria-label={t.m.common.loading} role="progressbar" style={{ gap: space[4] }}>
      <Skeleton height={120} round={radius.l} />
      <Skeleton height={120} round={radius.l} />
    </View>
  );
}

/** Every fact, grouped by kind, to jump to any of them. */
function AllFacts({ facts, onOpen, currentId }: { facts: Fact[]; onOpen: (id: string) => void; currentId: string | null }) {
  const t = useTheme();
  return (
    <View style={{ gap: space[5] }}>
      <Text variant="title2" level={2}>
        {t.m.review.allFacts}
      </Text>
      {CONTRACT_ITEM_KINDS.map((kind) => {
        const group = facts.filter((f) => f.kind === kind);
        if (group.length === 0) return null;
        return (
          <View key={kind} style={{ gap: space[2] }}>
            <Text variant="footnote" weight="600" tone="muted" level={3}>
              {`${t.m.itemKinds[kind]} · ${formatNumber(t.locale, group.length)}`}
            </Text>
            <Card padding={space[1]}>
              <View role="list">
                {group.map((f) => (
                  <View key={f.id} role="listitem">
                    <Press
                      role="button"
                      onPress={() => onOpen(f.id)}
                      ring="inner"
                      aria-current={f.id === currentId || undefined}
                      style={({ hovered, pressed }) => ({
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space[3],
                        minHeight: 48,
                        paddingHorizontal: space[4],
                        paddingVertical: space[2],
                        borderRadius: radius.s,
                        backgroundColor: f.id === currentId || pressed ? t.c.fill : hovered ? t.c.surface : 'transparent',
                      })}
                    >
                      <Text variant="body" autoDirection numberOfLines={2} style={{ flex: 1 }}>
                        {itemTitle(asItem(f)) || t.m.itemKinds[f.kind]}
                      </Text>
                      <FactStatus fact={f} />
                    </Press>
                  </View>
                ))}
              </View>
            </Card>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Reviewing what Deputy read: the facts as a stack, one at a time beside their passages; the issues
 * to settle; and the questions to answer. Only the project manager and co-manager reach it.
 */
export default function Review() {
  const t = useTheme();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { project } = useSession();
  const projectId = project?.id ?? '';
  const phone = t.layout === 'phone';
  const state = useReadingState();
  const enabled = !!project && state.data?.canManage === true;
  const items = useQuery(trpc.reading.items.queryOptions({ projectId }, { enabled }));
  const findings = useQuery(trpc.reading.findings.queryOptions({ projectId }, { enabled }));
  const questions = useQuery(trpc.reading.questions.queryOptions({ projectId }, { enabled }));
  const start = useStartReading();

  const tab: Tab = params.tab === 'issues' || params.tab === 'questions' ? params.tab : 'facts';
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const [pos, setPos] = useState(0);
  const [rejecting, setRejecting] = useState<Fact | null>(null);
  const [correcting, setCorrecting] = useState<Fact | null>(null);
  const [correctError, setCorrectError] = useState<string | null>(null);
  const [settling, setSettling] = useState<{ finding: Finding; status: 'resolved' | 'dismissed' } | null>(null);

  const facts = useMemo(() => items.data ?? [], [items.data]);
  const list = filter === 'open' ? facts.filter((f) => f.reviewStatus === 'proposed') : facts;
  const at = Math.min(pos, Math.max(0, list.length - 1));
  const current = list[at] ?? null;
  const reviewed = facts.filter((f) => f.reviewStatus !== 'proposed').length;

  // The plans are drafted from the confirmed facts and readiness counts the settled issues, and the
  // shell keeps the plan list for Deputy's count, so both are read again with the reading, as is
  // the Documents list, whose rows count each document's confirmed facts (UX-65).
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries(trpc.reading.pathFilter()),
      qc.invalidateQueries(trpc.plans.list.pathFilter()),
      qc.invalidateQueries(trpc.readiness.pathFilter()),
      qc.invalidateQueries(trpc.projects.documents.queryFilter()),
    ]);
  const conflict = (e: unknown) => {
    const code = errorCode(e);
    if (code === 'changedElsewhere' || code === 'notFound') {
      toast.error(t.m.review.changedElsewhere);
      void refresh();
      return true;
    }
    return false;
  };

  const review = useMutation(
    trpc.reading.review.mutationOptions({
      onSuccess: (result, input) => {
        const status = input.action === 'confirm' ? 'confirmed' : input.action === 'correct' ? 'corrected' : input.action === 'reject' ? 'rejected' : 'proposed';
        qc.setQueryData(trpc.reading.items.queryKey({ projectId }), (old) =>
          old?.map((f) => (f.id === input.itemId ? { ...f, reviewStatus: status, version: result.version } : f)),
        );
        setRejecting(null);
        setCorrecting(null);
        setCorrectError(null);
        if (filter === 'all' && input.action !== 'reopen') setPos((p) => Math.min(p + 1, Math.max(0, facts.length - 1)));
        void refresh();
      },
      onError: (e) => {
        if (conflict(e)) {
          setRejecting(null);
          setCorrecting(null);
          return;
        }
        if (errorCode(e) === 'invalidFields') setCorrectError(t.m.review.invalidFields);
        else toast.error(t.m.review.failed);
      },
    }),
  );

  const settle = useMutation(
    trpc.reading.setFinding.mutationOptions({
      onSuccess: () => {
        setSettling(null);
        void refresh();
      },
      onError: (e) => {
        if (!conflict(e)) toast.error(t.m.review.failed);
        setSettling(null);
      },
    }),
  );
  // "Decide this issue" opens the decision on it, with the options code words when it can read them (docs/living-plans.md section 10.4).
  const decideIssue = useMutation(
    trpc.decisions.fromIssue.mutationOptions({
      onSuccess: (d) => router.push(`/plan/decisions/${d.id}` as Href),
      onError: () => toast.error(t.m.review.failed),
    }),
  );
  const answer = useMutation(
    trpc.reading.answer.mutationOptions({
      onSuccess: () => {
        toast.success(t.m.review.saved);
        void refresh();
        void qc.invalidateQueries(trpc.projects.documents.queryFilter());
      },
      onError: (e) => {
        if (!conflict(e)) toast.error(t.m.review.failed);
      },
    }),
  );
  const setQuestion = useMutation(
    trpc.reading.setQuestion.mutationOptions({
      onSuccess: () => void refresh(),
      onError: (e) => {
        if (!conflict(e)) toast.error(t.m.review.failed);
      },
    }),
  );

  const back = <PageBack label={t.m.review.back} onPress={() => router.navigate('/plan/documents')} />;

  if (state.isPending) return <PageSkeleton rows={4} />;
  if (!state.data) return <ErrorState onRetry={() => void state.refetch()} detail={state.error?.message} />;
  const s = state.data;
  if (!s.canManage) {
    return (
      <View style={{ gap: space[4] }}>
        {back}
        <EmptyState icon={LockSimpleIcon} title={t.m.common.notAllowed} body={t.m.reading.managersOnly} />
      </View>
    );
  }

  const busy = s.run?.status === 'queued' || s.run?.status === 'running';
  const hasReading = s.counts !== null;
  if (items.isPending && hasReading) return <PageSkeleton rows={4} />;
  // A list that did not load is never shown as empty: "every fact is reviewed" or "no issues found"
  // would be claims Deputy never made. A list loaded earlier stays on screen if a refresh fails.
  const failed = (q: { isError: boolean; data?: unknown; error: { message: string } | null; refetch: () => unknown }) =>
    q.isError && !q.data ? <ErrorState onRetry={() => void q.refetch()} detail={q.error?.message} /> : null;
  const factsFailed = failed(items);
  const findingsFailed = failed(findings);
  const questionsFailed = failed(questions);

  const openFindings = (findings.data ?? []).filter((f) => f.status === 'open').length;
  const openQuestions = (questions.data ?? []).filter((q) => q.status === 'open').length;
  const answered = (questions.data ?? []).some((q) => q.status === 'answered');
  const proposed = facts.length - reviewed;
  const finished = s.run?.status === 'succeeded' ? s.run.readOn : null;

  const openFact = (id: string) => {
    const index = facts.findIndex((f) => f.id === id);
    if (index < 0) return;
    setFilter('all');
    setPos(index);
    if (typeof document !== 'undefined') document.getElementById('fact-stack')?.scrollIntoView({ block: 'start', behavior: t.prefs.reduceMotion ? 'auto' : 'smooth' });
  };

  const actions = {
    confirm: (f: Fact) => review.mutate({ action: 'confirm', itemId: f.id, version: f.version }),
    correct: (f: Fact) => {
      setCorrectError(null);
      setCorrecting(f);
    },
    reject: (f: Fact) => setRejecting(f),
    reopen: (f: Fact) => review.mutate({ action: 'reopen', itemId: f.id, version: f.version }),
    busy: review.isPending,
  };

  const segments = [
    { value: 'facts' as const, label: proposed > 0 ? `${t.m.review.facts} · ${formatNumber(t.locale, proposed)}` : t.m.review.facts },
    { value: 'issues' as const, label: openFindings > 0 ? `${t.m.review.issues} · ${formatNumber(t.locale, openFindings)}` : t.m.review.issues },
    { value: 'questions' as const, label: openQuestions > 0 ? `${t.m.review.questions} · ${formatNumber(t.locale, openQuestions)}` : t.m.review.questions },
  ];

  return (
    <View style={{ gap: space[2] }}>
      {back}
      <PageHeader
        {...(finished ? { fact: interpolate(t.m.reading.readOn, { date: formatDate(t.locale, finished, 'long') }) } : { eyebrow: t.m.reading.eyebrow })}
        title={t.m.review.title}
        subtitle={t.m.review.intro}
      />
      <View style={{ gap: space[6] }}>
        {busy || s.run?.status === 'failed' ? <ReadingPanel state={s} showReview={false} /> : null}
        {!hasReading ? (
          busy ? null : (
            <EmptyState icon={ListChecksIcon} title={t.m.review.nothingTitle} body={t.m.review.nothingBody} action={{ label: t.m.review.goDocuments, onPress: () => router.navigate('/plan/documents') }} />
          )
        ) : (
          <>
            <View style={{ maxWidth: phone ? undefined : 520 }}>
              <Segmented label={t.m.review.title} value={tab} segments={segments} onChange={(v) => router.setParams({ tab: v })} />
            </View>

            {tab === 'facts' ? factsFailed : null}
            {tab === 'facts' && !factsFailed ? (
              <View style={{ gap: space[6] }}>
                <View {...domProps({ id: 'fact-stack' })} style={{ gap: space[4] }}>
                  <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'stretch' : 'flex-end', gap: space[4] }}>
                    <View style={{ flex: phone ? undefined : 1 }}>
                      <Progress done={reviewed} total={facts.length} />
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                      <View style={{ flex: phone ? 1 : undefined, minWidth: 220 }}>
                        <Segmented
                          label={t.m.review.facts}
                          value={filter}
                          segments={[
                            { value: 'open', label: t.m.review.toReview },
                            { value: 'all', label: t.m.review.all },
                          ]}
                          onChange={(v) => {
                            setFilter(v);
                            setPos(0);
                          }}
                        />
                      </View>
                    </View>
                  </View>
                  {current ? (
                    <>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                        <Text variant="footnote" tone="muted" tabular style={{ flex: 1 }} role="status">
                          {interpolate(t.m.review.position, { index: formatNumber(t.locale, at + 1), total: formatNumber(t.locale, list.length) })}
                        </Text>
                        <IconButton icon={CaretLeftIcon} directional label={t.m.review.previous} onPress={() => setPos(Math.max(0, at - 1))} disabled={at === 0} />
                        <IconButton icon={CaretRightIcon} directional label={t.m.review.next} onPress={() => setPos(Math.min(list.length - 1, at + 1))} disabled={at >= list.length - 1} />
                      </View>
                      <FactCard key={current.id} fact={current} actions={actions} />
                    </>
                  ) : (
                    // Good news in one line, so the list of every fact starts right below it (UX-65).
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[3], paddingVertical: space[2], borderRadius: radius.m, backgroundColor: t.c.fill }}>
                      <Icon icon={CheckCircleIcon} size={18} weight="fill" color={t.c.green} />
                      <Text variant="footnote" style={{ flex: 1 }}>
                        <Text variant="footnote" weight="600">
                          {`${t.m.review.doneTitle}.`}
                        </Text>
                        {` ${reviewDoneText(t.locale, { issues: findings.data ? openFindings : null, questions: questions.data ? openQuestions : null })}`}
                      </Text>
                    </View>
                  )}
                </View>
                <AllFacts facts={facts} onOpen={openFact} currentId={current?.id ?? null} />
              </View>
            ) : null}

            {tab === 'issues' ? (
              findingsFailed ? (
                findingsFailed
              ) : !findings.data ? (
                <TabSkeleton />
              ) : findings.data.length === 0 ? (
                <EmptyState icon={WarningIcon} title={t.m.findings.emptyTitle} body={t.m.findings.emptyBody} />
              ) : (
                <View role="list" style={{ gap: space[4] }}>
                  {findings.data.map((f) => (
                    <View key={f.id} role="listitem">
                      <FindingCard
                        finding={f}
                        busy={settle.isPending}
                        onSettle={(finding, status) => setSettling({ finding, status })}
                        onReopen={(finding) => settle.mutate({ findingId: finding.id, version: finding.version, status: 'open' })}
                        onDecide={project ? (finding) => decideIssue.mutate({ projectId: project.id, findingId: finding.id, language: t.locale }) : undefined}
                      />
                    </View>
                  ))}
                </View>
              )
            ) : null}

            {tab === 'questions' ? (
              <View style={{ gap: space[4] }}>
                {answered && !busy ? (
                  <Card>
                    <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'stretch' : 'center', gap: space[3] }}>
                      <Text variant="body" style={{ flex: phone ? undefined : 1 }}>
                        {t.m.questions.useAnswers}
                      </Text>
                      <Button label={t.m.reading.startAgain} variant="primary" onPress={() => start.mutate({ projectId })} loading={start.isPending} block={phone} />
                    </View>
                  </Card>
                ) : null}
                {questionsFailed ? (
                  questionsFailed
                ) : !questions.data ? (
                  <TabSkeleton />
                ) : questions.data.length === 0 ? (
                  <EmptyState icon={QuestionIcon} title={t.m.questions.emptyTitle} body={t.m.questions.emptyBody} />
                ) : (
                  <View role="list" style={{ gap: space[4] }}>
                    {questions.data.map((q: Question) => (
                      <View key={q.id} role="listitem">
                        <QuestionCard
                          question={q}
                          busy={answer.isPending || setQuestion.isPending}
                          onAnswer={(question, text) => answer.mutate({ questionId: question.id, version: question.version, answer: text })}
                          onSetAside={(question) => setQuestion.mutate({ questionId: question.id, version: question.version, status: 'dismissed' })}
                          onBringBack={(question) => setQuestion.mutate({ questionId: question.id, version: question.version, status: 'open' })}
                        />
                      </View>
                    ))}
                  </View>
                )}
              </View>
            ) : null}
          </>
        )}
      </View>

      <RejectSheet
        fact={rejecting}
        onClose={() => setRejecting(null)}
        busy={review.isPending}
        onSubmit={(reason: ReviewRejectionReason, note: string) =>
          rejecting && review.mutate({ action: 'reject', itemId: rejecting.id, version: rejecting.version, reason, note: note.trim() || undefined })
        }
      />
      <CorrectSheet
        fact={correcting}
        onClose={() => setCorrecting(null)}
        busy={review.isPending}
        serverError={correctError}
        onSubmit={(fields, note) => correcting && review.mutate({ action: 'correct', itemId: correcting.id, version: correcting.version, fields, note: note.trim() || undefined })}
      />
      <SettleSheet
        target={settling}
        onClose={() => setSettling(null)}
        busy={settle.isPending}
        onSubmit={(note) => settling && settle.mutate({ findingId: settling.finding.id, version: settling.finding.version, status: settling.status, note: note.trim() || undefined })}
      />
    </View>
  );
}
