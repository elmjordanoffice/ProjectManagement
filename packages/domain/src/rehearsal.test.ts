import { describe, expect, it } from 'vitest';
import { finishForecast, type ScheduleEvidence, type ScheduleTaskEvidence } from './forecast';
import { findSigns, lessonWeeks, orderWays, signTry, SIGN_KEYS, tryChangeFor, tryHref, wayTry, type RehearsalInput, type RehearsalSign } from './rehearsal';

const TODAY = '2027-03-10';

const task = (id: string, extra: Partial<ScheduleTaskEvidence> = {}): ScheduleTaskEvidence => ({
  id,
  parentId: null,
  position: 0,
  name: id,
  duration: 10,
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
  ...extra,
});

/** A small plan: Review (the client's, 10 days) → Build (30 days) → Go-live, due 30 April 2027 (Clause 4.4). */
function schedule(over: { goLive?: string; alt?: string | null } = {}): ScheduleEvidence {
  return {
    startsOn: '2027-03-07',
    finishesOn: over.goLive ?? '2027-04-30',
    calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: [] },
    tasks: [
      task('Review', { position: 1 }),
      task('Build', { position: 2, duration: 30 }),
      task('Write', { position: 3, duration: 5 }),
      task('Go-live', { position: 4, duration: 0, deadline: over.goLive ?? '2027-04-30', deadlineSource: 'Clause 4.4', owedToParty: true, altDeadline: over.alt ?? null, altDeadlineSource: over.alt ? 'Annex B' : null }),
    ],
    links: [
      { id: 'l1', predecessorId: 'Review', successorId: 'Build', type: 'FS', lag: 0, lagUnit: 'd' },
      { id: 'l2', predecessorId: 'Build', successorId: 'Go-live', type: 'FS', lag: 0, lagUnit: 'd' },
      { id: 'l3', predecessorId: 'Write', successorId: 'Go-live', type: 'FS', lag: 0, lagUnit: 'd' },
    ],
    baseline: null,
  };
}

function input(over: Partial<RehearsalInput> = {}, plan: ScheduleEvidence = schedule()): RehearsalInput {
  return {
    today: TODAY,
    schedule: plan,
    forecast: finishForecast(plan, TODAY),
    assignees: [],
    penalties: [],
    assumptions: [],
    dependencies: [],
    holidaysRule: null,
    reviewPeriods: [],
    silenceRule: false,
    lessons: [],
    outsideView: null,
    ...over,
  };
}

const keys = (i: RehearsalInput) => findSigns(i).map((s) => s.key);

