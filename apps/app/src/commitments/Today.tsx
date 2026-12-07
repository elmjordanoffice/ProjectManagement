/**
 * Today, for the manager and co-manager (docs/commitments.md section 6, docs/living-plans.md 3):
 * what waits for their decision, the commitments at risk that matter most, the contract dates coming
 * up, and what was prepared for them: meeting briefs and, for the project manager alone, people
 * prompts. Opening it as the project manager
 * records any new prompt in their own transaction, so the database decides who may hold them.
 */
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { byRisk, isAtRisk, MEETING_WITH, type MeetingWith } from '@almodeer/domain';
import { formatNumber, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { isRunning, usePlanList } from '../plans/data';
import { useReadingState } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, Button, Card, DeputyStone, ErrorState, Icon, ListRow, Sheet, Skeleton, Text, TextField, useToast } from '../ui';
import { ArrowRightIcon, CalendarBlankIcon, LockSimpleIcon, PlusIcon } from '../ui/icons';
import { day, names, parseDay } from '../plan/format';
import { Chip, useTaskSheet } from '../plan/TaskSheet';
import { ComingUp } from '../living/ComingUp';
import { useDatesView, useDeliveries, useOutgoing, usePrepareOnOpen } from '../living/data';
import { briefTitle } from './briefWords';
import { CommitmentRow } from './CommitmentsScreen';
import { useCommitments, type BriefListItem, type CommitmentsData, type PeoplePrompt } from './data';

const AT_RISK_SHOWN = 5;

function SectionTitle({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 36 }}>
      <Text variant="title2" level={2} style={{ flex: 1 }}>
        {title}
      </Text>
      {action}
    </View>
  );
}

export function TodaySections() {
  const t = useTheme();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const { project, projectRole } = useSession();
  const pm = projectRole === 'manager';
  const commitments = useCommitments();
  const briefs = useQuery(trpc.briefs.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const asked = useRef<string | null>(null);
  const [refreshedFor, setRefreshedFor] = useState<string | null>(null);
  // Read once the new prompts are recorded, so the list read is never the one from just before.
  const prompts = useQuery(trpc.people.prompts.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && pm && refreshedFor === project.id }));

  // Only the project manager holds people prompts; new ones are recorded when they open Today.
  useEffect(() => {
    if (!project || !pm || asked.current === project.id) return;
    asked.current = project.id;
    client.people.refresh
      .mutate({ projectId: project.id })
      .then((r) => (r.created > 0 ? qc.invalidateQueries(trpc.people.prompts.pathFilter()) : undefined))
      .catch(() => undefined)
      .finally(() => setRefreshedFor(project.id));
  }, [project, pm, client, qc, trpc]);
  const promptsLoading = pm && prompts.data === undefined && !prompts.isError;
  // A source that failed with nothing kept from before says so, rather than reading as empty.
  const commitmentsFailed = commitments.isError && !commitments.data;
  const promptsFailed = pm && prompts.isError && !prompts.data;

  usePrepareOnOpen();

  const data = commitments.data;
  const promptList = prompts.data?.visible ? prompts.data.prompts : [];
  return (
    <View style={{ gap: space[6] }}>
      <Decisions
        data={data}
        promptCount={promptList.length}
        pm={pm}
        loading={commitments.isLoading || promptsLoading}
        failed={commitmentsFailed || promptsFailed}
        onRetry={() => {
          if (commitmentsFailed) void commitments.refetch();
          if (promptsFailed) void prompts.refetch();
        }}
      />
      {data || commitmentsFailed ? <AtRisk data={data} /> : null}
      <ComingUp />
      <View style={{ gap: space[3] }}>
        <SectionTitle title={t.m.today.preparedTitle} />
        <Briefs briefs={briefs.data ?? []} failed={briefs.isError && !briefs.data} onRetry={() => void briefs.refetch()} data={data} commitmentsFailed={commitmentsFailed} />
        {pm && data && promptList.length > 0 ? <PeoplePrompts prompts={promptList} data={data} /> : null}
      </View>
    </View>
  );
}

