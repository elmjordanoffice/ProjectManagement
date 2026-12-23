/**
 * Today scoped to All my projects (docs/one-today.md; decisions E132 to E143): "What needs me now, on any
 * of my projects?" The sentence counts what needs the person and on how many of their projects, beside
 * the Today ring, which is each project's ring added together. Then the notices, at most three cards of
 * lines, each line led by its project, the private reviews, Not heard yet and values due, and Your
 * projects worst first. "Show more" holds the rest, as Today's does. Every line is one a project's own
 * Today shows the person, in its words; a line that opens a page makes its project the one open, and a
 * line that opens a sheet opens it here, for its project. Nothing acts on several projects at once.
 */
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { placeOrder, ringKeys, type TodayProject } from '@almodeer/domain';
import { allTodaySentence, formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { projectIdentity, space } from '@almodeer/tokens';
import { RecordSheet } from '../benefits/Sheets';
import { OfferCard } from '../knowledge/Offers';
import { own } from '../knowledge/words';
import { todaySentence } from '../overview/answers';
import { useShowMore, useTodayRings } from '../overview/useToday';
import { MoveUnfinishedPrompt } from '../plan/MoveUnfinished';
import { useTaskSheet } from '../plan/TaskSheet';
import { RehearsalOfferCard } from '../rehearsal/Offer';
import { PAGE_HREF } from '../shell/navOrder';
import { InProject, useSession } from '../state/session';
import { AnswerSheet } from '../status/AnswerSheet';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Dot, Icon, Reveal, Skeleton, Text } from '../ui';
import { CaretDownIcon, CaretUpIcon, LockSimpleIcon, WarningIcon } from '../ui/icons';
import { ActionStack, TodayRing, type ActionCard } from '../visuals';
import { useAllToday } from './data';
import { allLines, placesOf, type Line } from './lines';
import { ProjectRows, type ProjectRow } from './ProjectRows';
import { CheckInSheet, DeliverySheet, StandupSheet } from './Sheets';

/** The Today ring's size where it leads the screen, as on Today. */
const HERO_RING = 136;

/** Morning from 4 until noon, afternoon until 5, evening otherwise, as Today greets the person. */
function greetingFor(hour: number, m: ReturnType<typeof useTheme>['m']): string {
  if (hour >= 4 && hour < 12) return m.overview.greetingMorning;
  if (hour < 17) return m.overview.greetingAfternoon;
  return m.overview.greetingEvening;
}

/** A card's heading, as Today's are. */
function SectionTitle({ title }: { title: string }) {
  return (
    <View style={{ minHeight: 36, justifyContent: 'center' }}>
      <Text variant="title2" level={2}>
        {title}
      </Text>
    </View>
  );
}

/** A project named over what follows, under "Show more": its dot, its name and its code. */
function ProjectLabel({ project }: { project: TodayProject }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
      <Dot color={projectIdentity(project.identity)} size={8} />
      <Text variant="footnote" weight="600" tone="muted" autoDirection style={{ flexShrink: 1 }}>
        {project.name}
      </Text>
      <Text variant="footnote" tone="muted" lang="en">
        {project.code}
      </Text>
    </View>
  );
}

