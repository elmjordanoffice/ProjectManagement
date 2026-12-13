/**
 * The agile charts' figures (docs/delivery-and-agile.md section 12), worked out by packages/domain from
 * the records as the reader reads them: the burndown of a sprint, done per sprint, and each release's
 * forecast with its progress sprint by sprint. The app draws them and a report's files draw them from
 * the same figures, through the same layouts of packages/charts.
 */
import { burndown, releaseForecasts, releaseProgress, velocity, type Burndown, type ReleaseForecast, type ReleaseProgressPoint, type Velocity } from '@almodeer/domain';
import type { AgileRecords, ReleaseRecord, SprintRecord } from './load';

/** The sprint a page opens on: the active one, else the next planned, else the latest closed. */
export function currentSprint(records: Pick<AgileRecords, 'sprints'>): SprintRecord | null {
  const active = records.sprints.find((s) => s.state === 'active');
  if (active) return active;
  const planned = records.sprints.filter((s) => s.state === 'planned').sort((a, b) => a.startsOn.localeCompare(b.startsOn))[0];
  return planned ?? records.sprints.filter((s) => s.state === 'closed').sort((a, b) => a.endsOn.localeCompare(b.endsOn)).at(-1) ?? null;
}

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

/** Each release's forecast, in release order. */
export function forecastsOf(records: AgileRecords): ReleaseForecast[] {
  return releaseForecasts({
    today: records.today,
    releases: records.releases.map((r) => ({ id: r.id, number: r.number, name: r.name, milestoneId: r.milestoneId, plannedOn: r.plannedOn, deliveredOn: r.deliveredOn })),
    items: records.items.map((i) => ({ id: i.id, releaseId: i.releaseId, estimateTenths: i.estimateTenths, done: i.category === 'done' })),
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
}

export function releaseCharts(records: AgileRecords): ReleaseChart[] {
  const forecasts = forecastsOf(records);
  return records.releases.map((release) => {
    const forecast = forecasts.find((f) => f.releaseId === release.id)!;
    return { release, forecast, progress: releaseProgress(release.id, records.rows, records.sprints, records.today, forecast.unit, records.calendar) };
  });
}
