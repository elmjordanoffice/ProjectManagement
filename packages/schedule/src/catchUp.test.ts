import { describe, expect, it } from 'vitest';
import { createCalendar, SAUDI_WEEK } from './calendar';
import { firstDayFrom, moveUnfinishedWork, waitingOn, type MoveTaskInput } from './catchUp';
import { schedule } from './engine';
import { planId, seedMoveInput, seedPlanData } from './test/seedPlan';
import type { LinkInput, LinkType } from './types';

const saudi = createCalendar({ workingWeekdays: SAUDI_WEEK });

function task(id: string, duration: number, extra: Partial<MoveTaskInput> = {}): MoveTaskInput {
  return { id, parentId: null, order: 0, duration, mode: 'auto', constraint: { type: 'ASAP', date: null }, percentComplete: 0, status: 'not_started', ...extra };
}

function link(predecessorId: string, successorId: string, type: LinkType = 'FS'): LinkInput {
  return { id: `${predecessorId}>${successorId}`, predecessorId, successorId, type, lag: { value: 0, unit: 'd' } };
}

// Sunday 3 January 2027 starts the plan; today is Wednesday 13 January, the eighth working day.
const START = '2027-01-03';
const TODAY = '2027-01-13';
const move = (tasks: MoveTaskInput[], links: LinkInput[] = [], today = TODAY) => moveUnfinishedWork({ projectStart: START, calendar: saudi, tasks, links, today });

describe('moving unfinished work to after today', () => {
  it('starts late work that has not started today, with a "start no earlier than" today', () => {
    const result = move([task('a', 3)]);
    expect(result.from).toBe(TODAY);
    expect(result.plannedBeforeToday).toBe(1);
    expect(result.edits).toEqual([
      { taskId: 'a', how: 'starts', before: { constraint: { type: 'ASAP', date: null }, start: null, duration: 3 }, after: { constraint: { type: 'SNET', date: TODAY }, start: null, duration: 3 } },
    ]);
    expect(result.moved).toEqual([{ taskId: 'a', startBefore: START, startAfter: TODAY, finishBefore: '2027-01-05', finishAfter: '2027-01-17', how: 'starts' }]);
  });

  it('keeps what is done of work under way where it was and starts the rest today, so it runs longer', () => {
    // 4 days at 50%: 2 days are left, after the 8 working days already gone.
    const result = move([task('a', 4, { percentComplete: 50, status: 'in_progress' })]);
    expect(result.edits[0]).toMatchObject({ how: 'resumes', after: { duration: 10 } });
    expect(result.moved[0]).toMatchObject({ startAfter: START, finishAfter: '2027-01-14' });
  });

  it('moves work that waits for moved work through its links, without editing it', () => {
    const result = move([task('a', 3), task('b', 2)], [link('a', 'b')]);
    expect(result.edits.map((e) => e.taskId)).toEqual(['a']);
    expect(result.moved.find((m) => m.taskId === 'b')).toMatchObject({ startAfter: '2027-01-18', how: 'follows' });
  });

  it('leaves work fixed by a hard constraint where it is, and lists it', () => {
    const result = move([task('a', 2, { constraint: { type: 'MSO', date: '2027-01-04' } })]);
    expect(result.edits).toEqual([]);
    expect(result.kept).toEqual([{ taskId: 'a', constraint: 'MSO' }]);
    expect(result.after).toEqual(result.before);
  });

  it('starts a manual task on the day moved work starts, the next working day when today is not one', () => {
    const friday = '2027-01-15';
    expect(firstDayFrom(saudi, friday)).toBe('2027-01-17');
    const result = move([task('a', 2, { mode: 'manual', start: START })], [], friday);
    expect(result.edits[0]).toMatchObject({ how: 'starts', after: { start: '2027-01-17' } });
  });

  it('never moves done work or work still planned after today, and changes nothing it is given', () => {
    const tasks = [task('done', 2, { percentComplete: 100, status: 'done' }), task('later', 2, { constraint: { type: 'SNET', date: '2027-01-20' } })];
    const copy = structuredClone(tasks);
    const result = move(tasks);
    expect(result.edits).toEqual([]);
    expect(result.moved).toEqual([]);
    expect(tasks).toEqual(copy);
  });

  it('reads what a task waits for as My tasks does: unfinished finish-to-start and unstarted start-to-start work', () => {
    const tasks = [task('a', 2, { status: 'in_progress', percentComplete: 10 }), task('b', 2), task('c', 2), task('d', 2)];
    const links = [link('a', 'c', 'FS'), link('a', 'd', 'SS'), link('b', 'd', 'FF')];
    const waits = waitingOn(tasks, links, new Map(tasks.map((t, i) => [t.id, i])));
    expect(Object.fromEntries(waits)).toEqual({ a: [], b: [], c: ['a'], d: [] });
  });
});

describe('the seeded patient portal on 10 March 2027', () => {
  it('gives the dates of the schedule ring and the finish forecast (docs/reports-and-sponsor.md sections 5.4 and 6.4)', async () => {
    const seed = await seedPlanData();
    const result = moveUnfinishedWork(seedMoveInput(seed));
    const after = (key: string) => result.after.tasks.find((t) => t.id === planId(key))!.finish;
    expect(result.plannedBeforeToday).toBe(8);
    expect(after('m2')).toBe('2027-04-04');
    expect(after('m3')).toBe('2027-05-30');
    expect(after('hosting')).toBe('2027-05-30');
    expect(after('m4')).toBe('2027-07-11');
    expect(after('m5')).toBe('2027-08-29');
    expect(after('m6')).toBe('2027-09-26');
    // Before the move the plan still has Go-live on 22 August 2027; moved, it lands 26 days after 31 August.
    expect(result.before.tasks.find((t) => t.id === planId('m6'))!.finish).toBe('2027-08-22');
    // The critical path now runs through the UX design, then the client's review of the design.
    const path = result.after.criticalPath;
    expect(path.indexOf(planId('ux'))).toBeLessThan(path.indexOf(planId('review')));
    expect(path).toContain(planId('ux'));
  });

  it('moves the seed exactly as the engine schedules the edited plan', async () => {
    const seed = await seedPlanData();
    const input = seedMoveInput(seed);
    const result = moveUnfinishedWork(input);
    expect(schedule({ projectStart: input.projectStart, calendar: input.calendar, statusDate: input.today, tasks: result.tasks, links: input.links })).toEqual(result.after);
    // The design document resumes; the design review and the acceptance milestone follow it.
    expect(result.edits.find((e) => e.taskId === planId('sdd'))).toMatchObject({ how: 'resumes' });
    expect(result.moved.find((m) => m.taskId === planId('m2'))).toMatchObject({ startBefore: '2027-02-28', how: 'follows' });
  });
});
