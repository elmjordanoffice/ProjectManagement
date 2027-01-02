import { describe, expect, it } from 'vitest';
import type { Matter } from '@almodeer/domain';
import { handOf, inHand, inOrder, inTurn, placesOf, type Hand } from './order';

const TODAY = '2027-03-10';
const one = (kind: Matter['kind'], key: string, on: string | null = null, state: Matter['state'] = 'open') => ({ kind, key, on, state, parts: [key] }) as unknown as Matter;
const keys = (all: readonly { key: string }[]) => all.map((m) => m.key).join(' ');

describe('the order in which things come into hand', () => {
  it('has late work first, then what is past its day, then what is due within the week, then the contract’s facts, then the rest as the server has them', () => {
    const list = [one('look_back', 'look'), one('facts', 'facts'), one('decision', 'far', '2027-04-20'), one('decision', 'near', '2027-03-15'), one('entry', 'risk', '2027-03-04', 'late'), one('questions', 'ask'), one('late', 'late', null, 'late'), one('chain', 'chain', null, 'late')];
    expect(keys(inOrder(list, TODAY))).toBe('chain late risk near facts look far ask');
  });

  it('has what its owner says will miss its date right after what has, whatever its day is', () => {
    const list = [one('facts', 'facts'), one('decision', 'near', '2027-03-12'), one('questions', 'ask'), one('will_miss', 'miss', '2027-05-15'), one('chain', 'chain', null, 'late')];
    expect(keys(inOrder(list, TODAY))).toBe('chain miss near facts ask');
  });

  it('has each of them once', () => {
    const list = [one('decision', 'past', '2027-03-08', 'late'), one('request', 'soon', '2027-03-11')];
    expect(keys(inOrder(list, TODAY))).toBe('past soon');
  });

  it('has for the client the deliveries to answer first, then their own work, then the rest, each as the server has them', () => {
    const list = [one('value', 'value'), one('own', 'late work', '2027-03-04', 'late'), one('answer', 'ended', '2027-03-08', 'late'), one('sprint', 'accept'), one('asked', 'asked for', '2027-03-20'), one('answer', 'open', '2027-03-24')];
    expect(keys(inTurn(list))).toBe('ended open late work asked for value accept');
  });

  it('has for the sponsor the decisions first, whatever a value is late by', () => {
    const list = [one('value', 'value', '2027-02-01', 'late'), one('decide', 'past', '2027-03-06', 'late'), one('decide', 'soon', '2027-03-15')];
    expect(keys(inTurn(list))).toBe('past soon value');
  });
});

describe('the thing in hand', () => {
  const waits = (...of: (string | [string])[]) => of.map((key) => (typeof key === 'string' ? { key, rests: false } : { key: key[0], rests: true }));

  it('is the first of them, and stays the one it is whatever comes before it', () => {
    expect(inHand(waits('a', 'b'), null, null)?.key).toBe('a');
    expect(inHand(waits('new', 'a', 'b'), { key: 'a', rests: false }, null)?.key).toBe('a');
  });

  it('is the next one once it has left', () => {
    expect(inHand(waits('b', 'c'), { key: 'a', rests: false }, null)?.key).toBe('b');
    expect(inHand(waits(), { key: 'a', rests: false }, null)).toBe(null);
  });

  it('is the one that was asked for, or taken back', () => {
    expect(inHand(waits('a', 'b', 'c'), { key: 'a', rests: false }, 'c')?.key).toBe('c');
    // Asked for, and gone meanwhile.
    expect(inHand(waits('a', 'b'), { key: 'a', rests: false }, 'c')?.key).toBe('a');
  });

  it('gives its place to the others once all that can be done about it today is done', () => {
    expect(inHand(waits(['ask'], 'b'), { key: 'ask', rests: false }, null)?.key).toBe('b');
    expect(inHand(waits(['ask'], 'b'), null, null)?.key).toBe('b');
    // Alone, or asked for again, it stays.
    expect(inHand(waits(['ask']), { key: 'ask', rests: false }, null)?.key).toBe('ask');
    expect(inHand(waits(['ask'], 'b'), { key: 'ask', rests: true }, null)?.key).toBe('ask');
  });

  describe('asked for before the list has it', () => {
    /** The page as it is drawn, one after the other. */
    const drawn = (pages: readonly { waits: string[]; asked: { key: string } | null }[]) => {
      let hand: Hand<{ key: string }> = { was: null, met: null };
      return pages.map(({ waits: keys, asked }) => (hand = handOf(waits(...keys), hand, asked)).was?.key ?? null);
    };

    it('comes into hand when it arrives, and what is there stays until then', () => {
      const back = { key: 'late' };
      expect(drawn([{ waits: ['b', 'c'], asked: null }, { waits: ['b', 'c'], asked: back }, { waits: ['late', 'b', 'c'], asked: back }, { waits: ['late', 'b', 'c'], asked: back }])).toEqual(['b', 'b', 'late', 'late']);
    });

    it('has the next one after it as usual, and takes nobody’s place a second time', () => {
      const back = { key: 'late' };
      expect(drawn([{ waits: ['late', 'b', 'c'], asked: back }, { waits: ['b', 'c'], asked: back }, { waits: ['late', 'b', 'c'], asked: back }])).toEqual(['late', 'b', 'b']);
    });

    it('gives way to what was asked for after it', () => {
      const [back, line] = [{ key: 'late' }, { key: 'c' }];
      expect(drawn([{ waits: ['b', 'c'], asked: back }, { waits: ['b', 'c'], asked: line }, { waits: ['late', 'b', 'c'], asked: line }])).toEqual(['b', 'c', 'c']);
    });

    it('comes a second time when it is asked for a second time', () => {
      expect(drawn([{ waits: ['b', 'c'], asked: { key: 'c' } }, { waits: ['b'], asked: null }, { waits: ['b', 'c'], asked: { key: 'c' } }])).toEqual(['c', 'b', 'c']);
    });
  });
});

describe('the place beside what is in hand', () => {
  const low = (key: string) => ({ key, short: true });
  const high = (key: string) => ({ key, short: false });
  const told = (hand: { short: boolean } | null, next: readonly { key: string; short: boolean }[]) => {
    const { beside, under } = placesOf(hand, next);
    return `${keys(beside)} | ${keys(under)}`;
  };

  it('has the first that is as high, and the others stand under both in their order', () => {
    expect(told(high('h'), [high('a'), low('b'), high('c')])).toBe('a | b c');
    expect(told(high('h'), [low('a'), high('b'), low('c')])).toBe('b | a c');
    expect(told(low('h'), [high('a'), low('b'), high('c')])).toBe('b | a c');
  });

  it('is shared by the first two where both take little room, and never beside something as low', () => {
    expect(told(high('h'), [low('a'), low('b'), high('c')])).toBe('a b | c');
    expect(told(high('h'), [low('a'), low('b')])).toBe('a b | ');
    expect(told(low('h'), [low('a'), low('b'), high('c')])).toBe('a | b c');
  });

  it('has the first one where none is as high, and nothing where nothing else waits', () => {
    expect(told(high('h'), [low('a')])).toBe('a | ');
    expect(told(low('h'), [high('a'), high('b')])).toBe('a | b');
    expect(told(high('h'), [])).toBe(' | ');
    expect(told(null, [])).toBe(' | ');
  });
});
