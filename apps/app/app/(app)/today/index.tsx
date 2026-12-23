import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { partyColor, projectIdentity, radius, space } from '@almodeer/tokens';
import { finishedText, formatDate, formatNumber, formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import { byRisk, isLateOrAtRisk, monthMarks, STAGES, positionIn, timeline } from '@almodeer/domain';
import { useTRPC } from '../../../src/lib/trpc';
import { usePlanList, useReadiness } from '../../../src/plans/data';
import { readyToMove } from '../../../src/plans/readinessNext';
import { useDocuments, usePeople, useProject, useReadableContract, useReadingState } from '../../../src/screens/hooks';
import { useSession } from '../../../src/state/session';
import { useTheme } from '../../../src/theme/ThemeProvider';
import {
  AvatarStack,
  Bento,
  BentoItem,
  Button,
  Card,
  Dot,
  EmptyState,
  ErrorState,
  Eyebrow,
  Icon,
  PageHeader,
  PageSkeleton,
  Reveal,
  SegmentRing,
  Skeleton,
  Tag,
  Text,
  Tile,
  isWeb,
} from '../../../src/ui';
import { ArrowUpRightIcon, BuildingsIcon, CaretDownIcon, CaretUpIcon, FileTextIcon, LockSimpleIcon } from '../../../src/ui/icons';
import { ActionStack, TodayRing, type ActionCard } from '../../../src/visuals';
import { TodayOfferCard } from '../../../src/knowledge/Offers';
import { RehearsalOfferCard } from '../../../src/rehearsal/Offer';
import { useRehearsalOffer } from '../../../src/rehearsal/data';
import { DecisionCards, ManagerMore, PEOPLE_ID, PeoplePromptsSheet, useDecisionRows, usePeoplePrompts } from '../../../src/commitments/Today';
import { GuestSections, useGuestHome } from '../../../src/commitments/GuestHome';
import { useCommitments } from '../../../src/commitments/data';
import { reasonText, troubleFlag } from '../../../src/commitments/estimate';
import { useDatesView, useDeliveries, useOutgoing, usePrepareOnOpen } from '../../../src/living/data';
import { livingNext } from '../../../src/living/rules';
import { WaitingForAnswer } from '../../../src/living/WaitingForAnswer';
import { cardFinish, todaySentence, type TodayTarget } from '../../../src/overview/answers';
import { contractOpened } from '../../../src/overview/contractOpened';
import { nextStep, setupStep, type NextStep, type StepSource } from '../../../src/overview/nextStep';
import { StatusStrip } from '../../../src/overview/StatusStrip';
import { TodayListSheet } from '../../../src/overview/TodayList';
import { NextCard, PeopleCard, TrackCard, WorkCard } from '../../../src/overview/TodayVisuals';
import { usePlan } from '../../../src/plan/data';
import { useShowMore, useTodayItems, useTodayRing } from '../../../src/overview/useToday';
import { useNav } from '../../../src/shell/nav';
import { PAGE_HREF, PLAN_ROLES } from '../../../src/shell/navOrder';
import { useFinish } from '../../../src/plan/finish';
import { KeyDateColumn } from '../../../src/plan/KeyDate';
import { MoveUnfinishedPrompt } from '../../../src/plan/MoveUnfinished';
import { useTaskSheet } from '../../../src/plan/TaskSheet';
import { usePrepareRegisters } from '../../../src/registers/data';
import { SinceList } from '../../../src/since/SinceList';
import { SponsorSeesLine, WarningCard } from '../../../src/status/Warning';
import { ChooseCard } from '../../../src/approach/ChooseCard';
import { useCreateAccess } from '../../../src/newProject/data';
import { ORG_PAGE_HREF } from '../../../src/organisation/pages';
import { useShell } from '../../../src/shell/ShellContext';
import { SprintToday } from '../../../src/rituals/SprintToday';
import { momentButton } from '../../../src/rituals/todayItems';
import { NotHeardTodayCard, PrivateReviewCards, PrivateReviewsLink, WordRequestCards } from '../../../src/foresight/TodayCards';
import { ArchivedDue, BenefitsDueCard } from '../../../src/benefits/DueCards';
import { ManagerToday } from '../../../src/today/manager/ManagerToday';
import { MineToday } from '../../../src/today/mine/MineToday';
import { PartyToday } from '../../../src/today/party/PartyToday';

/** The Today ring's size where it leads the screen. */
const HERO_RING = 136;

/** Morning from 4 until noon, afternoon until 5, evening otherwise, so a late night is still evening. */
function greetingFor(hour: number, m: ReturnType<typeof useTheme>['m']): string {
  if (hour >= 4 && hour < 12) return m.overview.greetingMorning;
  if (hour < 17) return m.overview.greetingAfternoon;
  return m.overview.greetingEvening;
}

/** A tile's heading row: a short label and, for tiles that open somewhere, an arrow. */
function TileHead({ label, opens }: { label: string; opens?: boolean }) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: space[4],
      }}
    >
      <Eyebrow>{label}</Eyebrow>
      {opens ? <Icon icon={ArrowUpRightIcon} size={16} color={t.c.inkMuted} directional /> : null}
    </View>
  );
}

