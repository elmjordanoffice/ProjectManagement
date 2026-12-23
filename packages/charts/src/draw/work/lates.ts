import { marks, most } from '@almodeer/tokens';
import { monthStarts } from '../../time';
import { countable, spanBar, ticks } from '../marks';
import { box, type Shape } from '../shapes';
import { sizeIn, todayMark, type WorkPlace, type WorkRoom } from './room';

/**
 * Everything past its date against one line for today (docs/ui/pages/roles.md section 7): a tick a day, a row each, the
 * name at its start and what would move it at its end. The rows keep the order they are given, which is what each holds
 * up and never its days: a staircase of days beside faces ranks people. On a phone the ticks stand under the name. Once
 * one row has more days than anyone counts, all of them are bars with their months marked, at one scale.
 */
export type LatesItem = { id: string; due: number } | { head: string };

export interface LatesData {
  today: number;
  items: readonly LatesItem[];
  /** How wide the longest "24 days late" comes out. */
  lateWidth: number;
}

export interface LatesLaid {
  height: number;
  shapes: Shape[];
  places: WorkPlace[];
  rows: { id: string; y: number; h: number }[];
  /** How many rows are left for the list. */
  left: number;
}

const isRow = (item: LatesItem): item is { id: string; due: number } => 'id' in item;

/** The first rows a drawing holds, with the headings that still have one under them. The line that says the rest takes a row's place, so one row alone is never left out. */
function kept(items: readonly LatesItem[], cap: number): { shown: LatesItem[]; left: number } {
  const all = items.filter(isRow);
  const first = new Set(all.length <= cap + 1 ? all : all.slice(0, cap));
  const rows = items.filter((item) => !isRow(item) || first.has(item));
  const shown = rows.filter((item, i) => isRow(item) || (i + 1 < rows.length && isRow(rows[i + 1]!)));
  return { shown, left: all.length - first.size };
}

const NAME = { wide: 420, close: 280 } as const;
const END = { wide: 220, close: 180 } as const;

export const latesForm = ({ width, scale }: Pick<WorkRoom, 'width' | 'scale'>): 0 | 1 | 2 => (width / scale < 700 ? 0 : width / scale < 940 ? 1 : 2);

export function layLates(room: WorkRoom, { today, items, lateWidth }: LatesData): LatesLaid {
  const { width, scale: k, note, small } = room;
  const form = latesForm(room);
  const size = sizeIn(room);
  const { shown, left } = kept(items, form === 0 ? most.phoneRows : most.rows);
  const longest = Math.max(1, ...shown.filter(isRow).map((r) => today - r.due));
  const counted = countable(longest);
  const shapes: Shape[] = [];
  const places: WorkPlace[] = [];
  const rows: LatesLaid['rows'] = [];
  /** The days of a row from `x`, standing on `y`. */
  const run = (due: number, x: number, y: number, pitch: number) => {
    if (counted) shapes.push(ticks(today - due, x, y, { tone: 'late', pitch }));
    else {
      const tall = marks.bar.thick - 2;
      const middle = y - marks.tick.tall / 2;
      shapes.push(spanBar(x, x + (today - due) * pitch, middle, { tone: 'late', height: tall }));
      for (const month of monthStarts(due, today - 1)) shapes.push({ d: box(x + (month - due) * pitch - 0.75, middle - tall / 2, 1.5, tall, 0), fill: 'ground' });
    }
  };
  const lateW = lateWidth + 14;
  let y = 0;

  if (form === 0) {
    const at = k > 1.2 ? 60 : 56;
    const wide = width - at - lateW - 8;
    const under = wide < 90;
    const pitch = Math.min(marks.tick.pitch, (under ? width - at - 4 : wide) / longest);
    for (const item of shown) {
      if (!isRow(item)) {
        places.push({ key: `head:${item.head}`, s: 0, y: y + 8, w: width });
        y += 8 + size(`head:${item.head}`).height + 14;
        continue;
      }
      const top = y;
      places.push({ key: `face:${item.id}`, s: 0, y, w: marks.face.phone }, { key: `who:${item.id}`, s: at, y, w: width - at });
      const band = Math.max(marks.tick.tall, under ? 0 : note + 2);
      const middle = y + Math.max(size(`who:${item.id}`).height, marks.face.phone - 6) + 6 + band / 2;
      run(item.due, at, middle + marks.tick.tall / 2, pitch);
      places.push(under ? { key: `late:${item.id}`, s: at, y: middle + band / 2 + 4, w: width - at } : { key: `late:${item.id}`, s: at + (today - item.due) * pitch + 10, y: middle, w: lateW, mid: true });
      const foot = middle + band / 2 + (under ? 4 + note : 0);
      rows.push({ id: item.id, y: top, h: foot - top });
      y = foot + 24;
    }
    y -= 24;
    if (left > 0) {
      places.push({ key: 'more', s: 0, y: y + 14, w: width });
      y += 14 + Math.max(44, note);
    }
    return { height: Math.max(0, y), shapes, places, rows, left };
  }

  const nameW = (form === 2 ? NAME.wide : NAME.close) * k;
  const endW = (form === 2 ? END.wide : END.close) * k;
  const pitch = Math.min(marks.tick.pitch, (width - nameW - endW - lateW - 24) / longest);
  // The line for today stands well into the room between the names and what would move them, wherever the days leave it some.
  const line = Math.min(width - endW - 24, nameW + lateW + Math.max(longest * pitch, (width - nameW - lateW - endW - 24) * 0.72));
  const top = small + 12;
  y = top;
  for (const item of shown) {
    if (!isRow(item)) {
      places.push({ key: `head:${item.head}`, s: 62, y: y + 2, w: nameW + lateW - 78 });
      y += size(`head:${item.head}`).height + 14;
      continue;
    }
    // The first line of the name, the middle of the face, the days and what would move it are level.
    const m = y + 11 * k;
    run(item.due, line - (today - item.due) * pitch, m + marks.tick.tall / 2, pitch);
    places.push(
      { key: `face:${item.id}`, s: 0, y: m - marks.face.medium / 2, w: marks.face.medium },
      { key: `who:${item.id}`, s: 62, y, w: nameW - 78 },
      { key: `late:${item.id}`, s: line - (today - item.due) * pitch - 10, y: m, w: lateW, a: 'end', mid: true },
      { key: `end:${item.id}`, s: line + 24, y: m - note / 2, w: endW - 12 },
    );
    const tall = Math.max(marks.face.medium, size(`who:${item.id}`).height, 11 * k - note / 2 + size(`end:${item.id}`).height);
    rows.push({ id: item.id, y: m - marks.face.medium / 2 - 4, h: Math.max(marks.face.medium + 8, tall + marks.face.medium / 2 - 11 * k + 8) });
    y += tall + 18;
  }
  const foot = y - 18;
  if (left > 0) {
    places.push({ key: 'more', s: 62, y: y - 8, w: nameW });
    y += Math.max(44, note);
  }
  const now = todayMark(room, line + 2, small + 6, foot + 2, { wordY: 0 });
  shapes.push(now.shape);
  places.push({ ...now.place, silent: true });
  return { height: y - 14, shapes, places, rows, left };
}
