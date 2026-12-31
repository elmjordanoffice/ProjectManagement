import { describe, expect, it } from 'vitest';
import { dayNumber } from '../time';
import { isContractDay } from './test/laws';
import {
  alongAt, belowAt, flatMarks, flatSlip, flatStill, flatWords, goLiveLine, asideAt, lying, lyingLeaders, lyingMarks, lyingPeeks, lyingStill, lyingWords, roomMarks, roomRows, roomStill, roomWords, slipBetween, slipDays, slipLane, spreadLabels, standing, standingMarks, standingStill, standingWords,
  type GoLiveDays, type Shape, type SlipFacts, type SlipLabel, type SlipLanding, type SlipPen, type SlipPiece, type SlipRoom,
} from './index';

/** Words as wide as the app sets them, near enough: letters of one width, in lines that fill their room. */
const BASIS = { due: 'in the contract', plan: 'if the rest goes to plan', pace: 'at the pace so far', live: 'live since then' };
const NAMES = ['Solution design accepted', 'Integration complete', 'Release for user acceptance testing', 'User acceptance testing complete', 'Go-live'];
const penOf = (k: number, names: readonly string[] = NAMES): SlipPen => {
  const small = (chars: number) => chars * 6.6 * k;
  const words = (piece: SlipPiece): number => {
    switch (piece.is) {
      case 'month': return small(3);
      case 'today': return small(5);
      case 'flag': return (14 + names[piece.i % names.length]!.length) * 7.1 * k;
      case 'landed': return small(piece.part === 'date' ? 6 : piece.part === 'late' ? 13 : 20);
      case 'end': return 12 * 10.6 * k + piece.of.map((of) => BASIS[of]).join(' and ').length * 6.9 * k;
      case 'brief': return small(7 + piece.of.map((of) => BASIS[of]).join(' and ').length);
      case 'old': return 22 * 7.1 * k;
      case 'apart': return small(46);
      case 'met': return 22 * 7.1 * k;
      case 'missed': return small(23);
      case 'row': return small(34);
      case 'more': return small(23);
    }
  };
  return {
    width: words,
    height: (piece, room) => {
      if (piece.is === 'brief') return Math.ceil(words(piece) / room) * 18 * k;
      if (piece.is === 'end') return 27 * k + (piece.block ? Math.ceil((words(piece) - 12 * 10.6 * k) / room) : 0) * 20 * k + (piece.early ? 20 * k : 0);
      if (piece.is === 'apart') return Math.ceil(small(26) / room) * 18 * k + Math.ceil(words(piece) / room + (piece.stands ? 1 : 0)) * 18 * k + 18 * k;
      if (piece.is === 'missed') return Math.ceil(words(piece) / room) * 18 * k;
      if (piece.is === 'row') return Math.ceil((names[piece.i % names.length]!.length * 7.4 * k) / room) * 19 * k + (piece.lands[0] !== null && piece.i === names.length - 1 ? 3 : 2) * 18 * k;
      return 18 * k;
    },
  };
};
const roomOf = (width: number, scale = 1): SlipRoom => ({ width, scale, lines: { small: 18 * scale, note: 20 * scale, name: 27 * scale } });

const day = dayNumber;
const lands = (...pairs: [string | null, string | null][]): SlipLanding[] => pairs.map(([plan, pace]) => [plan === null ? null : day(plan), pace === null ? null : day(pace)]);
/** The project of the design's pictures, on its own day. */
const PROJECT: SlipFacts = {
  start: day('2027-01-10'),
  today: day('2027-03-10'),
  met: [day('2027-01-17')],
  open: [['2027-03-07'], ['2027-04-30'], ['2027-06-15', '2027-06-22'], ['2027-08-03'], ['2027-08-31']].map(([on, or]) => ({ on: day(on!), or: or ? day(or) : null })),
  live: null,
  apart: [{ on: day('2027-05-13'), or: null }],
  sets: [
    { open: lands(['2027-04-04', '2027-04-13'], ['2027-05-30', '2027-06-29'], ['2027-07-11', '2027-08-25'], ['2027-08-29', '2027-11-01'], ['2027-09-26', '2027-12-08']), apart: lands(['2027-05-30', null]) },
    { open: lands(['2027-04-04', '2027-04-13'], ['2027-05-30', '2027-06-29'], ['2027-06-15', '2027-07-21'], ['2027-08-03', '2027-09-27'], ['2027-08-31', '2027-11-03']), apart: lands(['2027-05-30', null]) },
    { open: lands(['2027-04-04', '2027-04-13'], ['2027-06-06', '2027-07-06'], ['2027-07-18', '2027-09-01'], ['2027-09-05', '2027-11-08'], ['2027-10-03', '2027-12-15']), apart: lands(['2027-06-06', null]) },
  ],
};
/** Go-live by itself, `plan` and `pace` days from its date, the other dates as far off. */
const onDays = (plan: number | null, pace: number | null): SlipFacts => {
  const open = PROJECT.open.slice(1);
  return { ...PROJECT, met: [...PROJECT.met, day('2027-03-07')], open, apart: [], sets: [{ open: open.map(({ on }): SlipLanding => [plan === null ? null : on + plan, pace === null ? null : on + pace]), apart: [] }] };
};

/** The project once it is live, some days from its date. */
const wentLive = (days: number, or: number | null = null): SlipFacts => {
  const on = PROJECT.open.at(-1)!.on;
  return { ...PROJECT, today: on + Math.max(days, 0) + 8, met: [...PROJECT.met, day('2027-04-04'), on - 28], open: [], apart: [], live: { due: { on, or: or === null ? null : on + or }, on: on + days }, sets: [{ open: [], apart: [] }] };
};
/** Several dates missed before anything landed. */
const MISSED: SlipFacts = { ...onDays(24, 40), met: PROJECT.met, open: [day('2027-02-20'), day('2027-02-26'), day('2027-03-04'), day('2027-08-31')].map((on) => ({ on, or: null })), sets: [{ open: lands(['2027-03-16', '2027-03-18'], ['2027-03-22', '2027-04-10'], ['2027-04-01', '2027-05-03'], ['2027-09-19', '2027-11-26']), apart: [] }] };

