/**
 * On a milestone's task sheet, "Your private review", for the person who holds one of it
 * (docs/foresight.md section 3.1): it opens the review. Shown to no one else, so the sheet tells no one
 * that a review exists.
 */
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button } from '../ui';
import { LockSimpleIcon } from '../ui/icons';
import { usePrivateReviews } from './data';

export function MilestoneReviewLink({ taskId, onOpen }: { taskId: string; onOpen: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const reviews = usePrivateReviews(false);
  const mine = (reviews.data ?? []).find((r) => r.milestoneTaskId === taskId);
  if (!mine) return null;
  return (
    <View style={{ alignItems: 'flex-start', paddingVertical: space[2] }}>
      <Button
        variant="quiet"
        size="small"
        icon={LockSimpleIcon}
        label={t.m.privateReview.milestoneSheet}
        onPress={() => {
          onOpen();
          router.push(`/today/review/${mine.id}` as Href);
        }}
      />
    </View>
  );
}
