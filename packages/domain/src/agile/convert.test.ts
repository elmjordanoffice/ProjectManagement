import { createCalendar, SAUDI_WEEK } from '@almodeer/schedule';
import { describe, expect, it } from 'vitest';
import { CONVERSIONS, ConversionRefused, mixedCandidates, planConversion, type ConvertRow, type ConvertSprint } from './convert';

/** Sunday to Thursday, as Jabal Sahr clinics booking works. */
const cal = createCalendar({ workingWeekdays: SAUDI_WEEK });
const TODAY = '2027-03-10';

const row = (r: Partial<ConvertRow> & Pick<ConvertRow, 'id' | 'name'>): ConvertRow => ({
  parentId: null,
  position: 0,
  kind: 'task',
  duration: 1,
  originalDuration: null,
  inSprints: false,
  sprintId: null,
  rank: null,
  status: 'not_started',
  mode: 'auto',
  start: null,
  finish: null,
  ...r,
});

/** Jabal Sahr clinics booking as step 3c's fixture leaves it, with its dates on the Schedule. */
const JABAL: ConvertRow[] = [
  row({ id: 'load', name: 'Load the clinic list', position: 0, duration: 10, status: 'in_progress', start: '2027-03-01', finish: '2027-03-14' }),
  row({ id: 'loaded', name: 'Clinic list loaded', position: 1024, duration: 0, start: '2027-03-14', finish: '2027-03-14' }),
  row({ id: 'booking', name: 'Open booking to patients', position: 2048, duration: 20, start: '2027-03-15', finish: '2027-04-11' }),
  row({ id: 'live', name: 'Booking live', position: 3072, duration: 0, start: '2027-04-11', finish: '2027-04-11' }),
];

const plan = (from: ConvertRow[], to: Parameters<typeof planConversion>[0]['to'], more: Partial<Parameters<typeof planConversion>[0]> = {}) =>
  planConversion({ from: 'step_by_step', to, rows: from, sprints: [], sprintWeeks: 2, calendar: cal, today: TODAY, ...more });

describe('the conversions offered (section 15)', () => {
  it('are each row of the table, with continuous flow from and to Step by step', () => {
    expect(CONVERSIONS).toEqual({ step_by_step: ['mixed', 'sprints', 'flow'], mixed: ['sprints', 'step_by_step'], sprints: ['flow', 'step_by_step'], flow: ['sprints', 'step_by_step'] });
    expect(() => planConversion({ from: 'mixed', to: 'flow', rows: JABAL, sprints: [], sprintWeeks: 2, calendar: cal, today: TODAY })).toThrow(ConversionRefused);
  });
});

describe('Step by step to Mixed', () => {
  it('makes a top-level task with nothing under it a phase that runs in sprints, its sprints laid over its dates on the week’s grid', () => {
    expect(mixedCandidates(JABAL).map((r) => r.id)).toEqual(['load', 'booking']);
    const p = plan(JABAL, 'mixed', { phases: ['booking'] });
    // Open booking runs from Monday 15 March to Sunday 11 April 2027: three sprints of two weeks from Sunday 14 March.
    expect(p.sprintsAdded).toEqual([
      { key: 's1', phaseId: 'booking', startsOn: '2027-03-14', endsOn: '2027-03-25' },
      { key: 's2', phaseId: 'booking', startsOn: '2027-03-28', endsOn: '2027-04-08' },
      { key: 's3', phaseId: 'booking', startsOn: '2027-04-11', endsOn: '2027-04-22' },
    ]);
    expect(p.groups).toEqual([{ phaseId: 'booking', name: 'Open booking to patients', changes: [{ change: 'phase_in_sprints', id: 'booking', name: 'Open booking to patients', sprints: 3 }] }]);
    expect([p.rowsChanged, p.milestonesStay, p.decisions.phases, p.decisions.placement]).toEqual([1, 2, ['booking'], {}]);
    expect(() => plan(JABAL, 'mixed', { phases: [] })).toThrow('noPhase');
    expect(() => plan(JABAL, 'mixed', { phases: ['loaded'] })).toThrow('notAPhase');
  });

  it('makes each row of a phase a backlog item in the sprint its dates fall in, done rows in the first, and moves a milestone it holds out', () => {
    const rows = [
      row({ id: 'build', name: 'Build', position: 0, duration: 1, start: '2027-03-07', finish: '2027-04-08' }),
      row({ id: 'a', name: 'Pages', parentId: 'build', position: 0, duration: 5, status: 'done', start: '2027-03-07', finish: '2027-03-11' }),
      row({ id: 'b', name: 'Payments', parentId: 'build', position: 1, duration: 10, start: '2027-03-28', finish: '2027-04-08' }),
      row({ id: 'm', name: 'Build reviewed', parentId: 'build', position: 2, duration: 0, start: '2027-04-08', finish: '2027-04-08' }),
    ];
    const p = plan(rows, 'mixed', { phases: ['build'] });
    expect(p.sprintsAdded.map((s) => [s.key, s.startsOn, s.endsOn])).toEqual([
      ['s1', '2027-03-07', '2027-03-18'],
      ['s2', '2027-03-21', '2027-04-01'],
      ['s3', '2027-04-04', '2027-04-15'],
    ]);
    expect(p.decisions.placement).toEqual({ a: 's1', b: 's2' });
    expect(p.groups[0]!.changes.map((c) => c.change)).toEqual(['phase_in_sprints', 'item', 'item', 'milestone_out']);
    expect(p.rowsChanged).toBe(4);
  });
});

