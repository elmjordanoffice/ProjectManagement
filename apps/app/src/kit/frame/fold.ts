import type { LayoutClass } from '@almodeer/tokens';

/** The person's own choice of the sidebar's form, as this device keeps it. */
export type KeptFold = 'rail' | 'open';

export interface FoldFacts {
  layout: LayoutClass;
  /** The screen is worked by a finger. */
  touch: boolean;
  /** The page is read beside someone else (the brief for a call), so no forecast and no project's name stand beside it. */
  shared: boolean;
  kept: KeptFold | null;
  /** What a press chose while the page was shared. It holds for that visit alone. */
  visit: boolean | null;
}

/** Whether the sidebar is folded to the rail (house style, section 11). */
export function isFolded({ layout, touch, shared, kept, visit }: FoldFacts): boolean {
  if (layout !== 'desktop') return true;
  if (shared) return visit ?? true;
  return kept ? kept === 'rail' : touch;
}

/** Whether a phone's page bar has go-live's line under the project's name, or keeps the name alone and lets the line go with the page. */
export function barForm({ width, scale }: { width: number; scale: number }): 'two lines' | 'name' {
  return scale >= 1.6 || width < 360 ? 'name' : 'two lines';
}
