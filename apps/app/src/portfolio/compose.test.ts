import { describe, expect, it } from 'vitest';
import { benefitStones, daysLate, daysPast, endOf, goLiveHere, insteadOf, keptShare, lateWork, needsAttention, noFinish, openThings, portfolioHeadline, projectHeadline, stonesOf, type Row } from './compose';

const TODAY = '2027-03-10';
const at = { locale: 'en', today: TODAY } as const;
/** A headline as it is read: where its lines may not break is the page's concern. */
const read = (lines: readonly string[]) => lines.join(' ').replace(/\u00a0/g, ' ');
const counts = (over: Partial<NonNullable<Row['counts']>> = {}): Row['counts'] => ({
  commitmentsOpen: 24,
  commitmentsDone: 4,
  commitmentsOverdue: 5,
  commitmentsOverdueWaiting: 3,
  commitmentsLandLate: 1,
  commitmentsBehind: 2,
  decisionsOpen: 2,
  decisionsPastDecideBy: 0,
  entriesConfirmed: 0,
  lessonsConfirmed: 0,
  readyNow: 1,
  readyTotal: 5,
  closureDone: 0,
  closureTotal: 4,
  packsSent: 0,
  packsAnswered: 0,
  packsAccepted: 0,
  ...over,
});
const row = (over: Partial<Row> = {}): Row => ({
  id: 'qamar',
  name: 'Qamar patient portal',
  client: 'Qamar Health Cluster',
  stage: 'planning',
  status: 'at_risk',
  since: '2027-03-08',
  planned: true,
  unlinked: false,
  startsOn: '2027-01-10',
  contract: '2027-08-31',
  likely: '2027-12-08',
  doneOn: null,
  needsManager: false,
  figuresFailed: false,
  counts: counts(),
  benefits: [],
  ...over,
});
const onTrack = row({ id: 'wadi', status: 'on_track', likely: '2027-07-15', contract: '2027-07-29', counts: counts({ commitmentsOverdue: 0, commitmentsOverdueWaiting: 0, commitmentsLandLate: 0, commitmentsBehind: 0, commitmentsOpen: 5, decisionsOpen: 0 }) });
/** Nothing is in its Schedule, and its contract date was 12 weeks ago. */
const unplanned = row({ id: 'empty', status: null, since: null, planned: false, contract: '2026-12-16', likely: null, counts: counts({ commitmentsOpen: 0, commitmentsDone: 0, commitmentsOverdue: 0, commitmentsOverdueWaiting: 0, commitmentsLandLate: 0, commitmentsBehind: 0, decisionsOpen: 0 }) });
const live = row({ id: 'lab', status: 'on_track', since: '2026-11-04', contract: '2026-09-30', likely: '2026-10-28', doneOn: '2026-10-28' });
const ends = { open: { href: '/organisation/projects/qamar' }, onAgain: () => {} };

describe('when it goes live, on the project’s own pages', () => {
  it('is the day the portfolio gave, and as many days late', () => {
    expect(goLiveHere(row())).toEqual({ is: 'lands', on: '2027-12-08', days: daysLate(row()), basis: 'pace', contract: '2027-08-31', plan: null, pace: '2027-12-08' });
    expect(goLiveHere(onTrack)).toMatchObject({ on: '2027-07-15', days: -14 });
  });

  it('has the contract’s own day where that is a day off, as the portfolio says it', () => {
    const off = { on: '2027-08-31', by: '2027-08-30', holiday: true };
    expect(goLiveHere(row({ contract: off.by, off }))).toMatchObject({ contract: off.by, off, days: 100 });
  });

  it('is left to the contract’s date where the portfolio gave none, and once it is over', () => {
    expect([unplanned, row({ unlinked: true }), row({ likely: null }), live].map(goLiveHere)).toEqual([null, null, null, null]);
  });
});

