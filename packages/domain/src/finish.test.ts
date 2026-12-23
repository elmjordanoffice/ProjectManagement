import { describe, expect, it } from 'vitest';
import { finishForecast, type FinishForecast } from './forecast';
import { finishOf, milestoneDates, type MilestoneFacts } from './finish';
import { seedProject } from './test/seedProject';

const base: FinishForecast = {
  case: 'range',
  today: '2027-03-10',
  key: { taskId: 'live', name: 'Go-live' },
  contract: { date: '2027-08-31', source: 'Clause 4.4' },
  earliest: '2027-08-22',
  likely: '2027-08-22',
  latest: '2027-08-22',
  pace: null,
  remaining: 1,
  needed: 1,
  baselineSavedOn: '2026-12-01',
  finish: '2027-08-22',
  against: null,
  oneDate: true,
  done: null,
};

describe('finishOf: when a project finishes, each date with its basis', () => {
  it('gives the demo its contract date, 26 September if the rest goes to plan and 8 December at the pace so far, and never 22 August', async () => {
    const seed = await seedProject();
    const f = finishOf(finishForecast(seed.schedule, seed.plan.today));
    expect(f).toEqual({
      today: '2027-03-10',
      key: { taskId: f.key!.taskId, name: 'Go-live' },
      contract: { date: '2027-08-31', source: 'Clause 4.4' },
      finished: null,
      restToPlan: { on: '2027-09-26', days: 26 },
      atPace: { on: '2027-12-08', days: 99 },
      oneDate: false,
      noDate: null,
    });
    expect(JSON.stringify(f)).not.toContain('2027-08-22');
  });

  it('gives a finished project the day it was done and how far it was from the contract date, its acceptance beside them, and nothing else', () => {
    const done = { ...base, case: 'finished' as const, today: '2027-03-10', contract: { date: '2026-09-30', source: 'Clause 4.3' }, earliest: '2026-10-28', likely: '2026-10-28', done: { on: '2026-10-28', days: 28 } };
    const finish = { today: '2027-03-10', key: base.key, contract: { date: '2026-09-30', source: 'Clause 4.3' }, finished: { on: '2026-10-28', days: 28 }, restToPlan: null, atPace: null, oneDate: false, noDate: null };
    expect(finishOf(done)).toEqual(finish);
    // Accepted on a later day, which is said beside it and moves no day and no distance.
    expect(finishOf({ ...done, done: { ...done.done, accepted: '2026-11-03' } })).toEqual({ ...finish, finished: { on: '2026-10-28', days: 28, accepted: '2026-11-03' } });
    // Done with no day recorded: no day, and no forecast in its place.
    expect(finishOf({ ...done, earliest: null, likely: null, done: { on: null, days: null } })).toMatchObject({ finished: { on: null, days: null }, restToPlan: null, atPace: null });
  });

  it('gives a reason and no pace date when there is too little to go on', () => {
    for (const reason of ['no_baseline', 'too_early', 'too_slow'] as const) {
      expect(finishOf({ ...base, case: reason, likely: null })).toMatchObject({ restToPlan: { on: '2027-08-22', days: -9 }, atPace: null, oneDate: false, noDate: reason });
    }
    expect(finishOf({ ...base, case: 'no_schedule', key: null, contract: null, earliest: null, likely: null })).toMatchObject({ restToPlan: null, atPace: null, noDate: 'no_schedule' });
  });

  it('says the two dates are one when the plan is not behind', () => {
    expect(finishOf(base)).toMatchObject({ restToPlan: { on: '2027-08-22', days: -9 }, atPace: { on: '2027-08-22', days: -9 }, oneDate: true, noDate: null });
  });

  it('gives no date a plan holds before today, since it is not when the work will finish', () => {
    expect(finishOf({ ...base, earliest: '2027-03-01', likely: '2027-03-01' })).toMatchObject({ restToPlan: null, atPace: null, oneDate: false, noDate: 'held_before_today' });
    // Due today is still to come.
    expect(finishOf({ ...base, earliest: '2027-03-10', likely: '2027-03-10' }).restToPlan).toEqual({ on: '2027-03-10', days: -174 });
  });

  it('counts no days without a contract date', () => {
    expect(finishOf({ ...base, contract: null })).toMatchObject({ contract: null, restToPlan: { on: '2027-08-22', days: null } });
  });
});

