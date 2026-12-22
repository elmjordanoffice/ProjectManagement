/**
 * The figures of docs/delivery-and-agile.md section 22.4, worked out again with the code that ships,
 * on the hand-written Wadi Ghaim fixture (test/wadiGhaim.ts). A figure that no longer holds fails here.
 */
import { describe, expect, it } from 'vitest';
import { projectStatus, foreseeStatus, snapshotChanged, STATUS_RULE_V2, type StatusResult, type StoredStatus } from '../status';
import { burndown } from './burndown';
import { standupAsked, standupSummary, type StandupAnswer } from './ceremonies';
import { likelySchedule, type AgileFinishForecast } from './likelySchedule';
import { releaseAxis, releaseForecasts } from './releaseForecast';
import { velocity } from './velocity';
import { ITEMS, ownersIn, RELEASES, SPRINT_DATES, wadiGhaim, wgCalendar, WG_TODAY } from '../test/wadiGhaim';

const demo = wadiGhaim('demo');
const slow = wadiGhaim('slow');

const forecastsOn = (wg: typeof demo, day: string) => {
  const e = wg.evidenceOn(day).agile!;
  return releaseForecasts({ today: day, releases: RELEASES, items: e.items.filter((i) => i.kind !== 'epic'), sprints: wg.sprintsOn(day), estimates: 'points', sprintWeeks: 2, calendar: wgCalendar });
};

/** Reads the status on each working day, recording a snapshot whenever it changes, as the server does. */
function readDaily(wg: typeof demo, from: string, to: string): { day: string; result: StatusResult }[] {
  const out: { day: string; result: StatusResult }[] = [];
  let previous: StoredStatus | null = null;
  for (let day = from; day <= to; day = wgCalendar.nextWorkday(day)) {
    const result = projectStatus({ day, evidence: wg.evidenceOn(day), previous });
    if (snapshotChanged(previous, result.stored)) previous = result.stored;
    out.push({ day, result });
  }
  return out;
}

describe('the sprints’ dates on the project’s calendar', () => {
  it('run two weeks each, Sunday to the second Thursday, from Sunday 17 January 2027', () => {
    expect(SPRINT_DATES.slice(0, 7)).toEqual([
      { startsOn: '2027-01-17', endsOn: '2027-01-28' },
      { startsOn: '2027-01-31', endsOn: '2027-02-11' },
      { startsOn: '2027-02-14', endsOn: '2027-02-25' },
      { startsOn: '2027-02-28', endsOn: '2027-03-11' },
      { startsOn: '2027-03-14', endsOn: '2027-03-25' },
      { startsOn: '2027-03-28', endsOn: '2027-04-08' },
      { startsOn: '2027-04-11', endsOn: '2027-04-22' },
    ]);
    expect(SPRINT_DATES[9]).toEqual({ startsOn: '2027-05-23', endsOn: '2027-06-03' });
  });
});

describe('Sprint 4’s burndown on 10 March 2027', () => {
  const sprint4 = demo.sprints[3]!;
  const b = burndown({ ...sprint4, state: 'active' }, demo.rows, WG_TODAY, 'points', wgCalendar);

  it('reads 19, 19, 14, 16, 13, 13, 9 and 9 at the end of each working day, and 9 now', () => {
    expect(b.left.map((d) => d.left)).toEqual([19, 19, 14, 16, 13, 13, 9, 9]);
    expect(b.left.map((d) => d.day)).toEqual(['2027-02-28', '2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-07', '2027-03-08', '2027-03-09']);
    expect(b).toMatchObject({ case: 'running', unit: 'points', start: 19, now: 9, daysToGo: 2, addedTotal: 2, added: [{ day: '2027-03-03', amount: 2 }] });
  });

  it('has the straight line leave 3.8 by now', () => {
    expect(b.ideal).toBe(3.8);
  });
});

describe('done per sprint', () => {
  it('reads 13, 18 and 17 points: 16 on average, with 16, 18 and 20 planned', () => {
    const v = velocity(demo.sprintsOn(WG_TODAY), 'points');
    expect(v).toMatchObject({ case: 'measured', unit: 'points', closed: 3, lastThree: [13, 18, 17], average: 16 });
    expect(v.sprints.map((s) => [s.number, s.planned, s.done])).toEqual([
      [1, 16, 13],
      [2, 18, 18],
      [3, 20, 17],
    ]);
  });
});

