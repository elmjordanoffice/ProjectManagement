import { across, box, down, type Shape } from './shapes';

/**
 * Several benefits on one scale (docs/ui/pages/roles.md section 13): the share of the way from where each stood to its
 * target, so that calls, days and pages can stand under each other. A bar ends plainly at its value and the target is an
 * upright line; there is no diamond, because a value isn't a milestone. A value past its target goes past the line. Where
 * the drawing is narrow each benefit has its name over its own bar.
 */
export interface BenefitTrack {
  id: string;
  /** How much of the way to its target it has come; null where its figures don't say. */
  share: number | null;
  /** The figures there are words for: the latest, the one from before, and the target. */
  now: boolean;
  before: boolean;
  target: boolean;
}

/** `none` stands in a track's place where nothing of it can be drawn, `rest` for the rows there is no room for. */
export type TrackPiece = { is: 'head' } | { is: 'rest' } | { is: 'name' | 'now' | 'before' | 'target' | 'none'; id: string };

export interface TrackPen {
  width: (piece: TrackPiece) => number;
  height: (piece: TrackPiece, room: number) => number;
}

export interface DrawnLabel<P> {
  key: string;
  piece: P;
  s: number;
  y: number;
  w: number;
  a?: 'start' | 'mid' | 'end';
  mid?: boolean;
}

export interface DrawnFrame<P> {
  height: number;
  under: Shape[];
  over: Shape[];
  labels: DrawnLabel<P>[];
}

/** From where a benefit stood to where it is, as a share of the way to its target. Under where it began is nothing yet. */
export function trackShare({ before, now, target, better }: { before: number; now: number; target: number; better?: 'up' | 'down' }): number {
  if (before === target) return (better === 'down' ? now <= target : better === 'up' ? now >= target : now === target) ? 1 : 0;
  return Math.max(0, (now - before) / (target - before));
}

/** Under this width, with larger text counted as width taken away, a name stands over its bar. */
export const TRACKS_WIDE = 700;
const WIDER = 940;
/** The rows one drawing holds before the last ones are counted. */
const ROWS = { wide: 9, narrow: 7 } as const;
/** How far past the target the drawing goes. */
const PAST = 1.12;
const THICK = 8;
const RAIL = 1.5;
/** From a target's line to the words beside it. */
const CLEAR = 14;

export function tracksShown<T>(rows: readonly T[], width: number, scale: number): { rows: readonly T[]; rest: number } {
  const most = width / scale < TRACKS_WIDE ? ROWS.narrow : ROWS.wide;
  return rows.length <= most ? { rows, rest: 0 } : { rows: rows.slice(0, most - 1), rest: rows.length - most + 1 };
}

const bar = (from: number, to: number, y: number): Shape => ({ d: box(from, y - THICK / 2, Math.max(3, to - from), THICK, 1), fill: 'ink' });

export function benefitTracks(all: readonly BenefitTrack[], { width, scale: k, lines }: { width: number; scale: number; lines: { small: number; note: number } }, pen: TrackPen): DrawnFrame<TrackPiece> {
  const { rows, rest } = tracksShown(all, width, k);
  const frame: DrawnFrame<TrackPiece> = { height: 0, under: [], over: [], labels: [] };
  if (!rows.length) return frame;
  const end = width / k < TRACKS_WIDE ? stacked(frame, rows, width, pen) : beside(frame, rows, width, k, lines, pen);
  if (rest) frame.labels.push({ key: 'rest', piece: { is: 'rest' }, s: 0, y: end + 12, w: width });
  frame.height = Math.ceil(rest ? end + 12 + pen.height({ is: 'rest' }, width) : end);
  return frame;
}

