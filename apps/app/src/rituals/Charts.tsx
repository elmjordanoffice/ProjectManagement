/**
 * The agile charts' cards (docs/delivery-and-agile.md section 12; docs/design-system.md section 14.5),
 * each the page's visual card: titled by its answer, with the line under it, its drawing, and "Show as
 * a list" for its values in reading order. The drawings come from packages/charts, the one layout each
 * chart has, which a report's files draw from too. Loading is a skeleton shaped like the chart, still;
 * with too little data the title says what is missing and nothing is drawn. Nothing here animates, so
 * reduced motion reads the same. Run → Sprint, Plan → Backlog, a release's page, sprint planning and
 * Report → Health all show these same cards.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { BurndownInput, BurnupInput, VelocityInput } from '@almodeer/charts';
import type { Burndown, FlowReleaseForecast, ReleaseForecast, Velocity } from '@almodeer/domain';
import {
  burndownListRows,
  burndownTextEquivalent,
  burndownTitle,
  formatDate,
  burndownUnderLine,
  burnupMarkWords,
  flowWeeksSoFar,
  releaseListRows,
  releaseMethod,
  releaseNameOf,
  releaseTitle,
  releaseUnderLine,
  velocityListRows,
  velocityTitle,
} from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { VisualCard } from '../overview/TodayVisuals';
import { Button, Card, Sheet, Skeleton, Text } from '../ui';
import { ListBulletsIcon, SquaresFourIcon } from '../ui/icons';
import { BurndownChart, BurnupChart, VelocityChart } from '../visuals/AgileCharts';

/** The chart or, one tap away, its values in reading order. */
export function ChartOrList({ chart, rows, label }: { chart: ReactNode; rows: string[]; label: string }) {
  const t = useTheme();
  const [list, setList] = useState(false);
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
        <Button
          label={list ? t.m.rituals.charts.showChart : t.m.rituals.charts.showList}
          variant="quiet"
          size="small"
          icon={list ? SquaresFourIcon : ListBulletsIcon}
          aria-expanded={list}
          aria-label={`${list ? t.m.rituals.charts.showChart : t.m.rituals.charts.showList}: ${label}`}
          onPress={() => setList(!list)}
        />
      </View>
      {list ? (
        <View role="list" style={{ gap: space[1] }}>
          {rows.map((r) => (
            <Text key={r} role="listitem" variant="body">
              {r}
            </Text>
          ))}
        </View>
      ) : (
        chart
      )}
    </View>
  );
}

/** How tall each agile chart is drawn at each screen size (docs/delivery-and-agile.md sections 12.1 to 12.3), so its skeleton takes the same room. */
export const CHART_HEIGHT = {
  burndown: { phone: 160, tablet: 200, desktop: 240 },
  velocity: { phone: 160, tablet: 200, desktop: 240 },
  release: { phone: 140, tablet: 160, desktop: 200 },
} as const;

/**
 * A chart still loading, shaped like the card it stands in for (docs/delivery-and-agile.md section 12):
 * the title's line and the line under it, then the drawing's room with its axis and labels, a line's
 * gentle fall or a few bars standing on it. It never moves under reduced motion, and the card keeps its
 * height, so nothing shifts when the chart arrives.
 */
export function ChartSkeleton({ height, kind = 'line' }: { height: number; kind?: 'line' | 'bars' }) {
  const t = useTheme();
  const labels = t.layout === 'phone' ? 3 : 6;
  const bars = [0.55, 0.7, 0.62, 0.8, 0.66, 0.74].slice(0, labels);
  return (
    <Card>
      <View aria-busy role="progressbar" aria-label={t.m.rituals.charts.loading} style={{ gap: space[3] }}>
        <Skeleton width="60%" height={20} />
        <Skeleton width="40%" height={14} />
        <View style={{ height, justifyContent: 'flex-end', gap: space[2], marginTop: space[2] }}>
          {kind === 'bars' ? (
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around' }}>
              {bars.map((f, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: '100%' }}>
                  <Skeleton width={14} height={Math.round((height - 40) * f)} round={2} />
                  <Skeleton width={14} height={Math.round((height - 40) * f * 0.85)} round={2} />
                </View>
              ))}
            </View>
          ) : (
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <Skeleton height={Math.round(height * 0.55)} round={radius.s} />
            </View>
          )}
          <View aria-hidden style={{ height: 1, backgroundColor: t.c.line }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {Array.from({ length: labels }, (_, i) => (
              <Skeleton key={i} width={36} height={10} />
            ))}
          </View>
        </View>
      </View>
    </Card>
  );
}

export interface BurndownCardProps {
  figures: Burndown;
  chart: BurndownInput;
  today: string;
  endsOn: string;
  /** What follows the drawing in the card: the sprint's goal. */
  children?: ReactNode;
  testID?: string;
}