/** The project's planned span with a mark for each month and one for today. Decorative: the words above it say the same. */
function Track({ startsOn, finishesOn, today, months }: { startsOn: string; finishesOn: string; today: string; months: string[] }) {
  const t = useTheme();
  const at = positionIn(startsOn, finishesOn, today);
  const started = today >= startsOn;
  return (
    <View aria-hidden style={{ gap: space[2] }}>
      <View
        style={{
          height: 10,
          borderRadius: radius.pill,
          backgroundColor: t.c.fill,
          overflow: 'visible',
          justifyContent: 'center',
        }}
      >
        {started ? (
          <View
            style={{
              position: 'absolute',
              start: 0,
              width: `${at * 100}%`,
              top: 0,
              bottom: 0,
              borderRadius: radius.pill,
              backgroundColor: t.c.ink,
            }}
          />
        ) : null}
        <View
          style={{
            position: 'absolute',
            start: `${at * 100}%`,
            width: 18,
            height: 18,
            marginStart: -9,
            borderRadius: 9,
            backgroundColor: t.c.card,
            borderWidth: 4,
            borderColor: t.c.selectionFill,
            boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
          }}
        />
      </View>
      <View style={{ height: 16 }}>
        {monthMarks(startsOn, finishesOn, months).map((m) => (
          <View key={m.month} style={{ position: 'absolute', start: `${m.at * 100}%` }}>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {formatDate(t.locale, m.month, 'month')}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** A source that did not load, and has nothing kept from before. */
const unread = (q: { isError: boolean; data: unknown }): boolean => q.isError && !q.data;

/** What the contract's next step is read from: the dates to set, the drafts waiting, the accepted milestones still open. */
function useContractWork() {
  const { projectRole } = useSession();
  const dates = useDatesView();
  const outgoing = useOutgoing('outgoing', projectRole === 'manager' || projectRole === 'co_manager');
  const deliveries = useDeliveries();
  return {
    datesToSet: dates.data?.groups.needs_a_date.length ?? 0,
    isProjectManager: projectRole === 'manager',
    drafts: (outgoing.data ?? []).filter((d) => d.status === 'draft'),
    acceptedStillOpen: deliveries.data?.acceptedStillOpen ?? [],
    loading: dates.isLoading || outgoing.isLoading || deliveries.isLoading,
    failed: unread(dates) || unread(outgoing) || unread(deliveries),
    retry: () => {
      for (const q of [dates, outgoing, deliveries]) if (unread(q)) void q.refetch();
    },
  };
}

/** The contract's next step, worded for the Next step card: why it matters, and the button that does it. */
function livingStep(t: ReturnType<typeof useTheme>, work: ReturnType<typeof useContractWork>): Pick<NextStep, 'why' | 'action'> | null {
  const m = t.m.overview;
  const step = livingNext(work);
  if (!step) return null;
  switch (step.kind) {
    case 'setDates':
      return { why: pluralise(t.locale, m.setDatesWhy, step.count), action: { label: m.setDates, target: { href: '/plan/contract?view=dates' } } };
    case 'approve': {
      // Named as the document itself is titled, "Payment request 1", so it is clear which one waits.
      const title = interpolate(t.m.outgoingDoc.paymentRequest, { number: formatNumber(t.locale, step.sequence) });
      return { why: interpolate(m.approveDocumentWhy, { title }), action: { label: interpolate(m.approveDocument, { title }), target: { href: `/plan/documents/outgoing/${step.id}` } } };
    }
    case 'markAccepted':
      return { why: interpolate(m.markAcceptedWhy, { task: step.name }), action: { label: interpolate(m.markAccepted, { task: step.name }), target: { task: step.taskId } } };
  }
}

/**
 * Today (docs/redesign.md section 3): what should the person do today? Its sentence and the Today
 * ring count the things that need them, then the Next step and the stack of cards, each with one
 * button: for the manager and co-manager what waits for their decision, for a team member their own
 * commitments at risk, for the sponsor the commitments most at risk, and for a client or vendor what
 * their side owes. Under them, for those who read the plan, the work bar, the milestone track, the
 * people who need them and the next thing coming. The rest of each role's Overview, the project at a
 * glance among it, sits under "Show more", which stays as the person left it.
 */
/**
 * Today on an archived project (docs/knowledge-and-archive.md section 3.1): nothing here needs the
 * person, and nothing is prepared, since the project is read-only.
 */
export default function Today() {
  const session = useSession();
  if (session.project?.archivedOn) return <ArchivedToday on={session.project.archivedOn} />;
  if (session.project && (session.projectRole === 'manager' || session.projectRole === 'co_manager')) return <ManagerToday projectId={session.project.id} />;
  if (session.project && session.projectRole === 'team') return <MineToday projectId={session.project.id} />;
  if (session.project && (session.projectRole === 'client_rep' || session.projectRole === 'vendor_rep')) return <PartyToday projectId={session.project.id} />;
  return <ActiveToday />;
}

function ArchivedToday({ on }: { on: string }) {
  const t = useTheme();
  const router = useRouter();
  const session = useSession();
  return (
    <View style={{ gap: space[3] }}>
      <PageHeader title={t.m.nav.spaces.today} />
      {/* Benefits are measured after a project closes: the values due to the person are the one thing it may ask (docs/closure-and-portfolio.md section 5.8). */}
      <ArchivedDue projectId={session.project!.id} on={on} none={interpolate(t.m.archive.archiving.today, { date: formatDate(t.locale, on, 'long') })} />
      {/* A quiet way on to what the project kept, not an action: nothing here writes. */}
      <Button label={t.m.archive.archiving.readArchive} icon={ArrowUpRightIcon} iconEnd iconDirectional variant="quiet" onPress={() => router.push('/plan/documents')} />
      {/* Their own private reviews stay theirs to read and delete on an archived project (docs/foresight.md section 9.5). */}
      <PrivateReviewsLink />
    </View>
  );
}

function ActiveToday() {
  const t = useTheme();
  // Opening Today keeps the registers current, for the managers (docs/spaces-and-registers.md section 8).
  usePrepareRegisters();
  const router = useRouter();
  const trpc = useTRPC();
  const sheet = useTaskSheet();
  const session = useSession();
  const project = useProject();
  const documents = useDocuments();
  const people = usePeople();
  const contract = useReadableContract();
  const reading = useReadingState();
  const plans = usePlanList();
  const contractWork = useContractWork();
  const readiness = useReadiness();
  const commitments = useCommitments();
  const plan = usePlan();
  // Whether Today offers to rehearse how the project could fail, which the sentence counts among the things to set up.
  const rehearsalOffer = useRehearsalOffer();
  const role = session.projectRole;
  const managing = role === 'manager' || role === 'co_manager';
  const briefs = useQuery(trpc.briefs.list.queryOptions({ projectId: session.project?.id ?? '' }, { enabled: !!session.project && managing }));
  const guestHome = useGuestHome(role === 'client_rep' || role === 'vendor_rep');
  const dates = useDatesView();
  // Opening Today as a manager prepares the contract's work (a payment request for an accepted delivery), whether or not "Show more" is open.
  usePrepareOnOpen();
  const prompts = usePeoplePrompts();
  const { finish, loading: finishLoading } = useFinish(PLAN_ROLES.includes(role as (typeof PLAN_ROLES)[number]) ? session.project?.id : undefined);
  const decisions = useDecisionRows(prompts);
  const nav = useNav();
  const shell = useShell();
  const createAccess = useCreateAccess();
  const [more, setMore] = useShowMore();
  const [peopleSheet, setPeopleSheet] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  // A part of Today to bring into view once it is there: the people prompts under "Show more", or the deliveries waiting for an answer.
  const [seeking, setSeeking] = useState<string | null>(null);
  const pending = session.me.pending;
  const now = new Date();
  const firstName = session.me.user.name.split(/\s+/)[0] ?? session.me.user.name;
  const greeting = interpolate(greetingFor(now.getHours(), t.m), {
    name: firstName,
  });
  const phone = t.layout === 'phone';

  // What the Today ring counts, by role (docs/spaces-and-registers.md section 4), the same list the Today badge counts;
  // null while it loads, or for a role with nothing counted. A source that failed says so in its own card below,
  // and the sentence is left out rather than count wrongly.
  const { items, counted, today: itemsToday } = useTodayItems(decisions);
  const ring = useTodayRing(items?.map((i) => i.key) ?? null, itemsToday || (project.data?.today ?? ''));

  // The people prompts' card brings them into view: in a sheet on a phone, and under "Show more" elsewhere.
  const openPeople = () => {
    if (phone || !isWeb) {
      setPeopleSheet(true);
      return;
    }
    setMore(true);
    setSeeking(PEOPLE_ID);
  };
  // A row of people to talk to on All my projects opens this Today with its prompts (docs/one-today.md section 4.3).
  const { people: askedPeople } = useLocalSearchParams<{ people?: string }>();
  const peopleOpened = useRef(false);
  useEffect(() => {
    if (askedPeople !== 'open' || peopleOpened.current || role !== 'manager') return;
    peopleOpened.current = true;
    openPeople();
  });
  useEffect(() => {
    if (!seeking || !isWeb || (seeking === PEOPLE_ID && !more)) return;
    const target = document.getElementById(seeking);
    if (!target) return;
    setSeeking(null);
    target.scrollIntoView({ block: 'start', behavior: t.prefs.reduceMotion ? 'auto' : 'smooth' });
    target.focus({ preventScroll: true });
  });
  // A row of the Today ring's list opens what its card opens.
  const openItem = (target: TodayTarget) => {
    if ('task' in target) sheet.open(target.task);
    else if ('href' in target) router.push(target.href as Href);
    else setSeeking(target.seek);
  };

  // The sponsor's Today is their own home (docs/reports-and-sponsor.md section 3).
  if (role === 'sponsor') return <Redirect href={PAGE_HREF.sponsorHome as Href} />;
  if (!session.projectsLoading && !session.project) {
    // An owner or admin with no project lands on Organisation → Projects, with "New project" as its main action (UX-42).
    if (session.orgRole === 'owner' || session.orgRole === 'admin') return <Redirect href={ORG_PAGE_HREF.projects as Href} />;
    const creates = createAccess.data?.canCreate === true;
    return (
      <>
        <PageHeader eyebrow={formatDate(t.locale, now, 'full', 'local')} title={phone ? t.m.nav.spaces.today : t.m.overview.title} />
        <EmptyState
          icon={BuildingsIcon}
          title={t.m.overview.noProjectsTitle}
          body={creates ? t.m.projects.newProject.noProjectsBody : t.m.overview.noProjectsBody}
          action={creates ? { label: t.m.projects.newProject.title, onPress: shell.openNewProject } : undefined}
        />
      </>
    );
  }
  if (project.isPending) return <PageSkeleton rows={3} />;
  if (!project.data) return <ErrorState onRetry={() => void project.refetch()} detail={project.error?.message} />;

  const p = project.data;
  const guest = p.myRole === 'client_rep' || p.myRole === 'vendor_rep';
  // The manager and co-manager run the project from here: decisions, commitments at risk and what was prepared.
  const manages = p.myRole === 'manager' || p.myRole === 'co_manager';
  // The project's own people, and organisation owners and administrators, read its status at the top;
  // a guest or an observer is told their role instead.
  const strip = p.myRole === null || PLAN_ROLES.includes(p.myRole);
  const roleLine = p.myRole
    ? interpolate(t.m.overview.yourRole, { role: t.m.projectRoles[p.myRole] })
    : interpolate(t.m.overview.yourOrgRole, { role: t.m.orgRoles[session.orgRole] });

  const ready = readiness.data?.visible ? readyToMove(readiness.data.lists, p.phase) : null;
  const draftsPlans = p.phase === 'initiating' || p.phase === 'planning';
  const failedSources = new Set<StepSource>(
    (
      [
        ['commitments', strip && unread(commitments)],
        ['briefs', manages && unread(briefs)],
        ['stage', p.myRole === 'manager' && unread(readiness)],
        ['setup', manages && p.phase !== 'closing' && (unread(reading) || unread(documents) || (draftsPlans && unread(plans)))],
        ['living', manages && contractWork.failed],
        ['guest', guest && unread(guestHome.query)],
        ['contract', unread(documents)],
      ] as const
    ).flatMap(([source, failed]) => (failed ? [source] : [])),
  );
  const step = nextStep(t.m, t.locale, {
    role: p.myRole,
    today: p.today,
    commitments: commitments.data,
    briefs: briefs.data,
    // Only the project manager moves the project on, so only they are sent to do it.
    stageReady: ready && readiness.data?.visible && readiness.data.canMove ? { stage: p.phase, next: ready } : null,
    setup: setupStep(t.m, t.locale, { stage: p.phase, reading: reading.data, docs: documents.data ?? [], plans: plans.data }),
    living: manages ? livingStep(t, contractWork) : null,
    guestWhy: guestHome.why,
    contract: contract ? { id: contract.id, opened: contractOpened(session.me.user.id, contract.id) } : null,
    failed: failedSources,
  });
  // Until what the step is ranked from has loaded, the card waits rather than show a step that changes a moment later.
  const stepLoading =
    (strip && p.myRole !== null && commitments.isLoading) ||
    (manages && (reading.isLoading || plans.isLoading || briefs.isLoading || readiness.isLoading || contractWork.loading)) ||
    (guest && guestHome.query.isLoading);
  const action = step.action;
  // The step's "Try again" reads again whatever Today could not read, so the cards after it offer no second one.
  const retryAbove = step.rule === 'failed' && !stepLoading;
  const readAgain = () => {
    for (const q of [commitments, briefs, readiness, reading, documents, plans, guestHome.query]) if (unread(q)) void q.refetch();
    contractWork.retry();
    decisions.retry();
  };
  const go = action ? () => ('retry' in action.target ? readAgain() : 'task' in action.target ? sheet.open(action.target.task) : router.push(action.target.href)) : null;

  // The project's date, so the countdown and the plan agree on what today is.
  const today = p.today;
  const eyebrow = `${t.m.overview.title} · ${formatDate(t.locale, today, 'full')}`;
  // The days run to the contract date the plan's key date carries; a finished project has none left to count.
  const contractOn = finish?.contract?.date ?? p.finishesOn;
  const span = timeline(p.startsOn, contractOn, today);
  const ends = cardFinish(finish, p.keyDate, contractOn, today);
  const stageIndex = STAGES.indexOf(p.phase as (typeof STAGES)[number]);
  const crowd = (people.data?.parties ?? []).flatMap((party) =>
    party.people.map((person) => ({
      name: person.name,
      color: partyColor[party.kind],
    })),
  );
  const docs = documents.data ?? [];
  const readable = docs.filter((d) => d.access === 'content');
  const passages = readable.reduce((n, d) => n + d.passageCount, 0);

  const bigNumber = (value: number) => (
    <Text variant="display" tabular style={{ fontSize: phone ? 48 : 64, lineHeight: phone ? 52 : 68 }}>
      {formatNumber(t.locale, value)}
    </Text>
  );

  // Where the project stands: its dates, stage, team and documents. The manager reads it before what was prepared for them.
  const glance = (
    <Bento minColumn={phone ? 150 : 250}>
      <BentoItem span={2}>
        <Reveal order={3} style={{ flex: 1 }}>
          <Card padding={phone ? space[5] : space[6]} style={{ flex: 1 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space[2],
                flexWrap: 'wrap',
                marginBottom: space[3],
              }}
            >
              <Dot color={projectIdentity(session.project!.identity)} size={10} />
              <Tag label={p.code} lang="en" />
              <Tag label={t.m.projects.approaches[p.approachChoice.choice]} outline />
            </View>
            <Text variant="title1" level={2} display autoDirection>
              {p.name}
            </Text>
            {p.clientName ? (
              <Text variant="body" tone="muted" autoDirection style={{ marginTop: space[1] }}>
                {`${t.m.overview.client}: ${p.clientName}`}
              </Text>
            ) : null}
            {manages ? (
              <View style={{ marginTop: space[2] }}>
                <SponsorSeesLine />
              </View>
            ) : null}
            <View
              style={{
                height: 1,
                backgroundColor: t.c.cardEdge,
                marginVertical: space[5],
              }}
            />
            {span.state === 'unset' ? (
              <Text variant="body" tone="muted">
                {t.m.overview.noDates}
              </Text>
            ) : (
              <View style={{ gap: space[4] }}>
                {finishLoading ? (
                  <Skeleton width="60%" height={phone ? 52 : 68} />
                ) : ends.says === 'finished' ? (
                  <Text variant="headline" weight="500" testID="overview-finished">
                    {finishedText(t.locale, ends.on, ends.days)}
                  </Text>
                ) : ends.says === 'nothing' ? null : (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-end',
                      gap: space[3],
                      flexWrap: 'wrap',
                    }}
                  >
                    {bigNumber(span.days)}
                    <View style={{ paddingBottom: phone ? 6 : 10, flexShrink: 1 }}>
                      <Text variant="headline" weight="500">
                        {span.state === 'before'
                          ? pluralise(t.locale, t.m.overview.daysToStart, span.days)
                          : span.state === 'during'
                            ? pluralise(t.locale, t.m.overview.daysLeft, span.days)
                            : pluralise(t.locale, t.m.overview.daysOver, span.days)}
                      </Text>
                      {span.state === 'during' ? (
                        <Text variant="footnote" tone="muted">
                          {interpolate(t.m.overview.timeUsed, {
                            percent: formatPercent(t.locale, span.fraction),
                          })}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                )}
                {phone || finishLoading || ends.says !== 'days' ? null : <Track startsOn={p.startsOn!} finishesOn={contractOn!} today={today} months={span.months} />}
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: space[4],
                  }}
                >
                  <View style={{ gap: 2 }}>
                    <Text variant={phone ? 'footnote' : 'caption'} tone="muted">
                      {t.m.overview.starts}
                    </Text>
                    <Text variant="footnote" weight="600" tabular>
                      {formatDate(t.locale, p.startsOn!, 'long')}
                    </Text>
                  </View>
                  <KeyDateColumn finish={finish} finishesOn={contractOn!} />
                </View>
              </View>
            )}
          </Card>
        </Reveal>
      </BentoItem>

      <BentoItem span={phone ? 2 : 1}>
        <Reveal order={4} style={{ flex: 1 }}>
          <Tile href="/report/stages" padding={phone ? space[5] : space[6]} style={{ flex: 1 }}>
            <TileHead label={t.m.overview.stage} opens />
            <View style={{ alignItems: 'flex-start', gap: space[4], flex: 1 }}>
              <View
                style={{
                  width: 104,
                  height: 104,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View style={{ position: 'absolute' }}>
                  <SegmentRing total={STAGES.length} current={stageIndex} size={104} stroke={9} />
                </View>
                {/* "Stage" over "1 of 4": a bare "1/4" reads as the fraction a quarter, in Arabic above all (UX-68). */}
                <View style={{ alignItems: 'center' }}>
                  <Text variant={phone ? 'footnote' : 'caption'} tone="muted">
                    {t.m.overview.ringStage}
                  </Text>
                  <Text variant="headline" weight="700" tabular>
                    {interpolate(t.m.overview.ringOf, { index: formatNumber(t.locale, stageIndex + 1), total: formatNumber(t.locale, STAGES.length) })}
                  </Text>
                </View>
              </View>
              <View style={{ gap: space[1] }}>
                <Text variant="title2" display>
                  {t.m.stages[p.phase]}
                </Text>
                <Text variant="footnote" tone="muted">
                  {t.m.stageSummaries[p.phase]}
                </Text>
                {ready ? (
                  <Text variant="footnote" weight="600" testID="stage-ready">
                    {interpolate(t.m.overview.stageReadyTile, { stage: t.m.stages[ready] })}
                  </Text>
                ) : null}
              </View>
            </View>
          </Tile>
        </Reveal>
      </BentoItem>

      {/* The team and documents tiles grow to fill their row, so no column is left empty whichever tiles show. */}
      <BentoItem span={1} style={{ flexGrow: 1 }}>
        <Reveal order={5} style={{ flex: 1 }}>
          <Tile href="/plan/team" padding={phone ? space[4] : space[6]} style={{ flex: 1 }}>
            <TileHead label={t.m.nav.team} opens />
            <View style={{ gap: space[4] }}>
              <AvatarStack people={crowd} size={phone ? 30 : 36} max={phone ? 3 : 5} />
              <View style={{ gap: 2 }}>
                <Text variant="title2" display>
                  {pluralise(t.locale, t.m.team.count, crowd.length)}
                </Text>
                <Text variant="footnote" tone="muted">
                  {pluralise(t.locale, t.m.team.parties, people.data?.parties.length ?? 0)}
                </Text>
              </View>
              {phone ? null : (
                <View style={{ gap: space[1] }}>
                  {(people.data?.parties ?? []).map((party) => (
                    <View
                      key={party.id}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space[2],
                      }}
                    >
                      <Dot color={partyColor[party.kind]} />
                      <Text variant="footnote" numberOfLines={1} style={{ flex: 1 }} autoDirection>
                        {party.name}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </Tile>
        </Reveal>
      </BentoItem>

      {/* Documents shows only when it is in the person's navigation, so it never opens a page of locked cards. */}
      {nav.pages.some((n) => n.key === 'documents') ? (
        <BentoItem span={1} style={{ flexGrow: 1 }}>
          <Reveal order={6} style={{ flex: 1 }}>
            <Tile href="/plan/documents" padding={phone ? space[4] : space[6]} style={{ flex: 1 }}>
              <TileHead label={t.m.nav.documents} opens />
              <View style={{ gap: space[4] }}>
                <View style={{ flexDirection: 'row' }}>
                  {docs.slice(0, 3).map((d, i) => (
                    <View
                      key={d.id}
                      style={{
                        width: 34,
                        height: 42,
                        marginStart: i === 0 ? 0 : -10,
                        borderRadius: 6,
                        backgroundColor: t.c.card,
                        borderWidth: 1,
                        borderColor: t.c.controlLine,
                        alignItems: 'center',
                        justifyContent: 'center',
                        transform: [{ rotate: `${(i - 1) * 6}deg` }],
                      }}
                    >
                      <Icon icon={d.access === 'content' ? FileTextIcon : LockSimpleIcon} size={16} color={t.c.inkMuted} />
                    </View>
                  ))}
                </View>
                <View style={{ gap: 2 }}>
                  <Text variant="title2" display>
                    {pluralise(t.locale, t.m.documents.documents, docs.length)}
                  </Text>
                  <Text variant="footnote" tone="muted">
                    {readable.length > 0
                      ? pluralise(t.locale, t.m.documents.passages, passages)
                      : docs.length > 0
                        ? t.m.documents.notShared
                        : t.m.documents.emptyTitle}
                  </Text>
                </View>
              </View>
            </Tile>
          </Reveal>
        </BentoItem>
      ) : null}
    </Bento>
  );

  // A team member's own commitments at risk, beyond the one the Next step already names, each a card that opens it.
  const stepTask = action && 'task' in action.target ? action.target.task : null;
  const me = commitments.data?.myPersonId;
  const ownAtRisk =
    p.myRole === 'team' && commitments.data
      ? commitments.data.commitments
          .filter((c) => isLateOrAtRisk(c) && c.taskId !== stepTask && c.owners.some((o) => o.personId === me))
          .sort(byRisk)
      : [];
  const nameOf = new Map((commitments.data?.people ?? []).map((x) => [x.id, x.name]));
  const ownCards: ActionCard[] = ownAtRisk.map((c) => ({
    key: c.taskId,
    title: c.name,
    userTitle: true,
    detail: reasonText(t.locale, c, (id) => nameOf.get(id) ?? '', me ?? null) ?? undefined,
    flag: troubleFlag(t.locale, c, true),
    action: { label: t.m.overview.openTask, onPress: () => sheet.open(c.taskId) },
    onOpen: () => sheet.open(c.taskId),
    opens: 'button',
  }));

  // A Scrum moment's card counts in the Today ring (docs/delivery-and-agile.md section 11.2), so when nothing else needs
  // the person the Next step names the first moment open, and opens it, rather than say that nothing does.
  const moment = step.rule === 'nothing' ? (items ?? []).find((i) => i.key.startsWith('sprint:')) : undefined;
  const momentTarget = moment?.target ?? null;
  // When the sentence already says nothing needs the person, the Next step does not say it again.
  const showNext = !(step.rule === 'nothing' && !moment && ring !== null && ring.open === 0);
  const stepHasButton = showNext && !stepLoading && (moment ? !!momentTarget : !!action);
  // With nothing open, the sentence counts what the cards below offer to set up: a setup step, the contract to read, the rehearsal offer.
  const setsUp = step.rule === 'setup' || step.rule === 'contract';
  const setUp = (stepHasButton && !moment && setsUp ? 1 : 0) + (manages && rehearsalOffer.data?.offered ? 1 : 0);
  const nextCard: ActionCard = moment
    ? {
        key: 'next',
        title: moment.label,
        testID: 'next-step',
        action: momentTarget ? { label: momentButton(t.m, moment.key), onPress: () => openItem(momentTarget) } : undefined,
      }
    : {
        key: 'next',
        title: step.why,
        testID: 'next-step',
        action: action && go ? { label: action.label, onPress: go } : undefined,
      };

  const next = showNext ? (
    <View style={{ gap: space[3] }}>
      {/* As tall as the heading of what follows it, so the two columns start level on a wide screen. */}
      <View style={{ minHeight: 36, justifyContent: 'center' }}>
        <Text variant="title2" level={2}>
          {t.m.overview.nextStep}
        </Text>
      </View>
      {stepLoading ? (
        <Card padding={space[4]}>
          <View aria-busy style={{ gap: space[2], paddingVertical: space[2] }}>
            <Skeleton width="70%" />
            <Skeleton width="45%" />
          </View>
        </Card>
      ) : (
        <ActionStack cards={[nextCard]} label={t.m.overview.nextStep} />
      )}
    </View>
  ) : null;
  // What follows the Next step, by role: what waits for the managers' decision, or a team member's own commitments at risk.
  const second = manages ? (
    <DecisionCards decisions={decisions} onPeople={openPeople} primary={!stepHasButton} retryAbove={retryAbove} />
  ) : ownCards.length > 0 ? (
    <View style={{ gap: space[3] }}>
      <View style={{ minHeight: 36, justifyContent: 'center' }}>
        <Text variant="title2" level={2}>
          {t.m.todayScreen.yourAtRisk}
        </Text>
      </View>
      <ActionStack cards={ownCards} label={t.m.todayScreen.yourAtRisk} primary={!stepHasButton} />
    </View>
  ) : null;
  // A wide screen shows the Next step and what follows it side by side (docs/design-system.md 8.1).
  const beside = !phone && !!next && !!second;
  // Where the project stands, as the header carries it; on a phone it follows the cards, so they are on the first screen.
  const status = strip ? (
    <StatusStrip projectId={p.id} finishesOn={p.finishesOn} stage={p.phase} />
  ) : (
    <Text variant={phone ? 'body' : 'headline'} weight="400" tone="muted">
      {roleLine}
    </Text>
  );

  // Those who read the plan see the work bar and the milestone track; the managers and team members the people who need them; the managers what is coming.
  const readsPlan = p.myRole !== null && PLAN_ROLES.includes(p.myRole);
  const wide = t.layout === 'desktop';
  const visuals = readsPlan ? (
    <View style={{ gap: space[4] }}>
      {wide ? (
        <View style={{ flexDirection: 'row', gap: space[4], alignItems: 'stretch' }}>
          <WorkCard grow />
          {manages || p.myRole === 'team' ? <PeopleCard prompts={prompts.list} grow /> : null}
        </View>
      ) : (
        <WorkCard />
      )}
      <TrackCard />
      {!wide && (manages || p.myRole === 'team') ? <PeopleCard prompts={prompts.list} /> : null}
      {manages ? <NextCard dates={dates.data} briefs={briefs.data} /> : null}
    </View>
  ) : null;

  // What changed since the person last looked, beside "Coming up" for the managers, so the two read as one list
  // (docs/reports-and-sponsor.md section 13). The sponsor's list is on their own home, which takes the place of Today.
  const since = <SinceList projectId={p.id} />;
  // The rest of each role's Overview, under "Show more"; observers and people with no project role have the project at a glance alone, so it shows at once.
  const rest = manages ? (
    <ManagerMore glance={glance} prompts={prompts} since={since} retryAbove={retryAbove} />
  ) : p.myRole !== null && p.myRole !== 'observer' ? (
    <View style={{ gap: space[6] }}>
      {since}
      {glance}
    </View>
  ) : null;

  return (
    <View style={{ gap: space[5] }}>
      <Reveal order={0}>
        <View style={{ gap: space[3], marginBottom: space[1] }}>
          {/* On a phone the screen is titled as its tab is, with no eyebrow and no greeting, as an iOS screen is. */}
          {phone ? (
            <Text variant="largeTitle" level={1}>
              {t.m.nav.spaces.today}
            </Text>
          ) : (
            <View style={{ gap: space[2] }}>
              <Text
                variant="caption"
                weight="600"
                tone="muted"
                level={1}
                style={t.locale === 'en' ? { textTransform: 'uppercase', letterSpacing: 0.9 } : undefined}
              >
                {eyebrow}
              </Text>
              <Text variant="display" display autoDirection>
                {greeting}
              </Text>
            </View>
          )}
          {/* The answer: how many things need the person today, with the ring of how many are handled. */}
          {/* The answer, as the screen's main visual on its card: the Today ring, large, with how many things need the person beside it, or under it on a phone. */}
          {counted ? (
            ring ? (
              <Card padding={phone ? space[5] : space[6]}>
                <View
                  style={{
                    flexDirection: phone ? 'column' : 'row',
                    alignItems: 'center',
                    gap: phone ? space[3] : space[6],
                  }}
                >
                  {/* The ring opens the full list of what it counts, one tap deeper. */}
                  {ring.total > 0 ? (
                    <View style={{ alignItems: 'center' }}>
                      <TodayRing handled={ring.handled} total={ring.total} lastSeen={ring.lastSeen} size={HERO_RING} onPress={() => setListOpen(true)} />
                    </View>
                  ) : null}
                  <Text variant="title2" level={2} align={phone ? 'center' : 'auto'} style={{ flexShrink: 1 }} testID="today-sentence">
                    {todaySentence(t.m, t.locale, ring.open, {
                      role: manages ? 'manages' : guest ? 'guest' : p.myRole === 'team' ? 'team' : 'other',
                      setUp,
                      late: plan.data?.counts.late ?? null,
                    })}
                  </Text>
                </View>
              </Card>
            ) : (
              <Card padding={phone ? space[5] : space[6]}>
                <View aria-busy style={{ flexDirection: phone ? 'column' : 'row', alignItems: 'center', gap: phone ? space[3] : space[6] }}>
                  <Skeleton width={HERO_RING} height={HERO_RING} round={HERO_RING / 2} />
                  <Skeleton width="50%" height={22} />
                </View>
              </Card>
            )
          ) : null}
          {phone && strip ? null : status}
        </View>
      </Reveal>

      {pending.length > 0 ? (
        <Reveal order={1}>
          <Card>
            <View
              style={{
                flexDirection: phone ? 'column' : 'row',
                alignItems: phone ? 'stretch' : 'center',
                gap: space[3],
              }}
            >
              <Text variant="body" weight="500" style={{ flex: 1 }}>
                {pluralise(t.locale, t.m.overview.pendingInvitations, pending.length)}
              </Text>
              <Button label={t.m.overview.viewInvitation} onPress={() => router.push(`/invite/${pending[0]!.id}`)} />
            </View>
          </Card>
        </Reveal>
      ) : null}

      {/* The slot step 3b reserved above the three things: Today's warning of a change the sponsor will see (docs/reports-and-sponsor.md section 10). */}
      {manages ? <WarningCard /> : null}

      {/* Until the project manager chooses how the work runs, Today asks for it (docs/delivery-and-agile.md section 4.4). */}
      {manages ? <ChooseCard /> : null}
      {/* The Scrum moments: each person's own stand-up, the summary, the records due and the items to accept (docs/delivery-and-agile.md section 11.2). */}
      <SprintToday />

      {beside ? (
        <View style={{ flexDirection: 'row', gap: space[4], alignItems: 'flex-start' }}>
          <View style={{ flex: 1, minWidth: 0 }}>{next}</View>
          <View style={{ flex: 1, minWidth: 0 }}>{second}</View>
        </View>
      ) : (
        <>
          {next}
          {second}
        </>
      )}

      {/* Moving unfinished work is a suggestion about the plan, not today's most important step, so it follows the cards. */}
      {manages ? <MoveUnfinishedPrompt projectId={p.id} today={today} /> : null}
      {/* A lesson from an earlier project that fits this one, for the managers alone (docs/knowledge-and-archive.md section 14.2). */}
      {manages ? <TodayOfferCard /> : null}
      {/* Rehearse how the project could fail, once in Starting up and once in Planning (docs/foresight.md section 7.5). */}
      {manages ? <RehearsalOfferCard /> : null}
      {/* Phase 4b (docs/foresight.md sections 8.4 and 9.1): the project manager's private reviews ready, the managers' three soonest Not heard yet lines, and an owner's asks for word. */}
      {p.myRole === 'manager' ? <PrivateReviewCards /> : null}
      {manages ? <NotHeardTodayCard /> : <WordRequestCards />}
      {/* Phase 5b (docs/closure-and-portfolio.md section 5.7): the values due of the benefits the person owns. */}
      <BenefitsDueCard projectId={p.id} />

      {phone && strip ? status : null}

      {p.myRole === 'client_rep' ? <WaitingForAnswer /> : null}

      {guest ? <GuestSections home={guestHome} /> : null}

      {visuals}

      {rest ? (
        <View style={{ gap: space[5] }}>
          <View style={{ alignItems: 'center' }}>
            <Button
              label={more ? t.m.todayScreen.showLess : t.m.todayScreen.showMore}
              variant="quiet"
              icon={more ? CaretUpIcon : CaretDownIcon}
              iconEnd
              aria-expanded={more}
              onPress={() => setMore(!more)}
            />
          </View>
          {more ? rest : null}
        </View>
      ) : (
        <>
          {glance}
          {since}
        </>
      )}

      <PrivateReviewsLink />

      {manages ? <PeoplePromptsSheet open={peopleSheet} onClose={() => setPeopleSheet(false)} prompts={prompts} /> : null}
      {items ? <TodayListSheet open={listOpen} onClose={() => setListOpen(false)} items={items} onOpen={openItem} /> : null}
    </View>
  );
}
