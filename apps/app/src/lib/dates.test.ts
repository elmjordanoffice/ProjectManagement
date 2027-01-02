import { describe, expect, it } from 'vitest';
import { changedDay, dayIn, dayOrNone, enteredDay, parseDay, westernDigits } from './dates';

describe('typed dates', () => {
  it('turns Arabic-Indic and Persian digits into Western ones', () => {
    expect(westernDigits('٢٠٢٧-٠٢-٢١')).toBe('2027-02-21');
    expect(westernDigits('۱۲')).toBe('12');
    expect(westernDigits('12 May')).toBe('12 May');
  });

  it('reads a day written several ways', () => {
    expect(parseDay('2027-2-1')).toBe('2027-02-01');
    expect(parseDay(' 21-2-2027 ')).toBe('2027-02-21');
    expect(parseDay('21 September 2027')).toBe('2027-09-21');
    expect(parseDay('September 21, 2027')).toBe('2027-09-21');
    expect(parseDay('٢١ سبتمبر، ٢٠٢٧')).toBe('2027-09-21');
    expect(parseDay('1 ابريل 2027')).toBe('2027-04-01');
  });

  it('finds the one whole date that some words have', () => {
    expect(dayIn('Go-live moves by two weeks, to 14 September 2027.')).toBe('2027-09-14');
    expect(dayIn('ينتقل الإطلاق إلى ١٤ سبتمبر ٢٠٢٧.')).toBe('2027-09-14');
    expect(dayIn('To September 14, 2027 (2027-09-14).')).toBe('2027-09-14');
    // Two days, or one that isn't said whole, are for the person to say.
    expect(dayIn('From 31 August 2027 to 14 September 2027.')).toBeNull();
    expect(dayIn('Two weeks later.')).toBeNull();
  });

  it('refuses text that is not one calendar day', () => {
    expect(parseDay('29 Feb 2027')).toBeNull();
    expect(parseDay('2027-13-01')).toBeNull();
    expect(parseDay('21 Smarch 2027')).toBeNull();
    expect(parseDay('next Tuesday')).toBeNull();
    expect(parseDay('')).toBeNull();
  });
});

describe('a day entered for something that happened', () => {
  it('saves nothing until a day is entered: an empty field is never today', () => {
    expect(enteredDay('', { today: '2027-03-10' })).toEqual({ ok: false, problem: 'missing' });
    expect(enteredDay('   ', { today: '2027-03-10' })).toEqual({ ok: false, problem: 'missing' });
    expect(enteredDay('soon', { today: '2027-03-10' })).toEqual({ ok: false, problem: 'unreadable' });
    expect(enteredDay('10 March 2027', { today: '2027-03-10' })).toEqual({ ok: true, day: '2027-03-10' });
  });

  it('refuses a day after today, as the server does', () => {
    expect(enteredDay('2027-03-11', { today: '2027-03-10' })).toEqual({ ok: false, problem: 'future' });
  });

  it('allows the earlier step’s own day with from, and only a later one with after', () => {
    expect(enteredDay('2027-03-09', { today: '2027-03-10', from: '2027-03-09' })).toEqual({ ok: true, day: '2027-03-09' });
    expect(enteredDay('2027-03-08', { today: '2027-03-10', from: '2027-03-09' })).toEqual({ ok: false, problem: 'early' });
    expect(enteredDay('2027-03-09', { today: '2027-03-10', after: '2027-03-09' })).toEqual({ ok: false, problem: 'early' });
    expect(enteredDay('2027-03-10', { today: '2027-03-10', after: '2027-03-09' })).toEqual({ ok: true, day: '2027-03-10' });
    expect(enteredDay('2027-03-01', { today: '2027-03-10', from: null, after: null })).toEqual({ ok: true, day: '2027-03-01' });
  });
});

describe('a date of a record, as it is typed over', () => {
  const file = { title: 'Server hosting offer', datedOn: '2027-03-24' as string | null };

  it('is sent as the day it says, or as none', () => {
    expect(changedDay({ datedOn: '25 March 2027' }, 'datedOn', file)).toEqual({ datedOn: '2027-03-25' });
    expect(changedDay({ title: 'Hosting offer', datedOn: '٢٥ مارس ٢٠٢٧' }, 'datedOn', file)).toEqual({ title: 'Hosting offer', datedOn: '2027-03-25' });
    expect(changedDay({ datedOn: '' }, 'datedOn', file)).toEqual({ datedOn: null });
  });

  it('is no change where the record has that day already', () => {
    expect(changedDay({ datedOn: '24/3/2027' }, 'datedOn', file)).toEqual({});
    expect(changedDay({ title: 'Hosting offer', datedOn: '24 March 2027' }, 'datedOn', file)).toEqual({ title: 'Hosting offer' });
    expect(changedDay<typeof file, 'datedOn'>({ datedOn: ' ' }, 'datedOn', { ...file, datedOn: null })).toEqual({});
    expect(changedDay({ title: 'Hosting offer' }, 'datedOn', file)).toEqual({ title: 'Hosting offer' });
  });

  it('is nothing to send while no day stands there', () => {
    expect(dayOrNone('next spring')).toBeUndefined();
    expect(dayOrNone('')).toBeNull();
    expect(dayOrNone(null)).toBeNull();
    expect(changedDay({ datedOn: 'next spring' }, 'datedOn', file)).toEqual({ datedOn: 'next spring' });
  });
});