/** The sprint burndown: "9 points left with 2 working days to go.", the straight line's and additions' line, and the drawing. */
export function BurndownCard({ figures, chart, today, endsOn, children, testID }: BurndownCardProps) {
  const t = useTheme();
  const title = burndownTitle(t.locale, figures, endsOn);
  const drawn = figures.case !== 'not_started' && figures.case !== 'no_items';
  return (
    <VisualCard title={title} note={burndownUnderLine(t.locale, figures) ?? undefined} testID={testID} titleTestID="burndown-title">
      {drawn ? (
        <ChartOrList
          label={t.m.agile.burndown.name}
          rows={burndownListRows(t.locale, figures, today)}
          chart={<BurndownChart input={chart} name={`${title} ${burndownTextEquivalent(t.locale, figures, today)}`} />}
        />
      ) : null}
      {children}
    </VisualCard>
  );
}

/** Done per sprint: "The last three sprints finished 13, 18 and 17 points: 16 on average." Its line under the title explains velocity, or, beside planning, says how the plan compares. */
export function VelocityCard({ figures, chart, note, testID }: { figures: Velocity; chart: VelocityInput; note?: string; testID?: string }) {
  const t = useTheme();
  const title = velocityTitle(t.locale, figures);
  return (
    <VisualCard title={title} note={note ?? t.m.agile.velocity.help} testID={testID} titleTestID="velocity-title">
      {figures.sprints.length > 0 ? (
        <ChartOrList label={t.m.agile.velocity.name} rows={velocityListRows(t.locale, figures)} chart={<VelocityChart input={chart} sprints={figures.sprints} name={title} />} />
      ) : null}
    </VisualCard>
  );
}

export interface ReleaseCardProps {
  number: number;
  /** Its own name, or null or "" for "Release {n}" in the reader's language. */
  name: string | null;
  milestone: { due: string | null; source: string | null } | null;
  forecast: ReleaseForecast;
  chart: BurnupInput;
}

/** A release's card: its forecast against its milestone's due date, the line under it, its progress, and how the forecast is worked out. */
export function ReleaseCard({ card, children }: { card: ReleaseCardProps; children?: ReactNode }) {
  const t = useTheme();
  const [method, setMethod] = useState(false);
  const f = card.forecast;
  const named = { ...f, name: releaseNameOf(t.locale, { name: card.name ?? '', number: card.number }) };
  const due = card.milestone?.due ?? null;
  const title = releaseTitle(t.locale, named, due);
  const how = releaseMethod(t.locale, named);
  const marks = burnupMarkWords(t.locale, named, due ? { date: due, source: card.milestone?.source ?? null } : null, (card.chart.sprints ?? []).map((s) => s.number));
  // Continuous flow has no sprints: its periods are the last six whole weeks, each named by the day it ends (section 14.4).
  const words = 'flow' in f ? { ...marks, sprints: (card.chart.sprints ?? []).map((s) => ({ number: s.number, name: formatDate(t.locale, s.endsOn, 'short') })) } : marks;
  return (
    <VisualCard
      title={title}
      note={'flow' in f && f.case === 'too_early' ? flowWeeksSoFar(t.locale, (f as FlowReleaseForecast).flow.weeks) : f.plannedOn ? releaseUnderLine(t.locale, named) : undefined}
      testID={`release-${card.number}`}
      titleTestID={`release-${card.number}-title`}
    >
      {f.case !== 'delivered' ? (
        <ChartOrList
          label={t.m.agile.release.progress}
          rows={releaseListRows(t.locale, { ...named, number: card.number })}
          chart={<BurnupChart input={card.chart} words={words} name={`${title} ${releaseUnderLine(t.locale, named)}`} />}
        />
      ) : null}
      {how ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={t.m.rituals.charts.method} variant="quiet" size="small" onPress={() => setMethod(true)} />
        </View>
      ) : null}
      {children}
      {how ? (
        <Sheet open={method} onClose={() => setMethod(false)} title={how.title}>
          <View style={{ gap: space[3] }}>
            {how.lines.map((l) => (
              <Text key={l.lead} variant="body">
                <Text variant="body" weight="600">
                  {l.lead}
                </Text>{' '}
                {l.body}
              </Text>
            ))}
            <Text variant="footnote" tone="muted">
              {how.closing}
            </Text>
          </View>
        </Sheet>
      ) : null}
    </VisualCard>
  );
}

/**
 * The releases tied to milestones, each with its card, for Report → Health (section 3.1), and done per
 * sprint, which each forecast rests on; in continuous flow, which has no sprint, the forecast rests on
 * the items finished per week, which its method says, and there is no done per sprint.
 */
export function ReleaseCards({ releases }: { releases: { releases: (ReleaseCardProps & { id: string })[]; velocity: { figures: Velocity; chart: VelocityInput } | null } }) {
  const t = useTheme();
  const tied = releases.releases.filter((r) => r.milestone !== null);
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="title2" level={2}>
        {t.m.rituals.charts.releases}
      </Text>
      {tied.length === 0 ? (
        <Text variant="body" tone="muted">
          {t.m.rituals.charts.noRelease}
        </Text>
      ) : (
        tied.map((r) => <ReleaseCard key={r.id} card={r} />)
      )}
      {releases.velocity ? <VelocityCard figures={releases.velocity.figures} chart={releases.velocity.chart} /> : null}
    </View>
  );
}