describe('Step by step to Sprints and to continuous flow', () => {
  const rows = [
    row({ id: 'design', name: 'Design', position: 0, start: '2027-03-07', finish: '2027-03-18' }),
    row({ id: 'd1', name: 'Screens', parentId: 'design', position: 0, duration: 5, start: '2027-03-07', finish: '2027-03-11' }),
    row({ id: 'd2', name: 'Design accepted', parentId: 'design', position: 1, duration: 0, start: '2027-03-11', finish: '2027-03-11' }),
    row({ id: 'go', name: 'Go live', position: 1024, duration: 3, start: '2027-03-21', finish: '2027-03-23' }),
    row({ id: 'live', name: 'Live', position: 2048, duration: 0, start: '2027-03-23', finish: '2027-03-23' }),
  ];

  it('makes each phase an epic holding its rows, a top-level task an item, and a milestone in a phase follow it; in sprints, each item takes its sprint', () => {
    const p = plan(rows, 'sprints');
    expect(p.groups.map((g) => [g.name, g.changes.map((c) => `${c.change}:${c.id}`)])).toEqual([
      [null, ['item:go']],
      ['Design', ['epic:design', 'milestone_out:d2', 'item:d1']],
    ]);
    expect(p.sprintsAdded.map((s) => [s.startsOn, s.endsOn, s.phaseId])).toEqual([
      ['2027-03-07', '2027-03-18', null],
      ['2027-03-21', '2027-04-01', null],
    ]);
    expect(p.decisions.placement).toEqual({ d1: 's1', go: 's2' });
    expect([p.rowsChanged, p.milestonesStay]).toEqual([4, 1]);
  });

  it('lays no sprint in continuous flow: the items go on the board by their status', () => {
    const p = plan(JABAL, 'flow');
    expect(p.groups).toEqual([{ phaseId: null, name: null, changes: [
      { change: 'item', id: 'load', name: 'Load the clinic list', sprint: null },
      { change: 'item', id: 'booking', name: 'Open booking to patients', sprint: null },
    ] }]);
    expect([p.sprintsAdded, p.rowsChanged, p.milestonesStay, p.decisions.placement]).toEqual([[], 2, 2, {}]);
  });
});