/** Projects nobody has thought of: any number of dates, late or early, near or far, some with no pace. The same ones every time. */
function* projects(count: number): Generator<{ facts: SlipFacts; width: number; k: number }> {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const whole = (from: number, to: number) => Math.floor(from + next() * (to - from + 1));
  for (let n = 0; n < count; n += 1) {
    const start = day('2027-01-10');
    let at = start + whole(10, 70);
    const open = Array.from({ length: whole(1, 11) }, () => {
      const on = at;
      at += whole(6, 70);
      return { on, or: next() < 0.15 ? on + whole(3, 14) : null };
    });
    const today = start + whole(0, 90);
    const early = next() < 0.3;
    const [noPace, noPlan] = [next() < 0.15, next() < 0.05];
    const set = (): SlipLanding[] => {
      let [plan, pace] = [0, 0];
      return open.map(({ on }) => {
        plan += early ? whole(-4, 2) : whole(-3, 9);
        pace = Math.max(plan, pace + (early ? whole(-3, 3) : whole(-4, 26)));
        return [noPlan ? null : Math.max(today + 1, on + plan), noPace || noPlan ? null : Math.max(today + 2, on + pace)];
      });
    };
    const apart = next() < 0.4 ? [{ on: open[0]!.on + 20, or: null }] : [];
    const sets = Array.from({ length: whole(1, 4) }, () => ({ open: set(), apart: apart.map(({ on }): SlipLanding => { const plan = on + whole(1, 40); return [plan, plan % 2 ? null : plan + (plan % 40)]; }) }));
    yield { facts: { start, today, met: next() < 0.6 ? [start + 7] : [], open, live: null, apart, sets }, width: whole(620, 1500), k: next() < 0.7 ? 1 : 1 + next() };
  }
}

