import { describe, expect, it } from 'vitest';
import { finishOf } from '@almodeer/domain';
import { datesOf, expectedTrack } from './finishDates';

const TODAY = '2027-03-10';
const plan = { today: TODAY, keyDate: { taskId: 'g' } };
const row = { id: 'x', status: 'not_started' as const, doneOn: null, deadlines: [] as { date: string; source: string | null }[], expected: null, atPace: null };
const finish = finishOf({
  case: 'range',
  today: TODAY,
  key: { taskId: 'g', name: 'Go-live' },
  contract: { date: '2027-08-31', source: 'Clause 4.4' },
  earliest: '2027-09-26',
  likely: '2027-12-08',
  done: null,
});

describe('the dates of a milestone in the plan', () => {
  it('are the finish forecast’s for the key date, and its moved finish or its release’s for any other', () => {
    expect(datesOf({ ...row, id: 'g', deadlines: [{ date: '2027-08-31', source: null }], expected: '2027-09-26' }, plan, finish)).toMatchObject({ restToPlan: '2027-09-26', atPace: '2027-12-08', after: true });
    // With the forecast not read, the key date is still expected as the plan has it.
    expect(datesOf({ ...row, id: 'g', deadlines: [{ date: '2027-08-31', source: null }], expected: '2027-09-26' }, plan, null)).toMatchObject({ restToPlan: '2027-09-26', atPace: null });
    expect(datesOf({ ...row, expected: '2027-05-30', deadlines: [{ date: '2027-04-30', source: null }] }, plan, finish)).toMatchObject({ restToPlan: '2027-05-30', atPace: null, after: true });
    expect(datesOf({ ...row, expected: '2027-05-30', atPace: '2027-06-10' }, plan, finish)).toMatchObject({ restToPlan: null, atPace: '2027-06-10' });
  });

  it('are the day it was done once it is, and never a planned day', () => {
    expect(datesOf({ ...row, status: 'done', doneOn: '2027-02-04' }, plan, finish)).toMatchObject({ done: true, doneOn: '2027-02-04', restToPlan: null, atPace: null });
    const track = expectedTrack([
      { id: 'a', name: 'Kick-off', key: false, ...datesOf({ ...row, status: 'done', doneOn: null }, plan, null) },
      { id: 'b', name: 'Release', key: false, ...datesOf({ ...row, deadlines: [{ date: '2027-06-15', source: 'Clause 4.3' }, { date: '2027-06-22', source: 'Annex B, M4' }], expected: '2027-07-11' }, plan, null) },
    ]);
    // Done with no day recorded: counted, and drawn nowhere.
    expect(track[0]).toMatchObject({ done: true, date: null });
    expect(track[1]).toMatchObject({ date: '2027-07-11', due: '2027-06-15', other: { date: '2027-06-22' }, restToPlan: '2027-07-11', expectedAfter: true });
  });
});
