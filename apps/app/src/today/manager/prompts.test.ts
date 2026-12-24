import { describe, expect, it } from 'vitest';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import { overloadText } from './prompts';

const plain = (s: string) => s.replaceAll(FSI, '').replaceAll(PDI, '');

describe('a week with more work than days', () => {
  const week = { start: '2027-03-07', assignedDays: 10, capacityDays: 5, waitingDays: 10 };

  it('says how much of its work waits for earlier work, and nothing of it where none does', () => {
    expect(overloadText('en', en, { ...week, waitingDays: 1 })).toBe('10 days of work in the week of 7 Mar 2027, with 5 days available. 1 day of it waits for earlier work.');
    expect(overloadText('en', en, { ...week, waitingDays: 0 })).toBe('10 days of work in the week of 7 Mar 2027, with 5 days available.');
  });

  it('counts the days that wait in the forms Arabic sets', () => {
    const waits = (waitingDays: number) => plain(overloadText('ar', ar, { ...week, waitingDays })).split('. ').at(-1);
    expect([1, 2, 10, 11].map(waits)).toEqual(['ومنه يوم واحد بانتظار عمل سابق.', 'ومنه يومان بانتظار عمل سابق.', 'ومنه 10 أيام بانتظار عمل سابق.', 'ومنه 11 يومًا بانتظار عمل سابق.']);
  });
});