describe('the signs of section 7.2', () => {
  it('has twelve, each with fixed things to change', () => {
    expect(SIGN_KEYS).toHaveLength(12);
  });

  it('finds a party’s task on the critical path, and keeps it quiet when the task is ours', () => {
    const client = { taskId: 'Review', personId: 'p1', name: 'Salma Rahman', partyName: 'Qamar Health Cluster', ourSide: false };
    const sign = findSigns(input({ assignees: [client] })).find((s) => s.key === 'party_task_on_critical_path')!;
    expect(sign.facts).toMatchObject({ taskIds: ['Review'], task: 'Review', party: 'Qamar Health Cluster', workingDays: 0 });
    expect(keys(input({ assignees: [{ ...client, ourSide: true }] }))).not.toContain('party_task_on_critical_path');
  });

  it('finds a contract date with no room before it, or after it, and keeps quiet with room to spare', () => {
    const tight = findSigns(input()).find((s) => s.key === 'no_room_before_date')!;
    expect(tight.facts).toMatchObject({ task: 'Go-live', date: '2027-04-30', source: 'Clause 4.4', side: 'after' });
    expect(keys(input({}, schedule({ goLive: '2027-07-30' })))).not.toContain('no_room_before_date');
  });

  it('says nothing of the room before a milestone that no work leads to, which stands on its date whatever the plan does', () => {
    const plan = schedule();
    const accepted = task('Accepted', { position: 5, duration: 0, deadline: '2027-05-20', deadlineSource: 'Clause 5' });
    const tight = (links: ScheduleEvidence['links']) => findSigns(input({}, { ...plan, tasks: [...plan.tasks, accepted], links })).flatMap((s) => (s.key === 'no_room_before_date' ? s.facts.taskIds : []));
    expect(tight(plan.links)).toEqual(['Go-live']);
    expect(tight([...plan.links, { id: 'l4', predecessorId: 'Build', successorId: 'Accepted', type: 'FS', lag: 20, lagUnit: 'd' }])).toEqual(['Go-live', 'Accepted']);
  });

  it('puts a confirmed delay penalty on the key date when it has no room, and nowhere else', () => {
    const penalty = { id: 'f1', label: 'Clause 9.1' };
    expect(findSigns(input({ penalties: [penalty] })).find((s) => s.key === 'penalty_on_tight_date')!.facts).toMatchObject({ task: 'Go-live', penalty: 'Clause 9.1' });
    expect(keys(input({ penalties: [penalty] }, schedule({ goLive: '2027-07-30' })))).not.toContain('penalty_on_tight_date');
    expect(keys(input())).not.toContain('penalty_on_tight_date');
  });

  it('finds an open assumption on a critical task, past its date to verify, and not on a task with slack', () => {
    const a = { id: 'a2', label: 'A2', title: 'Test environments are ready.', confirmBy: '2027-03-01', taskIds: ['Build'] };
    expect(findSigns(input({ assumptions: [a] })).find((s) => s.key === 'assumption_under_critical_task')!.facts).toMatchObject({ entryIds: ['a2'], taskIds: ['Build'], past: true, date: '2027-03-01' });
    expect(keys(input({ assumptions: [{ ...a, taskIds: ['Write'] }] }))).not.toContain('assumption_under_critical_task');
  });

  it('finds a dependency needed within 15 working days with no update, and none once updated or far off', () => {
    const d = { id: 'd1', label: 'D1', title: 'Hosting approval.', neededBy: '2027-03-15', updated: false, taskIds: ['Build'] };
    expect(findSigns(input({ dependencies: [d] })).find((s) => s.key === 'dependency_soon')!.facts).toMatchObject({ date: '2027-03-15', workingDays: 3, past: false });
    expect(keys(input({ dependencies: [{ ...d, updated: true }] }))).not.toContain('dependency_soon');
    expect(keys(input({ dependencies: [{ ...d, neededBy: '2027-06-01' }] }))).not.toContain('dependency_soon');
  });

  it('finds two dates for a milestone, and none when the contract gives one', () => {
    expect(findSigns(input({}, schedule({ alt: '2027-05-06' }))).find((s) => s.key === 'two_dates')!.facts).toMatchObject({ date: '2027-04-30', altDate: '2027-05-06', altSource: 'Annex B' });
    expect(keys(input())).not.toContain('two_dates');
  });

  it('finds public holidays left out of working days with none entered, and keeps quiet once one is', () => {
    const rule = { kind: 'passage' as const, id: 'p1', label: 'Clause 1.3' };
    expect(keys(input({ holidaysRule: rule }))).toContain('holidays_missing');
    const withHoliday = { ...schedule(), calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: ['2027-04-01'] } };
    expect(keys(input({ holidaysRule: rule }, withHoliday))).not.toContain('holidays_missing');
    expect(keys(input())).not.toContain('holidays_missing');
  });

  it('finds a review period with no rule for silence, and none once silence is ruled', () => {
    const period = { id: 'f2', label: 'Clause 7.1', days: 10 };
    expect(findSigns(input({ reviewPeriods: [period] })).find((s) => s.key === 'acceptance_without_silence_rule')!.facts).toMatchObject({ source: 'Clause 7.1', days: 10 });
    expect(keys(input({ reviewPeriods: [period], silenceRule: true }))).not.toContain('acceptance_without_silence_rule');
  });

  it('names one person holding three critical tasks, about cover, and not two', () => {
    const on = (taskId: string) => ({ taskId, personId: 'y', name: 'Yousef Karim', partyName: 'Sarab Systems', ourSide: true });
    const three = input({ assignees: [on('Review'), on('Build'), on('Go-live')] });
    expect(keys(three)).not.toContain('one_person_many_critical');
    const plan = schedule();
    const more = { ...plan, tasks: [...plan.tasks, task('Test', { position: 5, duration: 5 })], links: [...plan.links, { id: 'l4', predecessorId: 'Build', successorId: 'Test', type: 'FS' as const, lag: 0, lagUnit: 'd' as const }, { id: 'l5', predecessorId: 'Test', successorId: 'Go-live', type: 'FS' as const, lag: 0, lagUnit: 'd' as const }] };
    const sign = findSigns(input({ assignees: [on('Review'), on('Build'), on('Test')] }, more)).find((s) => s.key === 'one_person_many_critical')!;
    expect(sign.facts).toMatchObject({ name: 'Yousef Karim', count: 3 });
  });

  it('finds a lesson offered, the outside view when most finished late, and the forecast after the contract date', () => {
    expect(keys(input({ lessons: [{ id: 'l', title: 'Hosting approval took seven weeks.', project: 'QLR' }] }))).toContain('lesson_offered');
    expect(keys(input({ outsideView: { finished: 3, after: 3 } }))).toContain('outside_view');
    expect(keys(input({ outsideView: { finished: 3, after: 1 } }))).not.toContain('outside_view');
    expect(keys(input())).not.toContain('forecast_after_date');
  });

  it('keeps every sign quiet on a plan that holds none of their facts', () => {
    expect(findSigns(input({}, schedule({ goLive: '2027-07-30' })))).toEqual([]);
  });
});

