import { describe, expect, it } from 'vitest';
import { planCellText, planMarkNote } from './index';

const plain = (s: string) => s.replace(/[\u2066-\u2069]/g, '').replace(/\u00a0/g, ' ');
const two = { kind: 'two_dates', due: '2027-06-15', source: 'Clause 4.3', other: { date: '2027-06-22', source: 'Annex B, M4' } } as const;
const late = { kind: 'late', due: '2027-03-07', days: 3 } as const;
const closed = { kind: 'day_off', due: '2027-05-15', off: { on: '2027-05-15', by: '2027-05-13', holiday: false } } as const;
const rhythm = { kind: 'open_rhythm', rhythms: [{ rhythm: 'Every two weeks', source: 'Clause 6.2' }, { rhythm: 'Monthly', source: 'Annex B, clause B.3' }] } as const;

describe('a draft plan’s cell', () => {
  it('gives both of the contract’s dates in place of one while neither is settled', () => {
    expect(plain(planCellText('en', '15 June 2027', [two]))).toBe('Due 15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, M4); the contract gives two dates');
    const arabic = plain(planCellText('ar', '15 يونيو 2027', [two]));
    expect(arabic).toContain('15 يونيو 2027 (البند 4.3)');
    expect(arabic).toContain('22 يونيو 2027');
    expect(arabic).toContain('وفي العقد موعدان');
  });

  it('says how late a date is that has passed, and leaves a cell with nothing to say as it is', () => {
    expect(planCellText('en', '7 March 2027', [late])).toBe('7 March 2027, 3 days late');
    expect(plain(planCellText('ar', '7 مارس 2027', [late]))).toMatch(/^7 مارس 2027، فات موعده/);
    expect(planCellText('en', '7 March 2027', [])).toBe('7 March 2027');
  });

  it('says a contract date on a day off with the working day before it', () => {
    expect(plain(planCellText('en', '15 May 2027', [closed]))).toBe('15 May 2027 (a Saturday, so by 13 May)');
    expect(plain(planCellText('en', '15 May 2027', [closed, { ...late, due: '2027-05-15' }]))).toBe('15 May 2027 (a Saturday, so by 13 May), 3 days late');
    expect(plain(planCellText('ar', '15 مايو 2027', [closed]))).toBe('15 مايو 2027 (يوم السبت، أي بحلول 13 مايو)');
    expect(plain(planMarkNote('en', 'Production environment ready', closed))).toBe('Production environment ready: due 15 May 2027 (a Saturday, so by 13 May)');
    expect(plain(planMarkNote('ar', 'Production environment ready', closed))).toBe('Production environment ready: الاستحقاق 15 مايو 2027 (يوم السبت، أي بحلول 13 مايو)');
  });

  it('gives no rhythm as settled while the contract gives two', () => {
    expect(planCellText('en', 'Every two weeks', [rhythm])).toBe('Not settled: the contract gives “Every two weeks” (Clause 6.2) and “Monthly” (Annex B, Clause B.3)');
    expect(plain(planCellText('ar', 'كل أسبوعين', [rhythm]))).toBe('لم يُحسم بعد: يذكر العقد «Every two weeks» (البند 6.2) و«Monthly» (الملحق ب، البند B.3)');
  });
});

describe('the note beside an approved version', () => {
  it('names the row and says what the records say today', () => {
    expect(planMarkNote('en', 'Solution design accepted', late)).toBe('Solution design accepted: due 7 March 2027, 3 days late');
    expect(plain(planMarkNote('en', 'Release for user acceptance testing', two))).toBe('The contract gives two dates for Release for user acceptance testing: 15 June and 22 June 2027');
    expect(plain(planMarkNote('ar', 'Release for user acceptance testing', two))).toBe('Release for user acceptance testing: في العقد موعدان، 15 يونيو و22 يونيو 2027');
    expect(plain(planMarkNote('ar', 'Solution design accepted', late))).toMatch(/^Solution design accepted: الاستحقاق 7 مارس 2027، فات موعده/);
  });
});
