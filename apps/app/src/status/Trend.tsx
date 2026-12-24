/**
 * The project's confidence trend on Run → Commitments, for the project manager and the co-manager
 * only (docs/reports-and-sponsor.md section 5.5; decision E39): each week, how many commitments'
 * latest check-in is at risk or will miss. Counts only, never by person. With check-ins in fewer
 * than three weeks no line is drawn, and the card says how many there are and over how many weeks.
 * Nobody else is shown it: a team member sees each commitment's own trend beside its name.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { formatDate, interpolate, trendPoint, trendTitle, trendTooFewLine } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Card, Skeleton, Text } from '../ui';
import { TrendLine } from '../visuals';
import { useManages, useTrend } from './data';

/** The card the trend stands on: its title says the answer, with a muted line under it for what the drawing is of. */
function TrendCard({ title, note, titleTestID, children }: { title: string; note?: string; titleTestID?: string; children: ReactNode }) {
  const phone = useTheme().layout === 'phone';
  return (
    <Card padding={phone ? space[5] : space[6]}>
      <View style={{ gap: space[3] }} testID="project-trend">
        <Text variant="headline" level={2} testID={titleTestID}>
          {title}
        </Text>
        {note ? (
          <Text variant="footnote" tone="muted" testID="project-trend-note">
            {note}
          </Text>
        ) : null}
        {children}
      </View>
    </Card>
  );
}

export function ProjectTrend() {
  const t = useTheme();
  const manages = useManages();
  const trend = useTrend();
  if (!manages) return null;
  if (trend.isPending) return <Skeleton height={120} />;
  if (!trend.data) return null;
  const d = trend.data;
  const tooFew = trendTooFewLine(t.locale, d);
  if (tooFew || d.points.length === 0) {
    return (
      <TrendCard title={t.m.reporting.trend.title}>
        <Text variant="body" testID="project-trend-few">
          {tooFew}
        </Text>
      </TrendCard>
    );
  }
  const title = trendTitle(t.locale, d.points);
  const summary = [interpolate(t.m.sponsor.trend.summary, { first: formatDate(t.locale, d.points[0]!.weekOf, 'long') }), ...d.points.map((p) => trendPoint(t.locale, p))].join(t.locale === 'ar' ? '؛ ' : '; ');
  return (
    <TrendCard title={title} note={t.m.reporting.trend.title} titleTestID="project-trend-title">
      <TrendLine points={d.points} title={title} summary={summary} />
    </TrendCard>
  );
}
