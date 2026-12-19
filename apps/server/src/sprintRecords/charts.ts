/**
 * The agile charts' figures (docs/delivery-and-agile.md section 12), worked out by packages/domain from
 * the records as the reader reads them: the burndown of a sprint, done per sprint, and each release's
 * forecast with its progress sprint by sprint. The app draws them and a report's files draw them from
 * the same figures, through the same layouts of packages/charts.
 */
import { burndown, finishedOn, flowReleaseForecasts, lastWholeWeeks, releaseAxis, releaseForecasts, releaseProgress, velocity, type Burndown, type ReleaseForecast, type ReleaseProgressPoint, type Velocity } from '@almodeer/domain';
import type { AgileRecords, ReleaseRecord, SprintRecord } from './load';

/** A sprint's burndown on the project's day, from the items' history. */
export function burndownOf(records: AgileRecords, sprint: SprintRecord): Burndown {
  return burndown(
    { id: sprint.id, number: sprint.number, startsOn: sprint.startsOn, endsOn: sprint.endsOn, state: sprint.state, startedAt: sprint.startedAt, closedAt: sprint.closedAt, closedOn: sprint.closedOn },
    records.rows,
    records.today,
    records.setup.estimates,
    records.calendar,
  );
}

/** Done per sprint, the last six closed sprints. */
export function velocityOf(records: AgileRecords): Velocity {
  return velocity(records.sprints, records.setup.estimates);
}

/** Each release's forecast, in release order: from the points done per sprint, or in continuous flow from the items finished per week (section 14.4). */
export function forecastsOf(records: AgileRecords): ReleaseForecast[] {
  const releases = records.releases.map((r) => ({ id: r.id, number: r.number, name: r.name, milestoneId: r.milestoneId, plannedOn: r.plannedOn, deliveredOn: r.deliveredOn }));
  const items = records.items.map((i) => ({ id: i.id, releaseId: i.releaseId, estimateTenths: i.estimateTenths, done: i.category === 'done' }));
  if (records.cadence === 'flow') return flowReleaseForecasts({ today: records.today, releases, items, finished: finishedOn(records.rows), calendar: records.calendar });
  return releaseForecasts({
    today: records.today,
    releases,
    items,
    sprints: records.sprints,
    estimates: records.setup.estimates,
    sprintWeeks: records.setup.sprintWeeks,
    calendar: records.calendar,
  });
}

/** A release with its forecast, its milestone's due date and clause, and its progress sprint by sprint. */
export interface ReleaseChart {
  release: ReleaseRecord;
  forecast: ReleaseForecast;
  progress: ReleaseProgressPoint[];
  /** The sprints' last days on its chart's axis. */
  axis: { number: number; endsOn: string }[];
}

export function releaseCharts(records: AgileRecords): ReleaseChart[] {
  const forecasts = forecastsOf(records);
  return records.releases.map((release) => {
    const forecast = forecasts.find((f) => f.releaseId === release.id)!;
    // In continuous flow there are no sprints to draw by: the last six whole weeks instead (section 14.4).
    const periods = records.cadence === 'flow' ? lastWholeWeeks(records.today, records.calendar) : records.sprints;
    return {
      release,
      forecast,
      progress: releaseProgress(release.id, records.rows, periods, records.today, forecast.unit, records.calendar),
      axis: releaseAxis(periods, forecast, records.setup.sprintWeeks, records.today, records.calendar),
    };
  });
}
