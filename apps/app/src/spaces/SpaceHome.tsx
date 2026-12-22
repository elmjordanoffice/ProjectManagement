/**
 * A space's home, on every screen size (docs/spaces-and-registers.md sections 3.1 and 3.2;
 * docs/redesign.md sections 3 and 4): the space's title, its one answer, then its pages as an inset
 * grouped list, each with its icon, its line and anything there that needs the person, and a chevron
 * to open it. Where the space's visual is the answer, the visual's title is the space's sentence, so
 * the sentence is said once: Plan's timeline is titled with the commitments owed to the client and
 * the key date, and Run's work bar with how many commitments are late and at risk and who waits on the
 * person. A role that reads neither the Schedule nor the commitments gets the one sentence it may read,
 * and the pages.
 */
import { View } from 'react-native';
import { Redirect, type Href } from 'expo-router';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useCommitments, usePartyCommitments } from '../commitments/data';
import { guestPlanSentence, ownedPlanSentence, teamPlanSentence } from '../overview/answers';
import { LoadingCard, TrackCard, WorkCard } from '../overview/TodayVisuals';
import { usePlan, useSeesPlan } from '../plan/data';
import { useFinish } from '../plan/finish';
import { PlanThings } from '../registers/PlanThings';
import { usePrepareRegisters } from '../registers/data';
import { usePeople, useProject } from '../screens/hooks';
import { MovedLine } from '../since/MovedLine';
import { RehearsalRow } from '../rehearsal/Offer';
import { useNavBadges } from '../shell/badges';
import { LANDING, useNav, type SpaceItem } from '../shell/nav';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Badge, Group, GroupRow, ICON_INSET, PageHeader, RowIcon, Skeleton, Text } from '../ui';

/**
 * Plan's sentence: for those who read the Schedule, the commitments owed to the client and the key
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
  const commitments = useCommitments();
  const { finish, loading } = useFinish(plan.data?.projectId);
  if (sees) {
    if (!plan.data || !commitments.data || !people.data || loading) return plan.isLoading || commitments.isLoading || people.isLoading || loading ? undefined : null;
    const client = people.data.parties.find((p) => p.kind === 'client') ?? null;
    return ownedPlanSentence(t.m, t.locale, { client, commitments: commitments.data.commitments, finish });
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

function Home({ item }: { item: SpaceItem }) {
  const t = useTheme();
  const { projectRole, project } = useSession();
  const badges = useNavBadges();
  // Opening Plan or Run keeps the registers current, for the managers (docs/spaces-and-registers.md section 8).
  usePrepareRegisters();
  const label = item.label(t.m);
  return (
    <View>
      <PageHeader title={label} />
      <View style={{ gap: space[4], marginBottom: space[6] }}>
        {item.key === 'plan' ? (
          <>
            <PlanAnswer />
            <PlanThings />
          </>
        ) : item.key === 'run' ? (
          <WorkCard answer since={project ? <MovedLine projectId={project.id} space="run" /> : undefined} />
        ) : null}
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
              trailing={badge ? <Badge count={badge.count} strong={badge.strong} /> : undefined}
              description={badge?.label}
              href={page.href}
            />
          );
        })}
        {/* The rehearsal room is a row of Plan's home, for the managers (docs/foresight.md section 3.1). */}
        {item.key === 'plan' ? <RehearsalRow /> : null}
      </Group>
    </View>
  );
}

/** /plan and /run. A space the person does not have opens Today; one without a home of its own opens its one page. */
export function SpaceHome({ space: key }: { space: 'plan' | 'run' }) {
  const { spaces } = useNav();
  const item = spaces.find((s) => s.key === key);
  if (!item) return <Redirect href={LANDING as Href} />;
  if (!item.home) return <Redirect href={item.href as Href} />;
  return <Home item={item} />;
}
