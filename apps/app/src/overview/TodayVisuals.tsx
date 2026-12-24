/**
 * The visual Plan's home opens with (docs/redesign.md section 3), the milestone track, and the card that it and the
 * other pages' visuals sit on: its title states the answer, and it draws only what the reader already reads. A visual
 * whose data the reader's role does not read is not drawn at all.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { usePlan } from '../plan/data';
import { useFinish } from '../plan/finish';
import { useTaskSheet } from '../plan/TaskSheet';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Skeleton, Text } from '../ui';
import { ArrowRightIcon } from '../ui/icons';
import { MilestoneTrack } from '../visuals';
import { milestoneTrackEmpty } from '../visuals/names';
import { clauseOf, trackMilestones, trackTitle } from './answers';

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
