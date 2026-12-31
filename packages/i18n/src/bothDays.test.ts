import { describe, expect, it } from 'vitest';
import { bothDays, eitherOf } from './bothDays';
import { formatDate, type Locale } from './format';

const long = (locale: Locale) => ({ day: (on: string) => formatDate(locale, on, 'long'), first: (on: string) => formatDate(locale, on, 'dayMonth') });

describe('a date the contract gives twice', () => {
  it('names a month both share once, and a year both share once', () => {
    expect(bothDays('en', '2027-06-15', '2027-06-22', long('en'))).toBe('15 or 22 June 2027');
    expect(bothDays('ar', '2027-06-15', '2027-06-22', long('ar'))).toBe('15 أو 22 يونيو 2027');
    expect(bothDays('en', '2027-04-30', '2027-05-04', long('en'))).toBe('30 April or 4 May 2027');
    expect(bothDays('en', '2027-12-28', '2028-01-04', long('en'))).toBe('28 December 2027 or 4 January 2028');
    // The same month of another year is another month.
    expect(bothDays('en', '2027-06-15', '2028-06-15', long('en'))).toBe('15 June 2027 or 15 June 2028');
  });

  it('puts the earlier first, whichever the plan holds, and says one day once', () => {
    expect(bothDays('en', '2027-06-22', '2027-06-15', long('en'))).toBe('15 or 22 June 2027');
    expect(bothDays('en', '2027-06-15', '2027-06-15', long('en'))).toBe('15 June 2027');
    expect(bothDays('en', '2027-06-15', null, long('en'))).toBe('15 June 2027');
  });

  it('leaves each as it is written where its clause stands beside it', () => {
    expect(eitherOf('en', '15 June 2027 (Clause 4.3)', '22 June 2027 (Annex B, M4)')).toBe('15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, M4)');
  });
});
