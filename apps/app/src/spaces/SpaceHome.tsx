/**
 * Plan's home, on every screen size (docs/spaces-and-registers.md section 3.1; docs/redesign.md
 * sections 3 and 4): the space's title, its one answer, then its pages as an inset grouped list, each
 * with its icon, its line and anything there that needs the person, and a chevron to open it. The
 * timeline's title is the space's sentence, so it is said once: the commitments owed to the client and
 * the key date. A role that doesn't read the Schedule gets the one sentence it may read, and the pages.
 */
import { View } from 'react-native';
import { Redirect, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { interpolate } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { usePartyCommitments } from '../commitments/data';
import { guestPlanSentence, ownedPlanSentence, teamPlanSentence } from '../overview/answers';
import { LoadingCard, TrackCard } from '../overview/TodayVisuals';
import { useTRPC } from '../lib/trpc';
import { usePlan, useSeesPlan } from '../plan/data';
import { useFinish } from '../plan/finish';
import { PlanThings, usePlanThingsComing } from '../registers/PlanThings';
import { usePrepareRegisters } from '../registers/data';
import { usePeople, useProject } from '../screens/hooks';
import { MovedLine } from '../since/MovedLine';
import { RehearsalRow } from '../rehearsal/Offer';
import { usePageBadges } from '../shell/badges';
import { LANDING, useNav, type SpaceItem } from '../shell/nav';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Badge, Group, GroupRow, ICON_INSET, PageHeader, RowIcon, Skeleton, Text } from '../ui';

/**
 * Plan's sentence: for those who read the Schedule, what the plan owes the client and the key
 * date; for a client's or vendor's representative, their side's commitments with ours; for anyone
 * else, the contract's date and the team. Undefined while it loads; null when there is nothing to say.
 */
function usePlanSentence(): string | null | undefined {
  const t = useTheme();
  const { projectRole } = useSession();
  const sees = useSeesPlan();
  const guest = projectRole === 'client_rep' || projectRole === 'vendor_rep';
  const party = usePartyCommitments(guest);
  const project = useProject();
  const people = usePeople();
  const plan = usePlan();
  const { finish, loading } = useFinish(plan.data?.projectId);
  if (sees) {
    if (!plan.data || !people.data || loading) return plan.isLoading || people.isLoading || loading ? undefined : null;
    const client = people.data.parties.find((p) => p.kind === 'client') ?? null;
    return ownedPlanSentence(t.m, t.locale, { client, tasks: plan.data.tasks, finish });
  }
  if (guest) return party.data ? guestPlanSentence(t.m, t.locale, party.data) : party.isLoading ? undefined : null;
  if (!people.data || !project.data) return people.isLoading || project.isLoading ? undefined : null;
  const parties = people.data.parties.filter((p) => p.people.length > 0);
  return teamPlanSentence(t.m, t.locale, project.data.finishesOn, parties.reduce((n, p) => n + p.people.length, 0), parties.length);
}

/** The sentence a home opens with when no visual carries it, or its place while it loads. */
function Sentence({ text }: { text: string | null | undefined }) {
  if (text === null) return null;
  if (text === undefined) {
    return (
      <View aria-busy>
        <Skeleton width="70%" height={22} />
      </View>
    );
  }
  return (
    <Text variant="title2" testID="space-sentence">
      {text}
    </Text>
  );
}

/** Plan's answer: the timeline titled with Plan's sentence for those who read the Schedule, the sentence alone for anyone else. */
function PlanAnswer() {
  const sees = useSeesPlan();
  const sentence = usePlanSentence();
  const { project } = useSession();
  if (!sees) return <Sentence text={sentence} />;
  if (sentence === undefined) return <LoadingCard />;
  return <TrackCard answer={sentence ?? undefined} since={project ? <MovedLine projectId={project.id} space="plan" /> : undefined} />;
}

/** Whether what stands over the rows is still on its way. What can't be read holds nothing up. */
function useHomeComing(): boolean {
  const trpc = useTRPC();
  const { project } = useSession();
  const sees = useSeesPlan();
  const sentence = usePlanSentence();
  const things = usePlanThingsComing();
  const moved = useQuery(trpc.since.list.queryOptions({ projectId: project?.id ?? '', space: 'plan' }, { enabled: !!project && sees }));
  return sentence === undefined || things || moved.isLoading;
}

/** About how high a page's row is, so the place of the rows is kept. */
const ROW = 52;

function Home({ item }: { item: SpaceItem }) {
  const t = useTheme();
  const { projectRole } = useSession();
  const badges = usePageBadges();
  // Opening Plan keeps the registers current, for the managers (docs/spaces-and-registers.md section 8).
  usePrepareRegisters();
  const label = item.label(t.m);
  const coming = useHomeComing();
  // The rows stand under all of it, so they are drawn once it is there: a row that can be pressed never moves away from the press.
  if (coming)
    return (
      <View aria-busy>
        <PageHeader title={label} />
        <View style={{ gap: space[4] }}>
          <LoadingCard />
          <Skeleton height={item.pages.length * ROW} round={radius.m} />
        </View>
      </View>
    );
  return (
    <View>
      <PageHeader title={label} />
      <View style={{ gap: space[4], marginBottom: space[6] }}>
        <PlanAnswer />
        <PlanThings />
      </View>
      <Group label={interpolate(t.m.nav.pagesIn, { space: label })} inset={ICON_INSET}>
        {item.pages.map((page) => {
          const badge = badges[page.key];
          return (
            <GroupRow
              key={page.key}
              title={page.label(t.m)}
              subtitle={page.line?.(t.m, t.locale, { approves: projectRole === 'manager' })}
              leading={<RowIcon icon={page.icon} />}
              trailing={badge ? <Badge count={badge.count} /> : undefined}
              description={badge?.label}
              href={page.href}
            />
          );
        })}
        {/* The rehearsal room is a row of Plan's home, for the managers (docs/foresight.md section 3.1). */}
        <RehearsalRow />
      </Group>
    </View>
  );
}

/** /plan. A space the person does not have opens Today; one without a home of its own opens its one page. */
export function SpaceHome({ space: key }: { space: 'plan' }) {
  const { spaces } = useNav();
  const item = spaces.find((s) => s.key === key);
  if (!item) return <Redirect href={LANDING as Href} />;
  if (!item.home) return <Redirect href={item.href as Href} />;
  return <Home item={item} />;
}
