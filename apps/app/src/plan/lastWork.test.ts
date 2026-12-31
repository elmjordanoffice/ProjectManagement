import { describe, expect, it } from 'vitest';
import schedule from '../../../e2e/sheet/answers/schedule.json';
import type { PlanSnapshot, PlanTask } from './data';
import { lastWork } from './lastWork';

const demo = schedule['plan.get'] as unknown as PlanSnapshot;
const goLive = demo.keyDate!.taskId;
/** The same plan with nothing linked to go-live. */
const plan: PlanSnapshot = { ...demo, keyDate: { ...demo.keyDate!, unlinked: { workEnds: '2027-09-26', work: true } }, links: demo.links.filter(({ successorId }) => successorId !== goLive) };
const ends = (task: PlanTask) => task.expected ?? task.finish;
const named = (name: string) => plan.tasks.find((task) => task.name === name)!;
const [latest, handover] = [named('Migrate data and rehearse go-live'), named('Hand over and close the project')];

describe('the work that go-live most likely waits for', () => {
  it('is the open work that ends last, and never what waits for go-live itself', () => {
    expect(ends(handover) > ends(latest)).toBe(true);
    expect(lastWork(plan)).toEqual({ id: latest.id, name: latest.name });
    // With nothing after go-live, the last work is the last there is.
    const apart = { ...plan, links: plan.links.filter(({ predecessorId }) => predecessorId !== goLive) };
    expect(lastWork(apart)?.id).toBe(handover.id);
  });

  it('is none once work leads to go-live', () => {
    expect(lastWork(demo)).toBeNull();
    expect(lastWork({ ...plan, keyDate: null })).toBeNull();
  });

  it('is never work that is done, or that a sprint dates', () => {
    const but = (change: Partial<PlanTask>) => lastWork({ ...plan, tasks: plan.tasks.map((task) => (task.id === latest.id ? { ...task, ...change } : task)) });
    expect(but({ status: 'done' })?.id).not.toBe(latest.id);
    expect(but({ sprintDated: true })?.id).not.toBe(latest.id);
  });

  it('is none where there are milestones alone', () => {
    expect(lastWork({ ...plan, tasks: plan.tasks.filter((task) => task.milestone) })).toBeNull();
  });
});
