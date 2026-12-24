import { describe, expect, it } from 'vitest';
import { buildCommitments, type CommitmentTaskInput } from './commitments';
import {
  PORTFOLIO_REGISTER_KEYS,
  datedCommitments,
  datedPlace,
  finishSide,
  lateAndWaits,
  PORTFOLIO_FIGURE_KEYS,
  portfolioCounts,
  portfolioFigures,
  portfolioFinish,
  portfolioStatus,
  validPortfolioFigures,
  worstFirst,
  type CountedEntry,
} from './portfolio';

const TODAY = '2027-03-10';

function task(id: string, over: Partial<CommitmentTaskInput> = {}): CommitmentTaskInput {
  return {
    id,
    name: id,
    row: 1,
    summary: false,
    milestone: false,
    start: '2027-03-01',
    finish: '2027-03-20',
    deadline: null,
    baselineFinish: null,
    percentComplete: 10,
    status: 'in_progress',
    progress: 'on_track',
    critical: false,
    totalSlack: 0,
    waitingOn: [],
    assignees: ['p1'],
    owedToPartyId: null,
    notes: null,
    ...over,
  };
}

const entry = (kind: CountedEntry['kind'], over: Partial<CountedEntry> = {}): CountedEntry => ({ kind, open: true, pastItsDate: false, needsAttention: kind === 'risk' ? false : null, ...over });

const base = { today: TODAY, commitments: [], entries: [], decisions: [], readiness: { ready: 0, total: 0 }, budget: null, closure: { done: 0, total: 0 }, packs: [] };

describe('commitments counted by their dates', () => {
  it('places each by its most serious dated reason: overdue, then landing late, then behind or held up', () => {
    expect(datedPlace({ kept: true, reasons: [] })).toBe('done');
    expect(datedPlace({ kept: false, reasons: ['overdue', 'behind'] })).toBe('overdue');
    expect(datedPlace({ kept: false, reasons: ['lands_late', 'behind'] })).toBe('landsLate');
    expect(datedPlace({ kept: false, reasons: ['held_up'] })).toBe('behind');
    expect(datedPlace({ kept: false, reasons: ['behind'] })).toBe('behind');
    expect(datedPlace({ kept: false, reasons: [] })).toBe('onTime');
  });

  it('tells what only waits for earlier work from what is late by itself', () => {
    const late = { kept: false, reasons: ['overdue' as const] };
    const waits = { kept: false, reasons: ['overdue' as const, 'held_up' as const] };
    expect([late, waits, { kept: false, reasons: ['held_up' as const] }, { ...waits, kept: true }].map(lateAndWaits)).toEqual([false, true, false, false]);
    const figures = portfolioFigures({ ...base, commitments: [late, waits, waits] });
    expect(datedCommitments(figures)).toMatchObject({ late: 3, lateWaiting: 2, atRisk: 0 });
    // Figures recorded before it was counted don't say none.
    const { commitmentsOverdueWaiting: _, ...before } = figures;
    expect(datedCommitments(before).lateWaiting).toBeNull();
  });

  it('built with no check-in, an owner’s word never reaches them: the same tasks count the same with or without will miss', () => {
    const tasks = [
      task('done', { status: 'done', percentComplete: 100 }),
      task('overdue', { deadline: '2027-03-01', finish: '2027-03-20' }),
      // Due next month, planned to finish after it.
      task('late', { deadline: '2027-04-15', finish: '2027-04-20' }),
      task('behind', { progress: 'behind' }),
      task('fine'),
    ];
    const without = buildCommitments({ today: TODAY, tasks, links: [], checkins: [], managerPersonId: null });
    const figures = portfolioFigures({ ...base, commitments: without });
    expect(figures).toMatchObject({ commitmentsOpen: 4, commitmentsDone: 1, commitmentsOverdue: 1, commitmentsLandLate: 1, commitmentsBehind: 1 });
    // Late is past its due date. The one the plan lands after its due date is not late yet: it is at risk, as is the one behind.
    expect(datedCommitments(figures)).toEqual({ done: 1, onTime: 1, atRisk: 2, late: 1, lateWaiting: 0, open: 4 });
    // The same commitments read with owners saying will miss: their reasons gain the owners' words, and
    // the server never gives them, which is why it builds them with no check-in at all.
    const marked = buildCommitments({
      today: TODAY,
      tasks,
      links: [],
      checkins: [{ id: 'k', taskId: 'fine', personId: 'p1', confidence: 'will_miss', percent: null, note: null, noteSource: null, checkedOn: TODAY, createdAt: `${TODAY}T08:00:00Z`, recordedBy: null }],
      managerPersonId: null,
    });
    expect(marked.find((c) => c.taskId === 'fine')!.reasons).toEqual(['will_miss']);
  });
});

