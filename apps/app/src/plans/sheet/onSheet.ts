/** What every part of a plan's sheet needs to know of the page it stands on. */
import { createContext, useContext } from 'react';
import type { LineNote } from '../../kit';
import type { Spots, TypedAsk } from '../../kit/sheet';
import type { Desk } from '../usePlan';

export interface OnSheet {
  desk: Desk;
  /** The sheet's own day: a date of the same year doesn't say it. */
  asOf: string;
  /** Lines are typed over where they stand. Elsewhere a section opens to be changed. */
  inPlace: boolean;
  spot: Spots['spot'];
  /** What is said beside a section's lines, by the line; `null` is the section itself. */
  notes: (section: string) => ReadonlyMap<string | null, readonly LineNote[]>;
  /** The words of a line that are still open, such as a number that none of its sources gives. */
  marked: (section: string, entryId: string | null) => string | null;
  /** The line that is gone to with some of its words marked, to be put right. */
  ask: (TypedAsk & { section: string; entryId: string | null }) | null;
}

export const OnSheetContext = createContext<OnSheet | null>(null);

export function useOnSheet(): OnSheet {
  const on = useContext(OnSheetContext);
  if (!on) throw new Error('A part of a plan outside its sheet');
  return on;
}

/** The notes of a section's lines, and for those whose lines aren't drawn by themselves the section's own. */
export function useSectionNotes(sections: readonly string[], drawn: readonly string[]) {
  const { notes } = useOnSheet();
  const all = sections.flatMap((s) => [...notes(s)]);
  const has = new Set(drawn);
  return {
    of: (...ids: readonly string[]) => all.filter(([id]) => id !== null && ids.includes(id)).flatMap(([, n]) => n),
    rest: all.filter(([id]) => id === null || !has.has(id)).flatMap(([, n]) => n),
  };
}
