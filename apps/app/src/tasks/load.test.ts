import { describe, expect, it } from 'vitest';
import { loadLevel, weeksToFit } from './load';

describe('loadLevel (UX-63)', () => {
  it('keeps red for more work than working days, and calls exactly the working days full', () => {
    expect(loadLevel({ assignedDays: 10, capacityDays: 5 })).toBe('over');
    expect(loadLevel({ assignedDays: 5, capacityDays: 5 })).toBe('full');
  });

  it('says a week with less work than days has room, and a week without work is free', () => {
    expect(loadLevel({ assignedDays: 4.5, capacityDays: 5 })).toBe('room');
    expect(loadLevel({ assignedDays: 0, capacityDays: 5 })).toBe('free');
  });

  it('counts any work in a week with no working days as more than there is room for', () => {
    expect(loadLevel({ assignedDays: 1, capacityDays: 0 })).toBe('over');
  });
});

describe('weeksToFit (UX-63)', () => {
  it('shows as many weeks as fit beside the names, never fewer than eight nor more than 26', () => {
    expect(weeksToFit(1320, 200, 104)).toBe(10);
    expect(weeksToFit(2400, 200, 104)).toBe(21);
    expect(weeksToFit(900, 200, 104)).toBe(8);
    expect(weeksToFit(9000, 200, 104)).toBe(26);
    expect(weeksToFit(0, 200, 104)).toBe(8);
  });
});
