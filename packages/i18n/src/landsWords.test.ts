import { describe, expect, it } from 'vitest';
import { deliveryWords } from './deliveryWords';
import { deliveredText } from './finishWords';
import { landsWords } from './landsWords';

const TODAY = '2027-03-10';
const en = landsWords('en', TODAY);
const ar = landsWords('ar', TODAY);
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replace(/[\u200e\u2066-\u2069]/g, '');
const stands = (words: typeof en, on: string, lands: string | null, more: { or?: string; met?: boolean; metOn?: string } = {}) => {
  const said = words.dateStands({ due: { on, ...(more.or ? { or: more.or } : {}) }, lands, met: more.met ?? false, metOn: more.metOn ?? null });
  return [plain(said.words), !!said.late];
};
const ends = (words: typeof en, project: Parameters<typeof en.projectEnds>[0]) => {
  const { day, under } = words.projectEnds(project);
  return [plain(day.words), ...under.map((line) => `${plain(line.words)}${line.late ? ' (late)' : ''}`)];
};

describe('how one date of the contract stands', () => {
  it('says how late it lands, and of a date already gone that it means the day it lands', () => {
    expect(stands(en, '2027-04-30', '2027-05-30')).toEqual(['30 days late', true]);
    expect(stands(en, '2027-03-07', '2027-04-04')).toEqual(['28 days late when it lands', true]);
    // Where the day it lands is what stands large, the contract's day is said under it.
    expect(plain(en.lateFrom({ on: '2027-03-07' }, '2027-04-04'))).toBe('28 days late. 7 March in the contract');
    expect(plain(ar.lateFrom({ on: '2027-03-07' }, '2027-04-04'))).toBe('متأخر 28 يومًا. 7 مارس في العقد');
    expect(stands(en, '2027-06-15', '2027-07-11', { or: '2027-06-22' })).toEqual(['19 or 26 days late', true]);
  });

  it('is never late once it was met in time, and falls back to the contract’s day', () => {
    expect(stands(en, '2027-01-24', null, { met: true, metOn: '2027-01-21' })).toEqual(['Met 21 Jan', false]);
    expect(stands(en, '2027-01-24', null, { met: true, metOn: '2027-01-26' })[1]).toBe(true);
    expect(stands(en, '2027-04-30', null)).toEqual(['30 Apr', false]);
  });
});

describe('a contract date on a day off', () => {
  it('is what a landing before it is counted to, and no landing on the working day before it is on it', () => {
    const due = { on: '2027-05-13', off: { on: '2027-05-15', by: '2027-05-13', holiday: false } };
    const at = (on: string) => ends(en, { due, lands: { plan: on, pace: null }, met: false, metOn: null })[1];
    expect([at('2027-05-10'), at('2027-05-13'), at('2027-05-16')]).toEqual(['5 days before its contract date', '2 days before its contract date', '3 days late (late)']);
  });
});

describe('a date that was delivered and waits', () => {
  const delivered = { on: '2027-03-10', daysAfter: 3, to: 'client' as const };
  it('says its day and what it waits for, and is never late', () => {
    const { words, late } = en.dateStands({ due: { on: '2027-03-07' }, lands: null, met: false, metOn: null, delivered });
    expect([plain(words), late]).toEqual(['Delivered 10 Mar, 3 days after its date, waiting for the client', undefined]);
    expect(ends(en, { due: { on: '2027-03-07' }, lands: null, met: false, metOn: null, delivered })).toEqual(['Delivered 10 Mar', '3 days after its date', 'waiting for the client']);
    expect(ends(ar, { due: { on: '2027-03-07' }, lands: null, met: false, metOn: null, delivered: { ...delivered, daysAfter: 0 } })).toEqual(['سُلِّم في 10 مارس', 'بانتظار العميل']);
  });

  it('says what the sentence for it says, whoever it waits for', () => {
    for (const locale of ['en', 'ar'] as const)
      for (const to of ['client', 'party', null, undefined] as const)
        for (const daysAfter of [null, 0, 1, 2, 3, 11, 100]) {
          const d = { on: '2027-03-10', daysAfter, ...(to === undefined ? {} : { to }) };
          const [whole, said] = [plain(deliveredText(locale, d, { party: 'Bayan' })), deliveryWords(locale, TODAY, d, 'Bayan')];
          expect(whole).toContain(plain(said.waits));
          if (said.after) expect(whole).toContain(plain(said.after));
          expect(said.after === null).toBe(!daysAfter);
        }
  });
});

describe('where a project ends', () => {
  const due = { on: '2027-07-29' };
  it('gives the day at the pace so far, and never without what it rests on', () => {
    expect(ends(en, { due, lands: { plan: '2027-07-10', pace: '2027-07-15' }, met: false, metOn: null })).toEqual(['15 July', '14 days before its contract date', 'at the pace so far']);
    expect(ends(en, { due, lands: { plan: '2027-08-02', pace: null }, met: false, metOn: null })).toEqual(['2 August', '4 days late (late)', 'if the rest goes to plan']);
  });

  it('says that it is too early rather than nothing, and gives a finished one its own day', () => {
    expect(ends(en, { due, lands: { plan: null, pace: null }, met: false, metOn: null })).toEqual(['29 July in the contract', 'Too early to forecast']);
    expect(ends(en, { due: { on: '2026-09-30' }, lands: null, met: true, metOn: '2026-10-28' })).toEqual(['Live 28 Oct 2026', '28 days late (late)']);
    expect(ends(en, { due, lands: null, met: false, metOn: null })).toEqual(['29 July in the contract']);
  });

  it('counts in Arabic as Arabic counts', () => {
    expect([1, 2, 5, 14].map((n) => ends(ar, { due, lands: { plan: null, pace: `2027-07-${29 - n}` }, met: false, metOn: null })[1])).toEqual([
      'قبل موعد العقد بيوم واحد',
      'قبل موعد العقد بيومين',
      'قبل موعد العقد بـ5 أيام',
      'قبل موعد العقد بـ14 يومًا',
    ]);
  });
});
