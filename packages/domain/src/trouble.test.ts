import { describe, expect, it } from 'vitest';
import type { RiskReason } from './commitments';
import { deadlinesOf } from './deadlines';
import { contractDateState, datedReasons, daysLate, deliveredOf, dueOf, isAtRisk, isDelivered, isLate, isLateOrAtRisk, nextStepsTo, placeOf, troubleOf, waitingOnOf, type TroubleTask } from './trouble';

const TODAY = '2027-03-10';

const piece = (id: string, over: Partial<TroubleTask> = {}): TroubleTask => ({ id, status: 'not_started', finish: '2027-03-20', deadline: null, baselineFinish: null, progress: 'on_track', waitingOn: [], ...over });

describe('how a contract date stands', () => {
  const at = (done: boolean, doneOn: string | null, dates = ['2027-02-28']) => contractDateState({ done, doneOn, dates }, TODAY);
  it('is missed only while its work is open, and a date met after its day is never one that was kept', () => {
    expect([at(false, null, ['2027-03-10']), at(false, null), at(true, '2027-02-28'), at(true, '2027-03-01'), at(true, null)]).toEqual(['ahead', 'missed', 'kept', 'met_late', 'unknown']);
  });
  it('is neither kept nor late when the work was done between the contract’s two dates', () => {
    const two = ['2027-02-14', '2027-02-28'];
    expect([at(true, '2027-02-14', two), at(true, '2027-02-20', two), at(true, '2027-03-01', two), at(false, null, two)]).toEqual(['kept', 'unknown', 'met_late', 'missed']);
  });
});

describe('due', () => {
  it('is the contract\'s deadline, else the baseline, else the plan', () => {
    const all = { deadline: '2027-04-30', baselineFinish: '2027-04-18', finish: '2027-04-25' };
    expect(dueOf(all)).toEqual({ due: '2027-04-30', dueSource: 'deadline' });
    expect(dueOf({ ...all, deadline: null })).toEqual({ due: '2027-04-18', dueSource: 'baseline' });
    expect(dueOf({ ...all, deadline: null, baselineFinish: null })).toEqual({ due: '2027-04-25', dueSource: 'plan' });
  });

  it('is the last day of its sprint for an item in one, whatever a baseline saved in an earlier sprint has', () => {
    const carried = { deadline: null, baselineFinish: '2027-03-04', finish: '2027-03-25' };
    expect(dueOf({ ...carried, inSprint: true })).toEqual({ due: '2027-03-25', dueSource: 'plan' });
    expect(dueOf({ ...carried, inSprint: true, deadline: '2027-03-18' })).toEqual({ due: '2027-03-18', dueSource: 'deadline' });
    // Not moved since, its date is still the one first agreed.
    expect(dueOf({ ...carried, inSprint: true, baselineFinish: '2027-03-25' })).toEqual({ due: '2027-03-25', dueSource: 'baseline' });
    // Work outside a sprint is held to its baseline.
    expect([true, false].map((inSprint) => troubleOf([piece('x', { ...carried, inSprint, status: 'in_progress' })], TODAY).get('x')!.late)).toEqual([false, true]);
  });

  it('is the earlier of two while the contract gives two, whichever was entered second', () => {
    const at = { deadline: '2027-04-30', baselineFinish: '2027-04-18', finish: '2027-04-25' };
    expect(dueOf({ ...at, altDeadline: '2027-03-05' })).toEqual({ due: '2027-03-05', dueSource: 'deadline' });
    expect(dueOf({ ...at, altDeadline: '2027-05-07' })).toEqual({ due: '2027-04-30', dueSource: 'deadline' });
    expect(deadlinesOf({ deadline: '2027-04-30', deadlineSource: 'Annex B, M3', altDeadline: { date: '2027-03-05', source: 'Clause 4.2' } })).toEqual([
      { date: '2027-03-05', source: 'Clause 4.2' },
      { date: '2027-04-30', source: 'Annex B, M3' },
    ]);
    expect(deadlinesOf({ deadline: null })).toEqual([]);
    // Past the earlier and not the later, it is late, as the status counts it.
    expect(troubleOf([piece('m', { ...at, altDeadline: '2027-03-05' })], TODAY).get('m')).toMatchObject({ due: '2027-03-05', late: true, daysLate: 5 });
  });

  it('is nothing for an item of continuous flow in progress with no deadline, which is never late', () => {
    const item = { deadline: null, baselineFinish: null, finish: '2027-03-01', inProgressSince: '2027-02-01' };
    expect(dueOf(item)).toEqual({ due: null, dueSource: null });
    expect(isLate({ status: 'in_progress', due: null }, TODAY)).toBe(false);
    expect(dueOf({ ...item, deadline: '2027-03-05' })).toEqual({ due: '2027-03-05', dueSource: 'deadline' });
    expect(troubleOf([piece('f', { ...item, status: 'in_progress' })], TODAY).get('f')).toMatchObject({ due: null, late: false, landsLateBy: 0 });
  });
});

