import { typeStyles, type LayoutClass } from '@almodeer/tokens';

/** The person's own choice of the sidebar's form, as this device keeps it. */
export type KeptFold = 'rail' | 'open';

export interface FoldFacts {
  layout: LayoutClass;
  /** The screen is worked by a finger. */
  touch: boolean;
  /** The reader's text size. */
  scale: number;
  /** The page is read beside someone else (the brief for a call), so no forecast and no project's name stand beside it. */
  shared: boolean;
  kept: KeptFold | null;
  /** What a press chose while the page was shared. It holds for that visit alone. */
  visit: boolean | null;
}

/** The text size from which a bar gives its room to the page. */
export const VERY_LARGE = 1.6;

/** The sidebar's words grow as a heading's do, so that the longest of them keeps its line. */
export const SIDE_GROWS = typeStyles.title.grows;

/** Whether the sidebar is folded to the rail (house style, section 11). */
export function isFolded({ layout, touch, scale, shared, kept, visit }: FoldFacts): boolean {
  if (layout !== 'desktop') return true;
  if (shared) return visit ?? true;
  return kept ? kept === 'rail' : touch || scale >= VERY_LARGE;
}

/** Whether a phone's page bar has go-live's line under the project's name, or keeps the name alone and lets the line go with the page. */
export function barForm({ width, scale }: { width: number; scale: number }): 'two lines' | 'name' {
  return scale >= VERY_LARGE || width < 360 ? 'name' : 'two lines';
}
