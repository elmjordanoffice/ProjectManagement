import { describe, expect, it } from 'vitest';
import { newDaysWords, type NewDaysOf, type NewDaysPerson } from './index';

const TODAY = '2027-03-10';
const en = newDaysWords('en', TODAY);
const ar = newDaysWords('ar', TODAY);
/** Spaces that keep words together read as spaces. */
const plain = (words: string | null) => words?.replaceAll('\u00A0', ' ') ?? null;
const text = (lines: { words: string }[][]) => lines.map((bits) => plain(bits.map((bit) => bit.words).join('')));

const person = (name: string, company: string | null = null): NewDaysPerson => ({ id: name, name, company, side: company ? 'client' : 'us', days: [] });
const of = (more: Partial<NewDaysOf> = {}): NewDaysOf => ({
  reading: 'today',
  others: 5,
  live: { was: '2027-09-26', now: '2027-10-10', milestone: true, due: { on: '2027-08-31' } },
  fromToday: null,
  missed: [],
  met: [],
  people: [],
  ...more,
});
const live = (was: string, now: string) => ({ was, now, milestone: true, due: { on: '2027-08-31' } });

describe('what new days do, said', () => {
  it('begins with what the hand does, then how that stands to the contract, then what it rests on', () => {
    const said = en.said(of());
    expect(plain(said.change)).toBe('Go-live moves 14 days, to 10 October');
    expect(said.against).toEqual({ words: '40 days late', late: true });
    expect(said.basis).toBe('if the rest goes to plan');
    const same = ar.said(of());
    expect(plain(same.change)).toBe('يتأجّل موعد التشغيل 14 يومًا، إلى 10 أكتوبر');
    expect(same.against).toEqual({ words: 'متأخر 40 يومًا', late: true });
    expect(same.basis).toBe('إذا سار باقي العمل وفق الخطة');
  });

  it.each([
    ['2027-08-22', '2027-08-22', 'Go-live stays 22 August', '9 days early', 'يبقى موعد التشغيل 22 أغسطس'],
    ['2027-08-22', '2027-08-28', 'Go-live moves 6 days, to 28 August', '3 days early', 'يتأجّل موعد التشغيل 6 أيام، إلى 28 أغسطس'],
    ['2027-08-22', '2027-08-23', 'Go-live moves 1 day, to 23 August', '8 days early', 'يتأجّل موعد التشغيل يومًا واحدًا، إلى 23 أغسطس'],
    ['2027-08-22', '2027-08-31', 'Go-live moves 9 days, to 31 August', 'on its date', 'يتأجّل موعد التشغيل 9 أيام، إلى 31 أغسطس'],
    ['2027-09-05', '2027-09-03', 'Go-live moves 2 days sooner, to 3 September', '3 days late', 'يتقدّم موعد التشغيل يومين، إلى 3 سبتمبر'],
  ])('says every step from %s to %s', (was, now, change, against, arabic) => {
    const said = en.said(of({ reading: 'plan', live: live(was, now) }));
    expect(plain(said.change)).toBe(change);
    expect(said.against?.words).toBe(against);
    expect(said.basis).toBe('in the Schedule');
    expect(plain(ar.said(of({ live: live(was, now) })).change)).toBe(arabic);
  });

  it('gives both counts against a date that the contract gives twice', () => {
    expect(en.said(of({ live: { ...live('2027-08-22', '2027-09-05'), due: { on: '2027-08-31', or: '2027-09-02' } } })).against).toEqual({ words: '3 or 5 days late', late: true });
  });

  it('says that nothing else moves, without go-live', () => {
    const still = of({ others: 0, live: live('2027-08-22', '2027-08-22') });
    expect(en.said(still)).toMatchObject({ change: 'Nothing else moves', against: null, basis: null, heard: 'Nothing else moves.' });
    expect(ar.said(still).change).toBe('لا ينتقل شيء آخر');
  });

  it('counts what moves once go-live is behind', () => {
    expect(en.said(of({ live: null }))).toMatchObject({ change: '5 other tasks move with it', against: null, basis: null });
  });

  it('names the end of the plan where no milestone carries go-live', () => {
    const end = of({ live: { ...live('2027-09-26', '2027-10-10'), milestone: false, due: null } });
    expect(plain(en.said(end).change)).toBe('The plan’s end moves 14 days, to 10 October');
    expect(en.said(end).against).toBeNull();
    expect(plain(ar.said(end).change)).toBe('يتأجّل موعد نهاية الخطة 14 يومًا، إلى 10 أكتوبر');
  });

  const date = (name: string, now: string, due: string) => ({ taskId: name, name, was: due, now, due: { on: due } });
  it('names two dates of the contract and counts the rest, one where today says another day', () => {
    const missed = [date('Tests accepted', '2027-09-12', '2027-08-03'), date('Handover', '2027-10-15', '2027-10-10'), date('Warranty ends', '2027-12-01', '2027-11-30')];
    expect(text(en.said(of({ missed })).dates)).toEqual(['Tests accepted 12 September, 40 days late', 'Handover 15 October, 5 days late']);
    expect(en.said(of({ missed })).more).toBe('1 more contract date');
    expect(en.said(of({ missed })).dates[0]!.at(-1)).toEqual({ words: '40 days late', late: true });
    const plan = of({ reading: 'plan', missed, fromToday: { was: '2027-09-26', now: '2027-09-26' } });
    expect(text(en.said(plan).dates)).toEqual(['Tests accepted 12 September, 40 days late']);
    expect(en.said(plan).more).toBe('2 more contract dates');
    // Where there is room for one, one is named beside what today says too.
    for (const said of [en.said(of({ missed }), 1), en.said(plan, 1)]) expect([said.dates.length, said.more]).toEqual([1, '2 more contract dates']);
    expect(plain(en.said(plan).fromToday)).toBe('From today go-live stays 26 September');
    expect(plain(ar.said(plan).fromToday)).toBe('ومن اليوم يبقى موعد التشغيل 26 سبتمبر');
  });

  it('says a date that is met again, where none is missed', () => {
    expect(text(en.said(of({ met: [date('Tests accepted', '2027-08-01', '2027-08-03')] })).dates)).toEqual(['Tests accepted 1 August, 2 days early']);
  });

  it('names who has new days, those of another company with it, and counts nobody’s work', () => {
    const people = [person('Salma Rahman', 'Qamar Health'), person('Lina Farouk'), person('Dana Yassin'), person('Hana Aziz'), person('Rami Aoun'), person('Yousef Karim')];
    expect(en.said(of({ people }))).toMatchObject({ people: 'New days for 6 people', names: 'Salma (Qamar Health), Lina, Dana and 3 others', firstNames: 'Salma, Lina, Dana and 3 others' });
    expect(en.said(of({ people: people.slice(1, 5) })).names).toBe('Lina, Dana, Hana and Rami');
    expect(en.said(of({ people: people.slice(1, 2) }))).toMatchObject({ people: 'New days for Lina Farouk', names: null, firstNames: null });
    expect(en.said(of())).toMatchObject({ people: null, names: null });
    expect(ar.said(of({ people })).people).toBe('مواعيد جديدة لـ6 أشخاص');
    expect(ar.said(of({ people: people.slice(1, 3) })).people).toBe('مواعيد جديدة لشخصين');
  });

  it('is heard whole, a sentence at a time', () => {
    const said = en.said(of({ missed: [date('Tests accepted', '2027-09-12', '2027-08-03')], people: [person('Lina Farouk'), person('Dana Yassin')] }));
    expect(plain(said.heard)).toBe('Go-live moves 14 days, to 10 October, 40 days late, if the rest goes to plan. Tests accepted 12 September, 40 days late. New days for 2 people, Lina and Dana.');
  });

  it('gives a piece of work its new days beside those it had', () => {
    const days = en.days({ was: ['2027-07-12', '2027-08-08'], now: ['2027-07-26', '2027-08-22'] });
    expect([plain(days.now), plain(days.was)]).toEqual(['26 July to 22 August', 'was 12 July to 8 August']);
    expect(plain(en.days({ was: ['2027-07-12', '2027-07-12'], now: ['2027-07-26', '2027-07-26'] }).now)).toBe('26 July');
  });
});
