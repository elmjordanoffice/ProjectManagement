import { describe, expect, it } from 'vitest';
import type { SponsorHome } from '../../status/data';
import { everyDate, goLiveDelivered, inTurn, lanesOf, nextDates, otherDates, statusSaid, stoodOf, valueDue } from './sponsor';

type Milestone = SponsorHome['milestones'][number];
const milestone = (over: Partial<Milestone> & Pick<Milestone, 'id'>): Milestone => ({ name: over.id, key: false, done: false, doneOn: null, due: null, source: null, other: null, restToPlan: null, atPace: null, late: false, after: false, ...over });
const kickOff = milestone({ id: 'kick-off', done: true, doneOn: '2027-01-21' });
const design = milestone({ id: 'design', due: '2027-03-07', restToPlan: '2027-04-04' });
const release = milestone({ id: 'release', due: '2027-06-15', other: { date: '2027-06-22', source: 'Annex B, M4' }, atPace: '2027-07-30' });
const live = milestone({ id: 'live', key: true, due: '2027-08-31', restToPlan: '2027-09-26', atPace: '2027-12-08' });
const all = [live, release, kickOff, design];

const status = (over: Partial<SponsorHome['status']> = {}) => ({ shown: 'at_risk', since: '2027-03-08', forecast: null, reasons: [], ...over }) as unknown as SponsorHome['status'];
const budget = (over: Record<string, unknown> = {}) =>
  ({ money: { currency: 'SAR', digits: 2 }, forecast: { case: 'over', plannedMinor: 360000000n, spentMinor: 40650000n, asBudgetedMinor: 363210000n, atRateMinor: 390865385n, costsTo: '2027-02-28', ...over } }) as unknown as SponsorHome['budget'];

describe('how it stands, for someone who only follows the project', () => {
  const read = (over: object) => statusSaid(stoodOf(status({ shown: 'on_track', ...over }), '2027-03-10'), '2027-01-10').kind;
  it('says the status they were given, though no milestone was given with it', () => {
    expect([read({}), read({ forecast: null }), read({ shown: 'at_risk' }), read({ forecast: { case: 'no_schedule' } })]).toEqual(['track', 'track', 'trouble', 'began']);
  });
  it('draws the time against the contract, and never says that the money isn’t theirs', () => {
    const lanes = lanesOf(stoodOf(status({ forecast: { case: 'range', contract: { date: '2027-08-31', source: 'Clause 4.4' }, earliest: '2027-09-26', likely: '2027-12-08' } as SponsorHome['status']['forecast'] }), '2027-03-10'), '2027-01-10');
    expect(lanes).toEqual([{ kind: 'time', start: '2027-01-10', today: '2027-03-10', due: { on: '2027-08-31' }, lands: { plan: '2027-09-26', pace: '2027-12-08' } }]);
    expect(lanesOf(stoodOf(status({ forecast: null }), '2027-03-10'), '2027-01-10')).toEqual([]);
  });
});

describe('what is asked of the sponsor', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((key) => ({ key })) as [{ key: string }, { key: string }, { key: string }];
  const answered = (...keys: string[]) => (key: string) => keys.includes(key);
  it('is one question at a time, the first that waits, or the one they picked', () => {
    expect(inTurn([a, b, c], answered(), null)).toEqual({ one: a, waits: true, others: [b, c], told: [] });
    expect(inTurn([a, b, c], answered(), 'c')).toEqual({ one: c, waits: true, others: [a, b], told: [] });
    expect(inTurn([], answered(), null)).toBeNull();
  });
  it('goes on to the next once one is answered, and keeps what was sent on the page', () => {
    expect(inTurn([a, b, c], answered('a'), 'a')).toEqual({ one: b, waits: true, others: [c], told: [a] });
    expect(inTurn([a, b], answered('a', 'b'), 'a')).toEqual({ one: b, waits: false, others: [], told: [a, b] });
  });
  it('can be a value due on an archived project, which there is nothing to put off of', () => {
    const due = valueDue({ benefitId: 'b', label: 'B3', title: 'Fewer calls', every: 'month', period: '2027-02-28', since: '2027-03-01', periods: 1 });
    expect(due).toMatchObject({ parts: [], state: 'open', on: '2027-03-01' });
  });
});

