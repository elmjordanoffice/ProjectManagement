/**
 * Which columns the plan's task list shows at a given width, and how wide it opens (UX-33). Row and
 * length are always there; the dates, People, % done and Predecessors join in that order while the
 * task's name keeps about 320 pixels, so names are not cut off on a laptop.
 */
export type ColumnKey = 'row' | 'name' | 'duration' | 'start' | 'finish' | 'predecessors' | 'people' | 'done';

type Column = { key: Exclude<ColumnKey, 'name'>; width: number };

const ALWAYS: Column[] = [
  { key: 'row', width: 44 },
  // Wide enough for "Milestone" in place of a length.
  { key: 'duration', width: 84 },
];
/** Start and finish come in together: one date alone would read as the task's only date. */
const BY_PRIORITY: Column[][] = [
  [
    { key: 'start', width: 96 },
    { key: 'finish', width: 96 },
  ],
  [{ key: 'people', width: 92 }],
  [{ key: 'done', width: 64 }],
  [{ key: 'predecessors', width: 100 }],
];
const ORDER: ColumnKey[] = ['row', 'name', 'duration', 'start', 'finish', 'predecessors', 'people', 'done'];
/** About what a laptop needs so task names are not cut off. */
export const NAME_MIN = 320;

/** The columns that fit in the list's width; the name takes what is left, never less than NAME_MIN once dates are shown. */
export function columnsFor(width: number): { key: ColumnKey; width: number }[] {
  const fixed = [...ALWAYS];
  let used = fixed.reduce((sum, c) => sum + c.width, 0);
  for (const group of BY_PRIORITY) {
    const more = group.reduce((sum, c) => sum + c.width, 0);
    // A column further down the list waits until those before it are in, so the dates never drop out for People.
    if (width - used - more < NAME_MIN) break;
    fixed.push(...group);
    used += more;
  }
  const all: { key: ColumnKey; width: number }[] = [...fixed, { key: 'name', width: Math.max(140, width - used) }];
  return ORDER.flatMap((key) => all.filter((c) => c.key === key));
}

export const GRID_MIN = 360;
export const GRID_MAX = 940;
/** Row, task, length, start and finish, with the task's name at NAME_MIN. */
const GRID_LAPTOP = 640;
/** People and % done come in at this width too. */
const GRID_WIDE = 796;

/** The sidebar and the page's gutters beside the plan, and what the timeline keeps at the least. */
const BESIDE = 324;
const TIMELINE_MIN = 400;

/**
 * The list's width before the divider has been moved: on a laptop, enough for the dates with names
 * uncut; on a screen wider than 1,600 pixels about 40% of it, which brings in People and % done. A
 * small window gives the timeline its room first; an upright or sideways tablet keeps the timeline
 * the larger part.
 */
export function defaultGridWidth(layout: 'phone' | 'tablet' | 'desktop', windowWidth: number): number {
  if (layout !== 'desktop') return 380;
  const wanted = windowWidth > 1600 ? Math.min(GRID_MAX, Math.max(GRID_WIDE, Math.round(windowWidth * 0.4))) : GRID_LAPTOP;
  return Math.max(GRID_MIN, Math.min(wanted, windowWidth - BESIDE - TIMELINE_MIN));
}
