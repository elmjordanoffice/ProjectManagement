import { describe, expect, it } from 'vitest';
import { moveTo, startingWith } from './keys';

describe('moveTo', () => {
  it('goes round in both directions, and to either end', () => {
    expect(moveTo('ArrowDown', 0, 3, false)).toBe(1);
    expect(moveTo('ArrowDown', 2, 3, false)).toBe(0);
    expect(moveTo('ArrowUp', 0, 3, false)).toBe(2);
    expect(moveTo('Home', 2, 3, false)).toBe(0);
    expect(moveTo('End', 0, 3, false)).toBe(2);
  });

  it('follows the page across: in Arabic the left arrow goes on', () => {
    expect(moveTo('ArrowRight', 0, 3, false)).toBe(1);
    expect(moveTo('ArrowLeft', 0, 3, true)).toBe(1);
    expect(moveTo('ArrowRight', 0, 3, true)).toBe(2);
  });

  it('leaves every other key alone', () => {
    expect(moveTo('Tab', 0, 3, false)).toBeNull();
    expect(moveTo('ArrowDown', 0, 0, false)).toBeNull();
  });
});

describe('startingWith', () => {
  const words = ['Open the plan', 'Copy', 'Create a risk', 'نقل'];
  it('finds the next one, past the one it stands on', () => {
    expect(startingWith('c', words, 0)).toBe(1);
    expect(startingWith('C', words, 1)).toBe(2);
    expect(startingWith('c', words, 2)).toBe(1);
    expect(startingWith('ن', words, 0)).toBe(3);
  });

  it('finds nothing for a letter none starts with, or for a key that is no letter', () => {
    expect(startingWith('z', words, 0)).toBeNull();
    expect(startingWith(' ', words, 0)).toBeNull();
    expect(startingWith('Enter', words, 0)).toBeNull();
  });
});