function Decisions({
  data,
  promptCount,
  pm,
  loading,
  failed,
  onRetry,
}: {
  data: CommitmentsData | undefined;
  promptCount: number;
  pm: boolean;
  loading: boolean;
  /** Commitments or people prompts did not load. */
  failed: boolean;
  onRetry: () => void;
}) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const reading = useReadingState();
  const plans = usePlanList();
  const dates = useDatesView();
  const outgoing = useOutgoing('outgoing', pm);
  const deliveries = useDeliveries();
  // A source that is not asked for (dates and deliveries for a manager only) never counts as failed.
  const failedSources = [reading, plans, dates, outgoing, deliveries].filter((q) => q.isError && !q.data);
  const counts = reading.data?.counts;
  const planList = plans.data?.visible ? plans.data : null;
  const drafts = (planList?.plans ?? []).filter((p) => p.current?.status === 'draft');
  const secondOpinion = drafts.reduce((n, p) => n + (p.review?.open ?? 0), 0);
  const toApprove = planList?.canApprove ? drafts.filter((p) => p.review && !p.review.stale && p.review.open === 0 && !isRunning(p.review.status)).length : 0;
  const willMiss = (data?.commitments ?? []).filter((c) => !c.kept && c.confidence === 'will_miss').length;
  const datesToSet = dates.data?.groups.needs_a_date.length ?? 0;
  const draftDocuments = pm ? (outgoing.data ?? []).filter((d) => d.status === 'draft').length : 0;
  const unanswered = pm ? (deliveries.data?.unansweredInTime ?? 0) : 0;
  // The milestone to open: the first delivery whose review ended without an answer.
  const firstUnanswered = deliveries.data?.deliveries.find((d) => d.reviewState === 'ended');
  const rows: { key: string; label: string; hint?: string; href?: Href; onPress?: () => void }[] = [];
  if (counts?.proposed) rows.push({ key: 'facts', label: pluralise(t.locale, t.m.today.facts, counts.proposed), href: '/documents/review' });
  if (counts?.findingsOpen) rows.push({ key: 'issues', label: pluralise(t.locale, t.m.today.issues, counts.findingsOpen), href: '/documents/review?tab=issues' });
  if (counts?.questionsOpen) rows.push({ key: 'questions', label: pluralise(t.locale, t.m.today.questions, counts.questionsOpen), href: '/documents/review?tab=questions' });
  if (secondOpinion > 0) rows.push({ key: 'second', label: pluralise(t.locale, t.m.today.secondOpinion, secondOpinion), href: '/plans' });
  if (toApprove > 0) rows.push({ key: 'approve', label: pluralise(t.locale, t.m.today.plansToApprove, toApprove), href: '/plans' });
  if (willMiss > 0) rows.push({ key: 'willMiss', label: pluralise(t.locale, t.m.today.willMiss, willMiss), hint: t.m.today.willMissHint, href: '/commitments?view=list&filter=risk' });
  if (datesToSet > 0) rows.push({ key: 'dates', label: pluralise(t.locale, t.m.today.datesToSet, datesToSet), hint: t.m.today.datesToSetHint, href: '/commitments?view=dates' });
  if (draftDocuments > 0) rows.push({ key: 'documents', label: pluralise(t.locale, t.m.today.documentsToApprove, draftDocuments), href: '/documents?view=outgoing' });
  if (unanswered > 0) {
    rows.push({
      key: 'unanswered',
      label: pluralise(t.locale, t.m.today.unanswered, unanswered),
      hint: t.m.today.unansweredHint,
      onPress: firstUnanswered ? () => sheet.open(firstUnanswered.task.id) : undefined,
    });
  }
  if (pm && promptCount > 0) rows.push({ key: 'people', label: pluralise(t.locale, t.m.today.people, promptCount), hint: t.m.today.peopleHint });

  return (
    <View style={{ gap: space[3] }}>
      <SectionTitle title={t.m.today.decisionsTitle} />
      <Card padding={space[2]}>
        {/* "Nothing is waiting" is said only when every source loaded. */}
        {failed || failedSources.length > 0 ? (
          <ErrorState
            onRetry={() => {
              if (failed) onRetry();
              for (const q of failedSources) void q.refetch();
            }}
          />
        ) : loading || reading.isLoading || plans.isLoading || dates.isLoading || outgoing.isLoading || deliveries.isLoading ? (
          <View style={{ gap: space[3], padding: space[3] }} aria-busy>
            <Skeleton width="40%" />
            <Skeleton width="60%" />
          </View>
        ) : rows.length === 0 ? (
          <Text variant="body" tone="muted" style={{ padding: space[3] }}>
            {t.m.today.nothingWaiting}
          </Text>
        ) : (
          <View role="list" aria-label={t.m.today.decisionsTitle}>
            {rows.map((r) => (
              <View key={r.key} role="listitem">
                <ListRow
                  title={r.label}
                  subtitle={r.hint}
                  href={r.href as string | undefined}
                  onPress={r.onPress}
                  trailing={r.href || r.onPress ? <Icon icon={ArrowRightIcon} size={16} color={t.c.inkMuted} directional /> : undefined}
                />
              </View>
            ))}
          </View>
        )}
      </Card>
    </View>
  );
}

