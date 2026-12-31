/**
 * The release and velocity charts as Report → Health draws them (docs/delivery-and-agile.md section
 * 12): each chart's figures, which its title, its text equivalent and its list are worded from, and
 * its input to packages/charts, the same a report's files draw from. Counts of the team's work only:
 * nothing here is by person.
 */
import type { BurnupInput, VelocityInput } from '@almodeer/charts';
import { withOff, type DayOff, type ReleaseForecast, type Velocity } from '@almodeer/domain';
import { releaseCharts, velocityOf } from './charts';
import { burnupInput, velocityInput } from './chartInputs';
import type { AgileRecords } from './load';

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
  /** `off`: the contract's own day, where that is a day off and `due` the working day before it. */
  milestone: { name: string; due: string | null; source: string | null; off?: DayOff } | null;
  forecast: ReleaseForecast;
  chart: BurnupInput;
}

/** Each release, in order, with its forecast and its progress chart. `off`: the contract's own day behind a due date, by its task. */
export function releaseCards(records: AgileRecords, off: ReadonlyMap<string, DayOff> = new Map()): ReleaseCard[] {
  return releaseCharts(records).map((c) => ({
    id: c.release.id,
    number: c.release.number,
    name: c.release.name,
    milestone: c.release.milestone ? { name: c.release.milestone.name, due: c.release.milestone.due, source: c.release.milestone.source, ...withOff({ off: off.get(c.release.milestoneId!) }) } : null,
    forecast: c.forecast,
    chart: burnupInput(c.forecast, c.progress, c.release.milestone?.due ?? null, c.axis),
  }));
}
