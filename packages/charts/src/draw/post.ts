import { formOf, marks } from '@almodeer/tokens';
import { diamond, spanBar } from './marks';
import { across, dashes, down, type Shape } from './shapes';

/**
 * The post (docs/ui/house-style.md section 6.3): what we promised, as one line that time, money and work are measured to.
 * Every lane is a share of its own promise on one scale, so the post stands at one place for all of them. Solid is what is
 * used; both landings are drawn wherever they fall, red only past the post.
 */

/** A lane as shares of its promise, 1 being all of it. */
export interface PostShare {
  used: number;
  plan: number | null;
  pace: number | null;
}

/** The words of a lane. `says`: where it lands, large, how that stands to the promise, and the other forecast. */
export type PostPiece = { is: 'head' } | { is: 'name' | 'promise' | 'used' | 'says'; lane: number };

export interface PostPen {
  width: (piece: PostPiece) => number;
  height: (piece: PostPiece, room: number) => number;
}

export interface PostLabel {
  key: string;
  piece: PostPiece;
  s: number;
  y: number;
  w: number;
  a?: 'start' | 'mid' | 'end';
  mid?: boolean;
}

export interface PostRoom {
  width: number;
  scale: number;
  /** How tall a line of each style is as the reader has it. */
  lines: { small: number; note: number; title: number };
}

export interface PostFrame {
  width: number;
  height: number;
  /** No lane is wide enough for its words beside it, so they stand over it. */
  narrow: boolean;
  /** Where a share stands: nothing at `x0`, the whole promise at the post. */
  x0: number;
  post: number;
  /** The most of a promise the scale holds. */
  most: number;
  /** Where the post starts, under its words. */
  top: number;
  bars: number[];
  labels: PostLabel[];
}

/** The most of a promise the scale holds. A landing past it stands at the edge, where its words give it. */
const MOST = 1.46;
/** Where large text leaves the words over a lane less than this to stand in, they have more of the width, and what lies past the promise less. */
const LITTLE = 200;
const MOST_LITTLE = 1.25;
/** A landing nearer the post than this can't be seen beside it, so it stands on it and the post opens for it. */
const ON_POST = 8;
/** Room between two marks and what lies between them. */
const CLEAR = 4;

export function postAt(frame: Pick<PostFrame, 'x0' | 'post' | 'most'>, share: number): number {
  return frame.x0 + Math.min(share, frame.most) * (frame.post - frame.x0);
}

export function postFrame(shares: readonly PostShare[], { width, scale: k, lines }: PostRoom, pen: PostPen): PostFrame {
  const form = formOf('post', width, k);
  const { small, note, title } = lines;
  const [narrow, wide] = [form === 0, form === 2];
  const names = Math.max(...shares.map((_, lane) => pen.width({ is: 'name', lane }))) + 12;
  const x0 = narrow ? 0 : Math.max((wide ? 104 : 72) * k, names);
  const x1 = narrow ? width : wide ? Math.min(width * 0.66, width - 348 * k) : width * 0.56;
  const most = narrow && width / k < LITTLE ? MOST_LITTLE : MOST;
  const post = x0 + (x1 - x0) / most;
  const labels: PostLabel[] = [];
  const bars: number[] = [];
  let y = note + (narrow ? 8 : 18);
  // A landing just inside the promise stands under its label: every label then moves up, so they keep one height.
  const up = shares.some(({ plan, pace }) => [plan, pace].some((share) => share !== null && share < 1 && (1 - share) * (post - x0) < 76 * k)) ? 6 : 0;
  shares.forEach((_, lane) => {
    const piece = (is: 'name' | 'promise' | 'used' | 'says') => ({ is, lane }) as const;
    const key = (is: string) => `${lane}:${is}`;
    const [name, promise] = [pen.width(piece('name')) + 6, pen.width(piece('promise')) + 6];
    if (narrow) {
      const room = post - 12;
      // The lane's name and its promise share a line while both fit; with large text the promise stands first, at the post.
      const together = name + 8 + promise <= post - 8;
      labels.push({ key: key('promise'), piece: piece('promise'), s: post - 8, y, w: Math.min(promise, post - 8), a: 'end' });
      if (!together) y += small;
      // Then in the order the eye takes them: whose lane, where it lands, what is used.
      labels.push({ key: key('name'), piece: piece('name'), s: 0, y, w: room }, { key: key('says'), piece: piece('says'), s: 0, y: y + note - 1, w: room });
      const bar = y + note + pen.height(piece('says'), room) + 10;
      labels.push({ key: key('used'), piece: piece('used'), s: 0, y: bar + 9, w: room });
      bars.push(bar);
      y = bar + 9 + pen.height(piece('used'), room) + 11;
      return;
    }
    const bar = y + Math.max(note + 12, title * 0.6);
    const [beside, under] = [width - x1 - 24, post - x0 - 12];
    labels.push(
      { key: key('name'), piece: piece('name'), s: 0, y: bar, w: x0 - 8, mid: true },
      { key: key('says'), piece: piece('says'), s: x1 + 24, y: bar - title * 0.56, w: beside },
      { key: key('promise'), piece: piece('promise'), s: post - 10, y: bar - note - 5 - up, w: Math.max(promise, 120 * k), a: 'end' },
      { key: key('used'), piece: piece('used'), s: x0, y: bar + 12, w: under },
    );
    bars.push(bar);
    y = bar + Math.max(pen.height(piece('says'), beside) - title * 0.56, 12 + pen.height(piece('used'), under)) + (wide ? 22 : 24);
  });
  const head = pen.width({ is: 'head' }) + 6;
  labels.unshift({ key: 'head', piece: { is: 'head' }, s: Math.max(head / 2, Math.min(post, width - head / 2)), y: 0, w: head, a: 'mid' });
  return { width, height: narrow ? y - 11 : Math.max(y - (wide ? 22 : 24), bars.at(-1)! + 24), narrow, x0, post, most, top: note + 5, bars, labels };
}