/**
 * The commitments at risk that matter most. Without data, the load failed: it says so, and leaves
 * trying again to the decisions card above, which always offers it then, so the page has one
 * primary button rather than two for the same failure.
 */
function AtRisk({ data }: { data: CommitmentsData | undefined }) {
  const t = useTheme();
  const router = useRouter();
  const people = new Map((data?.people ?? []).map((p) => [p.id, p]));
  const risky = (data?.commitments ?? []).filter(isAtRisk).sort(byRisk);
  return (
    <View style={{ gap: space[3] }}>
      <SectionTitle
        title={t.m.today.atRiskTitle}
        action={risky.length > 0 ? <Button label={t.m.today.seeAll} variant="quiet" size="small" icon={ArrowRightIcon} iconEnd iconDirectional onPress={() => router.push('/commitments?view=list&filter=risk')} /> : null}
      />
      <Card padding={space[2]}>
        {!data ? (
          <ErrorState />
        ) : risky.length === 0 ? (
          <Text variant="body" tone="muted" style={{ padding: space[3] }}>
            {t.m.today.atRiskNone}
          </Text>
        ) : (
          <View role="list" aria-label={t.m.today.atRiskTitle}>
            {risky.slice(0, AT_RISK_SHOWN).map((c) => (
              <View key={c.taskId} role="listitem">
                <CommitmentRow c={c} people={people} />
              </View>
            ))}
          </View>
        )}
      </Card>
    </View>
  );
}

/** The briefs listed as links to open them. */
function BriefLinks({ briefs, label }: { briefs: BriefListItem[]; label: string }) {
  const t = useTheme();
  return (
    <View role="list" aria-label={label}>
      {briefs.map((b) => (
        <View key={b.id} role="listitem">
          <ListRow
            leading={<Icon icon={CalendarBlankIcon} size={18} color={t.c.inkMuted} />}
            title={briefTitle(t.locale, t.m, b)}
            subtitle={`${t.m.brief.with[b.with]} · ${day(t.locale, b.meetsOn)}`}
            href={`/overview/brief/${b.id}`}
            trailing={<Icon icon={ArrowRightIcon} size={16} color={t.c.inkMuted} directional />}
          />
        </View>
      ))}
    </View>
  );
}

/**
 * Every brief for the meetings ahead, the soonest first. Briefs for meetings already held are a
 * tap away, the latest first, so they can still be read or deleted.
 */
