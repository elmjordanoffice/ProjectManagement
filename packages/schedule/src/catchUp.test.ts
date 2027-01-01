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

function link(predecessorId: string, successorId: string, type: LinkType = 'FS', lag = 0): LinkInput {
  return { id: `${predecessorId}>${successorId}`, predecessorId, successorId, type, lag: { value: lag, unit: 'd' } };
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

describe('work under way that its links put later (E180)', () => {
  const done = (percentComplete: number): Partial<MoveTaskInput> => ({ percentComplete, status: percentComplete === 100 ? 'done' : 'in_progress' });
  const MONDAY = '2027-04-12';
  const at = (result: ReturnType<typeof move>, id: string) => {
    const t = result.after.tasks.find((x) => x.id === id)!;
    return { start: t.start, finish: t.finish, duration: t.duration };
  };

  it('a 15-day task begun in January, whose start a late milestone puts on 13 April, has its 5 days left to do and not 58', () => {
    // Planned from 27 January, 69% done, with 53 working days gone by 12 April. The milestone it starts with is late and moves to today.
    const result = move(
      [task('gate', 0, { mode: 'manual', start: '2027-01-26', status: 'in_progress' }), task('build', 15, done(69)), task('live', 1)],
      [link('gate', 'build', 'SS'), link('build', 'live')],
      MONDAY,
    );
    expect(result.before.tasks.find((t) => t.id === 'build')).toMatchObject({ start: '2027-01-27', finish: '2027-02-16' });
    // It ran to 1 July: the 53 days gone were counted again from 13 April.
    expect(at(result, 'build')).toEqual({ start: '2027-04-13', finish: '2027-04-19', duration: 5 });
    expect(at(result, 'live').finish).toBe('2027-04-20');
    expect(result.edits.find((e) => e.taskId === 'build')).toMatchObject({ how: 'resumes', before: { duration: 15 }, after: { duration: 5, constraint: { type: 'ASAP', date: null } } });
  });

  it('what is left of work begun before what it waits for was done starts after that, with the length that was left', () => {
    // The second task is half done; the first takes three days from today, 13 January.
    const result = move([task('a', 3), task('b', 4, done(50)), task('c', 2)], [link('a', 'b'), link('b', 'c')]);
    expect(at(result, 'a').finish).toBe('2027-01-17');
    expect(at(result, 'b')).toEqual({ start: '2027-01-18', finish: '2027-01-19', duration: 2 });
    expect(at(result, 'c').start).toBe('2027-01-20');
  });

  it('keeps the days it stood still where a lead puts it between its planned start and today', () => {
    // It may start three working days before the first ends, on Thursday 14 January, so on Monday 11 January. Two days are left from today.
    const result = move([task('a', 2), task('b', 4, done(50))], [link('a', 'b', 'FS', -4)]);
    expect(at(result, 'a').finish).toBe('2027-01-14');
    expect(at(result, 'b')).toEqual({ start: '2027-01-11', finish: '2027-01-14', duration: 4 });
  });

  it('is never longer than its own days and the days it stood still, where it has to finish with something much later', () => {
    // Planned from 7 January, four working days before today, with three of its days done: it stood still for one. One day is left.
    const result = move([task('a', 8), task('b', 4, done(90))], [link('a', 'b', 'FF')]);
    expect(at(result, 'a')).toMatchObject({ start: TODAY, finish: '2027-01-24' });
    expect(at(result, 'b')).toEqual({ start: '2027-01-18', finish: '2027-01-24', duration: 5 });
  });

  it('holds its planned start where a longer task that finishes with another would start before it', () => {
    // The second is planned from 6 to 7 January to finish with the first; what is left of both runs from today.
    const tasks = [task('a', 5, done(100)), task('b', 2, done(50))];
    const result = move(tasks, [link('a', 'b', 'FF')]);
    expect(result.before.tasks.find((t) => t.id === 'b')!.start).toBe('2027-01-06');
    expect(at(result, 'b')).toEqual({ start: '2027-01-06', finish: TODAY, duration: 6 });
    expect(result.edits).toMatchObject([{ taskId: 'b', how: 'resumes', after: { constraint: { type: 'SNET', date: '2027-01-06' } } }]);
  });

  it('done work stays where the plan has it when what it was linked to moves, and makes nothing critical for it', () => {
    const result = move([task('a', 3), task('b', 15, done(100)), task('c', 10)], [link('a', 'b'), link('b', 'c')], MONDAY);
    expect(at(result, 'b')).toEqual({ start: '2027-01-06', finish: '2027-01-26', duration: 15 });
    // The work after it waits for nothing, so it can start today: it waited for the 15 days to be done again.
    expect(at(result, 'c').start).toBe(MONDAY);
    expect(result.moved.map((m) => m.taskId)).toEqual(['a', 'c']);
    expect(result.edits.find((e) => e.taskId === 'b')).toMatchObject({ how: 'stays', before: { constraint: { type: 'ASAP' } }, after: { duration: 15, constraint: { type: 'MSO', date: '2027-01-06' } } });
    // Nor does it hold the first back: that has until the last of the three ends.
    expect(result.after.tasks.find((t) => t.id === 'a')).toMatchObject({ critical: false, totalSlack: 7 });
  });

  describe('a milestone that is done while work before it is open (E192)', () => {
    // The design, 3 days from 3 January, isn't said to be done; its acceptance is, and the build waits for it.
    const plan = (accepted: Partial<MoveTaskInput> = {}) => [
      task('design', 3),
      task('accepted', 0, { percentComplete: 100, status: 'done', ...accepted }),
      task('build', 4),
    ];
    const links = [link('design', 'accepted'), link('accepted', 'build')];
    const on = (r: ReturnType<typeof move>, id: string) => r.after.tasks.find((t) => t.id === id)!;

    it('stays where the plan has it, where nobody recorded the day, and what follows it doesn’t wait for the work before it', () => {
      const r = move(plan(), links);
      expect(on(r, 'design')).toMatchObject({ start: TODAY, finish: '2027-01-17' });
      expect(on(r, 'accepted').finish).toBe('2027-01-05');
      expect(on(r, 'build')).toMatchObject({ start: TODAY, finish: '2027-01-18' });
      expect(r.plannedBeforeToday).toBe(2);
      // It is no unfinished work, so it is none of what moves; it is held in its place in the plan.
      expect(r.moved.map((m) => m.taskId)).toEqual(['design', 'build']);
      expect(r.edits.find((e) => e.taskId === 'accepted')).toMatchObject({ how: 'stays', after: { constraint: { type: 'MSO', date: '2027-01-05' } } });
    });

    it('stands on the day it was done, and what follows it counts from there', () => {
      const late = [links[0]!, link('accepted', 'build', 'FS', 5)];
      const r = move(plan({ doneOn: '2027-01-12' }), late);
      expect(on(r, 'accepted').finish).toBe('2027-01-12');
      // Five working days after the 12th, and not after the 5th.
      expect(on(r, 'build').start).toBe('2027-01-20');
      // Said to be done on a day off, it stands on the last working day before that.
      expect(on(move(plan({ doneOn: '2027-01-08' }), links), 'accepted').finish).toBe('2027-01-07');
    });

    it('is left alone where it stands on its day already, and where it is fixed', () => {
      const done = plan({ doneOn: '2027-01-05' });
      done[0] = task('design', 3, { percentComplete: 100, status: 'done' });
      expect(move(done, links).edits.map((e) => e.taskId)).toEqual(['build']);
      const fixed = move(plan({ constraint: { type: 'MSO', date: '2027-01-06' }, doneOn: '2027-01-12' }), links);
      expect(on(fixed, 'accepted').finish).toBe('2027-01-06');
    });

    it('moved once, it has nothing left to move', () => {
      const r = move(plan({ doneOn: '2027-01-12' }), links);
      const again = move(r.tasks, links);
      expect(again).toMatchObject({ edits: [], moved: [], plannedBeforeToday: 0 });
    });
  });

  it('leaves work under way that must finish on a day that has passed as it is, and lists it', () => {
    const tasks = [task('a', 3, { ...done(50), constraint: { type: 'MFO', date: '2027-01-07' } }), task('b', 3, { ...done(50), constraint: { type: 'FNLT', date: '2027-01-07' } })];
    const result = move(tasks);
    expect(result.edits).toEqual([]);
    expect(result.kept).toEqual([
      { taskId: 'a', constraint: 'MFO' },
      { taskId: 'b', constraint: 'FNLT' },
    ]);
    expect(result.after).toEqual(result.before);
  });

  it('a milestone said to be under way moves to today as a milestone', () => {
    const result = move([task('gate', 0, done(1)), task('a', 2)], [link('gate', 'a')]);
    expect(result.edits).toMatchObject([{ taskId: 'gate', how: 'starts', after: { duration: 0, constraint: { type: 'SNET', date: TODAY } } }]);
    expect(at(result, 'gate')).toEqual({ start: TODAY, finish: TODAY, duration: 0 });
  });

  it('moved once, it has nothing left to move, and undone it holds what it held', () => {
    const tasks = [task('a', 3), task('b', 4, done(50)), task('c', 15, done(100)), task('d', 2)];
    const links = [link('a', 'b'), link('b', 'c'), link('c', 'd'), link('a', 'd', 'FF')];
    const result = move(tasks, links);
    const again = move(result.tasks, links);
    expect(again.edits).toEqual([]);
    expect(again.after).toEqual(result.after);
    const undone = result.tasks.map((t) => {
      const edit = result.edits.find((e) => e.taskId === t.id);
      return edit ? { ...t, ...edit.before, start: edit.before.start ?? undefined } : t;
    });
    expect(move(undone, links).before).toEqual(result.before);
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