describe('what needs attention', () => {
  it('is a project that is off track, at risk or managed by nobody', () => {
    expect([row(), row({ status: 'off_track' }), row({ status: null, needsManager: true }), onTrack, live].map((r) => needsAttention(r, TODAY))).toEqual([true, true, true, false, false]);
  });

  it('is also one past its contract date with no plan, which no reason counts against', () => {
    expect([unplanned, { ...unplanned, contract: TODAY }, { ...unplanned, contract: null }, { ...unplanned, doneOn: '2026-12-20' }].map((r) => [daysPast(r, TODAY), needsAttention(r, TODAY)])).toEqual([
      [84, true],
      [null, false],
      [null, false],
      [null, false],
    ]);
    expect(daysPast({ ...unplanned, planned: true }, TODAY)).toBeNull();
  });

  it('is one past its contract date with no work that leads to go-live, for the same reason', () => {
    const unlinked = { ...unplanned, planned: true, unlinked: true };
    expect([daysPast(unlinked, TODAY), needsAttention(unlinked, TODAY), needsAttention({ ...unlinked, contract: '2027-08-31' }, TODAY)]).toEqual([84, true, false]);
    expect(noFinish('en', unlinked)!.why).toBe('No work leads to its go-live yet, so no date can be given for its finish.');
  });

  it('is said over every project shown', () => {
    const said = (rows: Row[], total = rows.length) => read(portfolioHeadline(at, rows, total).lines);
    expect(said([row(), onTrack, live])).toBe('One project needs attention');
    expect(said([row(), row({ id: 'off', status: 'off_track' })])).toBe('2 projects need attention');
    expect(said([onTrack, live])).toBe('Every project is on track');
    expect(said([live, live])).toBe('Every project has finished');
    // The forecast hasn't held for the days it must, so the status is still On track. The page doesn't say that all is well beside "99 days late".
    const slips = row({ status: 'on_track' });
    expect(said([slips, onTrack, live])).toBe('One project may finish late');
    expect(said([slips, slips, live])).toBe('2 projects may finish late');
    expect(said([slips], 3)).toBe('One project may finish late');
    expect(said([slips, row()])).toBe('One project needs attention');
    expect([1, 2, 3].map((n) => read(portfolioHeadline({ locale: 'ar', today: TODAY }, [onTrack, ...Array<Row>(n).fill(slips)], n + 1).lines))).toEqual(['مشروع واحد قد يتأخر إنجازه', 'مشروعان قد يتأخر إنجازهما', '3 مشاريع قد يتأخر إنجازها']);
    // One has no plan, so nothing is on track there; past its contract date it needs somebody.
    expect(said([onTrack, { ...unplanned, contract: '2027-06-30' }])).toBe('One project has no status yet');
    expect(said([onTrack, unplanned])).toBe('One project needs attention');
    // A new one lands late and has no status yet: the page doesn't say that nothing needs attention (E185).
    const fresh = row({ status: null, since: null });
    expect(said([onTrack, fresh])).toBe('One project has no status yet');
    expect(said([onTrack, fresh, fresh])).toBe('2 projects have no status yet');
    expect([1, 2, 3].map((n) => read(portfolioHeadline({ locale: 'ar', today: TODAY }, [onTrack, ...Array<Row>(n).fill(fresh)], n + 1).lines))).toEqual(['مشروع واحد بلا حالة بعد', 'مشروعان بلا حالة بعد', '3 مشاريع بلا حالة بعد']);
  });

  it('says nothing of the projects a filter hides, and never calls one of them every one', () => {
    const said = (rows: Row[], total: number, locale: 'en' | 'ar' = 'en') => read(portfolioHeadline({ locale, today: TODAY }, rows, total).lines);
    expect(said([row()], 3)).toBe('One project needs attention');
    expect(said([live], 3)).toBe('One project has finished');
    expect(said([live], 3, 'ar')).toBe('انتهى مشروع واحد');
    expect(said([live, live, live], 5, 'ar')).toBe('انتهت 3 مشاريع');
    expect(said([onTrack, live], 3)).toBe('2 projects are on track');
    expect(said([onTrack, unplanned].map((one) => ({ ...one, contract: '2027-06-30' })), 3)).toBe('One project has no status yet');
    // The only project there is.
    expect(said([live], 1)).toBe('One project has finished');
  });
});

describe('how late a project is likely to finish', () => {
  it('counts the days after its contract date, and nothing once it is finished or delivered', () => {
    expect(daysLate(row())).toBe(99);
    expect([daysLate(onTrack), daysLate(live), daysLate(row({ contract: null })), daysLate(row({ deliveredOn: '2027-09-04' }))]).toEqual([null, null, null, null]);
  });
});

describe('the commitments by their dates', () => {
  it('adds the projects up, and leaves out those with no figures', () => {
    const late = lateWork([row(), onTrack, row({ counts: null })]);
    expect(late).toMatchObject({ late: 5, waiting: 3, risk: 3, open: 29, done: 8 });
    expect(stonesOf(late).reduce((sum, { count }) => sum + count, 0)).toBe(late.open + late.done);
  });

  it('draws a date that no work leads to with those not due yet, and counts it apart from those on time', () => {
    const late = lateWork([row(), row({ counts: counts({ commitmentsUnlinked: 2 }) })]);
    expect(late).toMatchObject({ onTime: 30, unlinked: 2, open: 48 });
    expect(stonesOf(late).find(({ is }) => is === 'due')!.count).toBe(32);
  });

  it('doesn’t say how many only wait while one project hasn’t counted them', () => {
    expect(lateWork([row(), row({ counts: counts({ commitmentsOverdueWaiting: undefined }) })]).waiting).toBeNull();
  });
});

