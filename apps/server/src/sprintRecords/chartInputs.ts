/**
 * The agile charts' inputs to packages/charts, from the figures packages/domain worked out: one mapping
 * for the app's drawing and a report's files, so both draw the same marks (docs/delivery-and-agile.md
 * section 12; decision E12). Plain data, so a report's content can hold it.
 */
import type { BurndownInput, BurnupInput, VelocityInput } from '@almodeer/charts';
import type { Burndown, ReleaseForecast, ReleaseProgressPoint, Velocity } from '@almodeer/domain';
import type { Calendar } from '@almodeer/schedule';

/** The burndown as drawn: the sprint's working days, and those after its last day up to today while it is late. */
export function burndownInput(b: Burndown, today: string, calendar: Calendar): BurndownInput {
  const after: string[] = [];
  const last = b.days.at(-1);
  if (b.case === 'past_end' && last) for (let d = calendar.nextWorkday(last); d <= today; d = calendar.nextWorkday(d)) after.push(d);
  const drawsNow = b.now !== null && (b.days.includes(today) || after.includes(today));
  return { days: [...b.days], after, start: b.start, left: b.left.map((l) => ({ ...l })), now: drawsNow ? b.now : null, today: drawsNow ? today : null, added: b.added.map((a) => ({ ...a })), late: b.late };
}

/** Done per sprint as drawn: the closed sprints, oldest first, and the average of the last three. */
export function velocityInput(v: Velocity): VelocityInput {
  return { sprints: v.sprints.map((s) => ({ number: s.number, planned: s.planned, done: s.done })), average: v.average };
}

/**
 * A release's progress as drawn: its scope and what was done, sprint by sprint, its likely and planned
 * dates, its milestone's due date, and the sprints' last days on its axis.
 */
export function burnupInput(forecast: ReleaseForecast, progress: readonly ReleaseProgressPoint[], due: string | null, sprints: readonly { number: number; endsOn: string }[]): BurnupInput {
  return { points: progress.map((p) => ({ ...p })), likely: forecast.case === 'forecast' ? forecast.likely : null, planned: forecast.plannedOn, due, sprints: sprints.map((s) => ({ ...s })) };
}