function Briefs({
  briefs,
  failed,
  onRetry,
  data,
  commitmentsFailed,
}: {
  briefs: BriefListItem[];
  failed: boolean;
  onRetry: () => void;
  data: CommitmentsData | undefined;
  /** A brief is built from the commitments, so preparing one waits for them; this says why. */
  commitmentsFailed: boolean;
}) {
  const t = useTheme();
  const [creating, setCreating] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const upcoming = briefs.filter((b) => !b.past);
  const past = briefs.filter((b) => b.past);
  return (
    <Card deputy padding={space[4]}>
      <View style={{ gap: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <DeputyStone size={16} />
          <Text variant="headline" level={3} style={{ flex: 1 }}>
            {t.m.today.briefsTitle}
          </Text>
          <Button label={t.m.today.prepareMeeting} size="small" variant="secondary" icon={PlusIcon} onPress={() => setCreating(true)} disabled={!data} />
        </View>
        {commitmentsFailed ? (
          <Text variant="footnote" tone="muted">
            {t.m.today.prepareNeedsCommitments}
          </Text>
        ) : null}
        {failed ? (
          <ErrorState onRetry={onRetry} />
        ) : upcoming.length === 0 ? (
          <Text variant="footnote" tone="muted">
            {past.length > 0 ? t.m.today.briefsNoneAhead : t.m.today.briefsNone}
          </Text>
        ) : (
          <BriefLinks briefs={upcoming} label={t.m.today.briefsTitle} />
        )}
        {past.length > 0 ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button
              label={showPast ? t.m.today.briefsPastHide : pluralise(t.locale, t.m.today.briefsPastShow, past.length)}
              variant="quiet"
              size="small"
              aria-expanded={showPast}
              onPress={() => setShowPast((v) => !v)}
            />
          </View>
        ) : null}
        {showPast && past.length > 0 ? <BriefLinks briefs={past} label={t.m.today.briefsPastTitle} /> : null}
      </View>
      {creating && data ? <PrepareBrief data={data} onClose={() => setCreating(false)} /> : null}
    </Card>
  );
}

/** Asks who the meeting is with and when, then opens the brief. */
function PrepareBrief({ data, onClose }: { data: CommitmentsData; onClose: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const trpc = useTRPC();
  const toast = useToast();
  const { project } = useSession();
  const [withKind, setWith] = useState<MeetingWith>('client');
  const choices = data.parties.filter((p) => p.kind === withKind);
  const [partyId, setPartyId] = useState<string | null>(null);
  const [date, setDate] = useState(data.today);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const needsParty = withKind === 'client' || withKind === 'vendor';
  const chosenParty = needsParty ? (choices.find((p) => p.id === partyId) ?? (choices.length === 1 ? choices[0] : undefined)) : undefined;

  const create = useMutation({
    mutationFn: async () => {
      const meetsOn = parseDay(date);
      if (!meetsOn) {
        setError(t.m.brief.badDate);
        return null;
      }
      setError(null);
      return client.briefs.create.mutate({
        projectId: project!.id,
        with: withKind,
        partyId: chosenParty?.id ?? null,
        meetsOn,
        title: title.trim() || null,
        language: t.locale,
      });
    },
    onSuccess: async (r) => {
      if (!r) return;
      await qc.invalidateQueries(trpc.briefs.pathFilter());
      onClose();
      router.push(`/overview/brief/${r.id}`);
    },
    onError: () => toast.error(t.m.plan.errors.generic),
  });

  return (
    <Sheet
      open
      onClose={onClose}
      title={t.m.brief.createTitle}
      description={t.m.brief.createBody}
      footer={
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: space[2] }}>
          <Button label={t.m.common.cancel} variant="secondary" onPress={onClose} />
          <Button label={t.m.brief.create} loading={create.isPending} disabled={needsParty && !chosenParty} onPress={() => create.mutate()} />
        </View>
      }
    >
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {t.m.brief.whoLabel}
        </Text>
        {/* Chips wrap where four segments would run past a phone's edge. */}
        <View role="radiogroup" aria-label={t.m.brief.whoLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
          {MEETING_WITH.map((w) => (
            <Chip
              key={w}
              label={t.m.brief.with[w]}
              selected={withKind === w}
              onPress={() => {
                setWith(w);
                setPartyId(null);
              }}
            />
          ))}
        </View>
      </View>
      {needsParty ? (
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {t.m.brief.partyLabel}
          </Text>
          {choices.length === 0 ? (
            <Text variant="footnote" tone="muted">
              {t.m.brief.noParty}
            </Text>
          ) : (
            <View role="radiogroup" aria-label={t.m.brief.partyLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
              {choices.map((p) => (
                <Chip key={p.id} label={p.name} selected={chosenParty?.id === p.id} onPress={() => setPartyId(p.id)} />
              ))}
            </View>
          )}
        </View>
      ) : null}
      <TextField label={t.m.brief.dateLabel} value={date} onChangeText={setDate} help={t.m.brief.dateHelp} error={error} />
      <TextField label={t.m.brief.titleLabel} value={title} onChangeText={setTitle} maxLength={200} />
    </Sheet>
  );
}

/** The facts a prompt holds, worded with a suggested way to open the conversation. Never a score. */
function promptWords(t: ReturnType<typeof useTheme>, p: PeoplePrompt, taskName: (id: string) => string): { reason: string; opening: string } {
  const f = p.facts;
  const o = t.m.peoplePrompts.openings;
  if (f.kind === 'overloaded') {
    const w = f.weeks[0]!;
    const reason = interpolate(t.m.peoplePrompts.overloaded, {
      date: day(t.locale, w.start),
      days: formatNumber(t.locale, w.assignedDays),
      capacity: formatNumber(t.locale, w.capacityDays),
    });
    const more = f.weeks.length > 1 ? ` ${pluralise(t.locale, t.m.peoplePrompts.overloadedMore, f.weeks.length - 1)}` : '';
    return { reason: reason + more, opening: interpolate(o.overloaded, { tasks: names(t.locale, f.taskIds.slice(0, 3).map(taskName)) }) };
  }
  if (f.kind === 'quiet') {
    return {
      reason: pluralise(t.locale, t.m.peoplePrompts.quiet, f.taskIds.length, { date: day(t.locale, f.lastCheckedOn) }),
      opening: interpolate(o.quiet, { task: taskName(f.taskIds[0] ?? '') }),
    };
  }
  if (f.reason === 'lowered') {
    const words = { task: taskName(f.taskId), level: t.m.confidence[f.confidence], date: day(t.locale, f.checkedOn) };
    return {
      reason: f.previous ? interpolate(t.m.peoplePrompts.loweredFrom, { ...words, previous: t.m.confidence[f.previous] }) : interpolate(t.m.peoplePrompts.lowered, words),
      opening: o.lowered,
    };
  }
  return {
    reason: pluralise(t.locale, t.m.peoplePrompts.overdue, f.taskIds.length, { tasks: names(t.locale, f.taskIds.map(taskName)) }),
    opening: o.overdue,
  };
}

function PeoplePrompts({ prompts, data }: { prompts: PeoplePrompt[]; data: CommitmentsData }) {
  const t = useTheme();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useToast();
  const people = new Map(data.people.map((p) => [p.id, p]));
  const tasks = new Map(data.commitments.map((c) => [c.taskId, c.name]));
  const wide = t.layout === 'desktop';
  const answer = useMutation({
    mutationFn: (input: { promptId: string; answer: 'talked' | 'not_now' }) => client.people.answer.mutate(input),
    onSuccess: async () => {
      toast.success(t.m.peoplePrompts.answered);
      await qc.invalidateQueries(trpc.people.pathFilter());
    },
    onError: () => toast.error(t.m.plan.errors.generic),
  });
  return (
    <Card padding={space[4]}>
      <View role="region" aria-label={t.m.peoplePrompts.title} style={{ gap: space[3] }}>
        <View style={{ gap: space[1] }}>
          <Text variant="headline" level={3}>
            {t.m.peoplePrompts.title}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
            <Icon icon={LockSimpleIcon} size={14} color={t.c.inkMuted} />
            <Text variant="footnote" tone="muted">
              {t.m.peoplePrompts.private}
            </Text>
          </View>
        </View>
        <View role="list" style={{ flexDirection: wide ? 'row' : 'column', flexWrap: wide ? 'wrap' : 'nowrap', gap: space[3] }}>
          {prompts.map((p) => {
            const name = people.get(p.personId)?.name ?? '';
            const words = promptWords(t, p, (id) => tasks.get(id) ?? '');
            return (
              <View
                key={p.id}
                role="listitem"
                style={{ gap: space[2], padding: space[3], borderRadius: radius.m, backgroundColor: t.c.surface, flexGrow: 1, flexBasis: wide ? 360 : 'auto' }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
                  <Avatar name={name} size={32} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text variant="body" weight="600" numberOfLines={1} autoDirection>
                      {name}
                    </Text>
                    <Text variant="footnote" tone="muted">
                      {t.m.peoplePrompts.kinds[p.kind]}
                    </Text>
                  </View>
                </View>
                <Text variant="footnote" autoDirection>
                  {words.reason}
                </Text>
                <View style={{ gap: 2 }}>
                  <Text variant="caption" weight="600" tone="muted">
                    {t.m.peoplePrompts.suggestion}
                  </Text>
                  <Text variant="footnote" autoDirection>
                    {words.opening}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap', marginTop: 'auto' }}>
                  <Button label={t.m.peoplePrompts.talked} size="small" variant="secondary" disabled={answer.isPending} onPress={() => answer.mutate({ promptId: p.id, answer: 'talked' })} />
                  <Button label={t.m.peoplePrompts.notNow} size="small" variant="quiet" disabled={answer.isPending} onPress={() => answer.mutate({ promptId: p.id, answer: 'not_now' })} />
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </Card>
  );
}
