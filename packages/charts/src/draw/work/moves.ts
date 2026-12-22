import { formOf, most } from '@almodeer/tokens';
import { diamond, spanBar } from '../marks';
import { dayScale, type Shape } from '../shapes';
import type { Stretch } from './cascade';
import { fewRows, monthAxis, sizeIn, todayEnds, todayMark, trace, type WorkPlace, type WorkRoom } from './room';

export interface MovesData {
  today: number;
  rows: readonly { id: string; planned: Stretch; moves: Stretch; milestone: boolean; drives?: boolean | undefined }[];
  monthName: (day: number) => string;
}

/** Work that moves (docs/ui/house-style.md 6.3): its old place dotted, its new one an outline. The keys of its words: `name:<id>`, `today`, `more` and the months. */
export interface MovesLaid {
  height: number;
  under: Shape[];
  over: Shape[];
  left: number;
  places: WorkPlace[];
}

export function layMoves(room: WorkRoom, data: MovesData): MovesLaid {
  const { width: w, scale: k, small } = room;
  const size = sizeIn(room);
  const names = formOf('moves', w, k) > 0;
  const { shown, left } = fewRows(data.rows, { all: most.rows, kept: names ? most.rows : most.phoneRows });
  const days = data.rows.flatMap((r) => [...r.planned, ...r.moves]);
  const first = Math.min(data.today, ...days);
  const last = Math.max(data.today, ...days) + 1;
  // A little calendar on both sides, so that no bar begins or ends the drawing.
  const spare = Math.max(3, Math.ceil((last - first) * 0.03));
  const nameW = names ? Math.min(310 * k, w * 0.5) : 0;
  const X = dayScale(first - spare, last + spare, nameW + (names ? 16 : 2), w - 8);

  const top = small + 10;
  const places: WorkPlace[] = [];
  const over: Shape[] = [];
  let y = top;
  for (const r of shown) {
    const h = size(`name:${r.id}`).height;
    // On a phone a name stands nearer to its own bar than to the one above it.
    const middle = names ? y + Math.max(30, h + 10) / 2 : y + h + 7;
    places.push(names ? { key: `name:${r.id}`, s: 0, y: middle, w: nameW, mid: true } : { key: `name:${r.id}`, s: 0, y, w });
    const old = { a: X.at(r.planned[0]), b: X.at(r.planned[1] + 1) };
    const next = { a: X.at(r.moves[0]), b: X.at(r.moves[1] + 1) };
    if (r.milestone) over.push(trace(old.a + 9, next.a - 9.5, middle), ...diamond('left', old.a, middle, { r: 5 }), ...diamond('promised', next.a, middle, { r: 5.5 }));
    else over.push(trace(old.a, Math.min(old.b, next.a - 3), middle), spanBar(next.a, next.b, middle, { kind: 'plan', height: 9 }));
    y += names ? Math.max(30, h + 10) : h + 19;
  }
  const more = left > 0 ? Math.max(44, size('more').height + 12) : 0;
  if (left > 0) places.push({ key: 'more', s: 0, y: y + more / 2, w: nameW || w, mid: true });
  const base = y + more + 4;

  const months = monthAxis(room, X, first - spare, last + spare, base, data.monthName, { edge: w, ...(names ? { lines: top } : {}) });
  const now = X.at(data.today);
  const line = names ? todayMark(room, now, top - 4, base - 4) : todayEnds(room, now, base, months.places);
  return { height: base + small, under: [...months.shapes, ...('shape' in line ? [line.shape] : line.shapes)], over, left, places: [...months.places, line.place, ...places] };
}
