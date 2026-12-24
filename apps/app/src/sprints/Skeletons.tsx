/**
 * Run → Sprint and Plan → Backlog while they load (docs/delivery-and-agile.md section 12; docs/design-system.md
 * section 9, Skeleton): each shaped like the page it stands in for, the title, the visual card shaped like
 * its chart or its release bars, then rows, so nothing shifts when the content arrives. Still under
 * reduced motion, and announced once as loading.
 */
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { CHART_HEIGHT, ChartSkeleton } from '../rituals/Charts';
import { Card, Skeleton } from '../ui';

function Title() {
  return (
    <View style={{ gap: space[2], marginBottom: space[2] }}>
      <Skeleton width={180} height={12} />
      <Skeleton width={220} height={36} round={radius.s} />
    </View>
  );
}

function Rows({ count }: { count: number }) {
  return (
    <Card padding={space[2]}>
      <View style={{ gap: space[2] }}>
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={{ gap: space[1], padding: space[3] }}>
            <Skeleton width={48} height={10} />
            <Skeleton width="70%" height={18} />
            <Skeleton width="45%" height={12} />
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Run → Sprint loading: its title, the burndown's card shaped like the chart, and the rows under it. */
export function SprintSkeleton() {
  const t = useTheme();
  return (
    <View aria-busy aria-label={t.m.common.loading} role="progressbar" style={{ gap: space[4] }} testID="sprint-skeleton">
      <Title />
      <ChartSkeleton kind="line" height={CHART_HEIGHT.burndown[t.layout]} />
      <Rows count={2} />
    </View>
  );
}

/** Plan → Backlog loading: its title, the sentence's card with a bar per release, and the first rows. */
export function BacklogSkeleton() {
  const t = useTheme();
  const thick = t.layout === 'phone' ? 12 : 16;
  return (
    <View aria-busy aria-label={t.m.common.loading} role="progressbar" style={{ gap: space[4] }} testID="backlog-skeleton">
      <Title />
      <Skeleton width={t.layout === 'phone' ? '100%' : 360} height={40} round={radius.pill} />
      <Card>
        <View style={{ gap: space[3] }}>
          <Skeleton width="75%" height={20} />
          <Skeleton width="50%" height={20} />
          {[0.62, 0.38].map((f, i) => (
            <View key={i} style={{ gap: space[1], marginTop: space[1] }}>
              <Skeleton width={140} height={12} />
              <View style={{ flexDirection: 'row', gap: 2 }}>
                <Skeleton width={`${Math.round(f * 100)}%`} height={thick} round={2} />
              </View>
            </View>
          ))}
        </View>
      </Card>
      <Skeleton width={100} height={18} />
      <Rows count={3} />
    </View>
  );
}
