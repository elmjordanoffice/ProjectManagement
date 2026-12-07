import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { identityFor, partyColor, radius, space } from '@almodeer/tokens';
import { formatDate, formatNumber, formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import { STAGES, positionIn, timeline } from '@almodeer/domain';
import { isRunning, usePlanList } from '../../../src/plans/data';
import { useDocuments, usePeople, useProject, useReadableContract, useReadingState } from '../../../src/screens/hooks';
import { useShell } from '../../../src/shell/ShellContext';
import { useSession } from '../../../src/state/session';
import { useTheme } from '../../../src/theme/ThemeProvider';
import {
  AvatarStack,
  Bento,
  BentoItem,
  Button,
  Card,
  DeputyStone,
  Dot,
  EmptyState,
  ErrorState,
  Eyebrow,
  Icon,
  PageHeader,
  PageSkeleton,
  Reveal,
  SegmentRing,
  Tag,
  Text,
  Tile,
} from '../../../src/ui';
import { ArrowRightIcon, ArrowUpRightIcon, BuildingsIcon, FileTextIcon, LockSimpleIcon } from '../../../src/ui/icons';
import { TodaySections } from '../../../src/commitments/Today';
import { useDatesView, useDeliveries, useOutgoing } from '../../../src/living/data';
import { livingNext } from '../../../src/living/rules';
import { WaitingForAnswer } from '../../../src/living/WaitingForAnswer';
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
            borderColor: t.c.accentFill,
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

type ReadingState = NonNullable<ReturnType<typeof useReadingState>['data']>;

/** The project manager's next step while the documents are added, read and reviewed; null once that work is done. */
function managerNext(
  t: ReturnType<typeof useTheme>,
  r: ReadingState,
  docs: { kind: string; status: string }[],
): { title: string; why: string; href: Href } | null {
  const m = t.m.overview;
  if (!docs.some((d) => d.kind === 'contract' && d.status !== 'refused' && d.status !== 'failed')) return { title: m.addContract, why: m.addContractWhy, href: '/documents?add=1' };
  const run = r.run;
  if (run?.status === 'queued' || run?.status === 'running') return { title: m.seeReading, why: m.seeReadingWhy, href: '/documents' };
  if (run?.status === 'failed') return { title: m.readingStopped, why: m.readingStoppedWhy, href: '/documents' };
  if (!r.counts) return r.ai.available && r.documents.parsed > 0 && r.documents.pending === 0 ? { title: m.startReading, why: m.startReadingWhy, href: '/documents' } : null;
  const c = r.counts;
  if (c.proposed > 0) return { title: m.reviewFacts, why: pluralise(t.locale, m.reviewFactsWhy, c.proposed), href: '/documents/review' };
  if (c.findingsOpen > 0) return { title: m.reviewIssues, why: pluralise(t.locale, m.reviewIssuesWhy, c.findingsOpen), href: '/documents/review?tab=issues' };
  if (c.questionsOpen > 0) return { title: m.answerQuestions, why: pluralise(t.locale, m.answerQuestionsWhy, c.questionsOpen), href: '/documents/review?tab=questions' };
  return null;
}

type PlanListData = NonNullable<ReturnType<typeof usePlanList>['data']>;

/** The manager's next step on the plan set once the reading is reviewed; null when every plan is approved. */
function plansNext(t: ReturnType<typeof useTheme>, list: PlanListData): { title: string; why: string; href: Href } | null {
  const m = t.m.overview;
  if (!list.visible || !list.canManage) return null;
  if (list.plans.some((p) => isRunning(p.draftRun?.status))) return { title: m.draftingPlans, why: m.draftingPlansWhy, href: '/plans' };
  if (list.factCount > 0 && list.plans.some((p) => !p.current)) return { title: m.draftPlans, why: m.draftPlansWhy, href: '/plans' };
  for (const p of list.plans) {
    if (p.current?.status !== 'draft') continue;
    const plan = t.m.planKindsInSentence[p.kind];
    const href: Href = `/plans/${p.kind}`;
    const review = p.review;
    if (review && review.open > 0) return { title: m.answerReview, why: pluralise(t.locale, m.answerReviewWhy, review.open, { plan }), href };
    if (isRunning(review?.status)) continue;
    if (!review || review.stale) return { title: m.askReview, why: interpolate(m.askReviewWhy, { plan }), href };
    return list.canApprove ? { title: m.approvePlan, why: interpolate(m.approvePlanWhy, { plan }), href } : { title: m.awaitingApproval, why: interpolate(m.awaitingApprovalWhy, { plan }), href };
  }
  return null;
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
  };
}

function livingStep(
  t: ReturnType<typeof useTheme>,
  work: ReturnType<typeof useContractWork>,
  openTask: (id: string) => void,
  go: (href: Href) => void,
): { title: string; why: string; go: () => void } | null {
  const m = t.m.overview;
  const step = livingNext(work);
  if (!step) return null;
  switch (step.kind) {
    case 'setDates':
      return { title: m.setDates, why: pluralise(t.locale, m.setDatesWhy, step.count), go: () => go('/commitments?view=dates') };
    case 'approve': {
      // Named as the document itself is titled, "Payment request 1", so it is clear which one waits.
      const title = interpolate(t.m.outgoingDoc.paymentRequest, { number: formatNumber(t.locale, step.sequence) });
      return { title: interpolate(m.approveDocument, { title }), why: interpolate(m.approveDocumentWhy, { title }), go: () => go(`/documents/outgoing/${step.id}`) };
    }
    case 'markAccepted':
      return { title: interpolate(m.markAccepted, { task: step.name }), why: interpolate(m.markAcceptedWhy, { task: step.name }), go: () => openTask(step.taskId) };
  }
}

