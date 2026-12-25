import { describe, expect, it } from 'vitest';
import { postAt, postFrame, postShapes, type PostPen, type PostPiece, type PostRoom, type PostShare } from './index';

const WORDS = { name: ['Time', 'Money', 'Work'], promise: ['31 August', 'SAR 3.6M', 'All of it'] };
const penOf = (k: number): PostPen => {
  const width = (piece: PostPiece): number => (piece.is === 'head' ? 16 * 7.4 : piece.is === 'name' ? WORDS.name[piece.lane]!.length * 8.6 : piece.is === 'promise' ? WORDS.promise[piece.lane]!.length * 7.4 : piece.is === 'used' ? 230 : 250) * k;
  return { width, height: (piece, room) => (piece.is === 'says' ? 34 * Math.min(k, 1.6) : 0) + Math.ceil(width(piece) / room) * 20 * k * (piece.is === 'says' ? 2 : 1) };
};
const roomOf = (width: number, k = 1): PostRoom => ({ width, scale: k, lines: { small: 18 * k, note: 20 * k, title: 34 * Math.min(k, 1.6) } });

/** The project of the design's pictures: time, money and work as shares of what was promised. */
const PROJECT: PostShare[] = [{ used: 59 / 233, plan: 259 / 233, pace: 332 / 233 }, { used: 0.1129, plan: 1.0089, pace: 1.0857 }, { used: 0.104, plan: null, pace: null }];
const ON_TRACK: PostShare[] = [{ used: 59 / 233, plan: 224 / 233, pace: 226 / 233 }, { used: 0.1129, plan: 0.998, pace: 0.983 }, { used: 0.1148, plan: null, pace: null }];
const YOUNG: PostShare[] = [{ used: 1 / 233, plan: null, pace: null }];

const numbers = (d: string) => (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
const middle = (d: string) => {
  const n = numbers(d);
  const [xs, ys] = [n.filter((_, i) => i % 2 === 0), n.filter((_, i) => i % 2 === 1)];
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] as const;
};
const widths = [[350, 1], [280, 1], [560, 1], [656, 1], [820, 1], [1064, 1], [1300, 1], [254, 2], [350, 2], [1064, 2], [1300, 2]] as const;

