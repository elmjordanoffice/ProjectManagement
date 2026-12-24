import { describe, expect, it } from 'vitest';
import { broken, crossed, outside, overlapping, pieces, setWords, settle, type Said } from '../test/laws';
import { CHAIN_REACH, chainForm, heldBy, layChain, type ChainData, type ChainLaid } from './index';

const LATE = { document: { id: 'document', days: 24, alone: 2 }, design: { id: 'design', days: 28, alone: 0 } };
const THEN = [
  { id: 'review', done: false },
  { id: 'accept', done: false },
];
const today: ChainData = { late: [LATE.document, LATE.design], then: THEN, early: null, waiting: 15 };
const good: ChainData = { late: [{ id: 'document', days: null, alone: 0 }, { id: 'design', days: null, alone: 0 }], then: THEN.map((t) => ({ ...t, done: true })), early: 7, waiting: 15 };
const many: ChainData = { late: [...today.late, ...Array.from({ length: 10 }, (_, i) => ({ id: `other${i}`, days: 40 + i, alone: 0 }))], then: THEN, early: null, waiting: 34 };

const NAMES: Record<string, string> = {
  document: 'Write the solution design document',
  design: 'UX design and clickable prototype for the patient portal and its mobile companion',
  review: 'Client review of the design',
  accept: 'Solution design accepted',
};
/** Standing, a late row says only how late it is, and a step takes one line under its name. */
const wordsAt = (standing: boolean) => (key: string): Said => {
  const [kind, id] = key.split(':');
  const name = { text: NAMES[id ?? ''] ?? '', size: 16, line: 22 };
  if (kind === 'who') return [name, { text: 'Yousef Karim · 60% done' }];
  if (kind === 'late') return standing ? '24 days late' : '24 days late, due 14 February';
  if (kind === 'done') return 'Finished 14 February';
  if (kind === 'step' && standing) return [name, { text: '3 days late · releases 20% of the fee' }];
  if (kind === 'step') return [name, { text: 'Salma Rahman' }, { text: '3 days late, due 7 March' }, { text: 'Releases 20% of the fee' }];
  if (kind === 'waiting' && standing) return '15 more start after it, and 2 wait on the first alone';
  if (kind === 'waiting') return [{ text: '15 more', size: 16, line: 22 }, { text: 'start after it' }];
  if (kind === 'alone') return '2 more wait on the first alone';
  if (kind === 'early') return '7 days early';
  if (kind === 'more') return '10 more late tasks';
  if (kind === 'today') return [{ text: 'Today', size: 13, line: 18 }];
  return '';
};
const lay = (width: number, data: ChainData, scale = 1) => settle(width, scale, wordsAt(chainForm({ width, scale }, data.then.length) === 0), (room) => layChain(room, data));
const shapes = (laid: ChainLaid) => laid.lanes.flatMap((l) => l.shapes);
/** Faces are measured by the drawing's own marks, so their words are left out of the laws of words. */
const said = ({ laid, room }: ReturnType<typeof lay>) => setWords(laid.places.filter((p) => !p.key.startsWith('face:')), room);
const split = (width: number, { laid, room }: ReturnType<typeof lay>, data: ChainData) => broken(laid.places.filter((p) => !p.key.startsWith('face:')), wordsAt(chainForm({ width, scale: room.scale }, data.then.length) === 0), room);
const faces = (laid: ChainLaid) => laid.places.filter((p) => p.key.startsWith('face:'));

const WIDTHS = [1240, 1064, 960, 900, 700, 600, 599, 390, 350, 320];

describe('the chain’s form', () => {
  it('follows its own width, with larger text counted as width taken away', () => {
    expect([1064, 960, 959, 600, 599].map((width) => chainForm({ width, scale: 1 }, 2))).toEqual([2, 2, 1, 1, 0]);
    expect(chainForm({ width: 1064, scale: 2 }, 2)).toBe(0);
  });

  it('gives way to the next when the work goes through more steps than a row has room for', () => {
    expect([2, 3, 5, 9].map((steps) => chainForm({ width: 1064, scale: 1 }, steps))).toEqual([2, 1, 1, 0]);
  });
});