describe('code’s order (E98)', () => {
  const sign = (key: RehearsalSign['key'], facts: RehearsalSign['facts']): RehearsalSign => ({ key, facts, sources: [] });
  const signs = new Map<string, RehearsalSign>([
    ['S1', sign('no_room_before_date', { side: 'after', date: '2027-08-31' })],
    ['S2', sign('party_task_on_critical_path', { finish: '2027-03-20' })],
    ['S3', sign('lesson_offered', {})],
    ['S4', sign('holidays_missing', { keyDate: '2027-09-26' })],
    ['S5', sign('two_dates', { date: '2027-06-15' })],
  ]);

  it('puts a way past a date first, then the critical path, then an earlier project, then the rest by the soonest date, whatever Deputy’s order', () => {
    const ways = [{ signs: ['S4'] }, { signs: ['S3'] }, { signs: ['S5'] }, { signs: ['S2'] }, { signs: ['S1', 'S4'] }];
    expect(orderWays(ways, signs).map((w) => w.signs.join())).toEqual(['S1,S4', 'S2', 'S3', 'S5', 'S4']);
  });
});

describe('What if’s changes', () => {
  it('points each at the sign’s own record, and opens What if’s new scenario with it set', () => {
    const dep: RehearsalSign = { key: 'dependency_soon', facts: { entryIds: ['d1'], taskIds: ['t1'], date: '2027-03-15' }, sources: [] };
    expect(signTry(dep)).toEqual({ kind: 'dependency', entryId: 'd1', taskId: 't1', on: '2027-03-15' });
    expect(tryChangeFor(dep, 'assumption')).toBeNull();
    expect(tryHref('Hosting approval takes weeks', signTry(dep))).toBe('/plan/what-if/new?name=Hosting+approval+takes+weeks&change=dependency&task=t1&entry=d1&on=2027-03-15');
    expect(tryHref('Two dates', null)).toBe('/plan/what-if/new?name=Two+dates');
    expect(tryHref('Hosting approval takes weeks, not days.', null)).toBe('/plan/what-if/new?name=Hosting+approval+takes+weeks%2C+not+days');
    // The way or sign it was tried from, on whose answer the scenario is kept once saved.
    expect(tryHref('Hosting approval takes weeks', signTry(dep), 'w1')).toBe('/plan/what-if/new?name=Hosting+approval+takes+weeks&change=dependency&task=t1&entry=d1&on=2027-03-15&rehearsal=w1');
    expect(tryHref('At the pace so far', { kind: 'base', base: 'pace' }, 's1')).toBe('/plan/what-if/new?name=At+the+pace+so+far&change=base&base=pace&rehearsal=s1');
    // The change the room has drawn, as it drew it.
    expect(tryHref('Acceptance slips.', { kind: 'overlap', linkId: 'l1', fromTaskId: 't2', percent: 50 }, 'w1')).toBe('/plan/what-if/new?name=Acceptance+slips&change=overlap&link=l1&from=t2&share=50&rehearsal=w1');
  });

  it('on a way that also rests on a lesson saying how many weeks the wait took, the dependency arrives that many weeks after it is needed, so Try it moves something', () => {
    const dep: RehearsalSign = { key: 'dependency_soon', facts: { entryIds: ['d1'], taskIds: ['t1'], date: '2027-03-15' }, sources: [] };
    const lesson: RehearsalSign = { key: 'lesson_offered', facts: { title: 'Hosting approval took seven weeks, not ten working days.', project: 'Qamar lab results app' }, sources: [] };
    // Seven weeks after 15 March 2027 is 3 May 2027, the fixture scenario "Hosting approved seven weeks late" (section 14.4).
    expect(wayTry(signTry(dep), [dep, lesson])).toEqual({ kind: 'dependency', entryId: 'd1', taskId: 't1', on: '2027-05-03' });
    expect(tryHref('Hosting approval takes weeks, not days.', wayTry(signTry(dep), [dep, lesson]), 'w1')).toBe(
      '/plan/what-if/new?name=Hosting+approval+takes+weeks%2C+not+days&change=dependency&task=t1&entry=d1&on=2027-05-03&rehearsal=w1',
    );
    // With no lesson, or one that names no weeks, the change is the sign's own.
    expect(wayTry(signTry(dep), [dep])).toEqual(signTry(dep));
    expect(wayTry(signTry(dep), [dep, { ...lesson, facts: { title: 'Approval took ten working days.' } }])).toEqual(signTry(dep));
    // Only a dependency's arrival moves by it.
    expect(wayTry({ kind: 'duration', taskId: 't1' }, [lesson])).toEqual({ kind: 'duration', taskId: 't1' });
  });

  it('reads the weeks a lesson names, in English or Arabic, in digits or words', () => {
    expect(lessonWeeks('Hosting approval took seven weeks, not ten working days.')).toBe(7);
    expect(lessonWeeks('The review took 3 weeks.')).toBe(3);
    expect(lessonWeeks('Took one week longer.')).toBe(1);
    expect(lessonWeeks('استغرقت الموافقة على الاستضافة سبعة أسابيع لا عشرة أيام عمل.')).toBe(7);
    expect(lessonWeeks('استغرقت المراجعة أسبوعين.')).toBe(2);
    expect(lessonWeeks('Approval took ten working days.')).toBeNull();
  });
});