const DASH = [8, 4] as const;

export function postShapes(frame: PostFrame, shares: readonly PostShare[]): { under: Shape[]; over: Shape[] } {
  const { post, bars, top } = frame;
  const under: Shape[] = [];
  const over: Shape[] = [];
  let from = top;
  const stand = (to: number) => {
    under.push({ d: down(post, from, to), line: 'ink', width: 2, round: true });
  };
  shares.forEach(({ used: share, plan, pace }, i) => {
    const y = bars[i]!;
    const used = postAt(frame, share);
    const spot = (at: number | null, r: number, is: 'plan' | 'pace') => (at === null ? null : { is, x: Math.abs(postAt(frame, at) - post) < ON_POST ? post : postAt(frame, at), r, past: at > 1 });
    const [planned, paced] = [spot(plan, 6.5, 'plan'), spot(pace, 7.5, 'pace')];
    if (planned?.x === post) planned.r = 5;
    const gap = planned && paced ? Math.abs(planned.x - paced.x) : Infinity;
    // Two landings of one kind are one mark where they would touch; an ink one and a red one are drawn smaller instead.
    const one = gap < (paced?.past ? ON_POST : 16);
    if (!one && gap < 16) planned!.r = paced!.r = 5;
    const lands = [one ? null : planned, paced].filter((mark) => mark !== null).sort((a, b) => a.x - b.x);
    const onPost = lands.some(({ x }) => x === post);
    if (onPost) {
      stand(y - 9.5);
      from = y + 9.5;
    }
    // Inside the promise: ink, from what is used to where it lands, and quiet from there on to the post.
    const inside = lands.filter(({ x, past }) => x < post || !past);
    let at = used + CLEAR;
    for (const mark of inside) {
      over.push(...dashes(at, mark.x - mark.r - CLEAR, y, DASH, { line: 'ink', width: marks.line.plan }));
      at = Math.max(at, mark.x + mark.r + CLEAR);
    }
    const rest = inside.length ? at : used;
    if (post - rest > 8) under.push({ d: across(rest, onPost && !inside.length ? post - 9 : post, y), line: 'planned', width: 1.5 });
    if (share > 0) over.push(spanBar(frame.x0, used, y, { height: marks.bar.thick }));
    // Past the promise: red, to where it lands at the pace or the cost so far.
    if (paced?.past) {
      // The post is two wide, and the first dash stands as clear of its edge as the last does of the diamond.
      let start = Math.max(post + (onPost ? 9 : 1 + CLEAR), used + CLEAR);
      for (const mark of lands.filter(({ x }) => x > post)) {
        over.push(...dashes(start, mark.x - mark.r - CLEAR, y, DASH, { line: 'late', width: 6 }));
        start = Math.max(start, mark.x + mark.r + CLEAR);
      }
    }
    over.push(...lands.flatMap((mark) => diamond('forecast', mark.x, y, { r: mark.r, tone: mark.is === 'pace' && mark.past ? 'late' : 'ink' })));
  });
  stand(bars.at(-1)! + 22);
  return { under, over };
}
