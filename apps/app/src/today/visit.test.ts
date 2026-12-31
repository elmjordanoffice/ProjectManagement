import { describe, expect, it } from 'vitest';
import { putBack, remember, standing, type Handled } from './visit';

const keyOf = (one: { key: string }) => one.key;
const list = (...keys: string[]) => keys.map((key) => ({ key }));
const names = (all: { key: string }[]) => all.map((one) => one.key).join(' ');

describe('what stands on the page while someone works through it', () => {
  it('keeps what was handled in its place, and lets go of what went by itself', () => {
    const seen = remember(new Map<string, { key: string }>(), list('chain', 'questions', 'replan', 'look'), keyOf);
    expect(names(standing(seen, list('chain', 'look'), keyOf, (key) => key === 'questions'))).toBe('chain questions look');
    expect(names(standing(seen, list('questions', 'replan', 'look'), keyOf, (key) => key === 'chain'))).toBe('chain questions replan look');
    expect(names(standing(seen, [], keyOf, () => true))).toBe('chain questions replan look');
  });

  it('puts something new where the server puts it', () => {
    const seen = remember(new Map(remember(new Map<string, { key: string }>(), list('chain', 'look'), keyOf)), list('delivery', 'look'), keyOf);
    expect(names(standing(seen, list('delivery', 'look'), keyOf, (key) => key === 'chain'))).toBe('chain delivery look');
  });
});

describe('taking back a press on a matter that was done in part before', () => {
  const yousef = { words: 'Asked Yousef today', undo: () => undefined };
  const asked: Handled = { busy: false, did: yousef, earlier: null, still: false, chosen: null, kept: null, asked: null, later: null, part: true, turn: 1, error: null };

  it('has the rest of it open at once, where the list on the page has it open', () => {
    expect(putBack(asked, true)).toMatchObject({ did: null, earlier: yousef, busy: false });
  });

  it('says what was done before, until a list is read that has the rest of it open', () => {
    expect(putBack(asked, false)).toMatchObject({ did: yousef, earlier: null, busy: false });
    expect(putBack({ ...asked, did: null, earlier: yousef }, false)).toMatchObject({ did: yousef, earlier: null });
  });

  it('has nothing left to say where nothing was done before', () => {
    expect(putBack(undefined, false)).toMatchObject({ did: null, earlier: null });
    expect(putBack(undefined, true)).toMatchObject({ did: null, earlier: null });
  });
});
