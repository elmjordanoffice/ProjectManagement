/**
 * Today, for the manager and co-manager (docs/commitments.md section 6, docs/living-plans.md 3):
 * what waits for their decision, their own commitments in one line (UX-38), the commitments at risk
 * that matter most, the contract dates coming up, the top risks and open contract issues (UX-51),
 * the project at a glance, and what was prepared for them: meeting briefs and, for the project
 * manager alone, people prompts. Opening it as the project manager records any new prompt in their
 * own transaction, so the database decides who may hold them.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { byRisk, isAtRisk, MEETING_WITH, type MeetingWith } from '@almodeer/domain';
import { interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { RisksCard } from '../overview/RisksCard';
import { usePlanList } from '../plans/data';
import { useReadingState } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, Button, Card, DeputyStone, ErrorState, Icon, ListRow, Sheet, Skeleton, Text, TextField, domProps, isWeb, useToast } from '../ui';
import { ArrowRightIcon, CalendarBlankIcon, LockSimpleIcon, PlusIcon } from '../ui/icons';
import { countOf, day, days, taskNames } from '../plan/format';
import { Chip, useTaskSheet } from '../plan/TaskSheet';
import { useCalendar, usePlan } from '../plan/data';
import { DateField, weekStartOf } from '../plan/DatePicker';
import { ComingUp } from '../living/ComingUp';
import { useDatesView, useDeliveries, useOutgoing, usePrepareOnOpen } from '../living/data';
import { briefTitle } from './briefWords';
import { CommitmentRow } from './CommitmentsScreen';
import { useCommitments, type BriefListItem, type CommitmentsData, type PeoplePrompt } from './data';
import { decisionRows, type DecisionRow } from './decisions';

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

/** Where the people prompts start on the page, so the decision row can bring them into view. */
const PEOPLE_ID = 'people-to-talk-to';

/**
 * `glance` is the project at a glance (the project card and its tiles), placed after the risks and
 * before what was prepared, so where the project stands is on the first screens (UX-12).
 */
export function TodaySections({ glance }: { glance?: ReactNode }) {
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
  const [peopleSheet, setPeopleSheet] = useState(false);
  // On a phone the prompts are far below, so they open in a sheet; elsewhere the page scrolls to them.
  const openPeople = () => {
    const target = isWeb && t.layout !== 'phone' ? document.getElementById(PEOPLE_ID) : null;
    if (!target) {
      setPeopleSheet(true);
      return;
    }
    target.scrollIntoView({ block: 'start', behavior: t.prefs.reduceMotion ? 'auto' : 'smooth' });
    target.focus({ preventScroll: true });
  };
  const decisions = (
    <Decisions
      data={data}
      promptCount={promptList.length}
      onPeople={openPeople}
      pm={pm}
      loading={commitments.isLoading || promptsLoading}
      failed={commitmentsFailed || promptsFailed}
      onRetry={() => {
        if (commitmentsFailed) void commitments.refetch();
        if (promptsFailed) void prompts.refetch();
      }}
    />
  );
  const prepared = (
    <View style={{ gap: space[3] }}>
      <SectionTitle title={t.m.today.preparedTitle} />
      <Briefs briefs={briefs.data ?? []} failed={briefs.isError && !briefs.data} onRetry={() => void briefs.refetch()} data={data} commitmentsFailed={commitmentsFailed} />
    </View>
  );
  const people = pm && data && promptList.length > 0 ? <PeoplePrompts prompts={promptList} data={data} /> : null;
  // A tablet has room for what waits on the manager and what was prepared for them side by side,
  // so both are in view on opening (UX-53); the people prompts follow, two to a row.
  const tablet = t.layout === 'tablet';
  return (
    <View style={{ gap: space[6] }}>
      {tablet ? (
        <View style={{ gap: space[3] }}>
          <View style={{ flexDirection: 'row', gap: space[4], alignItems: 'flex-start' }}>
            <View style={{ flex: 1, minWidth: 0 }}>{decisions}</View>
            <View style={{ flex: 1, minWidth: 0 }}>{prepared}</View>
          </View>
          {people}
        </View>
      ) : (
        decisions
      )}
      {data ? <YourCommitments data={data} /> : null}
      {data || commitmentsFailed ? <AtRisk data={data} /> : null}
      <ComingUp />
      <RisksCard />
      {glance}
      {tablet ? null : (
        <View style={{ gap: space[3] }}>
          {prepared}
          {people}
        </View>
      )}
      {pm && data ? (
        <Sheet open={peopleSheet} onClose={() => setPeopleSheet(false)} title={t.m.peoplePrompts.title}>
          <PeoplePrompts prompts={promptList} data={data} inSheet />
        </Sheet>
      ) : null}
    </View>
  );
}

/** A decision row; one that opens a task, such as a delivery left unanswered, does so when pressed. */
type DecisionAction = DecisionRow & { onPress?: () => void };

