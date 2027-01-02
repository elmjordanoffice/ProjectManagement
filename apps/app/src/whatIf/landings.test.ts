import { describe, expect, it } from 'vitest';
import { changeDates, workOutPlanAsIs, workOutScenario, type WhatIfChange, type WhatIfPlan } from '@almodeer/domain';
import { whatIfPageWords } from '@almodeer/i18n';
import answers from '../../../e2e/sheet/answers/whatif.json';
import { ideasOf } from './ideas';
import { changeOf, endIn, landsIn, movesBeside } from './landings';

const scenarios = answers as unknown as WhatIfPlan;

describe('a change beside it', () => {
  const asIs = workOutPlanAsIs(scenarios);
  const datesOf = (changes: WhatIfChange[]) => changeDates(scenarios, changes, workOutScenario(scenarios, changes, 'plan', asIs, { chances: false }));
  const task = (name: string) => scenarios.schedule.tasks.find((t) => t.name === name)!;
  const still = datesOf([]);

  it('says what else moves when go-live stays, the furthest first', () => {
    const production = task('Production environment ready');
    const longer = datesOf([{ kind: 'duration', taskId: production.id, days: production.duration + 5 }]);
    expect(longer.key.dates).toEqual(longer.key.asIs);
    expect(movesBeside(still, longer)).toEqual({ is: 'lands', days: 7, name: 'Production environment ready' });
    expect(changeOf({ id: 'a', words: 'Longer', dates: longer }, still, (beside) => ({ by: `${beside.is === 'lands' ? beside.days : 0}`, what: beside.is === 'lands' ? beside.name : '' }))).toMatchObject({ id: 'a', words: 'Longer', moves: { by: '7', what: 'Production environment ready' } });
  });

  it('counts what no longer lands late when no date of the contract moves', () => {
    const later = datesOf([{ kind: 'defer', taskId: task('Build secure messaging').id }]);
    const beside = movesBeside(still, later);
    expect(beside).toEqual({ is: 'late', fewer: still.late.plan - later.late.plan });
  });

  it('says nothing beside a change that moves nothing', () => expect(movesBeside(still, still)).toBeNull());

  it('reads the end date with the rest, against the day the contract gives it', () => {
    expect(endIn(still)).toEqual({ id: still.key.taskId, name: 'Go-live', due: { on: '2027-08-31', or: null } });
    expect(landsIn(still)[still.key.taskId!]).toEqual({ plan: '2027-09-26', pace: '2027-12-08' });
    const off = { on: '2027-09-03', by: '2027-08-31', holiday: false };
    expect(endIn(still, { [still.key.taskId!]: off })?.due).toEqual({ on: '2027-08-31', or: null, off });
    const none = { ...still, milestones: [], key: { ...still.key, taskId: null, contract: null } };
    expect(endIn(none)).toBeNull();
    expect(landsIn(none)).toEqual({ end: { plan: '2027-09-26', pace: '2027-12-08' } });
  });
});

describe('what to try first', () => {
  const plain = (text: string) => text.replace(/[\u2060\u2066-\u2069]/g, '').replace(/\u00a0/g, ' ');

  it("asks a few questions of this project's own plan, each with the dates it gives", () => {
    const { asIs: base, ideas } = ideasOf('en', whatIfPageWords('en', scenarios.today), scenarios);
    expect(base.key.dates).toEqual({ earliest: '2027-09-26', likely: '2027-12-08' });
    expect(ideas).toHaveLength(4);
    const overlap = ideas.find(({ kind }) => kind === 'overlap')!;
    expect(plain(overlap.words)).toBe('What if Build appointment booking starts before UX design and clickable prototype is done?');
    expect(overlap.dates.key.dates.earliest < overlap.dates.key.asIs.earliest).toBe(true);
    for (const { words, change, dates } of ideas) {
      expect(words, change.kind).toMatch(/^What if .*\?$/);
      expect(dates.key.asIs, change.kind).toEqual(base.key.dates);
    }
  });

  it('makes the work longer that go-live waits for, so that the change says something', () => {
    const { ideas } = ideasOf('en', whatIfPageWords('en', scenarios.today), scenarios);
    const { key } = ideas.find(({ kind }) => kind === 'duration')!.dates;
    expect(key.dates.earliest > key.asIs.earliest).toBe(true);
  });

  it('asks only what the plan has a record for', () => {
    const { ideas } = ideasOf('ar', whatIfPageWords('ar', scenarios.today), { ...scenarios, dependencies: [], assumptions: [] });
    expect(ideas.map(({ kind }) => kind)).toEqual(['overlap', 'duration', 'defer', 'daysOff']);
  });

  it('asks of no work after go-live while no work leads there', () => {
    const { schedule } = scenarios;
    const { key } = ideasOf('en', whatIfPageWords('en', scenarios.today), scenarios).asIs;
    const apart = { ...schedule, links: schedule.links.filter((l) => l.successorId !== key.taskId) };
    const { ideas } = ideasOf('en', whatIfPageWords('en', scenarios.today), { ...scenarios, dependencies: [], assumptions: [], schedule: apart });
    expect(ideas.map(({ kind }) => kind)).toEqual(['overlap', 'duration', 'daysOff']);
  });

  it('asks of no change that would leave go-live with no work before it, and says that of one that somebody keeps', () => {
    const { schedule } = scenarios;
    const { key } = ideasOf('en', whatIfPageWords('en', scenarios.today), scenarios).asIs;
    const last = schedule.tasks.find((t) => t.name === 'Build appointment booking')!;
    const one = { ...schedule, tasks: schedule.tasks.filter((t) => t.id === key.taskId || t.id === last.id).map((t) => ({ ...t, parentId: null })), links: [{ ...schedule.links[0]!, predecessorId: last.id, successorId: key.taskId!, type: 'FS' as const, lag: 0 }] };
    const plan = { ...scenarios, dependencies: [], assumptions: [], duties: [], schedule: one };
    const { asIs, ideas } = ideasOf('en', whatIfPageWords('en', scenarios.today), plan);
    expect(asIs.key.unlinked).toBeUndefined();
    expect(ideas.map(({ kind }) => kind)).toEqual(['overlap', 'duration', 'daysOff']);
    const change: WhatIfChange[] = [{ kind: 'defer', taskId: last.id }];
    const kept = changeDates(plan, change, workOutScenario(plan, change, 'plan', workOutPlanAsIs(plan), { chances: false }));
    expect(landsIn(kept)[key.taskId!]).toEqual({ plan: null, pace: null, unlinked: true });
  });
});