/** The name, the track and the target beside each other, with one line for every target. */
function beside({ under, over, labels }: DrawnFrame<TrackPiece>, rows: readonly BenefitTrack[], width: number, k: number, lines: { small: number }, pen: TrackPen): number {
  const wide = width / k >= WIDER;
  const [names, ends] = [(wide ? 330 : 250) * k, (wide ? 190 : 150) * k];
  const from = names + 8;
  const per = (width - ends - 12 - from) / PAST;
  const goal = from + per;
  const most = width - ends;
  const head = lines.small + 12;
  /** Where the target's line stops for words. */
  const stops: [number, number][] = [];
  let y = head;
  for (const { id, share, now, before, target } of rows) {
    const nameW = names - 28;
    const targetW = ends - CLEAR;
    const nameH = pen.height({ is: 'name', id }, nameW);
    const targetH = target ? pen.height({ is: 'target', id }, targetW) : 0;
    const empty = !now && !before;
    const nowW = now ? Math.min(pen.width({ is: 'now', id }) + 1, most - from) : 0;
    const nowH = now ? pen.height({ is: 'now', id }, nowW) : 0;
    const at = y + Math.max(nowH + 16, nameH / 2 + 4, targetH / 2 + 4);
    labels.push({ key: `name:${id}`, piece: { is: 'name', id }, s: 0, y: at - nameH / 2, w: nameW });
    if (target) labels.push({ key: `target:${id}`, piece: { is: 'target', id }, s: most + CLEAR, y: at, w: targetW, mid: true });
    let foot = at + Math.max(nameH, targetH) / 2;
    if (share !== null || (before && target)) under.push({ d: across(from, goal, at), line: 'planned', width: RAIL });
    if (empty) {
      const w = goal - CLEAR - from;
      const h = pen.height({ is: 'none', id }, w);
      labels.push({ key: `none:${id}`, piece: { is: 'none', id }, s: from, y: at, w, mid: true });
      foot = Math.max(foot, at + h / 2);
    }
    if (share !== null) over.push(bar(from, from + Math.min(PAST, share) * per, at));
    if (now) {
      // Over the end of its bar, and on one side of the target's line where there is room for that.
      const tip = share === null ? from : from + Math.min(PAST, share) * per;
      let s = Math.max(from, Math.min(tip - nowW / 2, most - nowW));
      if (s < goal + CLEAR && s + nowW > goal - CLEAR) s = goal - CLEAR - nowW >= from ? goal - CLEAR - nowW : s;
      if (s < goal + CLEAR && s + nowW > goal - CLEAR) stops.push([at - 12 - nowH, at - 12]);
      labels.push({ key: `now:${id}`, piece: { is: 'now', id }, s, y: at - 12 - nowH, w: nowW });
    }
    if (before) {
      const w = goal - CLEAR - from;
      const h = pen.height({ is: 'before', id }, w);
      labels.push({ key: `before:${id}`, piece: { is: 'before', id }, s: from, y: at + 9, w });
      foot = Math.max(foot, at + 9 + h);
    }
    y = foot + 20;
  }
  const foot = y - 20;
  if (rows.some(({ target }) => target)) {
    const w = 90 * k;
    labels.push({ key: 'head', piece: { is: 'head' }, s: goal, y: 0, w, a: 'mid' });
    let top = lines.small + 6;
    for (const [a, b] of [...stops, [foot, foot] as [number, number]]) {
      if (a - top > 2) under.push({ d: down(goal, top, a), line: 'ink', width: 2, round: true });
      top = Math.max(top, b + 2);
    }
  }
  return foot;
}

/** The name, the figure, the track, and under it where it began and its target. */
function stacked({ under, over, labels }: DrawnFrame<TrackPiece>, rows: readonly BenefitTrack[], width: number, pen: TrackPen): number {
  const per = width / PAST;
  let y = 0;
  let end = 0;
  for (const { id, share, now, before, target } of rows) {
    labels.push({ key: `name:${id}`, piece: { is: 'name', id }, s: 0, y, w: width });
    y += pen.height({ is: 'name', id }, width);
    if (!now && !before) {
      labels.push({ key: `none:${id}`, piece: { is: 'none', id }, s: 0, y: y + 6, w: width });
      y += 6 + pen.height({ is: 'none', id }, width);
    }
    const tip = share === null ? 0 : Math.max(3, Math.min(PAST, share) * per);
    if (now) {
      const w = Math.min(width, pen.width({ is: 'now', id }) + 1);
      const h = pen.height({ is: 'now', id }, w);
      const s = Math.max(w, tip);
      labels.push({ key: `now:${id}`, piece: { is: 'now', id }, s, y: y + 14, w, a: 'end' });
      y += 14 + h;
    }
    const railed = share !== null || (before && target);
    if (railed) {
      const at = y + (now ? 12 : 24);
      under.push({ d: across(0, per, at), line: 'planned', width: RAIL });
      if (share !== null) over.push(bar(0, tip, at));
      over.push({ d: down(per, at - 10, at + 10), line: 'ink', width: 2, round: true });
      y = at + 12;
    } else y += 4;
    // Where it began and its target share a line, or stand under each other.
    const [a, b] = [before ? pen.width({ is: 'before', id }) + 1 : 0, target ? pen.width({ is: 'target', id }) + 1 : 0];
    const together = a + b + CLEAR <= width;
    if (before) {
      const w = Math.min(a, width);
      labels.push({ key: `before:${id}`, piece: { is: 'before', id }, s: 0, y, w });
      if (!together || !target) y += pen.height({ is: 'before', id }, w);
    }
    if (target) {
      const w = Math.min(b, width);
      labels.push({ key: `target:${id}`, piece: { is: 'target', id }, s: together && before ? width : 0, y, w, ...(together && before ? { a: 'end' as const } : {}) });
      y += Math.max(pen.height({ is: 'target', id }, w), together && before ? pen.height({ is: 'before', id }, a) : 0);
    }
    end = y;
    y += 30;
  }
  return end;
}