function Decisions({
  data,
  promptCount,
  onPeople,
  pm,
  loading,
  failed,
  onRetry,
}: {
  data: CommitmentsData | undefined;
  promptCount: number;
  /** Brings the people prompts into view. */
  onPeople: () => void;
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
  const datesToSet = dates.data?.groups.needs_a_date.length ?? 0;
  const draftDocuments = pm ? (outgoing.data ?? []).filter((d) => d.status === 'draft').length : 0;
  const unanswered = pm ? (deliveries.data?.unansweredInTime ?? 0) : 0;
  // The milestone to open: the first delivery whose review ended without an answer.
  const firstUnanswered = deliveries.data?.deliveries.find((d) => d.reviewState === 'ended');
  const contract: DecisionAction[] = [];
  if (datesToSet > 0) contract.push({ key: 'dates', count: datesToSet, label: pluralise(t.locale, t.m.today.datesToSet, datesToSet), hint: t.m.today.datesToSetHint, href: '/commitments?view=dates' });
  if (draftDocuments > 0) contract.push({ key: 'documents', count: draftDocuments, label: pluralise(t.locale, t.m.today.documentsToApprove, draftDocuments), href: '/documents?view=outgoing' });
  if (unanswered > 0) {
    contract.push({
      key: 'unanswered',
      count: unanswered,
      label: pluralise(t.locale, t.m.today.unanswered, unanswered),
      hint: t.m.today.unansweredHint,
      onPress: firstUnanswered ? () => sheet.open(firstUnanswered.task.id) : undefined,
    });
  }
  const shared = decisionRows(t.m, t.locale, { counts: reading.data?.counts, plans: plans.data, data, promptCount, pm });
  // The contract's rows go after the plan set's and before the commitments' and the people prompts.
  const at = shared.findIndex((r) => r.key === 'willMiss' || r.key === 'people');
  const rows: DecisionAction[] = at < 0 ? [...shared, ...contract] : [...shared.slice(0, at), ...contract, ...shared.slice(at)];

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
                  onPress={r.opens === 'people' ? onPeople : r.onPress}
                  trailing={r.href || r.opens || r.onPress ? <Icon icon={ArrowRightIcon} size={16} color={t.c.inkMuted} directional /> : undefined}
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
 * Managers owe work too: "Your commitments: 2 open · next Train forty client staff (18 Jul)", opening
 * My tasks, where their check-ins are. Shown only when they own something still open.
 */
function YourCommitments({ data }: { data: CommitmentsData }) {
  const t = useTheme();
  const mine = data.mine;
  if (!mine || mine.mine.length === 0) return null;
  const index = new Map(data.commitments.map((c) => [c.taskId, c]));
  const open = mine.mine.map((id) => index.get(id)).filter((c) => c !== undefined);
  const late = open.filter((c) => c.overdue).length;
  const next = mine.next ? index.get(mine.next) : undefined;
  const subtitle = [
    pluralise(t.locale, t.m.today.yourOpen, open.length),
    late > 0 ? countOf(t.locale, { of: t.m.today.yourPast, ofTwo: t.m.today.yourPastOfTwo }, late, open.length) : null,
    next ? interpolate(t.m.today.yourNext, { name: next.name, date: day(t.locale, next.due, 'short') }) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card padding={space[2]}>
      <ListRow
        title={t.m.today.yourCommitments}
        subtitle={subtitle}
        href="/tasks?view=mine"
        trailing={<Icon icon={ArrowRightIcon} size={16} color={t.c.inkMuted} directional />}
      />
    </Card>
  );
}

/**
 * The commitments at risk that matter most. Without data, the load failed: it says so. On Today it
 * leaves trying again to the decisions card above, which always offers it then, so the page has one
 * primary button rather than two for the same failure; where no such card is above it, `onRetry`
 * offers it here. The sponsor sees the same list on their Overview (UX-12): it opens the
 * commitments they can already read, and changes nothing.
 */
export function AtRisk({ data, onRetry }: { data: CommitmentsData | undefined; onRetry?: () => void }) {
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
          <ErrorState onRetry={onRetry} />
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
  const router = useRouter();
  const params = useLocalSearchParams<{ brief?: string }>();
  const [creating, setCreating] = useState(false);
  const [showPast, setShowPast] = useState(false);
  // "Prepare for a meeting" from the command palette arrives as ?brief=new: the sheet opens once the commitments it reads have loaded.
  useEffect(() => {
    if (params.brief !== 'new' || !data) return;
    setCreating(true);
    router.setParams({ brief: undefined });
  }, [params.brief, data, router]);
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
      {creating && data ? <PrepareBrief data={data} briefs={briefs} onClose={() => setCreating(false)} /> : null}
    </Card>
  );
}

/**
 * Asks who the meeting is with and when, then opens the brief. The day is chosen on a calendar that
 * starts on the next working day and marks the days that already have a brief (UX-54).
 */
function PrepareBrief({ data, briefs, onClose }: { data: CommitmentsData; briefs: BriefListItem[]; onClose: () => void }) {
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
  const plan = usePlan();
  const calendar = useCalendar(plan.data);
  // Briefs are prepared ahead: the next working day, unless another day is chosen.
  const [chosenDate, setDate] = useState<string | null>(null);
  const date = chosenDate ?? (calendar ? calendar.nextWorkday(data.today) : data.today);
  const briefDays = useMemo(() => new Set(briefs.map((b) => b.meetsOn)), [briefs]);
  const [title, setTitle] = useState('');
  const needsParty = withKind === 'client' || withKind === 'vendor';
  const chosenParty = needsParty ? (choices.find((p) => p.id === partyId) ?? (choices.length === 1 ? choices[0] : undefined)) : undefined;

  const create = useMutation({
    // The day goes with the press, so a day typed and then left by pressing the button is the one used.
    mutationFn: (meetsOn: string) =>
      client.briefs.create.mutate({
        projectId: project!.id,
        with: withKind,
        partyId: chosenParty?.id ?? null,
        meetsOn,
        title: title.trim() || null,
        language: t.locale,
      }),
    onSuccess: async (r) => {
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
        <>
          <Button label={t.m.common.cancel} variant="secondary" onPress={onClose} block={t.layout === 'phone'} />
          {/* The step the sheet is for, so the main button (UX-54). */}
          <Button label={t.m.brief.create} variant="primary" loading={create.isPending} disabled={needsParty && !chosenParty} onPress={() => create.mutate(date)} block={t.layout === 'phone'} />
        </>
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
      <DateField
        label={t.m.brief.dateLabel}
        value={date}
        onChange={(iso) => iso && setDate(iso)}
        help={t.touch ? undefined : t.m.brief.dateHelp}
        days={{
          today: data.today,
          weekStart: plan.data ? weekStartOf(plan.data.calendar.workingWeekdays) : 0,
          workday: calendar ? (iso) => calendar.isWorkday(iso) : undefined,
          marked: { days: briefDays, label: t.m.handheld.hasBrief },
        }}
      />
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
      days: days(t.locale, t.m, w.assignedDays),
      capacity: days(t.locale, t.m, w.capacityDays),
    });
    const more = f.weeks.length > 1 ? ` ${pluralise(t.locale, t.m.peoplePrompts.overloadedMore, f.weeks.length - 1)}` : '';
    const asked = f.taskIds.slice(0, 3).map(taskName);
    // The question offers a choice, so the names are joined with "or" ("أم" in Arabic) before the question mark.
    return { reason: reason + more, opening: pluralise(t.locale, o.overloaded, asked.length, { tasks: taskNames(t.locale, asked, 'or') }) };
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
    reason: pluralise(t.locale, t.m.peoplePrompts.overdue, f.taskIds.length, { tasks: taskNames(t.locale, f.taskIds.map(taskName)) }),
    opening: o.overdue,
  };
}

/** In a sheet, which carries the title, the prompts follow the privacy line directly. */
function PeoplePrompts({ prompts, data, inSheet }: { prompts: PeoplePrompt[]; data: CommitmentsData; inSheet?: boolean }) {
  const t = useTheme();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useToast();
  const people = new Map(data.people.map((p) => [p.id, p]));
  const tasks = new Map(data.commitments.map((c) => [c.taskId, c.name]));
  // Side by side where there is room: two to a row on a tablet (UX-53), as many as fit on a desktop.
  const wide = t.layout !== 'phone' && !inSheet;
  const answer = useMutation({
    mutationFn: (input: { promptId: string; answer: 'talked' | 'not_now' }) => client.people.answer.mutate(input),
    onSuccess: async () => {
      toast.success(t.m.peoplePrompts.answered);
      await qc.invalidateQueries(trpc.people.pathFilter());
    },
    onError: () => toast.error(t.m.plan.errors.generic),
  });
  const privacy = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
      <Icon icon={LockSimpleIcon} size={14} color={t.c.inkMuted} />
      <Text variant="footnote" tone="muted">
        {t.m.peoplePrompts.private}
      </Text>
    </View>
  );
  const list = (
    <View role="list" aria-label={t.m.peoplePrompts.title} style={{ flexDirection: wide ? 'row' : 'column', flexWrap: wide ? 'wrap' : 'nowrap', gap: space[3] }}>
      {prompts.map((p) => {
        const name = people.get(p.personId)?.name ?? '';
        const words = promptWords(t, p, (id) => tasks.get(id) ?? '');
        return (
          <View
            key={p.id}
            role="listitem"
            style={{ gap: space[2], padding: space[3], borderRadius: radius.m, backgroundColor: t.c.surface, flexGrow: 1, flexBasis: wide ? (t.layout === 'tablet' ? 280 : 360) : 'auto' }}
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
  );
  if (inSheet) {
    return (
      <View style={{ gap: space[3] }}>
        {privacy}
        {list}
      </View>
    );
  }
  return (
    <Card padding={space[4]}>
      <View role="region" aria-label={t.m.peoplePrompts.title} nativeID={PEOPLE_ID} {...domProps({ tabIndex: -1 })} style={{ gap: space[3] }}>
        <View style={{ gap: space[1] }}>
          <Text variant="headline" level={3}>
            {t.m.peoplePrompts.title}
          </Text>
          {privacy}
        </View>
        {list}
      </View>
    </Card>
  );
}
