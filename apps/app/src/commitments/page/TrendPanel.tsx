import { useMemo } from 'react';
import { View } from 'react-native';
import { countsBegin, estimateTextWidth, weekCounts } from '@almodeer/charts';
import { trendHeard, trendTitle, trendTooFewLine, type CommitmentPageWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Drawing, Shapes } from '../../drawings';
import { Loading, NotLoaded, Panel, useLook, Words } from '../../kit';

type TrendRead = AppRouterOutputs['status']['trend'];

export interface TrendPanelProps {
  w: CommitmentPageWords;
  /** As far as it has been read. */
  read: { data: TrendRead | undefined; error: unknown; refetch: () => void };
  onClose: () => void;
}

/** How many commitments their owners say are at risk or will miss, week by week. Counts alone and never whose, for the project's managers. */
export function TrendPanel({ w, read: { data, error, refetch }, onClose }: TrendPanelProps) {
  const { locale, m } = useLook();
  const tooFew = data ? trendTooFewLine(locale, data) : null;
  return (
    <Panel open onClose={onClose} title={w.tools.trend}>
      {data ? (
        <View testID="project-trend" style={{ gap: tooFew ? 6 : 24 }}>
          <View testID={tooFew ? 'project-trend-few' : 'project-trend-title'}>
            <Words as="name" weight="600">
              {tooFew ?? trendTitle(locale, data.points)}
            </Words>
          </View>
          {tooFew ? <Words tone="mute">{m.sponsor.trend.starts}</Words> : <Weeks w={w} points={data.points} />}
        </View>
      ) : error ? (
        <NotLoaded error={error} onRetry={refetch} />
      ) : (
        <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height: 120 }]} />
      )}
    </Panel>
  );
}

function Weeks({ w, points }: { w: CommitmentPageWords; points: TrendRead['points'] }) {
  const { locale, scale, m } = useLook();
  const counts = useMemo(() => points.map((p) => p.count), [points]);
  const last = points.length - 1;
  const dayOf = (at: number) => (at === last ? m.sponsor.trend.thisWeek : w.day(points[at]!.weekOf));
  const wide = (words: string) => Math.ceil(estimateTextWidth(words, 13.2 * scale)) + 2;
  const line = 18 * scale;
  return (
    <Drawing
      said={trendHeard(locale, points, countsBegin(counts))}
      draw={({ width }) => {
        const drawn = weekCounts(counts, { width, over: line + 4, countWidth: (at) => wide(w.number(counts[at]!)), dayWidth: (at) => wide(dayOf(at)) });
        return {
          height: drawn.foot + 8 + line * (locale === 'ar' ? 1.25 : 1),
          over: <Shapes of={drawn.shapes} />,
          labels: [
            ...drawn.counts.map(({ at, s, a }) => ({
              key: `count ${at}`, s, a, y: drawn.foot - drawn.tall(counts[at]!) - line - 3, w: width, silent: true, bare: true,
              words: (
                <Words as="small" weight="600" piece>
                  {w.number(counts[at]!)}
                </Words>
              ),
            })),
            ...drawn.days.map(({ at, s, a }) => ({
              key: `day ${at}`, s, a, y: drawn.foot + 8, w: width, silent: true, bare: true,
              words: (
                <Words as="small" tone="mute" piece>
                  {dayOf(at)}
                </Words>
              ),
            })),
          ],
        };
      }}
    />
  );
}