export function AllToday() {
  const t = useTheme();
  const router = useRouter();
  const session = useSession();
  const tasks = useTaskSheet();
  const { held, archived, refresh } = useAllToday();
  const [more, setMore] = useShowMore();
  const [opened, setOpened] = useState<Line | null>(null);
  const phone = t.layout === 'phone';

  const digests = useMemo(() => held.flatMap((h) => (h.digest ? [h.digest] : [])), [held]);
  const lines = useMemo(() => allLines(t.m, t.locale, digests, archived), [t.m, t.locale, digests, archived]);
  const failed = held.some((h) => h.failed);
  const loading = held.some((h) => h.loading);
  // Each project's ring, added together (decision E141); a project that failed leaves the ring undrawn rather than count wrongly.
  const ring = useTodayRings(held.filter((h) => !h.failed).map((h) => ({ projectId: h.project.id, open: h.digest ? ringKeys(h.digest) : null, today: h.digest?.today ?? '' })));

  const projects = new Map<string, TodayProject>([...digests.map((d) => [d.project.id, d.project] as const), ...archived.map((a) => [a.project.id, a.project] as const)]);
  const places = placesOf(digests);
  const order = new Map(placeOrder(places).map((p, i) => [p.projectId, i]));
  const rows: ProjectRow[] = held
    .map((h) => ({ ...h, open: ring?.byProject.get(h.project.id)?.open ?? null }))
    .sort((a, b) => (order.get(a.project.id) ?? order.size) - (order.get(b.project.id) ?? order.size));

  /** A line opens what its project's own Today opens: a page of its project, or a sheet here for it. */
  const open = (l: Line) => {
    const target = l.action?.open;
    if (!target) return;
    if (target.kind === 'page') {
      session.setProject(l.projectId, { stay: true });
      router.push(target.href as Href);
    } else if (target.kind === 'people') {
      // The people prompts open only on their own project's Today, with their sheet (section 4.3).
      session.setProject(l.projectId, { stay: true });
      router.push(`${PAGE_HREF.today}?people=open` as Href);
    } else if (target.kind === 'task') tasks.open(target.taskId, l.projectId);
    else setOpened(l);
  };

  const toCard = (l: Line): ActionCard => {
    const p = projects.get(l.projectId);
    return {
      key: l.key,
      title: l.title,
      userTitle: l.userTitle,
      eyebrow: l.caption,
      eyebrowLate: l.captionLate,
      detail: l.detail,
      flag: l.flag,
      leading: l.lock ? <Icon icon={LockSimpleIcon} size={20} color={t.c.ink} /> : undefined,
      project: p ? { code: p.code, name: p.name, color: projectIdentity(p.identity) } : undefined,
      action: l.action ? { label: l.action.label, onPress: () => open(l) } : undefined,
      onOpen: l.action ? () => open(l) : undefined,
      opens: l.action?.open.kind === 'page' ? 'link' : 'button',
    };
  };

  // The first line is the most urgent thing across every project, and its button is the screen's one main action.
  const three = [
    { key: 'decision', title: t.m.today.decisionsTitle, lines: lines.decision },
    { key: 'yours', title: t.m.today.yourCommitments, lines: lines.yours },
    { key: 'atRisk', title: t.m.today.atRiskTitle, lines: lines.atRisk },
  ].filter((c) => c.lines.length > 0);
  const stack = (title: string, list: readonly Line[], primary: boolean, max = 3, testID?: string) => (
    <View style={{ gap: space[3] }} testID={testID}>
      <SectionTitle title={title} />
      <ActionStack cards={list.map(toCard)} label={title} primary={primary} max={max} />
    </View>
  );

  const now = new Date();
  const firstName = session.me.user.name.split(/\s+/)[0] ?? session.me.user.name;
  const day = digests[0]?.today ?? null;
  const holding = ring
    ? placeOrder(places)
        .filter((p) => (ring.byProject.get(p.projectId)?.open ?? 0) > 0)
        .map((p) => p.name)
    : [];
  const sentence = ring ? (ring.open === 0 && lines.setUp > 0 ? todaySentence(t.m, t.locale, 0, { role: 'manages', setUp: lines.setUp, late: lines.late }) : allTodaySentence(t.locale, ring.open, holding, held.length)) : null;

  const answer = failed ? null : ring && sentence ? (
    <Card padding={phone ? space[5] : space[6]}>
      <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: 'center', gap: phone ? space[3] : space[6] }}>
        {ring.total > 0 ? <TodayRing handled={ring.handled} total={ring.total} lastSeen={ring.lastSeen} size={HERO_RING} /> : null}
        <Text variant="title2" level={2} align={phone ? 'center' : 'auto'} style={{ flexShrink: 1 }} testID="today-sentence">
          {sentence}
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
  );

  const cards =
    three.length > 0 ? (
      <View style={{ gap: space[5] }}>{three.map((c, i) => <View key={c.key}>{stack(c.title, c.lines, i === 0, 3, `all-${c.key}`)}</View>)}</View>
    ) : loading && digests.length === 0 ? (
      <Card padding={space[4]}>
        <View style={{ gap: space[3] }} aria-busy>
          <Skeleton width="40%" />
          <Skeleton width="60%" />
        </View>
      </Card>
    ) : null;
  const below = (
    <>
      {lines.reviews.length > 0 ? <ActionStack cards={lines.reviews.map(toCard)} label={t.m.privateReview.listTitle} primary={false} max={lines.reviews.length} /> : null}
      {lines.notHeard.length > 0 ? stack(t.m.notHeard.todayTitle, lines.notHeard, false, 3, 'all-not-heard') : null}
      {lines.due.length > 0 ? stack(t.m.benefits.due.todayTitle, lines.due, three.length === 0, 3, 'all-due') : null}
    </>
  );
  const yourProjects = <ProjectRows rows={rows} />;

  const rest = (
    <View style={{ gap: space[5] }} testID="all-more">
      {lines.passed.length > 0 ? stack(t.m.dates.passed, lines.passed, false, 5) : null}
      {lines.comingUp.length > 0 ? stack(t.m.today.comingUpTitle, lines.comingUp, false, 5) : null}
      {lines.prepared.length > 0 ? stack(t.m.today.preparedTitle, lines.prepared, false, 5) : null}
      {lines.offers.some((o) => o.lesson) ? (
        <View style={{ gap: space[3] }} testID="all-earlier">
          <SectionTitle title={t.m.todayAll.fromEarlier} />
          {lines.offers.map((o) =>
            o.lesson ? (
              <View key={o.projectId} style={{ gap: space[2] }}>
                <ProjectLabel project={projects.get(o.projectId)!} />
                <InProject projectId={o.projectId}>
                  <OfferCard offer={o.lesson} heading={interpolate(t.m.knowledge.offers.card, { project: own(t.locale, o.lesson.projectName) })} />
                </InProject>
                {o.more > 0 ? (
                  // The rest are on the project's Decisions and lessons, as its Today leads to them.
                  <View style={{ alignItems: 'flex-start' }}>
                    <Button
                      label={pluralise(t.locale, t.m.knowledge.phrases.more, o.more)}
                      variant="quiet"
                      size="small"
                      onPress={() => {
                        session.setProject(o.projectId, { stay: true });
                        router.push('/plan/decisions?view=from-others' as Href);
                      }}
                    />
                  </View>
                ) : null}
              </View>
            ) : null,
          )}
        </View>
      ) : null}
      {lines.offers
        .filter((o) => o.rehearse || o.moveUnfinished)
        .map((o) => (
          <View key={`offers-${o.projectId}`} style={{ gap: space[2] }}>
            <ProjectLabel project={projects.get(o.projectId)!} />
            <InProject projectId={o.projectId}>
              {o.rehearse ? <RehearsalOfferCard /> : null}
              {o.moveUnfinished ? <MoveUnfinishedPrompt projectId={o.projectId} today={digests.find((d) => d.project.id === o.projectId)?.today ?? ''} /> : null}
            </InProject>
          </View>
        ))}
      {/* Each project's own five at risk and its own three not heard yet, where more than one project holds them. */}
      {lines.atRiskEach.length > 1 ? (
        <View style={{ gap: space[3] }}>
          <SectionTitle title={t.m.today.atRiskTitle} />
          {lines.atRiskEach.map((e) => (
            <View key={e.projectId} style={{ gap: space[2] }}>
              <ProjectLabel project={projects.get(e.projectId)!} />
              <ActionStack cards={e.lines.map(toCard)} label={projects.get(e.projectId)!.name} primary={false} max={5} />
            </View>
          ))}
        </View>
      ) : null}
      {lines.notHeardEach.length > 1 ? (
        <View style={{ gap: space[3] }}>
          <SectionTitle title={t.m.notHeard.todayTitle} />
          {lines.notHeardEach.map((e) => (
            <View key={e.projectId} style={{ gap: space[2] }}>
              <ProjectLabel project={projects.get(e.projectId)!} />
              <ActionStack cards={e.lines.map(toCard)} label={projects.get(e.projectId)!.name} primary={false} max={3} />
              {e.more > 0 ? <Text variant="footnote" tone="muted">{pluralise(t.locale, t.m.notHeard.todayMore, e.more)}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
  const hasMore = lines.passed.length + lines.comingUp.length + lines.prepared.length + lines.offers.length > 0 || lines.atRiskEach.length > 1 || lines.notHeardEach.length > 1;

  const target = opened?.action?.open;
  const pending = session.me.pending;

  return (
    <View style={{ gap: space[5] }} testID="all-today">
      <Reveal order={0}>
        <View style={{ gap: space[3], marginBottom: space[1] }}>
          {/* On a phone the screen is titled as its tab is, under "All my projects", which opens the switcher. */}
          {phone ? (
            <Text variant="largeTitle" level={1}>
              {t.m.nav.spaces.today}
            </Text>
          ) : (
            <View style={{ gap: space[2] }}>
              <Text variant="caption" weight="600" tone="muted" level={1} style={t.locale === 'en' ? { textTransform: 'uppercase', letterSpacing: 0.9 } : undefined}>
                {/* The projects' day, once their lines have come; never the device's, which the demo's pinned day can differ from. */}
                {day ? `${t.m.overview.title} · ${formatDate(t.locale, day, 'full')}` : t.m.overview.title}
              </Text>
              <Text variant="display" display autoDirection>
                {interpolate(greetingFor(now.getHours(), t.m), { name: firstName })}
              </Text>
            </View>
          )}
          {answer}
        </View>
      </Reveal>

      {pending.length > 0 ? (
        <Card>
          <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'stretch' : 'center', gap: space[3] }}>
            <Text variant="body" weight="500" style={{ flex: 1 }}>
              {pluralise(t.locale, t.m.overview.pendingInvitations, pending.length)}
            </Text>
            <Button label={t.m.overview.viewInvitation} onPress={() => router.push(`/invite/${pending[0]!.id}`)} />
          </View>
        </Card>
      ) : null}

      {/* Each project's warning of a change the sponsor will see, soonest first, as each project's Today puts it above its three things. */}
      {lines.notices.length > 0 ? (
        <View style={{ gap: space[3] }} testID="all-warnings">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <Icon icon={WarningIcon} size={20} color={t.c.redInk} />
            <Text variant="headline" level={2}>
              {t.m.sponsor.warning.heading}
            </Text>
          </View>
          <ActionStack cards={lines.notices.map(toCard)} label={t.m.sponsor.warning.heading} primary={false} max={lines.notices.length} />
        </View>
      ) : null}

      {phone ? (
        <>
          {cards}
          {below}
          {yourProjects}
        </>
      ) : (
        // On a tablet and a desktop the cards sit at the start and Your projects at the end, as Today puts its Next step beside "Waiting for your decision".
        <View style={{ flexDirection: 'row', gap: space[5], alignItems: 'flex-start' }}>
          <View style={{ flex: 1, minWidth: 0, gap: space[5] }}>
            {cards}
            {below}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>{yourProjects}</View>
        </View>
      )}

      {hasMore ? (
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
      ) : null}

      {opened && target?.kind === 'checkIn' ? (
        <CheckInSheet
          projectId={opened.projectId}
          taskId={target.taskId}
          title={opened.title}
          onClose={() => {
            // Closed before its own refetch noticed the check-in, its project's lines are asked again all the same.
            setOpened(null);
            void refresh(opened.projectId);
          }}
          onSaved={() => void refresh(opened.projectId)}
        />
      ) : null}
      {opened && target?.kind === 'standup' ? (
        <StandupSheet
          projectId={opened.projectId}
          onClose={() => {
            setOpened(null);
            void refresh(opened.projectId);
          }}
        />
      ) : null}
      {opened && target?.kind === 'delivery' ? (
        <DeliverySheet
          projectId={opened.projectId}
          delivery={target.delivery}
          onClose={() => {
            setOpened(null);
            void refresh(opened.projectId);
          }}
        />
      ) : null}
      {opened && target?.kind === 'record' ? (
        <InProject projectId={opened.projectId}>
          <RecordSheet
            benefitId={target.benefitId}
            period={target.period}
            onClose={() => {
              setOpened(null);
              void refresh(opened.projectId);
            }}
          />
        </InProject>
      ) : null}
      <AnswerSheet ask={target?.kind === 'answer' ? target.ask : null} managerName={null} projectId={opened?.projectId} onClose={() => setOpened(null)} />
    </View>
  );
}
