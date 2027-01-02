import { describe, expect, it } from 'vitest';
import { comingUpMoments, MOMENT_REMIND_DAYS, sprintCards, sprintMoments, type MomentsInput } from './sprintMoments';
import { SPRINT_DATES, wgCalendar } from './test/wadiGhaim';

/** Wadi Ghaim refill app's sprints on a day: Sprints 1 to 3 closed with their records kept, Sprint 4 active, the rest planned. */
function input(today: string, over: Partial<MomentsInput> = {}): MomentsInput {
  return {
    today,
    calendar: wgCalendar,
    sprints: SPRINT_DATES.map((d, i) => ({ id: `sprint${i + 1}`, number: i + 1, ...d, state: i < 3 ? 'closed' : i === 3 ? 'active' : 'planned', reviewRecorded: i < 3, retrospectiveRecorded: i < 3, planned: false })),
    backlog: [{ estimateTenths: 50 }, { estimateTenths: 80 }, { estimateTenths: null }, { estimateTenths: 50 }],
    averageTenths: 160,
    activeLeft: { left: 9, unit: 'points' },
    standup: { asked: 4, answered: 3 },
    releases: [
      { id: 'r1', number: 1, name: 'Release 1', plannedOn: '2027-04-08', left: 36, unit: 'points', deliveredOn: null },
      { id: 'r2', number: 2, name: 'Release 2', plannedOn: '2027-06-03', left: 96, unit: 'points', deliveredOn: null },
    ],
    ...over,
  };
}

