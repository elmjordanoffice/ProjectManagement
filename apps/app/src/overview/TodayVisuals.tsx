/**
 * The visuals under Today's cards, and the ones Plan's and Run's homes open with (docs/redesign.md
 * section 3): the work bar, the milestone track, the people who need the reader and the next thing
 * coming. Each sits on a card whose title states its answer, draws only what the reader already
 * reads, and opens what is behind it. A visual whose data the reader's role does not read is not
 * drawn at all.
 */
import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { WorkPartKind } from '@almodeer/charts';
import { space } from '@almodeer/tokens';
import { useCommitments } from '../commitments/data';
import { waitingOnMe } from '../commitments/waiting';
import { usePlan } from '../plan/data';
import { useFinish } from '../plan/finish';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Skeleton, Text } from '../ui';
import { ArrowRightIcon } from '../ui/icons';
import { MilestoneTrack, WorkBar } from '../visuals';
import { milestoneTrackEmpty } from '../visuals/names';
import { clauseOf, runSentence, workSentence, trackMilestones, trackTitle, workState, type WorkState } from './answers';

/** A visual on its card: the title that states its answer, the visual, and at most one link to the detail behind it. */
export function VisualCard({
  title,
  note,
  moved,
  children,
  more,
  testID,
  titleTestID,
  grow,
}: {
  title: string;
  /** A muted line under the title, for what the visual says beside the answer. */
  note?: string;
  /** The line under the title saying what moved since the reader last opened the space (docs/design-system.md section 14.5). */
  moved?: ReactNode;
  children?: ReactNode;
  more?: { label: string; onPress: () => void };
  testID?: string;
  /** Names the title alone, where a check reads the sentence without the visual's labels. */
  titleTestID?: string;
  /** Shares a row with the card beside it. */
  grow?: boolean;
}) {
  const phone = useTheme().layout === 'phone';
  return (
    <Card padding={phone ? space[5] : space[6]} style={grow ? GROW : undefined}>
      <View style={{ gap: space[3] }} testID={testID}>
        <Text variant="headline" level={2} testID={titleTestID}>
          {title}
        </Text>
        {note ? (
          <Text variant="footnote" tone="muted" testID={testID ? `${testID}-note` : undefined}>
            {note}
          </Text>
        ) : null}
        {moved}
        {children}
        {more ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={more.label} variant="quiet" size="small" icon={ArrowRightIcon} iconEnd iconDirectional onPress={more.onPress} />
          </View>
        ) : null}
      </View>
    </Card>
  );
}

/** A card in a row shares the row's width with the card beside it. */
const GROW = { flexGrow: 1, flexBasis: 0, minWidth: 0 } as const;

/** A card's place while its data loads, shaped like a title over a visual. */
export function LoadingCard({ grow }: { grow?: boolean }) {
  return (
    <Card style={grow ? GROW : undefined}>
      <View aria-busy style={{ gap: space[3] }}>
        <Skeleton width="55%" />
        <Skeleton height={44} />
      </View>
    </Card>
  );
}

/**
 * The work bar's figures, from the commitments and the plan's start dates, for those who read both.
 * The sponsor counts the dated reasons only. 'loading' while either loads; null for a role that reads
 * neither, or when one failed to load.
 */
export function useWork(): { state: WorkState; waiting: { personId: string; taskIds: string[] }[] } | null | 'loading' {
  const { projectRole } = useSession();
  const commitments = useCommitments();
  const plan = usePlan();
  const data = commitments.data;
  const snapshot = plan.data;
  return useMemo(() => {
    if (!data || !snapshot) return commitments.isLoading || plan.isLoading ? 'loading' : null;
    const state = workState(data.commitments, data.today, projectRole === 'sponsor');
    return { state, waiting: waitingOnMe(data, state.troubleIds) };
  }, [data, snapshot, commitments.isLoading, plan.isLoading, projectRole]);
}

/**
 * Where a part of the bar opens the commitments behind it: the list kept to that part by the same
 * rule the bar counts by (workPlace), so it holds exactly the commitments the part counts.
 */
export function partList(...parts: WorkPartKind[]): Href {
  return `/run/commitments?view=list&work=${parts.join(',')}`;
}

/**
 * The work bar, titled with how many of the commitments planned to have started are late and at risk: its answer on
 * Today. On Run's home (`answer`) its title is Run's sentence, which goes on to the people waiting on
 * the reader's own, so the space's answer is said once.
 */
export function WorkCard({ grow, answer, since }: { grow?: boolean; answer?: boolean; since?: ReactNode }) {
  const t = useTheme();
  const router = useRouter();
  const work = useWork();
  if (work === 'loading') return <LoadingCard grow={grow} />;
  if (!work) return null;
  const { state } = work;
  const title = answer ? runSentence(t.m, t.locale, state, work.waiting.length) : workSentence(t.m, t.locale, state);
  return (
    <VisualCard title={title} testID="work-card" grow={grow} moved={since}>
      {state.started > 0 ? <WorkBar counts={state.counts} title={title} onPartPress={(kind) => router.push(partList(kind))} /> : null}
    </VisualCard>
  );
}

/**
 * The milestone track, with the contract date, for those who read the Schedule; a milestone opens its
 * task. Its title says when the project is expected to finish, each date with what it rests on and its
 * distance from the contract date. On Plan's home (`answer`) the title is Plan's sentence instead, and
 * the finish is the muted line under it (docs/spaces-and-registers.md section 6.9). Every milestone is
 * drawn on the day it was done or the day it is expected, as on the sponsor's home, never on the
 * untouched plan.
 */
export function TrackCard({ answer, since }: { answer?: string; since?: ReactNode }) {
  const t = useTheme();
  const plan = usePlan();
  const sheet = useTaskSheet();
  const snapshot = plan.data;
  const { finish, loading } = useFinish(snapshot?.projectId);
  if (plan.isLoading || (snapshot && loading)) return <LoadingCard />;
  if (!snapshot) return null;
  const key = snapshot.keyDate;
  const milestones = trackMilestones(snapshot, finish);
  // With no milestone yet, only those who edit the Schedule are asked to add one.
  const title = milestones.length === 0 ? milestoneTrackEmpty({ m: t.m, locale: t.locale }, snapshot.canEdit) : trackTitle(t.m, t.locale, finish, milestones);
  const contractDate = key?.deadline ?? snapshot.contractFinish;
  return (
    <VisualCard title={answer ?? title} note={answer ? title : undefined} moved={since} testID="track-card">
      {milestones.length > 0 ? (
        <MilestoneTrack
          milestones={milestones}
          today={snapshot.today}
          contractDate={contractDate}
          contractClause={key ? clauseOf(key.source) : null}
          title={title}
          dates="expected"
          onMilestonePress={(id) => sheet.open(id)}
        />
      ) : null}
    </VisualCard>
  );
}