type Box = [number, number, number, number];
const numbers = (d: string) => (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
/** The middle of every diamond in a path. Each starts at its top and is 21 pairs long. */
const middles = (d: string): [number, number][] =>
  d.split('Z').filter(Boolean).map((one) => {
    const n = numbers(one);
    const [xs, ys] = [n.filter((_, i) => i % 2 === 0), n.filter((_, i) => i % 2 === 1)];
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  });
/** The middle of a dotted diamond, eight dots from its top. */
const dotted = (d: string): [number, number][] => {
  const n = d.split('M').filter(Boolean).map(numbers);
  return n.flatMap(([x], i) => (i % 8 === 0 ? [[x!, n[i + 2]![1]!] as [number, number]] : []));
};
/** The box a label's own words fill, not the width it might take. */
const boxOf = (label: SlipLabel, pen: SlipPen): Box => {
  const w = Math.min(label.w, pen.width(label.piece));
  const h = pen.height(label.piece, label.w);
  const x = label.a === 'end' ? label.s - w : label.a === 'mid' ? label.s - w / 2 : label.s;
  const y = label.mid ? label.y - h / 2 : label.y;
  return [x, y, x + w, y + h];
};
const meet = (a: Box, b: Box, by = 0) => a[0] < b[2] + by && a[2] > b[0] - by && a[1] < b[3] + by && a[3] > b[1] - by;
const holds = (b: Box, [x, y]: readonly [number, number], r = 0) => x + r > b[0] && x - r < b[2] && y + r > b[1] && y - r < b[3];
/** Points along a path of cubic pieces or straight ones. */
const walk = (d: string): [number, number][] =>
  (d.match(/M[^M]+/g) ?? []).flatMap((part) => {
    const n = numbers(part.replace(/[HV]/g, ' '));
    if (part.includes('C')) {
      const out: [number, number][] = [];
      for (let i = 0; i + 7 < n.length; i += 6) for (let t = 0; t <= 1; t += 0.02) {
        const u = 1 - t;
        const at = (j: number) => u ** 3 * n[i + j]! + 3 * u * u * t * n[i + 2 + j]! + 3 * u * t * t * n[i + 4 + j]! + t ** 3 * n[i + 6 + j]!;
        out.push([at(0), at(1)]);
      }
      return out;
    }
    return [];
  });
/** Points along a path of straight pieces. */
const steps = (d: string): [number, number][] =>
  (d.match(/M[^M]+/g) ?? []).flatMap((part) => {
    let [x, y] = [0, 0];
    return (part.match(/[MLHV][^MLHV]*/g) ?? []).flatMap((piece) => {
      const n = numbers(piece);
      const [fromX, fromY] = [x, y];
      if (piece[0] === 'H') x = n[0]!;
      else if (piece[0] === 'V') y = n[0]!;
      else [x, y] = [n[0]!, n[1]!];
      return piece[0] === 'M' ? [] : Array.from({ length: 101 }, (_, i): [number, number] => [fromX + ((x - fromX) * i) / 100, fromY + ((y - fromY) * i) / 100]);
    });
  });
const dOf = (shapes: Shape[], find: (shape: Shape) => boolean) => shapes.filter(find).map(({ d }) => d).join('');

/** Dates as far apart as `every`, each landing a little later than the one before it. The first `missed` of them have passed. */
const many = (count: number, missed: number, every: number): SlipFacts => {
  const open = Array.from({ length: count }, (_, i) => ({ on: PROJECT.today - missed * every + 1 + i * every, or: null }));
  return { ...PROJECT, start: Math.min(PROJECT.start, open[0]!.on - 20), apart: [], open, sets: [{ open: open.map(({ on }, i): SlipLanding => [Math.max(on, PROJECT.today) + 12 + i, Math.max(on, PROJECT.today) + 20 + i * 2]), apart: [] }] };
};
const MANY = [many(14, 14, 9), many(14, 3, 20), many(200, 60, 4)];
/** The least two marks stand apart. */
const nearest = (all: readonly (readonly [number, number])[]) => Math.min(Infinity, ...all.flatMap((a, i) => all.slice(i + 1).map((b) => Math.hypot(a[0] - b[0], a[1] - b[1]))));
/** The middles of the contract's days. */
const contractDays = (shapes: readonly Shape[]): [number, number][] =>
  shapes.filter(isContractDay).map(({ d }) => {
    const [x, from, to] = numbers(d);
    return [x!, (from! + to!) / 2];
  });
/** Every mark of a form: the diamonds that travel, what holds still, the dotted ones that were left, and the contract's days. */
const diamondsOf = (marks: { planGround: string; paceGround: string }, still: readonly Shape[]) => [...contractDays(still), ...middles(marks.planGround), ...middles(marks.paceGround), ...middles(dOf([...still], ({ fill }) => fill === 'ground' || fill === 'ink')), ...dotted(dOf([...still], ({ line }) => line === 'planned'))];

const CASES: [string, SlipFacts][] = [
  ['the project as it is', PROJECT],
  ['7 days early', onDays(-12, -7)],
  ['on its day', onDays(0, 0)],
  ['5 days late', onDays(2, 5)],
  ['18 days late', onDays(9, 18)],
  ['no pace yet', onDays(4, null)],
  ['no plan yet', onDays(null, null)],
  ['three dates missed', MISSED],
  ['go-live missed, and nothing else in the contract', { ...onDays(null, null), today: day('2027-09-20'), open: [PROJECT.open.at(-1)!], sets: [{ open: lands([null, null]), apart: [] }] }],
  ['go-live missed, with a plan', { ...onDays(null, null), today: day('2027-09-20'), open: [PROJECT.open.at(-1)!], sets: [{ open: lands(['2027-10-04', '2027-11-20']), apart: [] }] }],
  ['live 26 days late', wentLive(26)],
  ['live 2 days late', wentLive(2)],
  ['live on its day', wentLive(0)],
  ['live 9 days early', wentLive(-9)],
  ['live on the second of its dates', wentLive(14, 14)],
];

describe('the slip line lying down', () => {
  it('draws every landing exactly as many days from its date as its number says', () => {
    for (const { facts, width, k } of projects(120)) {
      const frame = lying(facts, roomOf(width, k), penOf(k));
      for (const set of facts.sets) {
        const marks = lyingMarks(frame, slipDays(set));
        const drawn = [...middles(marks.planGround), ...middles(marks.paceGround)];
        const places = set.open.flatMap((pair, i) => (frame.order.includes(i) ? pair.filter((on) => on !== null).map((on): [number, number] => [frame.x0 + (on! - frame.from) * frame.per, frame.top + (on! - facts.open[i]!.on) * frame.drop]) : []));
        const contract = frame.posts.map(({ x, y }): [number, number] => [x, y]);
        const by = (at: readonly [number, number], all: readonly (readonly [number, number])[]) => Math.min(Infinity, ...all.map((one) => Math.hypot(one[0] - at[0], one[1] - at[1])));
        // Each stands at its day, or a mark that it would lie on stands for both.
        for (const place of places) expect(by(place, [...drawn, ...contract])).toBeLessThan(11);
        const lanes = drawn.filter(([, y]) => frame.lanes.some((lane) => Math.abs(lane - y) < 0.05));
        for (const mark of drawn) if (!lanes.includes(mark)) expect(by(mark, places)).toBeLessThan(0.05);
      }
    }
  });

  it('draws one diamond where two would lie on each other, however many dates there are', () => {
    for (const { facts, width, k } of [...[...CASES.map(([, facts]) => facts), ...MANY].flatMap((facts) => [1064, 656].map((width) => ({ facts, width, k: 1 }))), ...projects(150)]) {
      const pen = penOf(k);
      const frame = lying(facts, roomOf(width, k), pen);
      facts.sets.forEach((set, shown) => expect(nearest(diamondsOf(lyingMarks(frame, slipDays(set)), lyingStill(frame, facts, shown, pen).over)), JSON.stringify({ width, shown, facts }).slice(0, 900)).toBeGreaterThanOrEqual(10.9));
    }
  });

  it('holds every date the contract gives inside its width, one before the project began too', () => {
    const facts = { ...PROJECT, start: day('2027-01-20'), open: [{ on: day('2027-01-09'), or: null }, ...PROJECT.open], sets: PROJECT.sets.map((set) => ({ ...set, open: [[day('2027-03-20'), day('2027-03-25')] as const, ...set.open] })) };
    for (const { posts } of [lying(facts, roomOf(1000), penOf(1)), lying(MANY[2]!, roomOf(1000), penOf(1))]) expect(Math.min(...posts.map(({ x, r }) => x - r))).toBeGreaterThanOrEqual(-3.1);
  });

  it('runs the contract’s line on to its second date', () => {
    const twice = { ...onDays(14, 51), open: onDays(14, 51).open.map((date, i) => (i === 3 ? { ...date, or: date.on + 14 } : date)) };
    const frame = lying(twice, roomOf(1064), penOf(1));
    const line = lyingStill(frame, twice, 0, penOf(1)).under.find((s) => s.line === 'ink')!;
    expect(numbers(line.d)[2]).toBeCloseTo(alongAt(frame, twice.open[3]!.or!), 1);
  });

  it('is one scale for every change, and holds them all', () => {
    const frame = lying(PROJECT, roomOf(1064), penOf(1));
    expect(frame.drop).toBe(2.05);
    expect(lying(PROJECT, roomOf(656), penOf(1)).drop).toBe(1.75);
    for (const set of PROJECT.sets) {
      const marks = lyingMarks(frame, slipDays(set));
      for (const [x, y] of [...middles(marks.planGround), ...middles(marks.paceGround)]) {
        expect(x).toBeLessThan(frame.width);
        expect(y).toBeLessThan(frame.base);
      }
    }
    // What holds still is the same whatever is tried, but for the trace and the places that were left.
    const firm = (shown: number) => lyingStill(frame, PROJECT, shown, penOf(1)).over.filter(({ line }) => line !== 'planned');
    expect(firm(1)).toEqual(firm(0));
    expect(firm(2)).toEqual(firm(0));
  });

  it('sets no label on another, on a mark or under a line, on any day', () => {
    const all = [...CASES.flatMap(([, facts]) => [1064, 960, 656, 604].map((width) => ({ facts, width, k: 1 }))), ...CASES.map(([, facts]) => ({ facts, width: 1300, k: 2 })), ...projects(250)];
    const wrong: string[] = [];
    for (const { facts, width, k } of all) {
      const pen = penOf(k);
      const frame = lying(facts, roomOf(width, k), pen);
      facts.sets.forEach((set, told) => {
        const labels = lyingWords(frame, facts, told, pen).map((label) => ({ key: label.key, box: boxOf(label, pen) }));
        const marks = lyingMarks(frame, slipDays(set));
        const still = lyingStill(frame, facts, told, pen);
        const diamonds = diamondsOf(marks, still.over);
        const lines = [...walk(marks.plan), ...walk(marks.paceLate), ...walk(marks.paceInk), ...steps(dOf(still.over, ({ width: thick }) => thick === 5))];
        const say = (what: string) => wrong.push(`${what} ${JSON.stringify({ width, k, told, facts })}`);
        labels.forEach(({ key, box }, i) => {
          for (const other of labels.slice(i + 1)) if (meet(box, other.box, -0.5)) say(`${key} on ${other.key}`);
          if (box[0] < -0.5 || box[2] > width + 0.5 || box[3] > frame.height + 0.5) say(`${key} past the edge`);
          if (diamonds.some((at) => holds(box, at, 4))) say(`${key} on a mark`);
          if (lines.some((at) => holds(box, at))) say(`${key} under a line`);
        });
      });
    }
    expect(wrong.slice(0, 3)).toEqual([]);
  });

  it('keeps go-live’s ends at least their own height and 4 apart, however close the dates are', () => {
    for (const { facts, width, k } of projects(150)) {
      const pen = penOf(k);
      const frame = lying(facts, roomOf(width, k), pen);
      facts.sets.forEach((_, told) => {
        const ends = lyingWords(frame, facts, told, pen).filter(({ key }) => key.startsWith('end:')).map((label) => boxOf(label, pen));
        ends.slice(1).forEach((end, i) => expect(end[1] - ends[i]![3]).toBeGreaterThanOrEqual(3.99));
      });
    }
  });

  it('leads a thin line back to a diamond that go-live’s words had to leave, and to no other', () => {
    const pen = penOf(1);
    const leaders = (facts: SlipFacts) => lyingLeaders(lying(facts, roomOf(1064), pen), facts, 0, pen).length;
    expect([leaders(PROJECT), leaders(onDays(0, 0))]).toEqual([0, 0]);
    expect(leaders(onDays(2, 5))).toBeGreaterThan(0);
    // It starts from the nearer of two dates, and runs over no other diamond.
    const twice = { ...onDays(14, 51), open: onDays(14, 51).open.map((date, i) => (i === 3 ? { ...date, or: date.on + 14 } : date)) };
    for (const facts of [twice, onDays(2, 5), onDays(4, null), onDays(-12, -7), wentLive(3, 14)]) {
      const frame = lying(facts, roomOf(1064), pen);
      const marks = lyingMarks(frame, slipDays(facts.sets[0]!));
      const diamonds = diamondsOf(marks, lyingStill(frame, facts, 0, pen).over);
      for (const { d } of lyingLeaders(frame, facts, 0, pen)) expect(Math.min(...steps(d).flatMap(([x, y]) => diamonds.map((at) => Math.abs(at[0] - x) + Math.abs(at[1] - y))))).toBeGreaterThan(6);
    }
  });

  it('names go-live’s days once each, with every basis of it', () => {
    const endsOf = (facts: SlipFacts, told = 0) => lyingWords(lying(facts, roomOf(1064), penOf(1)), facts, told, penOf(1)).flatMap(({ piece }) => (piece.is === 'end' ? [{ of: piece.of.join(' '), early: piece.early }] : []));
    expect(endsOf(PROJECT)).toEqual([{ of: 'due', early: false }, { of: 'plan', early: false }, { of: 'pace', early: false }]);
    expect(endsOf(PROJECT, 1)).toEqual([{ of: 'due plan', early: false }, { of: 'pace', early: false }]);
    expect(endsOf(onDays(0, 0))).toEqual([{ of: 'due plan pace', early: false }]);
    expect(endsOf(onDays(4, null))).toEqual([{ of: 'due', early: false }, { of: 'plan', early: true }]);
    expect(endsOf(onDays(null, null))).toEqual([{ of: 'due', early: true }]);
  });

  it('is red only while the pace so far lands go-live past the contract', () => {
    const marks = (facts: SlipFacts, set = 0) => lyingMarks(lying(facts, roomOf(1064), penOf(1)), slipDays(facts.sets[set]!));
    expect([marks(PROJECT).paceLate !== '', marks(PROJECT).paceInk]).toEqual([true, '']);
    for (const facts of [onDays(-12, -7), onDays(0, 0)]) expect([marks(facts).paceLate, marks(facts).paceInk !== '', marks(facts).paceLateMarks]).toEqual(['', true, '']);
    expect([marks(onDays(4, null)).paceLate, marks(onDays(4, null)).paceInk]).toEqual(['', '']);
    // An early landing stands over the contract's line.
    expect(middles(marks(onDays(-12, -7)).paceGround).every(([, y]) => y < lying(onDays(-12, -7), roomOf(1064), penOf(1)).top)).toBe(true);
  });

  it('is one line until the first landing where work is late already, and parts there', () => {
    const frame = lying(PROJECT, roomOf(1064), penOf(1));
    const { plan, paceLate } = lyingMarks(frame, slipDays(PROJECT.sets[0]!));
    const first = [alongAt(frame, PROJECT.sets[0]!.open[0]![0]!), belowAt(frame, 28)];
    expect(numbers(paceLate).slice(0, 2)).toEqual(first.map((n) => Math.round(n * 100) / 100));
    expect(numbers(plan)[0]).toBeCloseTo(alongAt(frame, PROJECT.today), 1);
    // A day passes, a day is lost.
    expect(numbers(plan)[1]).toBeCloseTo(belowAt(frame, 3), 1);
  });

  it('names seven dates at most, however many were missed: go-live, the next one and the first that were missed', () => {
    const flags = (facts: SlipFacts) => lyingWords(lying(facts, roomOf(1064), penOf(1)), facts, 0, penOf(1)).flatMap(({ piece }) => (piece.is === 'flag' ? [piece.i] : []));
    expect(MANY.map(flags)).toEqual([[0, 1, 2, 3, 4, 5], [0, 1, 2, 3], [0, 1, 2, 3, 4, 60]]);
  });

  it('names seven dates, and with more only those that were missed, the next one and go-live', () => {
    const many: SlipFacts = { ...PROJECT, apart: [], open: Array.from({ length: 12 }, (_, i) => ({ on: day('2027-02-20') + i * 17, or: null })), sets: [] };
    const facts = { ...many, sets: [{ open: many.open.map(({ on }, i): SlipLanding => [on + 24, on + 26 + i * 6]), apart: [] }] };
    // As wide as the app's own letters: the words of three landings can't all stand here, and two can.
    const pen = penOf(0.87, Array.from({ length: 12 }, (_, i) => `Milestone ${i + 1}`));
    const labels = lyingWords(lying(facts, roomOf(1064), pen), facts, 0, pen);
    expect(labels.filter(({ piece }) => piece.is === 'flag').map(({ piece }) => (piece.is === 'flag' ? piece.i : -1))).toEqual([0, 1, 2]);
    // The next landing has its words and the first that was missed has; the one between them gives way. Each stands under its own diamond.
    const landed = labels.filter(({ piece }) => piece.is === 'landed' && piece.part !== 'late');
    expect(landed.map(({ piece }) => (piece.is === 'landed' ? [piece.i, piece.part] : [])).sort()).toEqual([[0, 'date'], [2, 'date']]);
    const frame = lying(facts, roomOf(1064), pen);
    for (const { piece, s, y } of landed) if (piece.is === 'landed') {
      const late = piece.on - facts.open[piece.i]!.on;
      expect(Math.abs(s - alongAt(frame, piece.on))).toBeLessThan(32);
      expect(y - belowAt(frame, late)).toBeGreaterThan(8);
      expect(y - belowAt(frame, late)).toBeLessThan(24);
    }
  });

  it('leaves the plan as it is behind a change as one trace, with its date where there is room', () => {
    const pen = penOf(1);
    const frame = lying(PROJECT, roomOf(1064), pen);
    const trace = (shown: number) => lyingStill(frame, PROJECT, shown, pen).under.filter(({ line, d }) => line === 'planned' && d.includes('C'));
    expect([trace(0).length, trace(1).length, trace(2).length]).toEqual([0, 1, 1]);
    expect(lyingWords(frame, PROJECT, 1, pen).some(({ key }) => key === 'old')).toBe(true);
    // Seven days further leaves no room between the two dates: the dotted diamond says it alone.
    expect(lyingWords(frame, PROJECT, 2, pen).some(({ key }) => key === 'old')).toBe(false);
  });

  it('gives a date with room before go-live a lane of its own, on the same days', () => {
    const pen = penOf(1);
    const frame = lying(PROJECT, roomOf(1064), pen);
    const { laneLate: late, laneInk: ink } = lyingMarks(frame, slipDays(PROJECT.sets[0]!));
    const [from, y, to] = numbers(late);
    expect([from! - 9, to! + 9].map((x) => Math.round((x - frame.x0) / frame.per + frame.from))).toEqual([day('2027-05-13'), day('2027-05-30')]);
    expect([y, ink]).toEqual([Math.round(frame.lanes[0]! * 100) / 100, '']);
    const words = lyingWords(frame, PROJECT, 0, pen).find(({ key }) => key === 'apart:0')!;
    expect(words).toMatchObject({ mid: true, y: frame.lanes[0], piece: { is: 'apart', before: 119 } });
  });

  it('has that date land at the pace so far, as the line over it does, and says what it rests on where it has none', () => {
    const [plan, pace] = [slipLane(PROJECT.sets[0]!, 0), slipLane({ ...PROJECT.sets[0]!, apart: lands(['2027-05-30', '2027-06-29']) }, 0)];
    expect(plan).toEqual({ on: day('2027-05-30'), rests: 'plan', before: 119 });
    // The room is counted between two landings that rest on one thing: 29 June to 8 December.
    expect(pace).toEqual({ on: day('2027-06-29'), rests: null, before: 162 });
    // Where go-live has no landing at the pace so far either, the whole drawing says what it rests on.
    expect(slipLane({ open: lands(['2027-09-26', null]), apart: lands(['2027-05-30', null]) }, 0)).toEqual({ on: day('2027-05-30'), rests: null, before: 119 });
    expect(slipLane({ open: lands([null, null]), apart: lands([null, null]) }, 0)).toEqual({ on: null, rests: null, before: null });
  });

  it('keeps the plan’s landings for whoever asks for them', () => {
    const frame = lying(PROJECT, roomOf(1064), penOf(1));
    const peeks = lyingPeeks(frame, PROJECT, 0);
    expect(peeks.map(({ on }) => on)).toEqual(PROJECT.sets[0]!.open.slice(0, -1).map(([plan]) => plan));
    expect(peeks[0]!.x).toBeCloseTo(alongAt(frame, day('2027-04-04')), 6);
  });

  it('draws what went live, and forecasts nothing after it', () => {
    const facts: SlipFacts = { ...PROJECT, met: [day('2027-01-17'), day('2027-04-13')], open: [], apart: [], live: { due: { on: day('2027-08-31'), or: null }, on: day('2027-09-02') }, today: day('2027-09-10'), sets: [{ open: [], apart: [] }] };
    const frame = lying(facts, roomOf(1064), penOf(1));
    const marks = lyingMarks(frame, slipDays(facts.sets[0]!));
    expect(Object.values(marks).join('')).toBe('');
    const labels = lyingWords(frame, facts, 0, penOf(1));
    expect(labels.filter(({ piece }) => piece.is === 'end').map(({ piece }) => (piece.is === 'end' ? piece.of.join(' ') : ''))).toEqual(['due', 'live']);
    expect(middles(dOf(lyingStill(frame, facts, 0, penOf(1)).over, ({ fill }) => fill === 'ink')).at(-1)![0]).toBeCloseTo(alongAt(frame, day('2027-09-02')), 1);
  });
});

describe('the slip line standing up', () => {
  const phones = () => [...CASES.flatMap(([, facts]) => [350, 280, 520].map((width) => ({ facts, width, k: 1 }))), ...CASES.flatMap(([, facts]) => [350, 280].map((width) => ({ facts, width, k: 2 }))), ...[...projects(120)].map(({ facts, k }, i) => ({ facts, width: 280 + (i % 8) * 40, k }))];

  it('draws every landing exactly as many days from the contract’s edge as its number says, inside its own column', () => {
    for (const { facts, width, k } of phones()) {
      const frame = standing(facts, roomOf(width, k), penOf(k));
      for (const set of facts.sets) {
        const marks = standingMarks(frame, slipDays(set));
        const drawn = [...middles(marks.planGround), ...middles(marks.paceGround)];
        const placeOf = (on: number | null, i: number): [number, number][] => (on === null || frame.rows[i] === null ? [] : [[frame.x0 + (on - facts.open[i]!.on) * frame.per, frame.rows[i]!]]);
        const places = set.open.flatMap((pair, i) => pair.flatMap((on) => placeOf(on, i)));
        const by = (at: readonly [number, number], all: readonly (readonly [number, number])[]) => Math.min(Infinity, ...all.map((one) => Math.hypot(one[0] - at[0], one[1] - at[1])));
        for (const place of places) expect(by(place, [...drawn, ...frame.posts.map(({ x, y }): [number, number] => [x, y])])).toBeLessThan(11);
        for (const mark of drawn) expect(by(mark, places)).toBeLessThan(0.05);
        for (const [x] of [...drawn, ...walk(marks.plan), ...walk(marks.paceLate), ...walk(marks.paceInk)]) expect(x).toBeLessThanOrEqual(frame.tx - 24 + 0.1);
      }
    }
  });

  it('sets each name level with its mark, and no row on another', () => {
    for (const { facts, width, k } of phones()) {
      const pen = penOf(k);
      const frame = standing(facts, roomOf(width, k), pen);
      facts.sets.forEach((_, told) => {
        const labels = standingWords(frame, facts, told, pen);
        labels.forEach((label) => {
          if (label.piece.is !== 'row') return;
          expect(label.y + (19 * k) / 2).toBeCloseTo(frame.rows[label.piece.i]!, 6);
          expect(label.s).toBe(frame.tx);
        });
        const boxes = labels.map((label) => boxOf(label, pen));
        boxes.forEach((a, i) => boxes.forEach((b, j) => { if (i < j) expect(meet(a, b, -0.5), `${labels[i]!.key} on ${labels[j]!.key}`).toBe(false); }));
        const past = steps(dOf(Object.values(standingStill(frame, facts, told)).flat(), ({ width: thick }) => thick === 5));
        boxes.forEach((box, i) => expect(past.some((at) => holds(box, at, 2)), `${labels[i]!.key} under the line`).toBe(false));
        expect(Math.max(...boxes.map((box) => box[3]))).toBeLessThanOrEqual(frame.height + 0.5);
      });
    }
  });

  it('draws one diamond where two would lie on each other', () => {
    for (const { facts, width, k } of [...phones(), ...MANY.map((facts) => ({ facts, width: 358, k: 1 }))]) {
      const frame = standing(facts, roomOf(width, k), penOf(k));
      facts.sets.forEach((set, shown) => expect(nearest(diamondsOf(standingMarks(frame, slipDays(set)), standingStill(frame, facts, shown).over)), JSON.stringify({ width, k, shown, facts }).slice(0, 900)).toBeGreaterThanOrEqual(10.9));
    }
  });

  it('names seven dates at most, and says in one line how many more the list has', () => {
    const pen = penOf(1);
    for (const facts of MANY) {
      const frame = standing(facts, roomOf(358), pen);
      const labels = standingWords(frame, facts, 0, pen);
      expect(frame.height).toBeLessThan(900);
      expect(frame.rows.filter((y) => y !== null).length).toBeLessThanOrEqual(7);
      expect(frame.rows.at(-1)).not.toBeNull();
      const more = labels.find(({ key }) => key === 'more')!;
      expect(more.piece).toEqual({ is: 'more', left: facts.open.length - frame.rows.filter((y) => y !== null).length });
      const boxes = labels.map((label) => boxOf(label, pen));
      boxes.forEach((a, i) => boxes.forEach((b, j) => { if (i < j) expect(meet(a, b, -0.5), `${labels[i]!.key} on ${labels[j]!.key}`).toBe(false); }));
      expect(more.y + 22).toBeLessThanOrEqual(frame.height + 0.5);
    }
    expect(standingWords(standing(PROJECT, roomOf(358), pen), PROJECT, 0, pen).some(({ key }) => key === 'more')).toBe(false);
  });

  it('starts the words over Today on the column of the names', () => {
    const facts = onDays(9, 18);
    const frame = standing(PROJECT, roomOf(350), penOf(1));
    expect(standingWords(frame, PROJECT, 0, penOf(1)).find(({ key }) => key === 'missed:0')!.s).toBe(frame.tx);
    const met = standing({ ...facts, met: [day('2027-01-17')] }, roomOf(390), penOf(0.8));
    expect(standingWords(met, { ...facts, met: [day('2027-01-17')] }, 0, penOf(0.8)).find(({ key }) => key === 'met')!.s).toBe(met.tx);
  });

  it('keeps words that just fit there on that column, and moves only those that don’t', () => {
    const frame = standing(onDays(5, 5), roomOf(350), penOf(1));
    const met = (wide: number) => {
      const pen: SlipPen = { ...penOf(1), width: (piece) => (piece.is === 'met' ? wide : penOf(1).width(piece)) };
      return standingWords(frame, { ...onDays(5, 5), met: [day('2027-01-17')] }, 0, pen).find(({ key }) => key === 'met')!.s;
    };
    expect(met(frame.textWidth - 1)).toBe(frame.tx);
    expect(met(frame.textWidth + 20)).toBeLessThan(frame.tx - 19);
  });

  it('puts a date that was missed over Today, and runs its strand down to the row it lands in', () => {
    const frame = standing(PROJECT, roomOf(350), penOf(1));
    expect(frame.missed.map((y) => y !== null)).toEqual([true, false, false, false, false]);
    expect(frame.missed[0]!).toBeLessThan(frame.now);
    const { strands } = standingMarks(frame, slipDays(PROJECT.sets[0]!));
    expect(numbers(strands).slice(0, 4)).toEqual([frame.x0 + 4, frame.missed[0]! + 5, asideAt(frame, 37), frame.rows[0]!].map((n) => Math.round(n * 100) / 100));
  });

  it('keeps every row where it was while a change is tried', () => {
    const pen = penOf(1);
    const alone = standing({ ...PROJECT, sets: [PROJECT.sets[0]!] }, roomOf(350), pen);
    const frame = standing(PROJECT, roomOf(350), pen);
    expect(frame.rows).toHaveLength(alone.rows.length);
    const firm = (shown: number) => standingStill(frame, PROJECT, shown).over.filter(({ line }) => line !== 'planned');
    expect(firm(1)).toEqual(firm(0));
    const at = (told: number) => standingWords(frame, PROJECT, told, pen).map(({ key, s, y }) => [key, s, y]);
    expect(at(1)).toEqual(at(0));
  });
});

describe('go-live’s two dates', () => {
  it('are the contract’s own diamonds, so a landing on either isn’t drawn over it', () => {
    const facts = { ...onDays(18, 51), open: onDays(18, 51).open.map((date, i) => (i === 3 ? { ...date, or: date.on + 18 } : date)) };
    const frame = standing(facts, roomOf(350), penOf(1));
    const marks = standingMarks(frame, slipDays(facts.sets[0]!));
    expect(middles(marks.planGround)).toHaveLength(3);
    expect(middles(marks.paceGround)).toHaveLength(4);
  });
});

describe('a row for a date with room before go-live', () => {
  it('keeps the step of the line above it and its name level with its mark', () => {
    const pen = penOf(1);
    const frame = roomRows(PROJECT, roomOf(350), pen);
    expect(frame.per).toBe(standing(PROJECT, roomOf(350), pen).per);
    for (const width of [350, 280]) {
      const narrow = roomRows(PROJECT, roomOf(width), pen);
      PROJECT.sets.forEach((set, shown) => expect(nearest(diamondsOf(roomMarks(narrow, slipDays(set)), roomStill(narrow, PROJECT, shown)))).toBeGreaterThanOrEqual(10.9));
    }
    const { paceGround: ground, laneLate: late, paceLateMarks: lateMarks } = roomMarks(frame, slipDays(PROJECT.sets[2]!));
    expect(middles(ground)[0]![0]).toBeCloseTo(frame.x0 + 24 * frame.per, 1);
    expect([late !== '', lateMarks !== '']).toEqual([true, true]);
    // Two diamonds that nearly touch have no line between them.
    expect(roomMarks(frame, slipDays(PROJECT.sets[0]!)).laneLate).toBe('');
    expect(roomWords(frame, PROJECT, 0)[0]!.y + 9.5).toBeCloseTo(frame.rows[0]!, 6);
  });
});

describe('go-live’s last step, flat', () => {
  it('stands each date at its day, with its words over an end or under its own diamond, on any day', () => {
    const wrong: string[] = [];
    const ahead = CASES.map(([, facts]) => facts).filter(({ live }) => live === null);
    for (const { facts, k } of [...ahead.map((facts) => ({ facts, k: 1 })), ...ahead.map((facts) => ({ facts, k: 2 })), ...projects(150)]) {
      const [room, pen] = [roomOf(350, k), penOf(k)];
      const frame = flatSlip(facts, room, pen);
      facts.sets.forEach((set, told) => {
        const [plan, pace] = set.open.at(-1)!;
        const marks = flatMarks(frame, slipDays(set));
        const due = facts.open.at(-1)!.on;
        const at = (on: number) => frame.x0 + (on - frame.from) * frame.per;
        const drawn = diamondsOf(marks, flatStill(frame, facts, told).over);
        for (const [on, d] of [[plan, marks.planGround], [pace, marks.paceGround]] as const) {
          if (on === null || on === due) expect(d).toBe('');
          else if (d) expect(middles(d)[0]![0]).toBeCloseTo(at(on), 1);
          else expect(Math.min(...drawn.map(([x]) => Math.abs(x - at(on))))).toBeLessThan(11);
        }
        expect(nearest(drawn)).toBeGreaterThanOrEqual(10.9);
        const labels = flatWords(frame, facts, told, pen);
        const boxes = labels.map((label) => boxOf(label, pen));
        const say = (what: string) => wrong.push(`${what} ${JSON.stringify({ k, told, facts })}`);
        boxes.forEach((box, i) => {
          if (box[1] < frame.y + 7 && box[3] > frame.y - 7) say(`${labels[i]!.key} on the line`);
          if (box[0] < -0.5 || box[2] > 350.5 || box[3] > frame.height + 0.5) say(`${labels[i]!.key} past the edge`);
          if (boxes.slice(i + 1).some((other) => meet(box, other, -0.5))) say(`${labels[i]!.key} on another`);
        });
        expect(labels.flatMap(({ piece }) => (piece.is === 'brief' ? piece.of : [])).sort()).toEqual(['due', ...(pace === null ? [] : ['pace']), ...(plan === null ? [] : ['plan'])]);
      });
    }
    expect(wrong.slice(0, 3)).toEqual([]);
  });

  it('leaves the plan as it is behind a change', () => {
    const frame = flatSlip(PROJECT, roomOf(350), penOf(1));
    const left = (shown: number) => flatStill(frame, PROJECT, shown).over.filter(({ line }) => line === 'planned').length;
    expect([left(0), left(1), left(2)]).toEqual([0, 2, 2]);
  });
});

describe('go-live’s small line', () => {
  const facts: GoLiveDays = { start: day('2027-01-10'), today: day('2027-03-10'), due: day('2027-08-31'), or: null, pace: day('2027-12-08'), live: null };
  const looks = (over: Partial<GoLiveDays>) => goLiveLine({ ...facts, ...over }, 196).under.map(({ line, d }) => `${line}${d.split('M').length > 2 ? ' dashed' : ''}`);

  it('is quiet to the contract and red past it, or ink up to it where it lands in time', () => {
    expect(looks({})).toEqual(['planned', 'late dashed']);
    expect(looks({ pace: null })).toEqual(['planned']);
    expect(looks({ pace: day('2027-08-31') })).toEqual(['ink dashed']);
    expect(looks({ pace: day('2027-07-31') })).toEqual(['ink dashed', 'planned']);
    expect(looks({ live: day('2027-09-02') })).toEqual([]);
  });

  it('draws what has passed as long as its days, and no heavy line through the contract’s day', () => {
    const { under, over } = goLiveLine({ ...facts, today: day('2027-10-01') }, 196);
    const at = (on: number) => 1 + ((on - facts.start!) * 194) / (facts.pace! - facts.start!);
    const [before, after] = over.filter(({ fill }) => fill === 'ink').map(({ d }) => numbers(d));
    expect(before![0]! - 2).toBeCloseTo(1, 1);
    expect(at(facts.due) - 3.5).toBeCloseTo(before![0]! - 2 + (at(facts.due) - 4.5), 0);
    expect(after![0]! - 2).toBeCloseTo(at(facts.due) + 3.5, 1);
    const late = numbers(under.at(-1)!.d);
    expect(late[0]).toBeCloseTo(at(day('2027-10-01')), 1);
    expect(late.at(-1)).toBeCloseTo(at(facts.pace!), 1);
    // Every dash of it is whole.
    for (const [from, , to] of under.at(-1)!.d.split('M').filter(Boolean).map(numbers)) expect(Math.abs(to! - from! - 5)).toBeLessThan(1);
  });

  it('draws one mark where two would lie on each other', () => {
    const diamonds = (over: Partial<GoLiveDays>) => goLiveLine({ ...facts, ...over }, 196).over.filter(({ d }) => !/[a-z]/.test(d)).length;
    expect(diamonds({ or: day('2027-12-31') })).toBe(2);
    expect(diamonds({ or: day('2027-09-07') })).toBe(1);
    expect(diamonds({ live: day('2027-12-31') })).toBe(2);
    expect(diamonds({ live: day('2027-09-02') })).toBe(1);
  });

  it('draws nothing past the contract’s date for a reader who isn’t told whether it is live', () => {
    const { under, over } = goLiveLine({ ...facts, today: day('2027-10-20'), pace: null, untold: true }, 196);
    expect(under).toEqual([]);
    expect(Math.max(...[...over].flatMap(({ d }) => numbers(d).filter((_, i) => i % 2 === 0)))).toBeLessThanOrEqual(196);
    expect(over.filter(({ fill }) => fill === 'ink')).toHaveLength(1);
  });

  it('has the date and no heavy line where nobody has said when the project starts', () => {
    const { under, over } = goLiveLine({ ...facts, start: null, pace: null }, 196);
    expect(over.some(({ fill }) => fill === 'ink')).toBe(false);
    expect(over).toHaveLength(1);
    expect(under.map(({ line }) => line)).toEqual(['planned']);
  });

  it('holds every mark whole, whichever day is its last', () => {
    for (const over of [{}, { pace: null }, { pace: day('2027-08-24') }, { pace: null, or: day('2027-09-14') }, { live: day('2027-09-26') }, { live: day('2027-08-20') }, { live: day('2027-08-31') }]) {
      const drawn = goLiveLine({ ...facts, ...over }, 196);
      // A bar's path is written in steps, a diamond's in places.
      const diamonds = drawn.over.filter(({ d }) => !/[a-z]/.test(d));
      expect(diamonds.length, JSON.stringify(over)).toBeGreaterThan(0);
      for (const { d } of diamonds) {
        const xs = numbers(d).filter((_, i) => i % 2 === 0);
        expect(Math.min(...xs), JSON.stringify(over)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...xs), JSON.stringify(over)).toBeLessThanOrEqual(196);
      }
    }
  });
});

describe('a change being tried', () => {
  it('moves every date along together, and ends exactly on the change', () => {
    const [from, to] = [slipDays(PROJECT.sets[0]!), slipDays(PROJECT.sets[1]!)];
    expect(slipBetween(from, to, 0)).toEqual(from);
    expect(slipBetween(from, to, 1)).toEqual(to);
    const half = slipBetween(from, to, 0.5);
    expect(half.at(-2)).toBe((day('2027-12-08') + day('2027-11-03')) / 2);
    expect(slipBetween([null, 5], [7, null], 0.5)).toEqual([7, null]);
  });
});

describe('labels that would lie on each other', () => {
  it('share the shift between them, and none passes the edge it is given', () => {
    expect(spreadLabels([0, 100], [20], -50)).toEqual([0, 100]);
    expect(spreadLabels([50, 50], [20], -50)).toEqual([40, 60]);
    expect(spreadLabels([0, 0, 0], [20, 20], 10)).toEqual([10, 30, 50]);
  });
});
