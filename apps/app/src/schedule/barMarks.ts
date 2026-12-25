import { ganttMarks, type DayScale, type GanttLook, type GanttMarks, type GanttWork, type Shape } from '@almodeer/charts';

/** Days that this app has worked out and the server hasn't yet are quieter than the plan's. */
const quiet = (shapes: readonly Shape[]): Shape[] => shapes.map((shape) => ({ ...shape, ...(shape.line === 'ink' ? { line: 'planned' as const } : {}), ...(shape.fill === 'ink' ? { fill: 'planned' as const } : {}) }));

/**
 * A row's marks, and apart from them what stays on its days whatever the bar does: the contract's date or the plan's own,
 * what is done already, the days past the date, and the place a milestone has left.
 */
export function barMarks(work: GanttWork, proposed: boolean, scale: DayScale, y: number, look: GanttLook): { marks: GanttMarks; stays: Shape[] } {
  const all = ganttMarks(work, scale, y, look);
  const bare = work.dues.length || work.own !== null || work.late ? ganttMarks({ ...work, dues: [], own: null, late: false }, scale, y, look) : all;
  const goes = (shape: Shape) => (work.kind === 'milestone' ? shape.line !== 'planned' : work.done || !shape.fill);
  const moves = new Set(bare.over.filter(goes).map((shape) => shape.d));
  const over = all.over.filter((shape) => moves.has(shape.d));
  return { marks: { ...all, over: proposed ? quiet(over) : over }, stays: all.over.filter((shape) => !moves.has(shape.d)) };
}
