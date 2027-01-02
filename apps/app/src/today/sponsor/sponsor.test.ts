import { describe, expect, it } from 'vitest';
import type { SponsorHome } from '../../status/data';
import { calmDates, dueOf, everyDate, nextDates, nextOf, otherDates, quietly, reasonsOf, standsSaid, statusSaid, statusStands, stoodOf, valueDue } from './sponsor';

type Milestone = SponsorHome['milestones'][number];
const milestone = (over: Partial<Milestone> & Pick<Milestone, 'id'>): Milestone => ({ name: over.id, key: false, done: false, doneOn: null, due: null, source: null, other: null, restToPlan: null, atPace: null, late: false, after: false, ...over });
const kickOff = milestone({ id: 'kick-off', done: true, doneOn: '2027-01-21' });
const design = milestone({ id: 'design', due: '2027-03-07', restToPlan: '2027-04-04' });
const release = milestone({ id: 'release', due: '2027-06-15', other: { date: '2027-06-22', source: 'Annex B, M4' }, atPace: '2027-07-30' });
const live = milestone({ id: 'live', key: true, due: '2027-08-31', restToPlan: '2027-09-26', atPace: '2027-12-08' });
const all = [live, release, kickOff, design];

const status = (over: Partial<SponsorHome['status']> = {}) => ({ shown: 'at_risk', since: '2027-03-08', forecast: null, reasons: [], ...over }) as unknown as SponsorHome['status'];

describe('how it stands, for someone who only follows the project', () => {
  const read = (over: object) => statusSaid(stoodOf(status({ shown: 'on_track', ...over })), '2027-01-10').kind;
  it('says the status they were given, though no milestone was given with it', () => {
    expect([read({}), read({ forecast: null }), read({ shown: 'at_risk' }), read({ shown: null, noStatus: 'no_schedule' }), read({ shown: null, noStatus: 'unlinked' }), read({ shown: null, noStatus: 'building' })]).toEqual(['track', 'track', 'trouble', 'began', 'none', 'none']);
  });
  it('says the day it went live, and the day its status was set only while that is all there is', () => {
    const live = (on?: string) => statusSaid(stoodOf(status({ shown: 'finished', since: '2027-08-27' }), on), null);
    expect([live('2027-08-25'), live()]).toEqual([{ kind: 'live', on: '2027-08-25' }, { kind: 'live', on: '2027-08-27' }]);
  });
});

describe('the tile of the status', () => {
  it('stands on a project’s page with or without a status yet, and in the archive only where it had one', () => {
    const [some, none] = [status(), status({ shown: null, noStatus: 'building' })];
    expect([statusStands(some, false), statusStands(none, false), statusStands(some, true), statusStands(none, true)]).toEqual([true, true, true, false]);
  });
});

describe('what is asked of the sponsor', () => {
  it('can be a value due on an archived project, which there is nothing to put off of', () => {
    const due = valueDue({ benefitId: 'b', label: 'B3', title: 'Fewer calls', every: 'month', period: '2027-02-28', since: '2027-03-01', periods: 1 });
    expect(due).toMatchObject({ parts: [], state: 'open', on: '2027-03-01' });
  });
});

describe('the project’s line on a day with nothing to decide', () => {
  it('comes to the next date that is still ahead, neither met nor delivered', () => {
    expect(nextOf(all, '2027-03-10')).toEqual(release);
    expect(nextOf([live, { ...release, delivered: { on: '2027-03-09' } } as unknown as Milestone], '2027-03-10')).toEqual(live);
    expect(nextOf([kickOff, design], '2027-03-10')).toBeNull();
  });
  it('has every milestone on it, one that is met without a date by the day it was met', () => {
    expect(calmDates(all)).toEqual([
      { id: 'live', on: '2027-08-31', or: null, name: 'live', done: false },
      { id: 'release', on: '2027-06-15', or: '2027-06-22', name: 'release', done: false },
      { id: 'kick-off', on: '2027-01-21', or: null, name: 'kick-off', done: true },
      { id: 'design', on: '2027-03-07', or: null, name: 'design', done: false },
    ]);
  });
  it('has a date the contract sets on a day off on that day, and knows the working day before it', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const hosting = milestone({ id: 'hosting', due: '2027-05-13', off });
    expect(calmDates([hosting])).toEqual([{ id: 'hosting', on: '2027-05-15', or: null, name: 'hosting', done: false }]);
    expect([dueOf(hosting), otherDates([hosting], '', '')[0]!.due]).toEqual([{ on: '2027-05-13', off }, { on: '2027-05-13', off }]);
  });
});