describe('a project’s figures', () => {
  it('counts confirmed entries by kind, those open, needing attention and past their date', () => {
    const figures = portfolioFigures({
      ...base,
      entries: [
        entry('risk', { needsAttention: true, pastItsDate: true }),
        entry('risk'),
        entry('risk', { open: false, needsAttention: false }),
        entry('issue', { pastItsDate: true }),
        entry('assumption', { pastItsDate: true }),
        entry('assumption'),
        entry('dependency'),
        entry('lesson', { open: false }),
        entry('lesson'),
      ],
    });
    expect(figures).toMatchObject({
      risksOpen: 2,
      risksNeedAttention: 1,
      risksPastReview: 1,
      issuesOpen: 1,
      issuesPastReview: 1,
      assumptionsOpen: 2,
      assumptionsPastVerify: 1,
      dependenciesOpen: 1,
      dependenciesPastNeeded: 0,
      lessonsConfirmed: 2,
    });
  });

  it('counts no register that holds no confirmed entry, so a nought always means that somebody looked', () => {
    const none = portfolioFigures(base);
    for (const key of PORTFOLIO_REGISTER_KEYS) expect([key, key in none]).toEqual([key, false]);
    const risks = portfolioFigures({ ...base, entries: [entry('risk', { open: false }), entry('lesson')] });
    expect(risks).toMatchObject({ risksOpen: 0, risksNeedAttention: 0, risksPastReview: 0, entriesConfirmed: 2 });
    expect(['issuesOpen', 'assumptionsOpen', 'dependenciesOpen'].filter((k) => k in risks)).toEqual([]);
    expect(validPortfolioFigures(none)).toBe(true);
  });

  it('counts open decisions and those past their decide-by date', () => {
    const figures = portfolioFigures({
      ...base,
      decisions: [
        { open: true, decideBy: '2027-03-15' },
        { open: true, decideBy: '2027-03-24' },
        { open: true, decideBy: '2027-03-09' },
        { open: false, decideBy: '2027-03-01' },
        { open: true, decideBy: null },
      ],
    });
    expect([figures.decisionsOpen, figures.decisionsPastDecideBy]).toEqual([4, 1]);
  });

  it('keeps the budget’s totals in the smallest unit, the forecast only where one is given, and none with no budget', () => {
    expect(portfolioFigures({ ...base, budget: { spentMinor: 2_400_000n, workDoneMinor: 3_000_000n, forecastMinor: 120_000_000n } })).toMatchObject({
      budgetSpentMinor: 2_400_000,
      budgetWorkDoneMinor: 3_000_000,
      budgetForecastMinor: 120_000_000,
    });
    const early = portfolioFigures({ ...base, budget: { spentMinor: 10n, workDoneMinor: 0n, forecastMinor: null } });
    expect('budgetForecastMinor' in early).toBe(false);
    expect(Object.keys(portfolioFigures(base)).some((k) => k.startsWith('budget'))).toBe(false);
  });

  it('counts closure work and the closure packs sent, answered and accepted (the join’s keys)', () => {
    const figures = portfolioFigures({
      ...base,
      closure: { done: 3, total: 4 },
      packs: [
        { answered: true, accepted: false },
        { answered: true, accepted: true },
        { answered: false, accepted: false },
      ],
    });
    expect(figures).toMatchObject({ closureDone: 3, closureTotal: 4, packsSent: 3, packsAnswered: 2, packsAccepted: 1 });
    expect(portfolioFigures(base)).toMatchObject({ closureDone: 0, closureTotal: 0, packsSent: 0, packsAnswered: 0, packsAccepted: 0 });
  });

  it('keeps the budget’s totals signed, as credits may exceed costs, and every count 0 or more (review finding 6)', () => {
    const credit = portfolioFigures({ ...base, budget: { spentMinor: -59_350_000n, workDoneMinor: 0n, forecastMinor: -1n } });
    expect(credit).toMatchObject({ budgetSpentMinor: -59_350_000, budgetWorkDoneMinor: 0, budgetForecastMinor: -1 });
    expect(validPortfolioFigures(credit)).toBe(true);
    for (const bad of [{ risksOpen: -1 }, { readyNow: -2 }, { budgetSpentMinor: -1.5 }, { budgetSpentMinor: '-1' }]) expect([bad, validPortfolioFigures(bad)]).toEqual([bad, false]);
    expect(() => portfolioFigures({ ...base, budget: { spentMinor: 2n ** 60n, workDoneMinor: 0n, forecastMinor: null } })).toThrow(RangeError);
  });

  it('holds only the fixed keys, each a whole number of 0 or more, as the database admits', () => {
    const entries = [entry('risk'), entry('issue'), entry('assumption'), entry('dependency')];
    const figures = portfolioFigures({ ...base, entries, readiness: { ready: 2, total: 5 }, budget: { spentMinor: 1n, workDoneMinor: 2n, forecastMinor: 3n } });
    expect(validPortfolioFigures(figures)).toBe(true);
    expect(Object.keys(figures).sort()).toEqual([...PORTFOLIO_FIGURE_KEYS].sort());
    for (const bad of [{ risksOpen: -1 }, { risksOpen: 1.5 }, { risksOpen: '1' }, { owner: 1 }, { risksOpen: { n: 1 } }, [1], null, 'x']) {
      expect(validPortfolioFigures(bad)).toBe(false);
    }
  });
});

