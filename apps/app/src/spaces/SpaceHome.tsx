/**
 * A space's home on a phone (docs/redesign.md sections 3 and 4): the space's large title, its one
 * answer, then its pages as an inset grouped list, each with its icon, its line and anything there
 * that needs the person, and a chevron to push it. Plan answers "Are we on track?" with the milestone
 * track, Run "Where do we stand?" with the work bar, each titled with its answer, so the answer is
 * said once. A role that reads neither the Schedule nor the commitments gets the one sentence it may
 * read (docs/spaces-and-registers.md section 3.2), and the pages.
 */
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { usePartyCommitments } from '../commitments/data';
import { guestPlanSentence, teamPlanSentence } from '../overview/answers';
import { TrackCard, WorkCard } from '../overview/TodayVisuals';
import { useSeesPlan } from '../plan/data';
import { PlanThings } from '../registers/PlanThings';
import { usePrepareRegisters } from '../registers/data';
import { usePeople, useProject } from '../screens/hooks';
import { useNavBadges } from '../shell/badges';
import { LANDING, useNav, type SpaceItem } from '../shell/nav';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Badge, Group, GroupRow, ICON_INSET, PageHeader, RowIcon, Skeleton, Text } from '../ui';

/**
 * Plan's answer for those who do not read the Schedule: their side's commitments with ours, for a
 * client's or vendor's representative, or the contract's date and the team. Null for those who read
 * the Schedule, whose answer is the track; undefined while it loads.
 */
function usePlanSentence(): string | null | undefined {
  const t = useTheme();
  const { projectRole } = useSession();
  const sees = useSeesPlan();
  const guest = projectRole === 'client_rep' || projectRole === 'vendor_rep';
  const party = usePartyCommitments(guest);
  const project = useProject();
  const people = usePeople();
  if (sees) return null;
  if (guest) return party.data ? guestPlanSentence(t.m, t.locale, party.data) : party.isLoading ? undefined : null;
  if (!people.data || !project.data) return people.isLoading || project.isLoading ? undefined : null;
  const parties = people.data.parties.filter((p) => p.people.length > 0);
  return teamPlanSentence(t.m, t.locale, project.data.finishesOn, parties.reduce((n, p) => n + p.people.length, 0), parties.length);
}

/** The sentence a home opens with, or its place while it loads. */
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

function Home({ item }: { item: SpaceItem }) {
  const t = useTheme();
  const { projectRole } = useSession();
  const badges = useNavBadges();
  const planSentence = usePlanSentence();
  // Opening Plan or Run keeps the registers current, for the managers (docs/spaces-and-registers.md section 8).
  usePrepareRegisters();
  const label = item.label(t.m);
  return (
    <View>
      <PageHeader title={label} />
      <View style={{ gap: space[4], marginBottom: space[6] }}>
        {item.key === 'plan' ? (
          <>
            <Sentence text={planSentence} />
            <TrackCard />
            <PlanThings />
          </>
        ) : item.key === 'run' ? (
          <WorkCard />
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
      </Group>
    </View>
  );
}

/** /space/plan and /space/run. A space the person does not have, or one with a single page, opens where its tab would. */
export default function SpaceHome() {
  const params = useLocalSearchParams<{ space: string }>();
  const { spaces } = useNav();
  const item = spaces.find((s) => s.key === params.space);
  if (!item) return <Redirect href={LANDING} />;
  if (item.pages.length < 2) return <Redirect href={item.phoneHref as Href} />;
  return <Home item={item} />;
}