describe('late', () => {
  it('is not done and past the due date, in calendar days; due today is not late', () => {
    expect(isLate({ status: 'in_progress', due: '2027-03-09' }, TODAY)).toBe(true);
    expect(isLate({ status: 'in_progress', due: TODAY }, TODAY)).toBe(false);
    expect(isLate({ status: 'done', due: '2027-03-01' }, TODAY)).toBe(false);
    // 10 February to 10 March, over four weekends: 28 days, not 20.
    expect(daysLate({ status: 'in_progress', due: '2027-02-10' }, TODAY)).toBe(28);
    expect(daysLate({ status: 'in_progress', due: '2027-04-10' }, TODAY)).toBe(0);
  });

  it('is told by the due date and never by the planned finish the schedule engine reads', () => {
    // Planned to finish on 28 February, due on 30 April: past its planned day, and not late.
    const t = troubleOf([piece('m', { deadline: '2027-04-30', finish: '2027-02-28', status: 'in_progress', progress: 'late' })], TODAY).get('m')!;
    expect(t).toMatchObject({ late: false, daysLate: 0, behind: true });
  });
});

describe('delivered and waiting (E168)', () => {
  const DUE = '2027-02-28';
  const at = (deliveredOn: string | null, over: Partial<TroubleTask> = {}) => troubleOf([piece('m', { deadline: DUE, finish: '2027-04-04', progress: 'late', deliveredOn, ...over })], TODAY).get('m')!;

  it('is on time when it was delivered by its due date, however long its party takes to answer', () => {
    for (const on of ['2027-02-20', DUE]) expect(at(on)).toMatchObject({ late: false, daysLate: 0, landsLateBy: 0, behind: false, waiting: false, heldUp: false, delivered: { on, daysAfter: 0 } });
    expect(isLate({ status: 'in_progress', due: DUE, deliveredOn: DUE }, '2028-01-01')).toBe(false);
  });

  it('was late by the days from its due date to the day it was delivered, a count that no longer grows', () => {
    expect(at('2027-03-05')).toMatchObject({ late: false, daysLate: 0, delivered: { on: '2027-03-05', daysAfter: 5 } });
    expect(daysLate({ status: 'in_progress', due: DUE, deliveredOn: '2027-03-05' }, TODAY)).toBe(0);
  });

  it('is late again from its due date when its party sends it back, and waits again from the day it is delivered again', () => {
    // A delivery sent back no longer stands, so there is no day.
    expect(at(null)).toMatchObject({ late: true, daysLate: 10, delivered: null });
    expect(at('2027-03-09')).toMatchObject({ late: false, delivered: { on: '2027-03-09', daysAfter: 9 } });
  });

  it('is done, and no longer waiting, once it is accepted or marked done', () => {
    expect(isDelivered({ status: 'done', deliveredOn: '2027-03-05' })).toBe(false);
    expect(at('2027-03-05', { status: 'done' })).toMatchObject({ late: false, delivered: null });
  });

  it('counts nothing where nobody can: with no due date, and between the two dates of a contract that gives two', () => {
    const two = [DUE, '2027-03-07'];
    const days = (on: string, dates: string[]) => deliveredOf({ status: 'not_started', deliveredOn: on, dates })!.daysAfter;
    expect([days('2027-03-05', []), days(DUE, two), days('2027-03-05', two), days('2027-03-09', two)]).toEqual([null, 0, null, 9]);
    expect(at('2027-03-05', { altDeadline: '2027-03-07' }).delivered).toEqual({ on: '2027-03-05', daysAfter: null });
  });

  it('says whom it waits for, where the reader is told: the client, another party, or nobody', () => {
    const to = (deliveredTo?: 'client' | 'party' | null) => deliveredOf({ status: 'not_started', deliveredOn: DUE, deliveredTo, dates: [DUE] });
    expect([to('client'), to('party'), to(null)]).toEqual([{ on: DUE, daysAfter: 0, to: 'client' }, { on: DUE, daysAfter: 0, to: 'party' }, { on: DUE, daysAfter: 0, to: null }]);
    expect('to' in to()!).toBe(false);
  });

  it('meets a contract date on the day it was delivered: kept or met late, never missed', () => {
    const state = (deliveredOn: string, dates = [DUE]) => contractDateState({ done: false, doneOn: null, deliveredOn, dates }, TODAY);
    expect([state('2027-02-20'), state('2027-03-01'), state('2027-03-05', [DUE, '2027-03-07'])]).toEqual(['kept', 'met_late', 'unknown']);
  });

  it('still keeps from starting what comes after it, explains no lateness there, and is no step of its owner’s', () => {
    const plan = [
      piece('m', { deadline: DUE, finish: '2027-02-28', deliveredOn: '2027-02-27' }),
      piece('next', { finish: '2027-04-01', waitingOn: ['m'] }),
      piece('past', { baselineFinish: '2027-03-05', waitingOn: ['m'] }),
    ];
    const t = troubleOf(plan, TODAY);
    expect(t.get('next')).toMatchObject({ waiting: true, heldUp: false, late: false });
    // Its own date has passed while it waits: it is late, and held up, by nothing of its own.
    expect(t.get('past')).toMatchObject({ waiting: true, heldUp: true, late: true });
    expect(nextStepsTo('next', new Map(plan.map((p) => [p.id, p])))).toEqual([]);
  });

  it('is placed on track, whenever it was planned to start: open, and nothing wrong with it', () => {
    const c = { kept: false, overdue: false, reasons: [], percentComplete: 0, start: '2027-06-01' };
    expect(placeOf(c, TODAY)).toBe('later');
    expect(placeOf({ ...c, delivered: { on: '2027-03-05', daysAfter: 5 } }, TODAY)).toBe('on_track');
    expect(placeOf({ ...c, kept: true }, TODAY)).toBe('done');
  });
});