describe('the releases on 10 March 2027', () => {
  const [r1, r2] = forecastsOn(demo, WG_TODAY);

  it('Release 1: 60 of 96 points, 36 left, 3 sprints after Sprint 4, likely 22 April 2027', () => {
    expect(r1).toMatchObject({ case: 'forecast', unit: 'points', scope: 96, done: 60, left: 36, leftWithBefore: 36, perSprint: 16, sprintsNeeded: 3, likely: '2027-04-22', plannedOn: '2027-04-08' });
  });

  it('Release 2: 96 left with Release 1’s, 6 sprints, likely 3 June 2027, its planned date', () => {
    expect(r2).toMatchObject({ case: 'forecast', scope: 60, done: 0, leftWithBefore: 96, sprintsNeeded: 6, likely: '2027-06-03', plannedOn: '2027-06-03' });
  });

  it('lay their charts’ axes on the sprints’ last days, to Sprint 10 on 3 June 2027, numbered on past the sprints planned', () => {
    const sprints = demo.sprintsOn(WG_TODAY);
    const axis = releaseAxis(sprints, r2!, 2, WG_TODAY, wgCalendar);
    expect(axis.map((s) => s.endsOn)).toEqual(SPRINT_DATES.slice(0, 10).map((d) => d.endsOn));
    expect(axis.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(releaseAxis(sprints, r1!, 2, WG_TODAY, wgCalendar).at(-1)!.endsOn >= '2027-04-22').toBe(true);
    expect(releaseAxis(sprints, { case: 'too_early', sprintsNeeded: null }, 2, WG_TODAY, wgCalendar)).toEqual(sprints.filter((s) => s.state !== 'cancelled').map((s) => ({ number: s.number, endsOn: s.endsOn })));
  });

  it('hold 96 and 60 points, with one task in no release', () => {
    expect(ITEMS.filter((i) => i.release === 'r1').reduce((a, i) => a + i.points!, 0)).toBe(96);
    expect(ITEMS.filter((i) => i.release === 'r2').reduce((a, i) => a + i.points!, 0)).toBe(60);
    expect(ITEMS.filter((i) => i.release === null).map((i) => i.name)).toEqual(['Set up the build pipeline']);
  });
});

describe('the likely Schedule and the status on 10 March 2027', () => {
  const likely = likelySchedule(demo.evidenceOn(WG_TODAY).schedule, demo.evidenceOn(WG_TODAY).agile!, WG_TODAY);
  const at = (id: string) => likely.likely!.tasks.find((t) => t.id === id)!;

  it('runs Build to 3 June, training 6 to 17 June, the rollout 20 June to 15 July, Rollout complete on 15 July 2027', () => {
    expect([at('build').start, at('build').finish]).toEqual(['2027-01-17', '2027-06-03']);
    expect([at('train').start, at('train').finish]).toEqual(['2027-06-06', '2027-06-17']);
    expect([at('roll').start, at('roll').finish]).toEqual(['2027-06-20', '2027-07-15']);
    expect(at('m3').finish).toBe('2027-07-15');
    expect(likely.forecast).toMatchObject({ case: 'range', likely: '2027-07-15', earliest: '2027-07-15', against: { side: 'before', days: 14, workingDays: 10 }, pace: { value: 1 } });
  });

  it('reads On track at rule version 2, the same for every reader, with no reason', () => {
    const status = projectStatus({ day: WG_TODAY, evidence: demo.evidenceOn(WG_TODAY), previous: null });
    expect(status).toMatchObject({ status: 'on_track', ruleVersion: STATUS_RULE_V2.version, reasons: [], building: [] });
    expect((status.forecast as AgileFinishForecast).agile.releases.map((r) => r.likely)).toEqual(['2027-04-22', '2027-06-03']);
  });
});

describe('the slow fixture', () => {
  it('finished 6, 9 and 9 points, 8 on average, with 128 points left on 10 March, 16 sprints to 21 October 2027', () => {
    expect(velocity(slow.sprintsOn(WG_TODAY), 'points')).toMatchObject({ lastThree: [6, 9, 9], average: 8 });
    const r2 = forecastsOn(slow, WG_TODAY)[1]!;
    expect(r2).toMatchObject({ leftWithBefore: 128, sprintsNeeded: 16, likely: '2027-10-21' });
  });

  it('had 132 points left on 25 February, 17 sprints from Sprint 4, to the same 21 October 2027', () => {
    const r2 = forecastsOn(slow, '2027-02-25')[1]!;
    expect(r2).toMatchObject({ leftWithBefore: 132, sprintsNeeded: 17, likely: '2027-10-21' });
  });

  it('runs Build to 21 October, training 24 October to 4 November, the rollout 7 November to 2 December 2027', () => {
    const e = slow.evidenceOn(WG_TODAY);
    const likely = likelySchedule(e.schedule, e.agile!, WG_TODAY);
    const at = (id: string) => likely.likely!.tasks.find((t) => t.id === id)!;
    expect([at('build').start, at('build').finish]).toEqual(['2027-01-17', '2027-10-21']);
    expect([at('train').start, at('train').finish]).toEqual(['2027-10-24', '2027-11-04']);
    expect([at('roll').start, at('roll').finish]).toEqual(['2027-11-07', '2027-12-02']);
    expect(likely.forecast).toMatchObject({ likely: '2027-12-02', earliest: '2027-07-15', against: { side: 'after' } });
  });

  it('first records its reason on 25 February, reads On track on 10 March with the reason not counting yet, and Off track from 11 March', () => {
    const days = readDaily(slow, '2027-01-17', '2027-03-15');
    const on = (day: string) => days.find((d) => d.day === day)!.result;
    for (const d of days.filter((x) => x.day < '2027-02-25')) expect([d.day, d.result.status, d.result.building]).toEqual([d.day, 'on_track', []]);
    expect(on('2027-02-25').building).toEqual([expect.objectContaining({ key: 'likely_after_contract', firstOn: '2027-02-25', countsFrom: '2027-03-11', likely: '2027-12-02' })]);
    expect(on('2027-03-10')).toMatchObject({ status: 'on_track', building: [expect.objectContaining({ key: 'likely_after_contract', countsFrom: '2027-03-11' })] });
    expect(on('2027-03-11')).toMatchObject({ status: 'off_track', since: '2027-03-11' });
    expect(on('2027-03-15')).toMatchObject({ status: 'off_track', since: '2027-03-11' });
  });

  it('warns on 10 March of Off track from Thursday 11 March 2027', () => {
    const days = readDaily(slow, '2027-01-17', '2027-03-09');
    const ahead = foreseeStatus({ day: WG_TODAY, evidence: slow.evidenceOn(WG_TODAY), previous: days.at(-1)!.result.stored });
    expect(ahead.today.status).toBe('on_track');
    expect(ahead.worse).toMatchObject({ on: '2027-03-11', status: 'off_track', reasons: [expect.objectContaining({ key: 'likely_after_contract', contract: '2027-07-29' })] });
  });

  it('keeps the demo On track on every working day from 17 January to 15 March', () => {
    for (const d of readDaily(demo, '2027-01-17', '2027-03-15')) expect([d.day, d.result.status, d.result.building.length]).toEqual([d.day, 'on_track', 0]);
  });
});

describe('the stand-up on 10 March 2027', () => {
  const asked = standupAsked(ownersIn('sprint4', demo.rows, WG_TODAY));
  const answer = (personId: string, stuck: StandupAnswer['stuck'] = []): StandupAnswer => ({ personId, stuck, today: null, recordedBy: null, at: `${WG_TODAY}T07:00:00Z` });
  const three = [answer('lina'), answer('tariq'), answer('sami', [{ itemId: 's4e', line: 'Waiting for the branch hours from Wadi Ghaim.' }])];

  it('asks the four people with items in Sprint 4', () => {
    expect(asked).toBe(4);
  });

  it('reads 3 of 4, then 4 of 4, with 1 item stuck, and holds no name of who has not answered', () => {
    const summary = standupSummary(asked, three, true);
    expect(summary).toEqual({ case: 'some_in', asked: 4, answered: 3, toCome: 1, stuck: 1 });
    expect(JSON.stringify(summary)).not.toMatch(/dana/i);
    expect(standupSummary(asked, [...three, answer('dana')], true)).toEqual({ case: 'all_in', asked: 4, answered: 4, toCome: 0, stuck: 1 });
  });
});
