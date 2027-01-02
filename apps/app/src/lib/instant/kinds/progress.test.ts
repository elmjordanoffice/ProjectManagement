import { describe, expect, it } from 'vitest';
import { rowState } from '../../../plan/todayState';
import { plan as planOf, task, today } from '../../../tasks/fixture';
import { progress, withProgress } from './progress';

describe('a tick, drawn before the server has answered', () => {
  it('reads as done today, and as nothing else', () => {
    const drawn = withProgress(task('a', { late: true, behind: true, progress: 'late' }), { taskId: 'a', status: 'done' }, today);
    expect(drawn).toMatchObject({ status: 'done', percentComplete: 100, progress: 'done', doneOn: today, late: false, behind: false, waiting: false });
    expect(rowState(drawn, today)).toBe('done');
  });

  it('taken off, reads as open again: late if its day has passed, waiting if something before it is open', () => {
    const done = task('a', { status: 'done', percentComplete: 100, progress: 'done', doneOn: today });
    expect(rowState(withProgress(done, { taskId: 'a', status: 'not_started' }, today), today)).not.toBe('done');
    expect(withProgress({ ...done, due: '2027-01-02' }, { taskId: 'a', status: 'not_started' }, today)).toMatchObject({ late: true, doneOn: null, percentComplete: 0 });
    expect(withProgress({ ...done, waitingOn: ['b'] }, { taskId: 'a', status: 'not_started' }, today).waiting).toBe(true);
  });

  it('taken up again after a slip of the finger, has the share of it that was done before', () => {
    const done = withProgress(task('a', { status: 'in_progress', percentComplete: 40 }), { taskId: 'a', status: 'done' }, today);
    expect(withProgress(done, { taskId: 'a', status: 'in_progress' }, today)).toMatchObject({ status: 'in_progress', percentComplete: 40 });
    const read = task('a', { status: 'done', percentComplete: 100, shareBefore: 60 });
    expect(withProgress(read, { taskId: 'a', status: 'in_progress' }, today)).toMatchObject({ status: 'in_progress', percentComplete: 60 });
  });

  it('on work its party accepted records that it is done', () => {
    const accepted = task('a', { status: 'done', percentComplete: 100, recorded: { status: 'in_progress', percent: 40 } });
    expect(withProgress(accepted, { taskId: 'a', status: 'done' }, today).recorded).toBeNull();
    expect(progress.back(planOf([accepted]), { taskId: 'a', status: 'done' })).toEqual({ taskId: 'a', status: 'in_progress', percent: 40 });
  });

  it('never draws a version ahead, and leaves every other row as it is', () => {
    const [a, b] = [task('a'), task('b')] as const;
    const plan = progress.draw(planOf([a, b]), { taskId: 'a', status: 'done' });
    expect(plan.tasks[0]!.version).toBe(a.version);
    expect(plan.tasks[1]).toBe(b);
  });
});
