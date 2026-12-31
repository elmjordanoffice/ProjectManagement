import { describe, expect, it } from 'vitest';
import { contractDateText, unlinkedDates } from './finishWords';
import { slipDue, slipSoBy } from './slipWords';

const saturday = { on: '2027-05-15', by: '2027-05-13', holiday: false };
const plain = (s: string) => s.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ');

describe('a contract date on a day off', () => {
  it('is said with the working day the work is due by', () => {
    const due = { on: saturday.by, off: saturday };
    expect(plain(slipDue({ locale: 'en', today: '2027-03-10' }, due, true))).toBe('15 May (a Saturday, so by 13 May)');
    expect(plain(slipDue({ locale: 'ar', today: '2027-03-10' }, due))).toBe('15 مايو (يوم السبت، أي بحلول 13 مايو)');
    expect(plain(slipSoBy({ locale: 'en', today: '2027-03-10' }, saturday))).toBe('a Saturday, so by 13 May');
    expect(plain(slipSoBy({ locale: 'en', today: '2027-03-10' }, { ...saturday, holiday: true }))).toBe('a holiday, so by 13 May');
  });

  it('is said in a line with its clause, and its year once', () => {
    const d = { due: saturday.by, source: 'Annex B, B.5', other: null, off: saturday };
    expect(plain(contractDateText('en', d, { sources: true }))).toBe('due 15 May 2027 (a Saturday, so by 13 May; Annex B, B.5)');
    expect(plain(contractDateText('ar', d, { sources: true }))).toBe('الاستحقاق 15 مايو 2027 (يوم السبت، أي بحلول 13 مايو؛ الملحق ب، B.5)');
    expect(plain(contractDateText('en', { ...d, off: { on: '2028-01-01', by: '2027-12-30', holiday: false } }))).toBe('due 1 January 2028 (a Saturday, so by 30 December 2027)');
  });

  it('is said so where no work leads to it yet', () => {
    const contract = { date: saturday.by, off: saturday };
    expect(plain(unlinkedDates('en', { contract: { ...contract, source: 'Annex B, B.5' } }))).toBe('The contract asks for 15 May 2027 (a Saturday, so by 13 May; Annex B, B.5).');
    expect(plain(unlinkedDates('ar', { contract }))).toContain('15 مايو 2027 (يوم السبت، أي بحلول 13 مايو)');
  });

  it('gives way to two dates that nobody has settled', () => {
    expect(plain(slipDue({ locale: 'en', today: '2027-03-10' }, { on: '2027-05-13', or: '2027-05-20', off: saturday }))).toBe('13 or 20 May');
  });
});
