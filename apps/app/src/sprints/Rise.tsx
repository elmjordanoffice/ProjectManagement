/** A release on its way: what each sprint left done, and in outline what is still to come at the pace so far, against its milestone's day. */
import type { ReactNode } from 'react';
import { layRise, stepsAhead, type BurnupInput } from '@almodeer/charts';
import { addDays, type FlowReleaseForecast, type ReleaseForecast } from '@almodeer/domain';
import { clauseNumber, releaseListRows, releaseTitle, type SprintPageWords } from '@almodeer/i18n';
import { Drawing, type Label } from '../drawings/Drawing';
import { placed, useWorkRoom } from '../drawings/chain/shared';
import { Shapes } from '../drawings/Shapes';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { Drawn, LARGE } from './Points';

/** A release's forecast, by its sprints or, where work flows, by its weeks. */
export type Forecast = ReleaseForecast & Partial<Pick<FlowReleaseForecast, 'flow'>>;

/** The last days of the sprints, or the weeks, that the likely date was reached by. */
export function daysAhead(forecast: Forecast, chart: Pick<BurnupInput, 'sprints'>, today: string): string[] {
  const { likely, sprintsNeeded, flow } = forecast;
  if (!likely) return [];
  const needed = flow ? (flow.weeksNeeded ?? 0) : (sprintsNeeded ?? 0);
  if (flow) return Array.from({ length: needed }, (_, i) => addDays(likely, -7 * (needed - 1 - i))).filter((day) => day > today);
  return (chart.sprints ?? [])
    .map(({ endsOn }) => endsOn)
    .filter((day) => day > today && day <= likely)
    .slice(-needed);
}

export function Rise({ forecast, chart, due, stands, w, today, tall }: { forecast: Forecast; chart: BurnupInput; due: { date: string; clause: string | null } | null; /** How far the likely day is from the day it is due. */ stands: { words: string; late: boolean } | null; w: SprintPageWords; today: string; tall: number }) {
  const { locale, scale } = useLook();
  const roomOf = useWorkRoom();
  const { one, release: r } = w.backlog;
  const running = forecast.case !== 'delivered';
  const size = w.workSize(forecast.unit, forecast.scope);
  const first = chart.points[0]?.scope ?? forecast.scope;
  const each = forecast.flow ? forecast.flow.perWeek : forecast.perSprint;
  const days = daysAhead(forecast, chart, today);
  const ahead = forecast.case === 'forecast' && each ? stepsAhead({ each, done: forecast.done, scope: forecast.scope, before: forecast.leftWithBefore - forecast.left }, days) : [];
  const sprints = chart.sprints ?? [];
  const names = [...chart.points.slice(1).map(({ day }) => day), ...ahead.map(({ day }) => day)].map((day) => {
    const sprint = sprints.find(({ endsOn }) => endsOn >= day);
    return sprint && !forecast.flow ? w.sprint({ number: sprint.number, name: null }) : w.day(day);
  });
  const likely = forecast.likely && ahead.length ? w.fill(one.likely, { date: w.day(forecast.likely) }) : null;
  const lines: Record<string, string | null> = {
    done: w.fill(one.done, { n: w.n(forecast.done) }),
    likely: likely && stands ? `${likely}${w.comma}${stands.words}` : likely,
  };
  const words = (key: string): ReactNode => {
    if (key === 'scope')
      return (
        <Words as="small" tone="mute" piece>
          {first === forecast.scope ? size : w.fill(one.changed, { now: size, was: w.n(first) })}
        </Words>
      );
    if (key === 'due' && due)
      return (
        <Words as="small" weight="600" piece={scale < LARGE}>
          {due.clause ? w.fill(r.dueBy, { date: w.day(due.date), clause: clauseNumber(due.clause) }) : w.fill(r.due, { date: w.day(due.date) })}
        </Words>
      );
    if (key === 'today')
      return (
        <Words as="small" weight="600" tone="today" piece>
          {one.today}
        </Words>
      );
    if (key === 'done' || key === 'inside' || key === 'likely')
      return (
        <Words as="note" weight="600" tone={key === 'inside' ? 'paper' : key === 'likely' && stands?.late ? 'lateInk' : 'ink'} piece>
          {lines[key === 'inside' ? 'done' : key]}
        </Words>
      );
    const name = names[Number(key.slice(4))];
    return name ? (
      <Words as="small" tone="mute" piece>
        {name}
      </Words>
    ) : null;
  };
  return (
    <Drawn
      name={one.title[forecast.unit]}
      rows={releaseListRows(locale, forecast)}
      under={
        ahead.length ? (
          <Words as="note" tone="mute">
            {one.outline}
          </Words>
        ) : null
      }
    >
      <Drawing
        said={releaseTitle(locale, forecast, due?.date ?? null)}
        draw={(room) => {
          const laid = layRise(roomOf(room), { points: chart.points, ahead, today: running ? today : null, due: due?.date ?? null }, tall);
          let { height } = laid;
          const labels: Label[] = placed(laid.places, words).map((label) => (label.key === 'inside' ? { ...label, bare: true } : label));
          for (const key of laid.unsaid) {
            if (!lines[key]) continue;
            labels.push({
              key: `foot:${key}`,
              s: 0,
              y: height + 4,
              w: room.width,
              words: (
                <Words as="note" weight="600" tone={key === 'likely' && stands?.late ? 'lateInk' : 'ink'}>
                  {lines[key]}
                </Words>
              ),
            });
            height += 4 + (room.sizeOf(`foot:${key}`)?.height ?? 22);
          }
          return { height, under: <Shapes of={laid.shapes} />, labels };
        }}
      />
    </Drawn>
  );
}
