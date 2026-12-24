import { describe, expect, it } from 'vitest';
import { deputyDraftWords } from './deputyDraftWords';

const plain = (s: string) => s.replace(/[\u2066-\u2069\u200e\u200f]/g, '').replace(/\u00a0/g, ' ');
const en = deputyDraftWords('en', '2027-03-10');
const ar = deputyDraftWords('ar', '2027-03-10');

describe('what Deputy’s panel says of a draft', () => {
  it('calls it what it is, and what it is recorded as', () => {
    expect(en.of('issue')).toEqual({ kind: 'An issue', record: 'Record as an issue', recorded: 'Recorded as an issue', aside: 'Set aside', wasAside: 'Set aside' });
    expect(ar.of('issue')).toEqual({ kind: 'مشكلة', record: 'تسجيلها مشكلة', recorded: 'سُجّلت مشكلة', aside: 'استبعادها', wasAside: 'استُبعدت' });
    expect(ar.of('risk')).toMatchObject({ record: 'تسجيله خطرًا', recorded: 'سُجّل خطرًا', aside: 'استبعاده' });
  });

  it('says whose answer it was drafted from, and when', () => {
    expect(plain(en.fromCheckin('Dana Yassin', '2027-03-04'))).toBe('From Dana Yassin’s check-in, 4 March');
    expect(plain(ar.fromCheckin('Dana Yassin', '2027-03-04'))).toBe('من تقدير Dana Yassin، 4 مارس');
  });

  it('never says that Deputy wrote what code put together, or what a manager has changed', () => {
    expect(en.writtenBy('deputy')).toMatch(/^Deputy drafted this\./);
    for (const origin of ['checkin', 'decision', 'entry', 'manager']) expect(en.writtenBy(origin)).not.toContain('Deputy');
    expect(en.writtenBy('manager')).toBe('You record it in your own name.');
  });

  it('is written in Arabic letters throughout', () => {
    const all = (o: unknown): string[] => (typeof o === 'string' ? [o] : typeof o === 'object' && o ? Object.values(o).flatMap(all) : []);
    for (const words of all(ar)) expect(words.replace(/\{[a-z]+\}/g, '')).not.toMatch(/[A-Za-z]/);
  });
});
