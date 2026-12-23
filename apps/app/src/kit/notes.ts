/** Notes beside a sheet, each level with the words it is about. */
export interface NotePlace {
  key: string;
  /** Where its words stand, from the sheet's top. */
  y: number;
  height: number;
}

/** Between one note and the next. */
const APART = 16;

/** How far below its words each note stands: nothing, unless the note above needs the room. */
export function settleNotes(notes: readonly NotePlace[], apart = APART): Record<string, number> {
  let free = Number.NEGATIVE_INFINITY;
  const moved: Record<string, number> = {};
  for (const { key, y, height } of [...notes].sort((a, b) => a.y - b.y)) {
    const top = Math.max(y, free);
    moved[key] = top - y;
    free = top + height + apart;
  }
  return moved;
}