describe('back to Step by step, and between Sprints and continuous flow', () => {
  const sprints: ConvertSprint[] = [
    { id: 'x1', number: 1, startsOn: '2027-02-28', endsOn: '2027-03-11', state: 'active', phaseId: null },
    { id: 'x2', number: 2, startsOn: '2027-03-14', endsOn: '2027-03-25', state: 'planned', phaseId: null },
  ];
  const rows = [
    row({ id: 'e', name: 'Booking', kind: 'epic', position: 0 }),
    row({ id: 'i1', name: 'Book a visit', kind: 'story', parentId: 'e', rank: 'a', sprintId: 'x1', status: 'done', originalDuration: null }),
    row({ id: 'i2', name: 'Cancel a visit', kind: 'story', parentId: 'e', rank: 'b', sprintId: 'x1', status: 'in_progress', originalDuration: 4 }),
    row({ id: 'i3', name: 'Remind the patient', kind: 'bug', parentId: 'e', rank: 'c', sprintId: 'x2' }),
    row({ id: 'i4', name: 'Show the clinic map', kind: 'story', parentId: 'e', rank: 'd' }),
    row({ id: 'm', name: 'Booking live', duration: 0, position: 1024 }),
  ];

  it('makes each item a task of its original duration or its sprint’s working days, no earlier than its sprint; the rest wait under Not yet scheduled', () => {
    const p = planConversion({ from: 'sprints', to: 'step_by_step', rows, sprints, sprintWeeks: 2, calendar: cal, today: TODAY, movedOut: [{ id: 'm', parentId: 'e' }] });
    expect(p.sprintsEnded).toEqual([{ id: 'x1', number: 1, becomes: 'closed' }, { id: 'x2', number: 2, becomes: 'cancelled' }]);
    const changes = p.groups.flatMap((g) => g.changes);
    expect(changes).toEqual([
      { change: 'task', id: 'i4', name: 'Show the clinic map', duration: 1, startsNoEarlier: null, unscheduled: true },
      { change: 'phase', id: 'e', name: 'Booking', duration: null },
      { change: 'task', id: 'i1', name: 'Book a visit', duration: 10, startsNoEarlier: '2027-02-28', unscheduled: false },
      { change: 'task', id: 'i2', name: 'Cancel a visit', duration: 4, startsNoEarlier: '2027-02-28', unscheduled: false },
      { change: 'task', id: 'i3', name: 'Remind the patient', duration: 10, startsNoEarlier: '2027-03-14', unscheduled: false },
      { change: 'milestone_back', id: 'm', name: 'Booking live' },
    ]);
    expect([p.unscheduled, p.rowsChanged]).toEqual([true, 7]);
  });

  it('ends the sprints for continuous flow, leaving unfinished items on the board, and starts a first sprint of the items in progress on the way back', () => {
    const p = planConversion({ from: 'sprints', to: 'flow', rows, sprints, sprintWeeks: 2, calendar: cal, today: TODAY });
    expect(p.sprintsEnded.map((s) => s.becomes)).toEqual(['closed', 'cancelled']);
    expect(p.groups.flatMap((g) => g.changes.map((c) => `${c.change}:${c.id}`))).toEqual(['leaves_sprint:i2', 'leaves_sprint:i3']);
    const closed = sprints.map((s) => ({ ...s, state: s.state === 'active' ? ('closed' as const) : ('cancelled' as const) }));
    const back = planConversion({ from: 'flow', to: 'sprints', rows: rows.map((r) => ({ ...r, sprintId: r.id === 'i1' ? 'x1' : null })), sprints: closed, sprintWeeks: 2, calendar: cal, today: TODAY });
    // Sprint 1 ran to Thursday 11 March, so the sprint laid out starts on Sunday 14 March.
    expect(back.sprintsAdded).toEqual([{ key: 's1', phaseId: null, startsOn: '2027-03-14', endsOn: '2027-03-25' }]);
    expect(back.groups.flatMap((g) => g.changes)).toEqual([{ change: 'to_sprint', id: 'i2', name: 'Cancel a visit', sprint: 's1' }]);
    expect(back.rowsChanged).toBe(1);
    // The backlog items not in progress stay in the backlog as they are, and the preview says how many.
    expect(back.stayInBacklog).toBe(rows.filter((r) => r.rank !== null && r.status !== 'in_progress').length);
    // With the sprints before it all ended, the sprint starts today, never in days already past: a sprint ended before it started takes no days.
    const fresh = planConversion({ from: 'flow', to: 'sprints', rows, sprints: sprints.map((s) => ({ ...s, state: 'cancelled' as const })), sprintWeeks: 2, calendar: cal, today: TODAY });
    expect(fresh.sprintsAdded).toEqual([{ key: 's1', phaseId: null, startsOn: TODAY, endsOn: '2027-03-23' }]);
  });
});
