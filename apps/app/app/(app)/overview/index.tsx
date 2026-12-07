import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { identityFor, partyColor, radius, space } from '@almodeer/tokens';
import { formatDate, formatNumber, formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import { STAGES, positionIn, timeline } from '@almodeer/domain';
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
} from '../../../src/ui';
import { ArrowRightIcon, ArrowUpRightIcon, BuildingsIcon, FileTextIcon, LockSimpleIcon } from '../../../src/ui/icons';
import { AtRisk, TodaySections } from '../../../src/commitments/Today';
import { GuestSections, useGuestHome } from '../../../src/commitments/GuestHome';
import { useCommitments } from '../../../src/commitments/data';
import { useDatesView, useDeliveries, useOutgoing } from '../../../src/living/data';
import { livingNext } from '../../../src/living/rules';
import { WaitingForAnswer } from '../../../src/living/WaitingForAnswer';
import { contractOpened } from '../../../src/overview/contractOpened';
import { nextStep, setupStep, type NextStep } from '../../../src/overview/nextStep';
import { StatusStrip } from '../../../src/overview/StatusStrip';
import { useNav } from '../../../src/shell/nav';
import { PLAN_ROLES } from '../../../src/shell/navOrder';
import { KeyDateColumn } from '../../../src/plan/KeyDate';
import { MoveUnfinishedPrompt } from '../../../src/plan/MoveUnfinished';
import { useTaskSheet } from '../../../src/plan/TaskSheet';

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
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {months.map((m) => (
          <Text key={m} variant="caption" tone="muted">
            {formatDate(t.locale, m, 'month')}
          </Text>
        ))}
      </View>
    </View>
  );
}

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
  };
}

/** The contract's next step, worded for the Next step card: why it matters, and the button that does it. */
function livingStep(t: ReturnType<typeof useTheme>, work: ReturnType<typeof useContractWork>): Pick<NextStep, 'why' | 'action'> | null {
  const m = t.m.overview;
  const step = livingNext(work);
  if (!step) return null;
  switch (step.kind) {
    case 'setDates':
      return { why: pluralise(t.locale, m.setDatesWhy, step.count), action: { label: m.setDates, target: { href: '/commitments?view=dates' } } };
    case 'approve': {
      // Named as the document itself is titled, "Payment request 1", so it is clear which one waits.
      const title = interpolate(t.m.outgoingDoc.paymentRequest, { number: formatNumber(t.locale, step.sequence) });
      return { why: interpolate(m.approveDocumentWhy, { title }), action: { label: interpolate(m.approveDocument, { title }), target: { href: `/documents/outgoing/${step.id}` } } };
    }
    case 'markAccepted':
      return { why: interpolate(m.markAcceptedWhy, { task: step.name }), action: { label: interpolate(m.markAccepted, { task: step.name }), target: { task: step.taskId } } };
  }
}

/**
 * Today: a greeting and, for the project's own people, where the project stands in one line; the
 * one thing to do next, ranked across setup and delivery for each role; for the manager and
 * co-manager what waits for their decision, the commitments and risks to watch and what was
 * prepared for them, with the project at a glance before the preparations; for the sponsor the
 * commitments most at risk; then the project's tiles.
 */
