import { describe, expect, it } from 'vitest';
import { ar, en, formatPercent } from '@almodeer/i18n';
import { taskLine, type LineCommitment } from './taskLine';

const task = {
  status: 'in_progress' as const,
  progress: 'late' as const,
  summary: false,
  milestone: false,
  percentComplete: 50,
  deadline: '2027-02-10',
  finish: '2027-02-10',
  waitingOn: [] as string[],
};
const commitment: LineCommitment = {
  due: '2027-02-10',
  dueSource: 'deadline',
  kept: false,
  confidence: 'at_risk',
  confidenceOn: '2027-03-04',
  expectedOn: null,
  stale: false,
  owners: 1,
};

describe('taskLine (UX-46)', () => {
  it('says the state and the facts behind it in one sentence, in red for a late task', () => {
    expect(taskLine('en', en, task, commitment)).toEqual({ tone: 'red', text: 'Late: due 10 Feb, 50% done, owner says at risk' });
  });

  it('dates an out-of-date word, and gives the date an owner now expects', () => {
    expect(taskLine('en', en, task, { ...commitment, stale: true }).text).toBe('Late: due 10 Feb, 50% done, owner said at risk on 4 Mar');
    expect(taskLine('en', en, task, { ...commitment, expectedOn: '2027-03-18' }).text).toBe('Late: due 10 Feb, 50% done, owner expects it 18 Mar');
    expect(taskLine('en', en, task, { ...commitment, confidence: null, confidenceOn: null }).text).toBe('Late: due 10 Feb, 50% done, no check-in yet');
  });

  it('says "planned" for a date only the plan gives, and leaves the percent off a milestone', () => {
    const planned = { ...task, progress: 'on_track' as const, deadline: null, finish: '2027-04-25' };
    expect(taskLine('en', en, planned, null)).toEqual({ tone: 'ink', text: 'On track: planned to finish 25 Apr, 50% done' });
    expect(taskLine('en', en, { ...planned, milestone: true }, null).text).toBe('On track: planned to finish 25 Apr');
  });

  it('calls work waiting on unfinished work waiting, in grey, and a finished task done, in green', () => {
    expect(taskLine('en', en, { ...task, progress: 'behind', waitingOn: ['a'] }, null)).toEqual({ tone: 'grey', text: 'Waiting: due 10 Feb, 50% done' });
    expect(taskLine('en', en, { ...task, status: 'done', progress: 'done', percentComplete: 100 }, commitment)).toEqual({ tone: 'green', text: 'Done on 10 Feb' });
  });

  it('reads as one Arabic sentence', () => {
    // The percent keeps its marks for the reading direction, as formatPercent gives it.
    expect(taskLine('ar', ar, task, commitment).text).toBe(`فات موعدها: الاستحقاق 10 فبراير، أُنجز منها ${formatPercent('ar', 0.5)}، ويرى المسؤول أنها في خطر`);
  });
});