describe('the chain', () => {
  it.each(WIDTHS.flatMap((w) => [today, good, many].map((d, i) => [w, ['ordinary', 'early', 'many'][i]!, d] as const)))('keeps every word on the page and off every other at %i, %s', (width, _, data) => {
    const drawn = lay(width, data);
    const all = said(drawn);
    expect(outside(all, width, drawn.laid.height)).toEqual([]);
    expect(overlapping(all)).toEqual([]);
    expect(crossed(all, shapes(drawn.laid), 3)).toEqual([]);
    expect(split(width, drawn, data)).toEqual([]);
  });

  it.each([1064, 700, 350])('holds in %i with the text at twice its size', (width) => {
    for (const data of [today, good, many]) {
      const drawn = lay(width, data, 2);
      const all = said(drawn);
      expect(outside(all, width, drawn.laid.height)).toEqual([]);
      expect(overlapping(all)).toEqual([]);
      expect(crossed(all, shapes(drawn.laid), 3)).toEqual([]);
      expect(split(width, drawn, data)).toEqual([]);
    }
  });

  it('draws one tick for each day since a task’s date, all of them ending at today', () => {
    for (const width of [1064, 700, 350]) {
      const { laid } = lay(width, today);
      const lanes = ['document', 'design'].map((id) => pieces(laid.lanes.find((l) => l.lane === id && l.shapes.some((s) => s.line === 'late'))!.shapes[0]!.d));
      expect(lanes.map((l) => l.length)).toEqual([24, 28]);
      const pitch = lanes.map((l) => l[1]![0] - l[0]![0]);
      expect(pitch[0]).toBeCloseTo(pitch[1]!, 1);
      expect(pitch[0]).toBeGreaterThanOrEqual(3);
      if (width >= 600) expect(lanes[0]!.at(-1)![0]).toBeCloseTo(lanes[1]!.at(-1)![0], 1);
    }
  });

  it('turns to a bar of the same scale once a task is later than anyone counts', () => {
    const { laid } = lay(1064, { ...today, late: [{ id: 'document', days: 80, alone: 0 }, LATE.design] });
    const bar = laid.lanes.find((l) => l.lane === 'document' && l.shapes.some((s) => s.fill === 'late'))!;
    expect(bar.shapes).toHaveLength(1);
    const xs = pieces(bar.shapes[0]!.d).flatMap(([a, , b]) => [a, b]);
    const ticks = pieces(laid.lanes.find((l) => l.lane === 'design' && l.shapes.some((s) => s.line === 'late'))!.shapes[0]!.d);
    expect((Math.max(...xs) - Math.min(...xs)) / 80).toBeCloseTo(ticks[1]![0] - ticks[0]![0], 1);
  });

  it('keeps late work in the order it is given, never by how late it is', () => {
    const { laid } = lay(1064, today);
    expect(laid.rows.map((r) => r.id)).toEqual(['document', 'design']);
    const { laid: turned } = lay(1064, { ...today, late: [LATE.design, LATE.document] });
    expect(turned.rows.map((r) => r.id)).toEqual(['design', 'document']);
  });

  it('names two late tasks and counts the rest, and draws no more than twenty stones', () => {
    const { laid } = lay(1064, many);
    expect(laid.rows).toHaveLength(2);
    expect(laid.places.some((p) => p.key === 'more')).toBe(true);
    expect(laid.lanes.filter((l) => l.lane === 'more').flatMap((l) => l.shapes).filter((s) => s.fill === 'late')).toHaveLength(10);
    expect(laid.lanes.find((l) => l.lane === 'waiting')?.shapes ?? []).toHaveLength(0);
    expect(lay(1064, { ...many, waiting: 20 }).laid.lanes.find((l) => l.lane === 'waiting')!.shapes).toHaveLength(20);
  });

  it('never draws one late task as following another: the first one’s line passes outside the faces below it', () => {
    for (const width of [700, 350]) {
      const { laid } = lay(width, today);
      const [first, second] = faces(laid);
      const line = laid.lanes.filter((l) => l.lane === 'document').flatMap((l) => l.shapes).find((s) => s.line === 'planned')!;
      const run = pieces(line.d);
      expect(Math.min(...run.flatMap(([a, , b]) => [a, b]))).toBeCloseTo(first!.s - CHAIN_REACH, 1);
      expect(Math.max(...run.flatMap(([, a, , b]) => [a, b]))).toBeGreaterThan(second!.y + second!.w);
      // The upright part, beside the second face, is left of it.
      const upright = run.filter(([a, , b]) => a === b && a < second!.s);
      expect(upright).toHaveLength(1);
    }
    expect(faces(lay(700, today).laid)[0]!.s).toBeGreaterThanOrEqual(CHAIN_REACH);
  });

  it('says what was done before how early it was', () => {
    for (const width of [1064, 700, 350]) {
      const said = lay(width, good).laid.places.map((p) => p.key);
      expect(said.indexOf('early')).toBeGreaterThan(said.indexOf(`step:${THEN[THEN.length - 1]!.id}`));
    }
  });

  it('is solid once the work is done, and counts the days it was early to the diamond of its date', () => {
    for (const width of [1064, 700, 350]) {
      const { laid } = lay(width, good);
      const early = laid.lanes.find((l) => l.lane === 'early')!.shapes;
      expect(pieces(early[0]!.d)).toHaveLength(7);
      expect(early[0]!.line).toBe('ink');
      expect(early[1]).toMatchObject({ fill: 'ground', line: 'ink' });
      expect(shapes(laid).some((s) => s.fill === 'late' || s.line === 'late')).toBe(false);
      expect(laid.lanes.find((l) => l.lane === 'document' && l.shapes.some((s) => s.line))!.shapes.find((s) => s.line)!.line).toBe('ink');
      expect(laid.places.some((p) => p.key === 'today')).toBe(false);
    }
  });

  it('presses a whole row, 44 tall at least, and no row reaches into the next', () => {
    for (const width of WIDTHS) {
      const { laid } = lay(width, today);
      const [a, b] = laid.rows;
      expect(Math.min(a!.h, b!.h)).toBeGreaterThanOrEqual(44);
      expect(a!.y + a!.h).toBeLessThanOrEqual(b!.y + 0.01);
    }
  });

  it('keeps lit what a late task holds, and not the other late task', () => {
    expect(heldBy(today, 'document')).toEqual(expect.arrayContaining(['document', 'main', 'review', 'accept', 'waiting', 'alone:document']));
    expect(heldBy(today, 'document')).not.toContain('design');
    expect(heldBy(today, 'design')).not.toContain('alone:document');
  });

  it('draws with nothing late, one late task, no steps and nothing waiting', () => {
    const cases: ChainData[] = [
      { late: [], then: THEN, early: null, waiting: 3 },
      { late: [LATE.document], then: [], early: null, waiting: 4 },
      { late: [LATE.document], then: [THEN[0]!], early: null, waiting: 0 },
      { late: [], then: [], early: null, waiting: 0 },
    ];
    for (const data of cases)
      for (const width of [1064, 700, 350]) {
        const drawn = lay(width, data);
        expect(outside(said(drawn), width, drawn.laid.height)).toEqual([]);
        expect(shapes(drawn.laid).every((s) => !s.d.includes('NaN') && !s.d.includes('Infinity'))).toBe(true);
      }
  });

  it('gives late tasks that nothing waits on together no line in common, and each its own', () => {
    const { laid } = lay(1064, { late: [LATE.document, { ...LATE.design, alone: 0 }], then: [], early: null, waiting: 0 });
    expect(laid.lanes.filter((lane) => lane.lane === 'main')).toEqual([]);
    const lineOf = (id: string) => laid.lanes.filter((lane) => lane.lane === `alone:${id}`);
    expect(lineOf('document')).toHaveLength(1);
    expect(lineOf('design')).toHaveLength(0);
    expect(laid.lanes.filter((lane) => lane.lane === 'document').flatMap((lane) => lane.shapes).filter((s) => s.line === 'planned')).toEqual([]);
  });
});
