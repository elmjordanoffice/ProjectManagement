import { flowDaysShown, layoutFlowOverTime, type FlowCategory, type FlowOverTimeInput } from '../../flow';
import { drawingFor } from '../../sizes';
import { across, box, down, type Shape } from '../shapes';
import type { WorkPlace, WorkRoom } from '../work';

/**
 * Work in flow over time (docs/delivery-and-agile.md section 14.2): a bar for each working day, a part for each column
 * from what is done at the foot upwards: what is done full, what is in progress an outline, what is still to do light.
 * Each column's name and count is beside its part of the last bar. The bars themselves are the layout a report's files draw from.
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

/** The width of an outline, which stands inside its part so that every part is as wide. */
const EDGE = 1.5;

function partOf(x: number, y: number, width: number, height: number, category: FlowCategory): Shape {
  if (category === 'done') return { d: box(x, y, width, height, Math.min(2, height / 2)), fill: 'ink' };
  if (category === 'not_started') return { d: box(x, y, width, height, Math.min(2, height / 2)), fill: 'hair' };
  const tall = Math.max(0.5, height - EDGE);
  return { d: box(x + EDGE / 2, y + EDGE / 2, width - EDGE, tall, Math.min(1.5, tall / 2)), line: 'ink', width: EDGE };
}

export function layPiles(room: WorkRoom, data: PilesData, tall: number): PilesLayout {
  const { width, note, small, sizeOf } = room;
  const drawing = drawingFor(width);
  const days = flowDaysShown(data.days, data.today, width, data.since ?? null);
  const names = Math.min(width * 0.45, Math.max(0, ...data.columns.map(({ id }) => sizeOf(`pile:${id}`)?.width ?? 0)));
  const foot = small + 8;
  const heightOf = (id: string) => sizeOf(`pile:${id}`)?.height ?? note;
  const layTo = (height: number) => layoutFlowOverTime({ ...data, days, width, drawing, dir: 'ltr', height, labelWidth: names, labelHeight: note });
  let at = layTo(tall);
  // At a large size of text the names can need more height than the bars do: the drawing grows by it.
  const short = at.labels.reduce((sum, { columnId }) => sum + heightOf(columnId), 0) - (at.plot.y + at.plot.height);
  if (short > 0) at = layTo(tall + short);
  const floor = at.plot.y + at.plot.height;
  const shapes: Shape[] = [{ d: across(at.plot.x, at.plot.x + at.plot.width, floor + 0.75), line: 'control', width: 1.5 }];
  // Today comes down to its own bar, so what the bar holds is read whole.
  const top = Math.min(floor, ...(at.bars.at(-1)?.parts.map((part) => part.y) ?? []));
  if (at.today) shapes.push({ d: down(at.today.x, 0, top - 2), line: 'today', width: 2 });
  for (const bar of at.bars) for (const part of bar.parts) shapes.push(partOf(bar.x, part.y, at.barWidth, Math.max(1, part.height), part.category));
  const last = at.bars.at(-1);
  const beside = last ? last.x + at.barWidth + 10 : 0;
  // A day's words are under its bar, never past the drawing's own edge. Today is always named; a day that has no room beside it isn't.
  const dayWords = at.ticks.map(({ day, x, today }) => {
    const key = today ? 'today' : `day:${day}`;
    const half = (sizeOf(key)?.width ?? 0) / 2;
    return { key, half, s: Math.max(half, Math.min(width - half, x)), today };
  });
  // A column's name is at the middle of its part, as tall as its words come out: pushed up from the foot by the one under it, and down again where the top has no room.
  const parts = last?.parts ?? [];
  const tops: number[] = [];
  let under = floor;
  for (const part of parts) {
    const height = heightOf(part.columnId);
    under = Math.min(part.y + part.height / 2 - height / 2, under - height);
    tops.push(under);
  }
  let above = 0;
  for (let i = parts.length - 1; i >= 0; i--) {
    tops[i] = Math.max(tops[i]!, above);
    above = tops[i]! + heightOf(parts[i]!.columnId);
  }
  const named = dayWords.filter((one) => one.today);
  for (const one of dayWords) if (!one.today && named.every((other) => Math.abs(other.s - one.s) >= other.half + one.half + 8)) named.push(one);
  return {
    height: floor + foot,
    shapes,
    days: days.map(({ day }) => day),
    places: [
      ...parts.map(({ columnId }, i) => ({ key: `pile:${columnId}`, s: beside, y: tops[i]!, w: Math.max(0, width - beside) })),
      ...named.map(({ key, s }) => ({ key, s, y: floor + 6, w: 90 * Math.max(1, room.scale), a: 'mid' as const })),
    ],
  };
}