describe('the post', () => {
  it('stands at one place for every lane, each lane a share of its own promise', () => {
    for (const [width, k] of widths) {
      const frame = postFrame(PROJECT, roomOf(width, k), penOf(k));
      const { over } = postShapes(frame, PROJECT);
      const lands = over.filter(({ fill }) => fill === 'ground').map(({ d }) => middle(d));
      // Time and money: the plan's landing and the pace's, or one mark where the two would touch.
      for (const [x, y] of lands) {
        const lane = frame.bars.findIndex((bar) => Math.abs(bar - y) < 1);
        const { plan, pace } = PROJECT[lane]!;
        const places = [plan!, pace!].map((share) => postAt(frame, share));
        expect(places.some((at) => Math.abs(at - x) < 0.1) || Math.abs(x - frame.post) < 0.1).toBe(true);
      }
      const bars = over.filter(({ fill }) => fill === 'ink').map(({ d }) => numbers(d));
      expect(bars).toHaveLength(3);
      // Each bar is as long as what is used of its own promise.
      bars.forEach(([x, , along], i) => {
        const from = x! - 5;
        expect(from).toBeCloseTo(frame.x0, 1);
        expect(along! + 10).toBeCloseTo(postAt(frame, PROJECT[i]!.used) - frame.x0, 1);
      });
      expect(frame.post).toBeCloseTo(postAt(frame, 1), 6);
    }
  });

  it('gives the words of large text on a phone more of the width, and a landing past the scale still stands inside it', () => {
    const share = (width: number, k: number) => {
      const frame = postFrame(PROJECT, roomOf(width, k), penOf(k));
      for (const { pace } of PROJECT) if (pace !== null) expect(postAt(frame, pace)).toBeLessThanOrEqual(width + 0.01);
      return frame.post / width;
    };
    expect(share(254, 1)).toBeCloseTo(1 / 1.46, 6);
    expect(share(350, 1)).toBeCloseTo(1 / 1.46, 6);
    expect(share(254, 2)).toBeCloseTo(0.8, 6);
  });

  it('is red only past the post', () => {
    for (const [width, k] of widths) {
      const frame = postFrame(PROJECT, roomOf(width, k), penOf(k));
      const red = postShapes(frame, PROJECT).over.filter(({ line, dash, width: w }) => line === 'late' && !dash && w === 6);
      expect(red.length).toBeGreaterThan(0);
      for (const { d } of red) expect(Math.min(...numbers(d).filter((_, i) => i % 3 !== 1))).toBeGreaterThanOrEqual(frame.post);
      expect(postShapes(postFrame(ON_TRACK, roomOf(width, k), penOf(k)), ON_TRACK).over.some(({ line }) => line === 'late')).toBe(false);
    }
  });

  it('opens for a landing that stands on it, 4 above and 4 below', () => {
    const frame = postFrame(PROJECT, roomOf(1064), penOf(1));
    // Money's plan lands nine thousandths past the budget, too near to stand beside the post.
    const posts = postShapes(frame, PROJECT).under.filter(({ line, width }) => line === 'ink' && width === 2).map(({ d }) => numbers(d));
    expect(posts).toHaveLength(2);
    expect([posts[0]![2], posts[1]![1]]).toEqual([frame.bars[1]! - 9.5, frame.bars[1]! + 9.5].map((n) => Math.round(n * 100) / 100));
  });

  it('sets no label on another, on a bar or on the post, and none past the edge', () => {
    for (const shares of [PROJECT, ON_TRACK, YOUNG]) {
      for (const [width, k] of widths) {
        const pen = penOf(k);
        const frame = postFrame(shares, roomOf(width, k), pen);
        const boxes = frame.labels.map((label) => {
          const w = Math.min(label.w, pen.width(label.piece));
          // On a phone a promise is written small.
          const h = frame.narrow && label.piece.is === 'promise' ? roomOf(width, k).lines.small : pen.height(label.piece, label.w);
          const x = label.a === 'end' ? label.s - w : label.a === 'mid' ? label.s - w / 2 : label.s;
          const y = label.mid ? label.y - h / 2 : label.y;
          return { key: label.key, box: [x, y, x + w, y + h] as const };
        });
        const why = JSON.stringify({ width, k, lanes: shares.length });
        boxes.forEach(({ key, box }, i) => {
          for (const other of boxes.slice(i + 1)) expect(box[0] < other.box[2] && box[2] > other.box[0] && box[1] < other.box[3] - 2 && box[3] > other.box[1] + 2, `${key} on ${other.key} ${why}`).toBe(false);
          expect(box[2], `${key} ${why}`).toBeLessThanOrEqual(width + 0.5);
          expect(box[3], `${key} ${why}`).toBeLessThanOrEqual(frame.height + 0.5);
          if (key !== 'head') expect(box[0] < frame.post - 1 && box[2] > frame.post + 1, `${key} on the post ${why}`).toBe(false);
          const name = key.endsWith('name');
          frame.bars.forEach((bar) => { if (box[0] < width * 0.5 && !(name && !frame.narrow)) expect(box[1] < bar + 5 && box[3] > bar - 5, `${key} on a bar ${why}`).toBe(false); });
        });
      }
    }
  });

  it('draws only whole dashes', () => {
    const frame = postFrame(PROJECT, roomOf(1064), penOf(1));
    const dashed = postShapes(frame, PROJECT).over.filter(({ line, fill, width }) => !fill && (width === 6 || width === 2.25) && line);
    for (const { d } of dashed) for (const [from, , to] of d.split('M').filter(Boolean).map(numbers)) expect(to! - from!).toBeLessThan(9.4);
    for (const { d } of dashed) expect(new Set(d.split('M').filter(Boolean).map(numbers).map(([from, , to]) => Math.round((to! - from!) * 10))).size).toBeLessThanOrEqual(2);
  });

  it('shows a project a day old what it has used, and forecasts nothing', () => {
    const frame = postFrame(YOUNG, roomOf(350), penOf(1));
    const { under, over } = postShapes(frame, YOUNG);
    expect(over.map(({ fill }) => fill)).toEqual(['ink']);
    expect(under.map(({ line }) => line)).toEqual(['planned', 'ink']);
  });
});
