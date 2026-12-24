import { describe, expect, it } from 'vitest';
import { remember, standing } from './visit';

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
