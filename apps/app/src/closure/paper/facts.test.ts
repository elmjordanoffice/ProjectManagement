import { describe, expect, it } from 'vitest';
import { askedInAll, itemName, lateBy, packName, partOf, shortName } from './facts';

const bare = (s: string) => s.replace(/[\u2060\u2066-\u2069\u200e\u200f]/g, '').replaceAll('\u00a0', ' ');
const change = { type: 'outgoing', kind: 'change_request', title: 'Change request', label: '2' } as const;

describe('what a closure pack is told by', () => {
  it('counts itself from the second on', () => {
    expect(packName('en', 1)).toBe('Closure pack');
    expect(bare(packName('en', 2))).toContain('2');
  });

  it('calls a change request by what it is for on the sheet, and by its number in a sentence', () => {
    const about = { about: 'Add a results history screen.' } as Parameters<typeof itemName>[2];
    expect(bare(itemName('en', change, about))).toMatch(/^CR-2: Add a results history screen$/);
    expect(bare(shortName('en', change))).toBe('CR-2');
  });
});

describe('its days, its parts and its sums', () => {
  it('counts days late from the day it was due, and none where a day is missing', () => {
    expect(lateBy({ dueOn: '2026-09-30', doneOn: '2026-10-28' })).toBe(28);
    expect(lateBy({ dueOn: '2026-10-28', doneOn: '2026-10-26' })).toBe(-2);
    expect(lateBy({ dueOn: null, doneOn: '2026-10-28' })).toBeNull();
    // Two dates and no word on which holds: it is late against neither.
    expect(lateBy({ dueOn: '2027-06-15', dueOr: { on: '2027-06-22', clause: 'Annex B, M4' }, doneOn: '2027-06-18' })).toBeNull();
  });

  it('leaves out a part whose every line was taken out, and says which were', () => {
    expect(partOf(null)).toEqual({ shown: [], out: [], there: false });
    expect(partOf([])).toEqual({ shown: [], out: [], there: true });
    const [kept, gone] = [{ id: 'a', out: null }, { id: 'b', out: '2027-03-10' }];
    expect(partOf([kept, gone])).toEqual({ shown: [kept], out: [gone], there: true });
    expect(partOf([gone])).toMatchObject({ shown: [], there: false });
  });

  it('adds up what was asked for in one currency, and never two currencies', () => {
    const sar = (amountMinor: string) => ({ amountMinor, digits: 2, currency: 'SAR' });
    expect(askedInAll([sar('9007199254740993'), sar('1')])).toEqual({ minor: '9007199254740994', digits: 2, currency: 'SAR' });
    expect(askedInAll([sar('100')])).toBeNull();
    expect(askedInAll([sar('100'), { ...sar('100'), currency: 'JOD', digits: 3 }])).toBeNull();
  });
});