describe('a key date delivered and waiting for its party (E168)', () => {
  it('says the day it was delivered beside the forecast, which stays, and is not finished', async () => {
    const seed = await seedProject();
    const plain = finishForecast(seed.schedule, seed.plan.today);
    const schedule = { ...seed.schedule, tasks: seed.schedule.tasks.map((t) => (t.id === plain.key!.taskId ? { ...t, deliveredOn: '2027-03-09' } : t)) };
    const f = finishForecast(schedule, seed.plan.today);
    expect(f).toEqual({ ...plain, delivered: { on: '2027-03-09', daysAfter: 0 } });
    expect(finishOf(f)).toEqual({ ...finishOf(plain), delivered: { on: '2027-03-09', daysAfter: 0 } });
    expect(finishOf(plain)).not.toHaveProperty('delivered');
  });
});

describe('milestoneDates: a milestone’s due date, and the date it is expected with its basis', () => {
  const open: MilestoneFacts = { done: false, doneOn: null, due: '2027-06-15', source: 'Clause 4.3', other: null, moved: '2027-07-06', release: null, finish: null };

  it('gives an open milestone its moved finish, if the rest goes to plan', () => {
    expect(milestoneDates(open, '2027-03-10')).toEqual({ done: false, doneOn: null, due: '2027-06-15', source: 'Clause 4.3', other: null, restToPlan: '2027-07-06', atPace: null, late: false, after: true });
  });

  it('keeps the second date the contract gives', () => {
    const other = { date: '2027-06-22', source: 'Annex B, item 7' };
    expect(milestoneDates({ ...open, other }, '2027-03-10').other).toEqual(other);
  });

  it('gives a release milestone the release’s forecast, at the pace so far, in place of the moved plan', () => {
    expect(milestoneDates({ ...open, release: '2027-07-15' }, '2027-03-10')).toMatchObject({ restToPlan: null, atPace: '2027-07-15', after: true });
  });

  it('gives the key date both dates, as finishOf has them, and one when they are the same', () => {
    const finish = finishOf({ ...base, earliest: '2027-09-26', likely: '2027-12-08' });
    expect(milestoneDates({ ...open, due: '2027-08-31', moved: '2027-09-20', finish }, '2027-03-10')).toMatchObject({ restToPlan: '2027-09-26', atPace: '2027-12-08' });
    expect(milestoneDates({ ...open, due: '2027-08-31', moved: '2027-08-22', finish: finishOf(base) }, '2027-03-10')).toMatchObject({ restToPlan: '2027-08-22', atPace: null });
  });

  it('gives a done milestone the day it was done, and no day when none is recorded', () => {
    const done = { ...open, done: true, moved: '2027-02-20' };
    expect(milestoneDates({ ...done, doneOn: '2027-02-04' }, '2027-03-10')).toMatchObject({ done: true, doneOn: '2027-02-04', restToPlan: null, atPace: null, late: false, after: false });
    expect(milestoneDates(done, '2027-03-10')).toMatchObject({ done: true, doneOn: null, restToPlan: null, atPace: null });
  });

  it('is late past its due date, and gives no date that has passed as when it is expected', () => {
    expect(milestoneDates({ ...open, due: '2027-03-07', moved: '2027-04-04' }, '2027-03-10')).toMatchObject({ late: true, after: false, restToPlan: '2027-04-04' });
    expect(milestoneDates({ ...open, moved: '2027-03-01' }, '2027-03-10').restToPlan).toBeNull();
    expect(milestoneDates({ ...open, moved: '2027-06-15' }, '2027-03-10').after).toBe(false);
  });

  it('is neither late nor expected once it is delivered and waits: it gives the day, and how late that was', () => {
    const given = { ...open, due: '2027-03-07', moved: '2027-04-04' };
    expect(milestoneDates({ ...given, deliveredOn: '2027-03-09' }, '2027-03-10')).toMatchObject({ done: false, late: false, after: false, restToPlan: null, atPace: null, delivered: { on: '2027-03-09', daysAfter: 2 } });
    // Sent back, its delivery does not stand: late again from its date.
    expect(milestoneDates({ ...given, deliveredOn: null }, '2027-03-10')).toMatchObject({ late: true, restToPlan: '2027-04-04' });
    // Between the contract's two dates nobody can say how late it was.
    const two = { ...given, other: { date: '2027-03-15', source: 'Annex B' }, deliveredOn: '2027-03-09' };
    expect(milestoneDates(two, '2027-03-10').delivered).toEqual({ on: '2027-03-09', daysAfter: null });
    expect(milestoneDates({ ...given, done: true, doneOn: '2027-03-09', deliveredOn: '2027-03-09' }, '2027-03-10')).not.toHaveProperty('delivered');
  });
});