describe('waiting and held up', () => {
  it('waits for what comes before it by a finish-to-start link until it is done, and by a start-to-start link until it starts', () => {
    const status = { done: 'done', started: 'in_progress', idle: 'not_started' } as const;
    const of = (id: string) => status[id as keyof typeof status];
    const from = (type: 'FS' | 'SS' | 'FF' | 'SF') => waitingOnOf(['done', 'started', 'idle', 'gone'].map((predecessorId) => ({ predecessorId, type })), of);
    expect(from('FS')).toEqual(['started', 'idle']);
    expect(from('SS')).toEqual(['idle']);
    expect(from('FF')).toEqual([]);
    expect(from('SF')).toEqual([]);
  });

  it('is held up when its own date has passed, or what it waits for is late; waiting on work that is on time holds nothing up', () => {
    const t = troubleOf(
      [
        piece('late', { baselineFinish: '2027-03-01', status: 'in_progress' }),
        piece('fine', { status: 'in_progress' }),
        piece('next', { finish: '2027-04-01', waitingOn: ['late'] }),
        piece('further', { finish: '2027-04-10', waitingOn: ['next'] }),
        piece('ownDate', { baselineFinish: '2027-03-05', waitingOn: ['fine'] }),
        piece('calm', { finish: '2027-04-01', waitingOn: ['fine'] }),
        // Once it has begun, nothing holds it back, however late what came before it is.
        piece('begun', { finish: '2027-04-01', status: 'in_progress', waitingOn: ['late'] }),
      ],
      TODAY,
    );
    expect([...t].filter(([, x]) => x.waiting).map(([id]) => id)).toEqual(['next', 'further', 'ownDate', 'calm']);
    expect([...t].filter(([, x]) => x.heldUp).map(([id]) => id)).toEqual(['next', 'ownDate']);
  });

  it('is held up by work further back once the plan lands it late because of it', () => {
    const t = troubleOf(
      [piece('late', { baselineFinish: '2027-03-01', status: 'in_progress' }), piece('next', { waitingOn: ['late'] }), piece('end', { deadline: '2027-04-01', finish: '2027-04-08', waitingOn: ['next'] })],
      TODAY,
    );
    expect(t.get('end')).toMatchObject({ late: false, landsLateBy: 7, heldUp: true });
  });

  it('is not called behind while it waits', () => {
    const t = troubleOf([piece('fine', { status: 'in_progress' }), piece('w', { waitingOn: ['fine'], progress: 'behind' }), piece('alone', { progress: 'behind' })], TODAY);
    expect([t.get('w')!.behind, t.get('alone')!.behind]).toEqual([false, true]);
  });
});

