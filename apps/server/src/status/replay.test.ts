/**
 * The replay worked out once for the same inputs (docs/foresight.md section 15.1): the step-by-step
 * chances run the Schedule once for each distinct stretch pace, so the server keeps each answer under a
 * fingerprint of the plan, the progress history to the day and step 3c's forecast for that day, and every
 * read with the same three reuses it. Any change to one of them works it out again.
 */
import { describe, expect, it } from 'vitest';
import { finishChances, finishForecast, type ProgressHistory, type ScheduleEvidence, type ScheduleTaskEvidence } from '@almodeer/domain';
import { createCalendar, SAUDI_WEEK } from '@almodeer/schedule';
import { finishChancesOnce, replayFingerprint } from './replay';

const cal = createCalendar({ workingWeekdays: SAUDI_WEEK });
const task = (id: string, name: string, duration: number, more: Partial<ScheduleTaskEvidence> = {}): ScheduleTaskEvidence => ({
  id,
  parentId: null,
  position: 0,
  name,
  duration,
  mode: 'auto',
  manualStart: null,
  constraintType: 'ASAP',
  constraintDate: null,
  deadline: null,
  deadlineSource: null,
  altDeadline: null,
  altDeadlineSource: null,
  percentComplete: 0,
  status: 'not_started',
  owedToParty: false,
  ...more,
});

/** A 200-day build from Sunday 3 January 2027, then Live, due on 31 December 2027, two or three percent a week. */
function project(weeks: number): { evidence: ScheduleEvidence; history: ProgressHistory } {
  const events = [];
  let percent = 0;
  for (let w = 0; w < weeks; w++) {
    percent += w % 2 === 0 ? 3 : 2;
    events.push({ taskId: 'build', on: cal.addWorkdays('2027-01-03', 5 * w + 4), percent });
  }
  const evidence: ScheduleEvidence = {
    startsOn: '2027-01-03',
    finishesOn: '2027-12-31',
    calendar: { workingWeekdays: SAUDI_WEEK, holidays: [] },
    tasks: [task('build', 'Build', 200, { position: 1, percentComplete: percent, status: 'in_progress' }), task('live', 'Live', 0, { position: 2, deadline: '2027-12-31', deadlineSource: 'Clause 3' })],
    links: [{ id: 'link', predecessorId: 'build', successorId: 'live', type: 'FS', lag: 0, lagUnit: 'd' }],
    baseline: { savedOn: '2027-01-01', tasks: { build: { start: '2027-01-03', finish: cal.addWorkdays('2027-01-03', 199), duration: 200 }, live: { start: '2027-10-14', finish: '2027-10-14', duration: 0 } } },
  };
  return { evidence, history: { keptFrom: '2027-01-01', events } };
}

describe('the replay, worked out once for the same plan, history and day', () => {
  const today = '2027-04-08';
  const { evidence, history } = project(14);
  const forecast = finishForecast(evidence, today);

  it('gives the engine’s own answer, and the same answer again without working it out again', () => {
    const first = finishChancesOnce(evidence, history, forecast);
    expect(first.case).toBe('chances');
    expect(first).toEqual(finishChances(evidence, history, forecast));
    // Read again with equal inputs, as the next status read or the time machine reads them: the kept answer itself.
    const again = finishChancesOnce(structuredClone(evidence), structuredClone(history), structuredClone(forecast));
    expect(again).toBe(first);
  });

  it('works it out again when the plan, the history or the day changes', () => {
    const first = finishChancesOnce(evidence, history, forecast);
    const moved = { ...history, events: [...history.events, { taskId: 'build', on: today, percent: history.events.at(-1)!.percent + 1 }] };
    const longer = { ...evidence, tasks: evidence.tasks.map((t) => (t.id === 'build' ? { ...t, duration: 220 } : t)) };
    const tomorrow = finishForecast(evidence, cal.nextWorkday(today));
    for (const [e, h, f] of [[evidence, moved, forecast], [longer, history, finishForecast(longer, today)], [evidence, history, tomorrow]] as const) {
      expect(replayFingerprint(e, h, f)).not.toBe(replayFingerprint(evidence, history, forecast));
      expect(finishChancesOnce(e, h, f)).not.toBe(first);
    }
  });
});