describe('how it stands, in the page’s words', () => {
  it('says there is no status yet while no work leads to go-live, and why', () => {
    const forecast = { case: 'unlinked', contract: { date: '2027-08-31', source: null }, unlinked: { workEnds: '2027-11-30', work: true } };
    const unlinked = status({ shown: null, noStatus: 'unlinked', forecast: forecast as unknown as SponsorHome['status']['forecast'] });
    expect(standsSaid({ locale: 'en', today: '2027-03-10' }, { status: unlinked, milestones: all }, '2027-01-10').lines.join(' ')).toBe('No status yet');
    const said = (locale: 'en' | 'ar') => reasonsOf(locale, unlinked, { missed: () => '' }).map(({ text }) => text.replace(/\u00a0/g, ' '));
    expect(said('en')).toEqual(['No work leads to go-live yet. The contract asks for 31 August 2027. The work ends on 30 November 2027 if the rest goes to plan.']);
    expect(said('ar')[0]).toMatch(/^لا عمل يوصل إلى التشغيل بعد\. /);
  });

  it('says a missed date shortly, and one the contract sets on a day off with that day and the working day before it', () => {
    const ready = { name: 'Production environment ready', due: '2027-05-13', source: 'Annex B, B.5', other: null, owedToParty: false };
    const why = (off: object | null) => reasonsOf('en', status({ reasons: [{ key: 'contract_date_missed', count: 1, items: [{ ...ready, off }] }] as unknown as SponsorHome['status']['reasons'] }), { missed: (name, due) => `${name}: ${due}` });
    expect(why(null).map(({ text, source }) => ({ text, source }))).toEqual([{ text: 'Production environment ready: 2027-05-13', source: 'Annex B, B.5' }]);
    const [both] = why({ on: '2027-05-15', by: '2027-05-13', holiday: false });
    expect(both!.text.replace(/[\u00a0\u2066-\u2069]/g, (c) => (c === '\u00a0' ? ' ' : ''))).toMatch(/15 May 2027 \(a Saturday, so by 13 May; Annex B, B\.5\)/);
  });

  it('says a project with no plan yet has only begun, and never that it is on track', () => {
    expect(statusSaid({ status: status({ shown: null, noStatus: 'no_schedule' }), milestones: [] }, '2027-01-10')).toEqual({ kind: 'began', on: '2027-01-10' });
    expect(statusSaid({ status: status({ shown: 'on_track' }), milestones: all }, '2027-01-10')).toEqual({ kind: 'track', on: '2027-03-08' });
    expect(statusSaid({ status: status({ shown: 'off_track' }), milestones: all }, null)).toEqual({ kind: 'trouble', status: 'off', on: '2027-03-08' });
    expect(statusSaid({ status: status({ shown: 'finished' }), milestones: [{ ...live, done: true, doneOn: '2027-08-25' }] }, null)).toEqual({ kind: 'live', on: '2027-08-25' });
  });
});

describe('the contract’s other dates', () => {
  it('leave go-live out, stand soonest first at the pace so far, and say which rest on the plan alone', () => {
    expect(otherDates(all, 'if the rest goes to plan', 'no work leads to it yet')).toEqual([
      { id: 'design', name: 'design', due: { on: '2027-03-07' }, lands: '2027-04-04', met: false, metOn: null, delivered: null, note: 'if the rest goes to plan' },
      { id: 'release', name: 'release', due: { on: '2027-06-15', or: '2027-06-22' }, lands: '2027-07-30', met: false, metOn: null, delivered: null, note: null },
    ]);
  });
  it('keep one that waits on the day it was delivered, with nothing said to land', () => {
    const delivered = { on: '2027-03-10', daysAfter: 3, to: 'client' as const };
    expect(otherDates([{ ...design, restToPlan: null, atPace: null, delivered }], 'if the rest goes to plan', 'no work leads to it yet')).toMatchObject([{ lands: null, met: false, delivered, note: null }]);
    expect(everyDate([{ ...design, restToPlan: null, atPace: null, delivered }])!.milestones).toMatchObject([{ metOn: null, delivered }]);
  });
  it('say of one that no work leads to that there is none, and no day for it', () => {
    expect(otherDates([{ ...design, restToPlan: null, atPace: null, unlinked: true }, release], 'if the rest goes to plan', 'no work leads to it yet')).toMatchObject([
      { id: 'design', due: { on: '2027-03-07' }, lands: null, met: false, note: 'no work leads to it yet' },
      { id: 'release', lands: '2027-07-30', note: null },
    ]);
  });
  it('show the next that are not met, and the last that were while there is room', () => {
    const dates = otherDates([milestone({ id: 'a', due: '2027-01-30', done: true, doneOn: '2027-01-30' }), milestone({ id: 'b', due: '2027-02-20', done: true, doneOn: '2027-02-19' }), design, release], '', '');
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

describe('the head of the page where nothing waits', () => {
  it('is the line of time, its place while the page is read, and nothing once it is known that there is no line', () => {
    expect(quietly({ waits: 0, line: true, loaded: true })).toBe('line');
    expect(quietly({ waits: 0, line: false, loaded: false })).toBe('comes');
    // A project that has ended has no line, for the sponsor and in the managers' view of their page.
    expect(quietly({ waits: 0, line: false, loaded: true })).toBeNull();
    expect([quietly({ waits: 1, line: true, loaded: true }), quietly({ waits: 1, line: false, loaded: false })]).toEqual([null, null]);
  });
});
