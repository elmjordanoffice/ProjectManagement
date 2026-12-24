import { flowDaysShown } from '../../svgFlow';
import { layoutFlowOverTime, type FlowOverTimeInput } from '../../flow';
import { drawingFor } from '../../sizes';
import { across, box, down, type Shape } from '../shapes';
import type { WorkPlace, WorkRoom } from '../work';

/**
 * Work in flow over time (docs/delivery-and-agile.md section 14.2): a bar for each working day, a part for each column
 * from what is done at the foot upwards. The column that grew most is in ink, the others stand back, and each column's
 * name and count is beside its part of the last bar. The bars themselves are the layout a report's files draw from.
 */
export interface PilesData extends FlowOverTimeInput {
  today: string;
}

export interface PilesLayout {
  height: number;
  shapes: Shape[];
  places: WorkPlace[];
  /** The days that are drawn, for the words under them. */
  days: string[];
}

export function layPiles(room: WorkRoom, data: PilesData, tall: number): PilesLayout {
  const { width, note, small, sizeOf } = room;
  const drawing = drawingFor(width);
  const days = flowDaysShown(data.days, data.today, width, data.since ?? null);
  const names = Math.min(width * 0.45, Math.max(0, ...data.columns.map(({ id }) => sizeOf(`pile:${id}`)?.width ?? 0)));
  const foot = small + 8;
  const at = layoutFlowOverTime({ ...data, days, width, drawing, dir: 'ltr', height: tall, labelWidth: names, labelHeight: note });
  const floor = at.plot.y + at.plot.height;
  const shapes: Shape[] = [{ d: across(at.plot.x, at.plot.x + at.plot.width, floor + 0.75), line: 'control', width: 1.5 }];
  // Today comes down to its own bar, so what the bar holds is read whole.
  const top = Math.min(floor, ...(at.bars.at(-1)?.parts.map((part) => part.y) ?? []));
  if (at.today) shapes.push({ d: down(at.today.x, 0, top - 2), line: 'today', width: 2 });
  for (const bar of at.bars) for (const part of bar.parts) shapes.push({ d: box(bar.x, part.y, at.barWidth, Math.max(1, part.height), Math.min(2, part.height / 2)), fill: part.role === 'ink' ? 'ink' : 'control' });
  const last = at.bars.at(-1);
  const beside = last ? last.x + at.barWidth + 10 : 0;
  return {
    height: floor + foot,
    shapes,
    days: days.map(({ day }) => day),
    places: [
      ...at.labels.map((label) => ({ key: `pile:${label.columnId}`, s: beside, y: label.y - note / 2, w: Math.max(0, width - beside) })),
      ...at.ticks.map((tick) => ({ key: tick.today ? 'today' : `day:${tick.day}`, s: tick.x, y: floor + 6, w: 90, a: 'mid' as const })),
    ],
  };
}