/**
 * Today: a greeting, the one thing to do next, and for the manager and co-manager what waits for
 * their decision, the commitments at risk and what was prepared for them; then where the project
 * stands at a glance.
 */
export default function Today() {
  const t = useTheme();
  const router = useRouter();
  const shell = useShell();
  const session = useSession();
  const project = useProject();
  const documents = useDocuments();
  const people = usePeople();
  const contract = useReadableContract();
  const reading = useReadingState();
  const plans = usePlanList();
  const taskSheet = useTaskSheet();
  const contractWork = useContractWork();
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
        <PageHeader eyebrow={formatDate(t.locale, now, 'full', 'local')} title={t.m.overview.title} />
        <EmptyState icon={BuildingsIcon} title={t.m.overview.noProjectsTitle} body={t.m.overview.noProjectsBody} />
      </>
    );
  }
  if (project.isPending) return <PageSkeleton rows={3} />;
  if (!project.data) return <ErrorState onRetry={() => void project.refetch()} detail={project.error?.message} />;

  const p = project.data;
  const roleLine = p.myRole
    ? interpolate(t.m.overview.yourRole, { role: t.m.projectRoles[p.myRole] })
    : interpolate(t.m.overview.yourOrgRole, {
        role: t.m.orgRoles[session.orgRole],
      });
  const guest = p.myRole === 'client_rep' || p.myRole === 'vendor_rep';
  // The manager and co-manager run the project from here: decisions, commitments at risk and what was prepared.
  const manages = p.myRole === 'manager' || p.myRole === 'co_manager';
  const managerStep = reading.data?.canManage ? (managerNext(t, reading.data, documents.data ?? []) ?? (plans.data ? plansNext(t, plans.data) : null)) : null;
  // When nothing earlier applies: the contract's dates and money (docs/living-plans.md 3).
  const living = manages && !managerStep ? livingStep(t, contractWork, (id) => taskSheet.open(id), (href) => router.push(href)) : null;
  const next = managerStep
    ? { title: managerStep.title, why: managerStep.why, go: () => router.push(managerStep.href) }
    : living
    ? living
    : contract
    ? {
        title: t.m.overview.readContract,
        why: t.m.overview.readContractWhy,
        go: () => router.push(`/documents/${contract.id}`),
      }
    : guest
      ? {
          title: t.m.overview.seeShared,
          why: t.m.overview.seeSharedWhy,
          go: () => router.push('/documents'),
        }
      : {
          title: t.m.overview.seePath,
          why: t.m.overview.seePathWhy,
          go: () => router.push('/stages'),
        };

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

  return (
    <View style={{ gap: space[5] }}>
      <Reveal order={0}>
        <View style={{ gap: space[2], marginBottom: space[3] }}>
          <Text
            variant="caption"
            weight="600"
            tone="muted"
            level={1}
            style={t.locale === 'en' ? { textTransform: 'uppercase', letterSpacing: 0.9 } : undefined}
          >
            {eyebrow}
          </Text>
          <Text variant={phone ? 'largeTitle' : 'display'} display autoDirection>
            {greeting}
          </Text>
          <Text variant={phone ? 'body' : 'headline'} weight="400" tone="muted">
            {roleLine}
          </Text>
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
              <Text variant={phone ? 'title2' : 'title1'} tone="onButton" display>
                {next.why}
              </Text>
            </View>
            <Button
              label={next.title}
              variant="inverse"
              size="large"
              icon={ArrowRightIcon}
              iconEnd
              iconDirectional
              onPress={next.go}
              block={phone}
            />
          </View>
        </Card>
      </Reveal>

      {manages ? (
        <Reveal order={3}>
          <TodaySections />
        </Reveal>
      ) : null}

      {p.myRole === 'client_rep' ? (
        <Reveal order={3}>
          <WaitingForAnswer />
        </Reveal>
      ) : null}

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
                    <View style={{ gap: 2, alignItems: 'flex-end' }}>
                      <Text variant="caption" tone="muted">
                        {t.m.overview.finishes}
                      </Text>
                      <Text variant="footnote" weight="600" tabular>
                        {formatDate(t.locale, p.finishesOn!, 'long')}
                      </Text>
                    </View>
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
                  <Text variant="title2" display tabular>
                    {`${stageIndex + 1}/${STAGES.length}`}
                  </Text>
                </View>
                <View style={{ gap: space[1] }}>
                  <Text variant="title2" display>
                    {t.m.stages[p.phase]}
                  </Text>
                  <Text variant="footnote" tone="muted">
                    {t.m.stageSummaries[p.phase]}
                  </Text>
                </View>
              </View>
            </Tile>
          </Reveal>
        </BentoItem>

        <BentoItem span={1}>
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

        <BentoItem span={1}>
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

        <BentoItem span={phone ? 2 : 1}>
          <Reveal order={7} style={{ flex: 1 }}>
            <Tile
              tone="deputy"
              onPress={shell.toggleDeputy}
              aria-expanded={shell.deputyOpen}
              padding={phone ? space[5] : space[6]}
              style={{ flex: 1 }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space[3],
                  marginBottom: space[4],
                }}
              >
                <DeputyStone size={24} />
                <Text variant="title2" display style={{ flex: 1 }}>
                  {t.m.deputy.title}
                </Text>
              </View>
              <Text variant="body" style={{ flex: 1 }}>
                {t.m.deputy.notYet}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space[2],
                  marginTop: space[4],
                }}
              >
                <Text variant="footnote" weight="600" tone="deputy">
                  {t.m.nav.openDeputy}
                </Text>
                <Icon icon={ArrowRightIcon} size={14} color={t.c.deputyInk} directional />
              </View>
            </Tile>
          </Reveal>
        </BentoItem>
      </Bento>
    </View>
  );
}