describe('how it stands, in the page’s words', () => {
  it('says a project with no plan yet has only begun, and never that it is on track', () => {
    expect(statusSaid({ status: status({ shown: 'on_track' }), milestones: [] }, '2027-01-10')).toEqual({ kind: 'began', on: '2027-01-10' });
    expect(statusSaid({ status: status({ shown: 'on_track' }), milestones: all }, '2027-01-10')).toEqual({ kind: 'track', on: '2027-03-08' });
    expect(statusSaid({ status: status({ shown: 'off_track' }), milestones: all }, null)).toEqual({ kind: 'trouble', status: 'off', on: '2027-03-08' });
    expect(statusSaid({ status: status({ shown: 'finished' }), milestones: [{ ...live, done: true, doneOn: '2027-08-25' }] }, null)).toEqual({ kind: 'live', on: '2027-08-25' });
  });
});

describe('the promises', () => {
  const home = { status: status(), milestones: all, budget: budget(), today: '2027-03-10' };
  it('are go-live’s date in the contract and the budget, with sums to the smallest part', () => {
    expect(lanesOf(home, '2027-01-10')).toEqual([
      { kind: 'time', start: '2027-01-10', today: '2027-03-10', due: { on: '2027-08-31' }, lands: { plan: '2027-09-26', pace: '2027-12-08' } },
      { kind: 'money', currency: 'SAR', digits: 2, budget: '360000000', spent: '40650000', spentTo: '2027-02-28', lands: { plan: '363210000', pace: '390865385' } },
    ]);
  });
  it('are left out where nobody has given them, and time once the project is live', () => {
    expect(lanesOf({ ...home, milestones: [design], budget: null }, '2027-01-10')).toEqual([]);
    expect(lanesOf(home, null).map((lane) => lane.kind)).toEqual(['money']);
    expect(lanesOf({ ...home, status: status({ shown: 'finished' }) }, '2027-01-10').map((lane) => lane.kind)).toEqual(['money']);
    expect(lanesOf({ ...home, budget: budget({ case: 'no_lines' }) }, null)).toEqual([]);
  });
});

describe('go-live delivered and waiting to be accepted', () => {
  const delivered = { on: '2027-08-20', daysAfter: 0, to: 'client' as const };
  const home = { status: status(), milestones: all.map((m) => (m.key ? { ...m, restToPlan: null, atPace: null, delivered } : m)), budget: null, today: '2027-08-25' };
  it('is a fact in words, with no lane that would still be running to it', () => {
    expect(goLiveDelivered(home)).toEqual(delivered);
    expect(lanesOf(home, '2027-01-10')).toEqual([]);
    expect(goLiveDelivered({ status: status(), milestones: all })).toBeNull();
  });
});

describe('the contract’s other dates', () => {
  it('leave go-live out, stand soonest first and say which rest on the pace', () => {
    expect(otherDates(all, 'at the pace so far')).toEqual([
      { id: 'design', name: 'design', due: { on: '2027-03-07' }, lands: '2027-04-04', met: false, metOn: null, delivered: null, note: null },
      { id: 'release', name: 'release', due: { on: '2027-06-15', or: '2027-06-22' }, lands: '2027-07-30', met: false, metOn: null, delivered: null, note: 'at the pace so far' },
    ]);
  });
  it('keep one that waits on the day it was delivered, with nothing said to land', () => {
    const delivered = { on: '2027-03-10', daysAfter: 3, to: 'client' as const };
    expect(otherDates([{ ...design, restToPlan: null, atPace: null, delivered }], 'at the pace so far')).toMatchObject([{ lands: null, met: false, delivered, note: null }]);
    expect(everyDate([{ ...design, restToPlan: null, atPace: null, delivered }])!.milestones).toMatchObject([{ metOn: null, delivered }]);
  });
  it('show the next that are not met, and the last that were while there is room', () => {
    const dates = otherDates([milestone({ id: 'a', due: '2027-01-30', done: true, doneOn: '2027-01-30' }), milestone({ id: 'b', due: '2027-02-20', done: true, doneOn: '2027-02-19' }), design, release], '');
    const shown = (room: number) => nextDates(dates, room).map((d) => d.id);
    expect([shown(3), shown(2), shown(1), shown(9)]).toEqual([['b', 'design', 'release'], ['design', 'release'], ['design'], ['a', 'b', 'design', 'release']]);
    expect(nextDates(dates.slice(0, 2), 1).map((d) => d.id)).toEqual(['b']);
  });
  it('are all in the list, with what was met on no date of the contract, and go-live last', () => {
    const list = everyDate(all)!;
    expect(list.milestones.map((m) => [m.id, m.due.on, m.metOn])).toEqual([
      ['kick-off', '2027-01-21', '2027-01-21'],
      ['design', '2027-03-07', null],
      ['release', '2027-06-15', null],
      ['live', '2027-08-31', null],
    ]);
    expect(list.lands.live).toEqual({ plan: '2027-09-26', pace: '2027-12-08' });
    expect(everyDate([])).toBeNull();
  });
});
