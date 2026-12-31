import { estimateTextWidth } from '../../geometry';
import type { Shape } from '../shapes';
import type { WorkPlace, WorkRoom } from '../work';

/** The house style's laws of a drawing (docs/ui/house-style.md 6.1), as checks that any layout with words can be put to. */

/** Words as a layout's test gives them: their lines, each with its size and the height it takes. */
export type Said = string | readonly { text: string; size?: number; line?: number }[];

export interface Set {
  key: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Laid {
  height: number;
  places: readonly WorkPlace[];
}

/** Words wrapped to a width: a little wider than real letters are, so that what holds here holds on a screen. Words that wrap take all of the width they were given, as they do on a page. */
function size(said: Said, width: number, scale: number): { width: number; height: number } {
  const lines = typeof said === 'string' ? [{ text: said }] : said;
  let widest = 0;
  let height = 0;
  for (const { text, size: letters = 14, line = 20 } of lines) {
    let row = '';
    for (const word of text.split(' ')) {
      const longer = row ? `${row} ${word}` : word;
      if (row && estimateTextWidth(longer, letters * scale) > width) {
        widest = width;
        height += line * scale;
        row = word;
      } else row = longer;
    }
    widest = Math.max(widest, Math.min(width, estimateTextWidth(row, letters * scale)));
    height += line * scale;
  }
  return { width: widest, height };
}

/**
 * Lays a drawing out the way the app does: once with no word measured, then again with what came out, until nothing
 * changes. A drawing that never settles would flicker.
 */
export function settle<L extends Laid>(width: number, scale: number, words: (key: string) => Said, lay: (room: WorkRoom) => L, script: 'en' | 'ar' = 'en'): { laid: L; room: WorkRoom; passes: number } {
  let sizes = new Map<string, { width: number; height: number }>();
  const roomOf = (): WorkRoom => ({ width, scale, note: (script === 'ar' ? 23 : 20) * scale, small: (script === 'ar' ? 21 : 18) * scale, sizeOf: (key) => sizes.get(key) });
  let laid = lay(roomOf());
  for (let passes = 1; passes <= 6; passes += 1) {
    const next = new Map(laid.places.map((p) => [p.key, size(words(p.key), p.w, scale)]));
    const same = [...next].every(([key, s]) => sizes.get(key)?.width === s.width && sizes.get(key)?.height === s.height);
    if (same) return { laid, room: roomOf(), passes };
    // A size stays known while its words are away, as the app keeps it.
    sizes = new Map([...sizes, ...next]);
    laid = lay(roomOf());
  }
  throw new Error('The drawing never settles');
}

/** Where each label's words really stand. */
export function setWords(places: readonly WorkPlace[], room: WorkRoom): Set[] {
  return places.map((p) => {
    const { width, height } = room.sizeOf(p.key)!;
    const left = p.a === 'mid' ? p.s - width / 2 : p.a === 'end' ? p.s - width : p.s;
    const top = p.mid ? p.y - height / 2 : p.y;
    return { key: p.key, left, right: left + width, top, bottom: top + height };
  });
}

export type Line = readonly [x1: number, y1: number, x2: number, y2: number];

/** A path as straight pieces. Its curves are small, so a piece from end to end stands for one. */
export function pieces(d: string): Line[] {
  const out: Line[] = [];
  let [x, y, sx, sy] = [0, 0, 0, 0];
  for (const [, op, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const n = (rest!.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    const to = (nx: number, ny: number, draws = true) => {
      if (draws) out.push([x, y, nx, ny]);
      [x, y] = [nx, ny];
    };
    const own = op === op!.toLowerCase();
    const upper = op!.toUpperCase();
    if (upper === 'M') {
      to(own ? x + n[0]! : n[0]!, own ? y + n[1]! : n[1]!, false);
      [sx, sy] = [x, y];
    } else if (upper === 'H') to(own ? x + n[0]! : n[0]!, y);
    else if (upper === 'V') to(x, own ? y + n[0]! : n[0]!);
    else if (upper === 'Z') to(sx, sy);
    else {
      const each = { L: 2, Q: 4, S: 4, C: 6, A: 7 }[upper]!;
      for (let i = each; i <= n.length; i += each) to(own ? x + n[i - 2]! : n[i - 2]!, own ? y + n[i - 1]! : n[i - 1]!);
    }
  }
  return out;
}

/** The marks that run through some words, or under the patch of ground they stand on. */
export function crossed(words: readonly Set[], shapes: readonly Shape[], patch = 0): string[] {
  const out: string[] = [];
  for (const shape of shapes) {
    const half = shape.line ? (shape.width ?? 0) / 2 : 0;
    for (const [x1, y1, x2, y2] of pieces(shape.d)) {
      for (const w of words) {
        const apart = Math.max(x1, x2) + half <= w.left - patch + 0.01 || Math.min(x1, x2) - half >= w.right + patch - 0.01 || Math.max(y1, y2) + half <= w.top + 0.01 || Math.min(y1, y2) - half >= w.bottom - 0.01;
        if (!apart) out.push(`${w.key} × ${shape.d.slice(0, 40)}`);
      }
    }
  }
  return [...new Set(out)];
}

/** Words that lie on other words. */
export function overlapping(words: readonly Set[]): string[] {
  return words.flatMap((a, i) => words.slice(i + 1).filter((b) => a.left < b.right - 0.01 && b.left < a.right - 0.01 && a.top < b.bottom - 0.01 && b.top < a.bottom - 0.01).map((b) => `${a.key} × ${b.key}`));
}

/** Words too long for the width they may take, which would be broken in their middle. */
export function broken(places: readonly WorkPlace[], words: (key: string) => Said, room: WorkRoom): string[] {
  return places.flatMap((p) => {
    const said = words(p.key);
    const lines = typeof said === 'string' ? [{ text: said }] : said;
    return lines.flatMap(({ text, size: letters = 14 }: { text: string; size?: number }) =>
      text
        .split(' ')
        .filter((word) => estimateTextWidth(word, letters * room.scale) > Math.min(p.w, room.width))
        .map((word) => `${p.key}: ${word}`),
    );
  });
}

/** Words past an edge of the drawing. A name may stand 1 above its face's top, where its letters look level with it. */
export function outside(words: readonly Set[], width: number, height: number): string[] {
  return words.filter((w) => w.left < -0.01 || w.right > width + 0.01 || w.top < -1.01 || w.bottom > height + 1).map((w) => `${w.key} ${Math.round(w.left)}–${Math.round(w.right)} of ${width}, ${Math.round(w.top)}–${Math.round(w.bottom)} of ${Math.round(height)}`);
}

/** Whether a shape is the contract's day (`contractDay`): one line across the days, in ink. */
export const isContractDay = ({ d, line, width }: Shape): boolean => line === 'ink' && width === 2 && /^M[\d.-]+ [\d.-]+V[\d.-]+$/.test(d);
