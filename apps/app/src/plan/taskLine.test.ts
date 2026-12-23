import { describe, expect, it } from 'vitest';
import { ar, en, formatPercent } from '@almodeer/i18n';
import { taskLine, type LineCommitment } from './taskLine';

const plan = { today: '2027-03-10', keyDate: null };
const task = {
  id: 't1',
  status: 'in_progress' as const,
  progress: 'late' as const,
  late: true,
  waiting: false,
  behind: false,
  start: '2027-01-24',
  summary: false,
  milestone: false,
  percentComplete: 50,
  due: '2027-02-10' as string | null,
  dueSource: 'deadline' as 'deadline' | 'baseline' | 'plan' | null,
  deadlines: [{ date: '2027-02-10', source: null }] as { date: string; source: string | null }[],
  finish: '2027-02-10',
  doneOn: null as string | null,
};
const commitment: LineCommitment = {
  kept: false,
  confidence: 'at_risk',
  confidenceOn: '2027-03-04',
  expectedOn: null,
  stale: false,
  owners: 1,
  canCheckIn: true,
};

describe('taskLine (UX-46)', () => {
  it('says the state and the facts behind it in one sentence, in red for a late task', () => {
    expect(taskLine('en', en, plan, task, commitment)).toEqual({ tone: 'red', text: 'Late: due 10 Feb, 50% done, owner says at risk' });
  });

  it('dates an out-of-date word, and gives the date an owner now expects', () => {
    expect(taskLine('en', en, plan, task, { ...commitment, stale: true }).text).toBe('Late: due 10 Feb, 50% done, owner’s answer: at risk, said on 4 March');
    expect(taskLine('en', en, plan, task, { ...commitment, expectedOn: '2027-03-18' }).text).toBe('Late: due 10 Feb, 50% done, owner expects it 18 Mar');
    expect(taskLine('en', en, plan, task, { ...commitment, confidence: null, confidenceOn: null }).text).toBe('Late: due 10 Feb, 50% done, no check-in yet');
    expect(taskLine('en', en, plan, task, { ...commitment, confidence: null, confidenceOn: null, canCheckIn: false }).text).toBe('Late: due 10 Feb, 50% done, no account, so no check-in');
  });

  it('says "planned" for a date only the plan gives, and leaves the percent off a milestone', () => {
    const planned = { ...task, late: false, progress: 'on_track' as const, due: '2027-04-25', dueSource: 'plan' as const, finish: '2027-04-25' };
    expect(taskLine('en', en, plan, planned, null)).toEqual({ tone: 'ink', text: 'On track: planned to finish 25 Apr, 50% done' });
    expect(taskLine('en', en, plan, { ...planned, milestone: true }, null).text).toBe('On track: planned to finish 25 Apr');
  });

  it('calls work waiting on unfinished work waiting, in grey, and a finished task done, in green', () => {
    expect(taskLine('en', en, plan, { ...task, due: '2027-03-18', progress: 'behind', late: false, waiting: true, percentComplete: 0 }, null)).toEqual({ tone: 'grey', text: 'Waiting: due 18 Mar, 0% done' });
    expect(taskLine('en', en, plan, { ...task, status: 'done', progress: 'done', percentComplete: 100, doneOn: '2027-02-14' }, commitment)).toEqual({ tone: 'green', text: 'Done on 14 Feb' });
  });

  it('says a milestone delivered and waiting for its party in words, with nothing its owner said of when it would land', () => {
    const m2 = { ...task, milestone: true, late: false, delivered: { on: '2027-02-10', daysAfter: 0, to: 'client' as const } };
    expect(taskLine('en', en, plan, m2, commitment)).toEqual({ tone: 'grey', text: 'Delivered on 10 February 2027, waiting for the client.' });
  });

  it('gives a done task the day it was done, never the day it was planned, and no day when none is recorded', () => {
    expect(taskLine('en', en, plan, { ...task, status: 'done', progress: 'done', doneOn: null }, null).text).toBe('Done');
    expect(taskLine('ar', ar, plan, { ...task, status: 'done', progress: 'done', doneOn: null }, null).text).not.toContain('فبراير');
  });

  it('says a planned day that has passed as what it was, and never gives the key date’s', () => {
    const passed = { ...task, due: '2027-02-28', dueSource: 'plan' as const, finish: '2027-02-28' };
    expect(taskLine('en', en, plan, passed, null).text).toBe('Late: was planned to finish 28 Feb, 50% done');
    const goLive = { ...task, late: false, progress: 'on_track' as const, milestone: true, due: '2027-08-22', dueSource: 'plan' as const, finish: '2027-08-22' };
    expect(taskLine('en', en, { ...plan, keyDate: { taskId: 't1' } as never }, goLive, null).text).not.toContain('22 Aug');
  });

  it('gives both of the contract’s dates while neither is settled, as the panel’s own question does', () => {
    const release = { ...task, late: false, waiting: true, progress: 'on_track' as const, milestone: true, due: '2027-06-15', deadlines: [{ date: '2027-06-15', source: 'Clause 4.3' }, { date: '2027-06-22', source: 'Annex B, M4' }] };
    expect(taskLine('en', en, plan, release, null).text.replace(/\u00a0/g, ' ')).toBe('Waiting: due 15 Jun or 22 Jun; the contract gives two dates');
    expect(taskLine('en', en, plan, { ...release, deadlines: release.deadlines.slice(0, 1) }, null).text).toBe('Waiting: due 15 Jun');
    expect(taskLine('ar', ar, plan, release, null).text.replace(/\u00a0/g, ' ')).toContain('22 يونيو');
  });

  it('reads as one Arabic sentence', () => {
    // The percent keeps its marks for the reading direction, as formatPercent gives it.
    expect(taskLine('ar', ar, plan, task, commitment).text).toBe(`فات موعدها: الاستحقاق 10 فبراير، أُنجز منها ${formatPercent('ar', 0.5)}، ويرى المسؤول أنها في خطر`);
  });
});
