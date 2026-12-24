import { describe, expect, it } from 'vitest';
import { changeDates, finishOf, workOutPlanAsIs, workOutScenario, type FinishForecast, type WhatIfPlan } from '@almodeer/domain';
import schedule from '../../../e2e/sheet/answers/schedule.json';
import whatIf from '../../../e2e/sheet/answers/whatif.json';
import type { PlanSnapshot, PlanTask } from '../plan/data';
import { landsIn } from '../whatIf/landings';
import { contractLine, landsFrom } from './line';

const plan = schedule['plan.get'] as unknown as PlanSnapshot;
const forecast = schedule['status.read'].forecast as unknown as FinishForecast & { agile: unknown };
const finish = finishOf(forecast);
const scenarios = whatIf as unknown as WhatIfPlan;

const named = (name: string) => plan.tasks.find((task) => task.name === name)!;
const having = (change: Partial<PlanTask>, ...names: string[]): PlanSnapshot => ({ ...plan, tasks: plan.tasks.map((task) => (names.includes(task.name) ? { ...task, ...change } : task)) });
const lineOf = (of: PlanSnapshot = plan) => contractLine(of, landsFrom(of, finish, forecast));
const names = (list: readonly { name: string }[]) => list.map(({ name }) => name);

describe("the contract's line", () => {
  it('holds every date up to go-live, go-live last, each with the two days it lands on', () => {
    const { line, others } = lineOf();
    expect(names(line!.milestones)).toEqual(['Project kick-off', 'Solution design accepted', 'Integration complete', 'Production environment ready', 'Release for user acceptance testing', 'User acceptance testing complete', 'Go-live']);
    expect(line!.milestones[4]!.due).toEqual({ on: '2027-06-15', or: '2027-06-22' });
    expect(line!.lands[named('Go-live').id]).toEqual({ plan: '2027-09-26', pace: '2027-12-08' });
    expect(line!.lands[named('User acceptance testing complete').id]).toEqual({ plan: '2027-08-29', pace: '2027-11-01' });
    expect(others).toEqual([]);
  });

  it('gives a date of its own lane only to what go-live waits for with room to spare', () => {
    expect(names(lineOf().line!.milestones.filter(({ apart }) => apart))).toEqual(['Production environment ready']);
    expect(lineOf(having({ totalSlack: 6 }, 'Production environment ready')).line!.milestones.some(({ apart }) => apart)).toBe(false);
  });

  it('says of the plan as it is what the changes tried say of it', () => {
    const asIs = changeDates(scenarios, [], workOutScenario(scenarios, [], 'plan', workOutPlanAsIs(scenarios), { chances: false }));
    const read = landsIn(asIs);
    const worked = landsFrom(plan, finish, forecast);
    expect(Object.keys(read).length).toBe(6);
    for (const [id, lands] of Object.entries(read)) expect(worked[id], id).toEqual(lands);
  });

  it('puts what was met on its day, and leaves off what was done without one', () => {
    const met = lineOf(having({ status: 'done', doneOn: '2027-03-04' }, 'Solution design accepted')).line!;
    expect(met.milestones[1]).toMatchObject({ name: 'Solution design accepted', metOn: '2027-03-04' });
    expect(met.lands[named('Solution design accepted').id]).toBeUndefined();
    const unsaid = lineOf(having({ status: 'done', doneOn: null }, 'Solution design accepted'));
    expect(names(unsaid.line!.milestones)).not.toContain('Solution design accepted');
    expect(unsaid.others).toEqual([expect.objectContaining({ name: 'Solution design accepted', done: true, metOn: null })]);
  });

  it('keeps what the contract asks for after go-live off the line', () => {
    const { line, others } = lineOf(having({ deadlines: [{ date: '2027-10-31', source: 'Clause 9' }], contractDate: true }, 'User acceptance testing complete'));
    expect(names(line!.milestones)).not.toContain('User acceptance testing complete');
    expect(names(others)).toEqual(['User acceptance testing complete']);
  });

  it('draws nothing without a go-live, or once it is live on a day nobody recorded', () => {
    const none = lineOf({ ...plan, keyDate: null });
    expect(none.line).toBeNull();
    expect(names(none.others)).toContain('Go-live');
    expect(lineOf(having({ status: 'done', doneOn: null }, 'Go-live')).line).toBeNull();
  });

  it('stands on the day it went live, with nothing beside the line', () => {
    const { line } = lineOf(having({ status: 'done', doneOn: '2027-03-02' }, 'Go-live'));
    expect(line!.milestones.at(-1)).toMatchObject({ name: 'Go-live', metOn: '2027-03-02' });
    expect(line!.milestones.some(({ apart }) => apart)).toBe(false);
  });

  it('gives a date no day at the pace so far while there is no pace', () => {
    const early = landsFrom(plan, { ...finish, atPace: null }, { pace: null, agile: null });
    expect(early[named('Integration complete').id]).toEqual({ plan: '2027-05-30', pace: null });
    expect(landsFrom(having({ expected: '2027-03-01' }, 'Integration complete'), finish, forecast)[named('Integration complete').id]).toEqual({ plan: null, pace: null });
  });
});