describe('the Scrum moments', () => {
  it('give Sprint 4’s stand-up, review, retrospective and close, Sprint 5’s planning, and each release, with stable keys', () => {
    const moments = sprintMoments(input('2027-03-10'));
    expect(moments.map((m) => [m.key, m.on, m.remindFrom, m.state])).toEqual([
      ['sprint:sprint4:standup:2027-03-10', '2027-03-10', '2027-03-10', 'window'],
      ['sprint:sprint4:review', '2027-03-11', '2027-03-11', 'upcoming'],
      ['sprint:sprint4:retrospective', '2027-03-11', '2027-03-11', 'upcoming'],
      ['sprint:sprint4:close', '2027-03-11', '2027-03-11', 'upcoming'],
      ['sprint:sprint5:planning', '2027-03-14', '2027-03-10', 'window'],
      ['release:r1', '2027-04-08', '2027-04-01', 'upcoming'],
      ['release:r2', '2027-06-03', '2027-05-27', 'upcoming'],
    ]);
    expect(MOMENT_REMIND_DAYS).toEqual({ planning: 2, standup: 0, review: 0, retrospective: 0, close: 0, release: 5 });
  });

  it('check planning’s readiness against the average and warn of the first items with no estimate', () => {
    const planning = sprintMoments(input('2027-03-10')).find((m) => m.kind === 'planning')!;
    expect(planning).toMatchObject({ ready: { ready: false, unestimated: 1 }, warning: { key: 'planning_unestimated', number: 5, on: '2027-03-14', unestimated: 1, options: ['estimate', 'plan_without'] }, prepared: 'planning_page', closedBy: 'sprint_started' });
    const ready = sprintMoments(input('2027-03-10', { backlog: [{ estimateTenths: 80 }, { estimateTenths: 80 }] })).find((m) => m.kind === 'planning')!;
    expect(ready).toMatchObject({ ready: { ready: true, unestimated: 0 }, warning: null });
  });

  it('warn of the points left before the review and of a release’s points not done, and leave a sprint past its last day to its card', () => {
    expect(sprintMoments(input('2027-03-10')).find((m) => m.kind === 'review')!.warning).toEqual({ key: 'review_left', number: 4, on: '2027-03-11', left: 9, unit: 'points', options: ['move_now', 'at_close'] });
    expect(sprintMoments(input('2027-03-14')).find((m) => m.kind === 'close')).toMatchObject({ state: 'passed', number: 4, on: '2027-03-11', warning: null });
    expect(sprintMoments(input('2027-04-04')).find((m) => m.key === 'release:r1')).toMatchObject({ state: 'window', warning: { key: 'release_left', release: 'Release 1', left: 36 } });
  });

  it('close the stand-up when every answer is in, and keep the last closed sprint’s records until they are kept', () => {
    expect(sprintMoments(input('2027-03-10', { standup: { asked: 4, answered: 4 } })).find((m) => m.kind === 'standup')).toMatchObject({ closed: true, state: 'closed' });
    const closed = input('2027-03-15', { sprints: input('2027-03-15').sprints.map((s) => (s.number === 4 ? { ...s, state: 'closed' as const, reviewRecorded: true, retrospectiveRecorded: false } : s.number === 5 ? { ...s, state: 'active' as const } : s)) });
    expect(sprintMoments(closed).filter((m) => m.sprintId === 'sprint4').map((m) => [m.kind, m.state])).toEqual([['retrospective', 'passed']]);
  });

  it('ask no more for a plan once the next sprint has its goal and its work, and on its first day ask for it to be started', () => {
    const planned = (today: string, over: Partial<MomentsInput['sprints'][number]> = {}) =>
      sprintCards(
        sprintMoments(input(today, { sprints: input(today).sprints.map((s) => (s.number === 4 && today > '2027-03-11' ? { ...s, state: 'closed' as const, reviewRecorded: true, retrospectiveRecorded: true } : s.number === 5 ? { ...s, planned: true, ...over } : s)) })),
        { runsSprints: true, teamLead: false, productOwner: false, hasItemInSprint: false, answeredToday: true },
        { asked: 4, answered: 4, stuck: 0, waitingForAcceptance: 0 },
      ).filter((c) => c.kind === 'plan_sprint' || c.kind === 'start_sprint');
    expect(planned('2027-03-10')).toEqual([]);
    expect(planned('2027-03-12')).toEqual([]);
    expect(planned('2027-03-14')).toEqual([{ kind: 'start_sprint', number: 5, on: '2027-03-14' }]);
    expect(planned('2027-03-16')).toEqual([{ kind: 'start_sprint', number: 5, on: '2027-03-14' }]);
    expect(planned('2027-03-14', { planned: false })).toEqual([{ kind: 'plan_sprint', number: 5, on: '2027-03-14', unestimated: 1 }]);
    // Its start comes up as before.
    expect(comingUpMoments(sprintMoments(input('2027-03-10', { sprints: input('2027-03-10').sprints.map((s) => ({ ...s, planned: s.number === 5 })) }))).map((m) => m.key)).toContain('sprint:sprint5:planning');
  });

  it('become Today’s cards by who reads them, and the moments of "Coming up"', () => {
    const moments = sprintMoments(input('2027-03-10'));
    const counts = { asked: 4, answered: 3, stuck: 1, waitingForAcceptance: 4 };
    expect(sprintCards(moments, { runsSprints: true, teamLead: true, productOwner: false, hasItemInSprint: false, answeredToday: false }, counts)).toEqual([
      { kind: 'standup_summary', asked: 4, answered: 3, stuck: 1 },
      { kind: 'plan_sprint', number: 5, on: '2027-03-14', unestimated: 1 },
    ]);
    // The review and the retrospective can be recorded from the sprint's last day, and nobody is asked for them before.
    expect(sprintCards(sprintMoments(input('2027-03-11')), { runsSprints: true, teamLead: false, productOwner: false, hasItemInSprint: false, answeredToday: true }, counts)).toContainEqual({ kind: 'review_and_retrospective', number: 4, on: '2027-03-11', undone: { amount: 9, unit: 'points' } });
    // With nothing to warn of, the card says the day alone.
    const ready = sprintMoments(input('2027-03-10', { backlog: [{ estimateTenths: 80 }, { estimateTenths: 80 }], activeLeft: { left: 0, unit: 'points' } }));
    expect(sprintCards(ready, { runsSprints: true, teamLead: false, productOwner: false, hasItemInSprint: false, answeredToday: true }, counts)).toEqual([
      { kind: 'plan_sprint', number: 5, on: '2027-03-14' },
    ]);
    expect(sprintCards(moments, { runsSprints: false, teamLead: false, productOwner: false, hasItemInSprint: true, answeredToday: false }, counts)).toEqual([{ kind: 'standup' }]);
    expect(sprintCards(moments, { runsSprints: false, teamLead: false, productOwner: true, hasItemInSprint: false, answeredToday: false }, counts)).toEqual([{ kind: 'items_to_accept', count: 4 }]);
    expect(sprintCards(sprintMoments(input('2027-03-11')), { runsSprints: true, teamLead: false, productOwner: false, hasItemInSprint: false, answeredToday: true }, counts).map((c) => c.kind)).toContain('close_sprint');
    expect(comingUpMoments(moments).map((m) => m.key)).toEqual(['sprint:sprint4:review', 'sprint:sprint5:planning', 'release:r1', 'release:r2']);
    // What has passed comes up no more.
    expect(comingUpMoments(sprintMoments(input('2027-03-12'))).map((m) => m.key)).toEqual(['sprint:sprint5:planning', 'release:r1', 'release:r2']);
  });
});
