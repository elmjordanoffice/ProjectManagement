import { describe, expect, it } from 'vitest';
import { outside, overlapping, setWords, settle } from '../test/laws';
import { layHold, layLying } from './holds';
import { layBurn, layPast, type BurnData } from './points';
import { layRise } from './rise';

/**
 * Large letters are several times as wide as a layout takes them for before they are measured. A place that is only as wide
 * as its words came out grows with them by a hair each time it is drawn, and the page is drawn for ever.
 */
const everywhere = (words: (kind: string, at: string) => string, lay: Parameters<typeof settle>[3]) => {
  const wrong: string[] = [];
  for (const width of [262, 330, 480, 688, 900, 1104])
    for (const scale of [1, 1.3, 1.6, 2]) {
      const { laid, room } = settle(width, scale, (key) => [{ text: words(key.split(':')[0]!, key.split(':')[1]!), size: 13, line: 18 }], lay);
      const set = setWords(laid.places, room);
      wrong.push(...[...outside(set, width, laid.height), ...overlapping(set)].map((what) => `${width} at ${scale}: ${what}`));
    }
  expect(wrong).toEqual([]);
};

describe('the drawings of a sprint settle at any width and size of letters, with every word inside and off the others', () => {
  const running: BurnData = { days: 10, after: 0, start: 19, remaining: [19, 19, 14, 16, 13, 13, 9, 9], added: [{ day: 3, amount: 2 }], now: 9, today: 8, steady: 3.8 };
  const past = [13, 18, 17, 21, 16].map((done, i) => ({ key: String(i + 1), planned: 16 + i, done }));

  it('what is left, while it runs and once it closed', () => {
    const says: Record<string, string> = { today: 'Today', left: '9 left', gap: '5 points behind a steady pace', added: '+2 points', steady: 'a steady pace' };
    const words = (kind: string, at: string) => (kind === 'day' ? `${1 + Number(at)} March` : (says[kind] ?? at));
    everywhere(words, (room) => layBurn(room, running, { most: 21, height: 300 }));
    everywhere(words, (room) => layBurn(room, { ...running, remaining: [...running.remaining, 4, 2], now: null, today: null, steady: null }, { most: 21, height: 300 }));
  });

  it('what each sprint finished, few of them or many', () => {
    for (const count of [1, 3, 5]) {
      const sprints = past.slice(0, count);
      const words = (kind: string, at: string) => (kind === 'average' ? '16.3 a sprint on average' : kind === 'name' ? `Sprint ${Number(at) + 1}` : kind === 'done' ? String(past[Number(at)]!.done) : `${past[Number(at)]!.planned}${Number(at) === count - 1 ? ' planned' : ''}`);
      everywhere(words, (room) => layPast(room, sprints, 16.3, { most: 24, height: 300 }));
    }
  });

  it('a release on its way', () => {
    const points = [
      { day: '2027-01-24', scope: 90, done: 0 },
      { day: '2027-02-11', scope: 96, done: 40 },
      { day: '2027-03-10', scope: 104, done: 60 },
    ];
    const says: Record<string, string> = { today: 'Today', due: 'First release accepted, 29 April', likely: 'likely by 8 April', scope: '104 points in all', done: '60 points done', inside: '60 points done' };
    const words = (kind: string, at: string) => says[kind] ?? `Sprint ${at}`;
    everywhere(words, (room) => layRise(room, { points, ahead: [{ from: null, day: '2027-03-25', done: 82 }, { from: '2027-03-25', day: '2027-04-08', done: 104 }], today: '2027-03-10', due: '2027-04-29' }, 240));
  });

  it('what a sprint can hold, standing and lying', () => {
    const held = { items: [{ key: 'a', size: 5, dashed: false }, { key: 'b', size: null, dashed: true }], average: 16, past: past.slice(0, 3) };
    const words = (kind: string, at: string) => (kind === 'average' ? '16 on average' : kind === 'past' ? `Sprint ${at}: 13` : '5');
    everywhere(words, (room) => layHold(room, held, 26));
    everywhere(words, (room) => layLying(room, held));
  });
});