export default function Today() {
  const t = useTheme();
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
  const role = session.projectRole;
  const managing = role === 'manager' || role === 'co_manager';
  const briefs = useQuery(trpc.briefs.list.queryOptions({ projectId: session.project?.id ?? '' }, { enabled: !!session.project && managing }));
  const keyDate = useQuery(trpc.plan.keyDate.queryOptions({ projectId: session.project?.id ?? '' }, { enabled: !!session.project && role === 'sponsor' }));
  const guestHome = useGuestHome(role === 'client_rep' || role === 'vendor_rep');
  const nav = useNav();
  const pending = session.me.pending;
  const now = new Date();
  const firstName = session.me.user.name.split(/\s+/)[0] ?? session.me.user.name;
  const greeting = interpolate(greetingFor(now.getHours(), t.m), {
    name: firstName,
  });
  const phone = t.layout === 'phone';

  if (!session.projectsLoading && !session.project) {
    return (
      <>
        <PageHeader eyebrow={formatDate(t.locale, now, 'full', 'local')} title={phone ? t.m.nav.spaces.today : t.m.overview.title} />
        <EmptyState icon={BuildingsIcon} title={t.m.overview.noProjectsTitle} body={t.m.overview.noProjectsBody} />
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
  const ranked = nextStep(t.m, t.locale, {
    role: p.myRole,
    today: p.today,
    commitments: commitments.data,
    briefs: briefs.data,
    // Only the project manager moves the project on, so only they are sent to do it.
    stageReady: ready && readiness.data?.visible && readiness.data.canMove ? { stage: p.phase, next: ready } : null,
    setup: setupStep(t.m, t.locale, { reading: reading.data, docs: documents.data ?? [], plans: plans.data }),
    keyDate: keyDate.data ?? null,
    guestWhy: guestHome.why,
    contract: contract ? { id: contract.id, opened: contractOpened(session.me.user.id, contract.id) } : null,
  });
  // The contract's dates and money come after the setup and plan work and before "Read the contract"
  // (docs/living-plans.md 3).
  const living = manages && (ranked.rule === 'contract' || ranked.rule === 'nothing') ? livingStep(t, contractWork) : null;
  const step = living ?? ranked;
  // Until what the step is ranked from has loaded, the card waits rather than show a step that changes a moment later.
  const stepLoading =
    (strip && p.myRole !== null && commitments.isLoading) ||
    (manages && (reading.isLoading || plans.isLoading || briefs.isLoading || readiness.isLoading || contractWork.loading)) ||
    (p.myRole === 'sponsor' && keyDate.isLoading) ||
    (guest && guestHome.query.isLoading);
  const action = step.action;
  const go = action ? () => ('task' in action.target ? sheet.open(action.target.task) : router.push(action.target.href)) : null;

  // The project's date, so the countdown and the plan agree on what today is.
  const today = p.today;
  const eyebrow = `${t.m.overview.title} · ${formatDate(t.locale, today, 'full')}`;
  const span = timeline(p.startsOn, p.finishesOn, today);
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
              <Dot color={identityFor(p.id)} size={10} />
              <Tag label={p.code} lang="en" />
              <Tag label={t.m.approaches[p.approach]} outline />
            </View>
            <Text variant="title1" level={2} display autoDirection>
              {p.name}
            </Text>
            {p.clientName ? (
              <Text variant="body" tone="muted" autoDirection style={{ marginTop: space[1] }}>
                {`${t.m.overview.client}: ${p.clientName}`}
              </Text>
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
                {phone ? null : <Track startsOn={p.startsOn!} finishesOn={p.finishesOn!} today={today} months={span.months} />}
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: space[4],
                  }}
                >
                  <View style={{ gap: 2 }}>
                    <Text variant="caption" tone="muted">
                      {t.m.overview.starts}
                    </Text>
                    <Text variant="footnote" weight="600" tabular>
                      {formatDate(t.locale, p.startsOn!, 'long')}
                    </Text>
                  </View>
                  <KeyDateColumn projectId={p.id} finishesOn={p.finishesOn!} />
                </View>
              </View>
            )}
          </Card>
        </Reveal>
      </BentoItem>

      <BentoItem span={phone ? 2 : 1}>
        <Reveal order={4} style={{ flex: 1 }}>
          <Tile href="/stages" padding={phone ? space[5] : space[6]} style={{ flex: 1 }}>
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
                  <Text variant="caption" tone="muted">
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
          <Tile href="/team" padding={phone ? space[4] : space[6]} style={{ flex: 1 }}>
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
            <Tile href="/documents" padding={phone ? space[4] : space[6]} style={{ flex: 1 }}>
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

  return (
    <View style={{ gap: space[5] }}>
      <Reveal order={0}>
        <View style={{ gap: space[2], marginBottom: space[3] }}>
          {/* On a phone the screen is titled as its tab is, with no eyebrow and no greeting, as an iOS screen is. */}
          {phone ? (
            <Text variant="largeTitle" level={1}>
              {t.m.nav.spaces.today}
            </Text>
          ) : (
            <>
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
            </>
          )}
          {strip ? (
            <StatusStrip projectId={p.id} finishesOn={p.finishesOn} stage={p.phase} />
          ) : (
            <Text variant={phone ? 'body' : 'headline'} weight="400" tone="muted">
              {roleLine}
            </Text>
          )}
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

      <Reveal order={2}>
        <Card tone="spotlight" padding={phone ? space[5] : space[8]}>
          <View
            style={{
              flexDirection: phone ? 'column' : 'row',
              alignItems: phone ? 'stretch' : 'center',
              gap: space[5],
            }}
          >
            <View style={{ flex: phone ? undefined : 1, gap: space[2] }}>
              <Text
                variant="caption"
                weight="600"
                tone="onButtonMuted"
                level={2}
                style={t.locale === 'en' ? { textTransform: 'uppercase', letterSpacing: 0.9 } : undefined}
              >
                {t.m.overview.nextStep}
              </Text>
              {stepLoading ? (
                <View aria-busy style={{ gap: space[2], paddingVertical: space[2] }}>
                  <Skeleton width="70%" />
                  <Skeleton width="45%" />
                </View>
              ) : (
                <Text variant={phone ? 'title2' : 'title1'} tone="onButton" display testID="next-step">
                  {step.why}
                </Text>
              )}
            </View>
            {/* When nothing needs the person, the card says so and offers nothing to press. */}
            {action && go && !stepLoading ? (
              <Button label={action.label} variant="inverse" size="large" icon={ArrowRightIcon} iconEnd iconDirectional onPress={go} block={phone} />
            ) : null}
          </View>
        </Card>
      </Reveal>

      {manages ? (
        <Reveal order={3}>
          <MoveUnfinishedPrompt projectId={p.id} today={today} />
        </Reveal>
      ) : null}

      {/* Phase 3b puts the sponsor's and team member's "For you" here, right after the Next step. */}

      {manages ? (
        <Reveal order={3}>
          <TodaySections glance={glance} />
        </Reveal>
      ) : null}

      {/* The sponsor reads the commitments most at risk, which they can already open in full on Commitments. */}
      {p.myRole === 'sponsor' && (commitments.data || commitments.isError) ? (
        <Reveal order={3}>
          <AtRisk data={commitments.data} onRetry={() => void commitments.refetch()} />
        </Reveal>
      ) : null}

      {p.myRole === 'client_rep' ? (
        <Reveal order={3}>
          <WaitingForAnswer />
        </Reveal>
      ) : null}

      {guest ? (
        <Reveal order={3}>
          <GuestSections home={guestHome} />
        </Reveal>
      ) : null}

      {manages ? null : glance}
    </View>
  );
}