describe('the list, worst first, and the finish against the contract date', () => {
  it('orders off track, at risk, on track, no status; then the nearest contract date; then the name', () => {
    const rows = [
      { name: 'WGR', status: 'on_track' as const, contract: '2027-07-29' },
      { name: 'New', status: null, contract: '2026-01-01' },
      { name: 'QLR', status: 'on_track' as const, contract: '2026-09-30' },
      { name: 'QPP', status: 'at_risk' as const, contract: '2027-08-31' },
      { name: 'Bad', status: 'off_track' as const, contract: null },
    ];
    expect([...rows].sort(worstFirst).map((r) => r.name)).toEqual(['Bad', 'QPP', 'QLR', 'WGR', 'New']);
  });

  it('reads a done project by the day it was done, and an unfinished one by its likely finish', () => {
    expect(finishSide({ contract: '2027-08-31', likely: '2027-12-08', doneOn: null })).toBe('after');
    expect(finishSide({ contract: '2027-07-29', likely: '2027-07-15', doneOn: null })).toBe('before');
    expect(finishSide({ contract: '2026-09-30', likely: '2026-04-30', doneOn: '2026-10-28' })).toBe('after');
    // Once done, the done day stands, whatever the likely date says, and its days from the contract date are counted (E144).
    expect(portfolioFinish({ contract: '2026-09-30', likely: '2026-04-30', doneOn: '2026-10-28' })).toEqual({ at: '2026-10-28', done: true, delivered: false, side: 'after', doneDays: 28, deliveredDays: null });
    expect(portfolioFinish({ contract: '2027-08-31', likely: '2027-12-08', doneOn: null })).toEqual({ at: '2027-12-08', done: false, delivered: false, side: 'after', doneDays: null, deliveredDays: null });
    expect(portfolioStatus({ status: 'on_track', contract: '2026-09-30', likely: '2026-10-28', doneOn: '2026-10-28' })).toBe('finished');
    expect(portfolioStatus({ status: 'at_risk', contract: '2026-09-30', likely: '2026-10-28', doneOn: '2026-10-28' })).toBe('at_risk');
    expect(portfolioStatus({ status: 'on_track', contract: '2027-07-29', likely: '2027-07-15', doneOn: null })).toBe('on_track');
    expect(finishSide({ contract: '2027-07-29', likely: null, doneOn: null })).toBeNull();
    expect(finishSide({ contract: null, likely: '2027-07-15', doneOn: null })).toBeNull();
    expect(finishSide({ contract: '2027-07-29', likely: '2027-07-29', doneOn: null })).toBe('on');
  });

  it('measures a key date delivered and waiting from the day it was delivered: not finished, and never likely after (E168)', () => {
    const waits = { status: 'on_track' as const, contract: '2027-08-31', likely: '2027-12-08', doneOn: null, deliveredOn: '2027-08-29' };
    expect(portfolioFinish(waits)).toEqual({ at: '2027-08-29', done: false, delivered: true, side: 'before', doneDays: null, deliveredDays: 0 });
    expect(portfolioStatus(waits)).toBe('on_track');
    expect(portfolioCounts([waits, { ...waits, deliveredOn: '2027-09-05' }])).toMatchObject({ n: 2, deliveredBy: 1, deliveredAfter: 1, likelyAfter: 0, likelyBy: 0, finishedAfter: 0, finishedBy: 0, unknown: 0 });
    // Once done, the day it was done is read, whatever was delivered.
    expect(portfolioFinish({ ...waits, doneOn: '2027-08-29' })).toMatchObject({ done: true, delivered: false, doneDays: -2 });
    // Built from the commitments, it is open and on time.
    const [c] = buildCommitments({ today: TODAY, tasks: [task('m', { deadline: '2027-03-01', deliveredOn: '2027-03-05', progress: 'late' })], links: [], checkins: [], managerPersonId: null });
    expect(datedPlace(c!)).toBe('onTime');
  });

  it('counts likely after and finished after apart, never as one number, and those nobody can compare yet', () => {
    const portal = { status: 'at_risk' as const, contract: '2027-08-31', likely: '2027-12-08', doneOn: null };
    const lab = { status: 'on_track' as const, contract: '2026-09-30', likely: '2026-04-30', doneOn: '2026-10-28' };
    const early = { status: 'on_track' as const, contract: '2027-07-29', likely: null, doneOn: null };
    expect(portfolioCounts([portal, { ...early, likely: '2027-07-15' }, lab])).toEqual({
      n: 3, off: 0, risk: 1, noStatus: 0, likelyAfter: 1, finishedAfter: 1, likelyBy: 1, finishedBy: 0, deliveredAfter: 0, deliveredBy: 0, unknown: 0, tooEarly: 0, noContract: 0, noManager: 0,
    });
    expect(portfolioCounts([portal, lab, early])).toMatchObject({ n: 3, likelyAfter: 1, finishedAfter: 1, likelyBy: 0, finishedBy: 0, unknown: 1, tooEarly: 1 });
    // A project with no contract date has nothing to be after, and one with no project manager has no forecast to wait for: neither is too early.
    expect(portfolioCounts([{ ...early, contract: null, likely: '2027-07-15' }, { ...early, status: null, needsManager: true }, { ...lab, doneOn: '2026-09-30' }])).toMatchObject({
      noStatus: 1, unknown: 2, tooEarly: 0, noContract: 1, noManager: 1, finishedBy: 1,
    });
  });
});
