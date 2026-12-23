/**
 * The project's confidence trend on Run → Commitments, for the project manager and the co-manager
 * only (docs/reports-and-sponsor.md section 5.5; decision E39): each week, how many commitments'
 * latest check-in is at risk or will miss. Counts only, never by person. With check-ins in fewer
 * than three weeks no line is drawn, and the card says how many there are and over how many weeks.
 * Nobody else is shown it: a team member sees each commitment's own trend beside its name.
 */
import { formatDate, interpolate, trendPoint, trendTitle, trendTooFewLine } from '@almodeer/i18n';
import { VisualCard } from '../overview/TodayVisuals';
import { useTheme } from '../theme/ThemeProvider';
import { Skeleton, Text } from '../ui';
import { TrendLine } from '../visuals';
import { useManages, useTrend } from './data';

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
      <VisualCard title={t.m.reporting.trend.title} testID="project-trend">
        <Text variant="body" testID="project-trend-few">
          {tooFew}
        </Text>
      </VisualCard>
    );
  }
  const title = trendTitle(t.locale, d.points);
  const summary = [interpolate(t.m.sponsor.trend.summary, { first: formatDate(t.locale, d.points[0]!.weekOf, 'long') }), ...d.points.map((p) => trendPoint(t.locale, p))].join(t.locale === 'ar' ? '؛ ' : '; ');
  return (
    <VisualCard title={title} note={t.m.reporting.trend.title} testID="project-trend" titleTestID="project-trend-title">
      <TrendLine points={d.points} title={title} summary={summary} />
    </VisualCard>
  );
}