describe('late, at risk and stuck, by reasons', () => {
  const c = (reasons: RiskReason[], over = {}) => ({ kept: false, overdue: reasons.includes('overdue'), reasons, percentComplete: 0, start: '2027-06-01', ...over });

  it('is late or at risk, never both', () => {
    expect([isAtRisk(c(['overdue', 'at_risk'])), isLateOrAtRisk(c(['overdue', 'at_risk']))]).toEqual([false, true]);
    expect([isAtRisk(c(['lands_late'])), isLateOrAtRisk(c(['lands_late']))]).toEqual([true, true]);
    expect([isAtRisk(c([])), isLateOrAtRisk(c([]))]).toEqual([false, false]);
    expect([isAtRisk(c(['at_risk'], { kept: true })), isLateOrAtRisk(c(['at_risk'], { kept: true }))]).toEqual([false, false]);
  });

  it('is at risk while the plan lands it after its due date, and late once that date has passed', () => {
    const t = piece('his', { deadline: '2027-04-18', finish: '2027-04-25', status: 'in_progress' });
    expect(troubleOf([t], '2027-04-18').get('his')).toMatchObject({ late: false, landsLateBy: 7 });
    expect(troubleOf([t], '2027-04-19').get('his')).toMatchObject({ late: true, daysLate: 1, landsLateBy: 0 });
  });

  it('is at risk once a person said that something blocks them', () => {
    expect(isAtRisk(c(['stuck_today']))).toBe(true);
  });

  it('tells the sponsor the dated reasons alone', () => {
    expect(datedReasons(['overdue', 'will_miss', 'lands_late', 'at_risk', 'stuck_today', 'held_up', 'behind'])).toEqual(['overdue', 'lands_late', 'held_up', 'behind']);
  });

  it('has one place: done, late, at risk, on track, or later', () => {
    expect(placeOf(c([], { kept: true }), TODAY)).toBe('done');
    expect(placeOf(c(['overdue']), TODAY)).toBe('late');
    // At risk before it starts: it does not hide among the work to come.
    expect(placeOf(c(['will_miss']), TODAY)).toBe('at_risk');
    expect(placeOf(c([]), TODAY)).toBe('later');
    expect(placeOf(c([], { start: TODAY }), TODAY)).toBe('on_track');
    expect(placeOf(c([], { percentComplete: 5 }), TODAY)).toBe('on_track');
    // For the sponsor, an owner's own mark places nothing.
    expect(placeOf(c(['will_miss']), TODAY, true)).toBe('later');
    expect(placeOf(c(['will_miss', 'held_up']), TODAY, true)).toBe('at_risk');
  });
});
