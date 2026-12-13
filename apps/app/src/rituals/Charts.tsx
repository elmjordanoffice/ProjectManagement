/**
 * The agile charts' cards (docs/delivery-and-agile.md section 12; docs/design-system.md section 14.5):
 * each titled by its answer, with the line under it, its drawing, and "Show as a list" for its values
 * in reading order. Loading is a skeleton shaped like the chart, still; with too little data the title
 * says what is missing and nothing is drawn. Nothing here animates, so reduced motion reads the same.
 */
import { useState } from 'react';
import { View } from 'react-native';
import {
  burndownListRows,
  burndownTextEquivalent,
  burndownTitle,
  burndownUnderLine,
  burnupMarkWords,
  releaseListRows,
  releaseMethod,
  releaseNameOf,
  releaseTitle,
  releaseUnderLine,
  velocityListRows,
  velocityTitle,
} from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Sheet, Skeleton, Text } from '../ui';
import { ListBulletsIcon, SquaresFourIcon } from '../ui/icons';
import { BurndownChart, BurnupChart, VelocityChart } from '../visuals/AgileCharts';
import type { BurndownView, ReleaseCardView, ReleasesView } from './data';

/** A chart's head: its title, which states its answer, and the line under it. */
function Head({ title, under, testID }: { title: string; under?: string | null; testID?: string }) {
  return (
    <View style={{ gap: space[1] }}>
      <Text variant="headline" level={3} testID={testID}>
        {title}
      </Text>
      {under ? (
        <Text variant="footnote" tone="muted">
          {under}
        </Text>
      ) : null}
    </View>
  );
}

/** The chart or, one tap away, its values in reading order. */
function ChartOrList({ chart, rows, label }: { chart: React.ReactNode; rows: string[]; label: string }) {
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

/** A chart still loading: a still skeleton of its height. */
export function ChartSkeleton({ height }: { height: number }) {
  const t = useTheme();
  return (
    <Card>
      <View aria-busy aria-label={t.m.rituals.charts.loading} style={{ gap: space[3] }}>
        <Skeleton width="60%" height={20} />
        <Skeleton height={height} />
      </View>
    </Card>
  );
}

/** The sprint burndown: "9 points left with 2 working days to go.", the straight line's and additions' line, and the drawing. */
export function BurndownCard({ view }: { view: BurndownView }) {
  const t = useTheme();
  const b = view.figures;
  const title = burndownTitle(t.locale, b, view.sprint.endsOn);
  const drawn = b.case !== 'not_started' && b.case !== 'no_items';
  return (
    <Card>
      <View style={{ gap: space[3] }}>
        <Head title={title} under={burndownUnderLine(t.locale, b)} testID="burndown-title" />
        {drawn ? (
          <ChartOrList
            label={t.m.agile.burndown.name}
            rows={burndownListRows(t.locale, b, view.today)}
            chart={<BurndownChart input={view.chart} name={`${title} ${burndownTextEquivalent(t.locale, b, view.today)}`} />}
          />
        ) : null}
      </View>
    </Card>
  );
}

/** Done per sprint: "The last three sprints finished 13, 18 and 17 points: 16 on average." */
export function VelocityCard({ view }: { view: ReleasesView['velocity'] }) {
  const t = useTheme();
  const v = view.figures;
  const title = velocityTitle(t.locale, v);
  return (
    <Card>
      <View style={{ gap: space[3] }}>
        <Head title={title} under={t.m.agile.velocity.help} testID="velocity-title" />
        {v.sprints.length > 0 ? (
          <ChartOrList label={t.m.agile.velocity.name} rows={velocityListRows(t.locale, v)} chart={<VelocityChart input={view.chart} sprints={v.sprints} name={title} />} />
        ) : null}
      </View>
    </Card>
  );
}

/** A release's card: its forecast against its milestone's due date, the line under it, its progress, and how the forecast is worked out. */
export function ReleaseCard({ card }: { card: ReleaseCardView }) {
  const t = useTheme();
  const [method, setMethod] = useState(false);
  const f = card.forecast;
  const named = { ...f, name: releaseNameOf(t.locale, card) };
  const due = card.milestone?.due ?? null;
  const title = releaseTitle(t.locale, named, due);
  const how = releaseMethod(t.locale, named);
  const words = burnupMarkWords(t.locale, named, due ? { date: due, source: card.milestone?.source ?? null } : null);
  return (
    <Card>
      <View testID={`release-${card.number}`} style={{ gap: space[3] }}>
        <Head title={title} under={releaseUnderLine(t.locale, named)} testID={`release-${card.number}-title`} />
        {f.case !== 'delivered' ? (
          <ChartOrList label={t.m.agile.release.progress} rows={releaseListRows(t.locale, { ...named, number: card.number })} chart={<BurnupChart input={card.chart} words={words} name={`${title} ${releaseUnderLine(t.locale, named)}`} />} />
        ) : null}
        {how ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={t.m.rituals.charts.method} variant="quiet" size="small" onPress={() => setMethod(true)} />
          </View>
        ) : null}
      </View>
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
    </Card>
  );
}

/** The releases tied to milestones, each with its card, for Report → Health (section 3.1), and done per sprint, which each forecast rests on. */
export function ReleaseCards({ releases }: { releases: ReleasesView }) {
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
      <VelocityCard view={releases.velocity} />
    </View>
  );
}