describe('what stands open', () => {
  it('names the projects that have it', () => {
    const risky = row({ id: 'risky', counts: counts({ risksOpen: 4, risksNeedAttention: 2, decisionsOpen: 1, decisionsPastDecideBy: 1 }) });
    const { decisions, risks } = openThings([row(), risky, onTrack]);
    expect(decisions).toMatchObject({ open: 3, past: 1 });
    expect(decisions.in.map(({ id }) => id)).toEqual(['qamar', 'risky']);
    expect(risks).toMatchObject({ attention: 2, known: true });
    expect(openThings([row()]).risks.known).toBe(false);
  });
});

describe('one project', () => {
  it('says how it stands and since when, or that it went live or was delivered', () => {
    const said = (one: Row) => read(projectHeadline(at, one).lines);
    expect(said(row())).toBe('At risk since 8 March');
    expect(said(row({ status: 'off_track' }))).toBe('Off track since 8 March');
    expect(said(live)).toBe('Live since 28 Oct 2026');
    expect(said(row({ status: 'on_track', deliveredOn: '2027-03-05', deliveredTo: 'client' }))).toBe('Go-live delivered on 5 March');
    expect(said(row({ status: null, since: null }))).toBe('No status yet');
  });

  it('says when a late one finishes instead of the day in its contract, and nothing of one that isn’t late', () => {
    expect(read([insteadOf(at, row())!])).toBe('8 December instead of 31 August');
    expect(read([insteadOf(at, row({ likely: '2028-01-12' }))!])).toBe('12 January 2028 instead of 31 August');
    expect(read([insteadOf({ ...at, locale: 'ar' }, row())!])).toBe('8 ديسمبر بدلًا من 31 أغسطس');
    const off = { on: '2027-08-31', by: '2027-08-30', holiday: true };
    expect(read([insteadOf(at, row({ off }))!])).toBe('8 December instead of 31 August (a holiday, so by 30 August)');
    expect([onTrack, live, row({ likely: null }), row({ contract: null })].map((one) => insteadOf(at, one))).toEqual([null, null, null, null]);
  });

  it('draws its benefits in the order the sentence under them names them', () => {
    expect(benefitStones([{ key: 'met', count: 1 }, { key: 'short', count: 2 }, { key: 'missed', count: 0 }, { key: 'too_early', count: 1 }, { key: 'not_started', count: 3 }])).toEqual([
      { is: 'done', count: 1 },
      { is: 'risk', count: 2 },
      { is: 'due', count: 4 },
    ]);
    expect(benefitStones([])).toEqual([]);
  });

  it('is drawn with its days, and one nobody manages with neither a status nor a forecast', () => {
    expect(endOf('en', TODAY, row(), ends)).toMatchObject({ status: { stone: 'risk', words: 'At risk' }, due: { on: '2027-08-31' }, lands: { plan: null, pace: '2027-12-08' }, met: false });
    expect(endOf('en', TODAY, live, ends)).toMatchObject({ status: { stone: 'done' }, lands: null, met: true, metOn: '2026-10-28' });
    expect(endOf('en', TODAY, row({ status: null, needsManager: true, counts: null }), ends)).toMatchObject({ status: null, note: 'Waits for a project manager', lands: null });
    // One with no plan says that, and never that it is too early to forecast, which an old contract date would make untrue.
    expect(endOf('en', TODAY, unplanned, { ...ends, note: 'Hail Cluster' })).toMatchObject({ status: null, note: 'No plan yet', due: { on: '2026-12-16' }, lands: null });
    // One with no status yet says so in the status's place.
    expect(endOf('en', TODAY, row({ status: null, since: null }), { ...ends, note: 'Hail Cluster' })).toMatchObject({ status: null, note: 'No status yet', lands: { pace: '2027-12-08' } });
    // Nor does one whose go-live no work leads to: it says so, beside a status that stands without it.
    expect(endOf('en', TODAY, row({ unlinked: true, likely: null }), { ...ends, note: 'Hail Cluster' })).toMatchObject({ status: { words: 'At risk' }, note: 'No work leads to go-live yet', lands: null });
  });

  it('draws one that was delivered on that day, waiting for whoever is to accept it', () => {
    expect(endOf('en', TODAY, row({ contract: '2027-03-01', deliveredOn: '2027-03-05', deliveredTo: 'client' }), ends)).toMatchObject({ lands: null, met: false, delivered: { on: '2027-03-05', daysAfter: 4, to: 'client' } });
  });
});

describe('how much of its keeping period an archived project has behind it', () => {
  it('goes from none to all of it, and is nothing where no end is set', () => {
    expect(keptShare({ archivedOn: TODAY, keepUntil: '2032-03-10' }, TODAY)).toBe(0);
    expect(keptShare({ archivedOn: '2025-03-10', keepUntil: '2029-03-10' }, TODAY)).toBeCloseTo(0.5, 2);
    expect(keptShare({ archivedOn: '2021-11-04', keepUntil: '2026-11-04' }, TODAY)).toBe(1);
    expect(keptShare({ archivedOn: '2021-11-04', keepUntil: null }, TODAY)).toBeNull();
  });
});
