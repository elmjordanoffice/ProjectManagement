/**
 * The agile charts as the app draws them (docs/delivery-and-agile.md section 12): each chart's figures,
 * which its title, its text equivalent and its list are worded from, and its input to packages/charts,
 * the same a report's files draw from. Counts of the team's work only: nothing here is by person.
 */
import type { BurndownInput, BurnupInput, VelocityInput } from '@almodeer/charts';
import type { Burndown, ReleaseForecast, Velocity } from '@almodeer/domain';
import { burndownOf, releaseCharts, velocityOf } from './charts';
import { burndownInput, burnupInput, velocityInput } from './chartInputs';
import type { AgileRecords, SprintRecord } from './load';

export interface BurndownView {
  sprint: Pick<SprintRecord, 'id' | 'number' | 'name' | 'goal' | 'startsOn' | 'endsOn' | 'state'>;
  figures: Burndown;
  chart: BurndownInput;
  today: string;
}

export function burndownView(records: AgileRecords, sprint: SprintRecord): BurndownView {
  const figures = burndownOf(records, sprint);
  return {
    sprint: { id: sprint.id, number: sprint.number, name: sprint.name, goal: sprint.goal, startsOn: sprint.startsOn, endsOn: sprint.endsOn, state: sprint.state },
    figures,
    chart: burndownInput(figures, records.today, records.calendar),
    today: records.today,
  };
}

export interface VelocityView {
  figures: Velocity;
  chart: VelocityInput;
}

export function velocityView(records: AgileRecords): VelocityView {
  const figures = velocityOf(records);
  return { figures, chart: velocityInput(figures) };
}

export interface ReleaseCard {
  id: string;
  number: number;
  /** Its own name, or "" for "Release {n}" in the reader's language. */
  name: string;
  milestone: { name: string; due: string | null; source: string | null } | null;
  forecast: ReleaseForecast;
  chart: BurnupInput;
}

/** Each release, in order, with its forecast and its progress chart. */
export function releaseCards(records: AgileRecords): ReleaseCard[] {
  return releaseCharts(records).map((c) => ({
    id: c.release.id,
    number: c.release.number,
    name: c.release.name,
    milestone: c.release.milestone ? { name: c.release.milestone.name, due: c.release.milestone.due, source: c.release.milestone.source } : null,
    forecast: c.forecast,
    chart: burnupInput(c.forecast, c.progress, c.release.milestone?.due ?? null),
  }));
}
