import { ganttMarks, type DayScale, type GanttLook, type GanttMarks, type GanttWork, type Shape } from '@almodeer/charts';

/** Days that this app has worked out and the server hasn't yet are quieter than the plan's. */
const quiet = (shapes: readonly Shape[]): Shape[] => shapes.map((shape) => ({ ...shape, ...(shape.line === 'ink' ? { line: 'planned' as const } : {}), ...(shape.fill === 'ink' ? { fill: 'planned' as const } : {}) }));

/** A row's marks, and apart from them what stands on a day of its own whatever the bar does: the contract's date, or the plan's own. */
export function barMarks(work: GanttWork, proposed: boolean, scale: DayScale, y: number, look: GanttLook): { marks: GanttMarks; stays: Shape[] } {
  const all = ganttMarks(work, scale, y, look);
  if (!work.dues.length && work.own === null) return { marks: proposed ? { ...all, over: quiet(all.over) } : all, stays: [] };
  const { over } = ganttMarks({ ...work, dues: [], own: null }, scale, y, look);
  const moves = new Set(over.map((shape) => shape.d));
  return { marks: { ...all, over: proposed ? quiet(over) : over }, stays: all.over.filter((shape) => !moves.has(shape.d)) };
}
