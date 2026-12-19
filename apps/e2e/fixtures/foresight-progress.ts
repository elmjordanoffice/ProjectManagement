/**
 * QPP's progress after 10 March 2027 (docs/foresight.md section 14.2): hand-written demo data, labelled
 * as such, never seeded. Each line is a task's new percent on a working day, as Layla records it in the
 * task panel. Played through the routes with the day pinned, it gives the progress history the server
 * tests need: eight four-week stretches by Thursday 25 March 2027, and later dates on to 2 June 2027.
 * The design finishes in late March, the client's review of it takes until 22 April, and the build starts
 * after that, slower than the plan.
 */
import { planId } from '../../../packages/db/seed/plan';
import { DEMO } from '../../../packages/db/seed/demo';
import type { Call } from './second-project';

/** Hand-written fixture data: [project day, task key in the seed, new percent]. */
export const FORESIGHT_PROGRESS: readonly [string, string, number][] = [
  ['2027-03-11', 'ux', 55],
  ['2027-03-14', 'sdd', 65],
  ['2027-03-15', 'ux', 60],
  ['2027-03-16', 'sdd', 70],
  ['2027-03-17', 'ux', 70],
  ['2027-03-18', 'sdd', 80],
  ['2027-03-21', 'ux', 80],
  ['2027-03-22', 'sdd', 90],
  ['2027-03-23', 'ux', 90],
  ['2027-03-24', 'ux', 100],
  ['2027-03-25', 'sdd', 100],
  ['2027-03-28', 'envs', 20],
  ['2027-03-29', 'review', 10],
  ['2027-03-31', 'envs', 40],
  ['2027-04-01', 'review', 20],
  ['2027-04-05', 'envs', 60],
  ['2027-04-07', 'review', 40],
  ['2027-04-08', 'envs', 80],
  ['2027-04-12', 'envs', 100],
  ['2027-04-13', 'review', 60],
  ['2027-04-15', 'messaging', 10],
  ['2027-04-19', 'review', 80],
  ['2027-04-21', 'messaging', 20],
  ['2027-04-22', 'review', 100],
  ['2027-04-22', 'm2', 100],
  ['2027-04-26', 'booking', 5],
  ['2027-04-26', 'his', 5],
  ['2027-04-28', 'messaging', 30],
  ['2027-05-03', 'booking', 15],
  ['2027-05-04', 'his', 10],
  ['2027-05-06', 'messaging', 40],
  ['2027-05-10', 'booking', 25],
  ['2027-05-11', 'his', 15],
  ['2027-05-13', 'messaging', 50],
  ['2027-05-17', 'booking', 35],
  ['2027-05-18', 'his', 20],
  ['2027-05-19', 'results', 5],
  ['2027-05-20', 'messaging', 60],
  ['2027-05-24', 'booking', 45],
  ['2027-05-25', 'his', 25],
  ['2027-05-26', 'results', 10],
  ['2027-05-27', 'messaging', 70],
  ['2027-05-31', 'booking', 55],
  ['2027-06-01', 'his', 30],
  ['2027-06-02', 'results', 20],
];

/**
 * Plays the fixture's progress through `plan.setProgressMany` as Layla, from the day after `after` up to
 * and including `until`, pinning each day with `pin` before its changes.
 */
export async function playProgress(call: Call, pin: (day: string) => void | Promise<void>, after: string, until: string): Promise<void> {
  const projectId = DEMO.project;
  const days = [...new Set(FORESIGHT_PROGRESS.filter(([d]) => d > after && d <= until).map(([d]) => d))];
  for (const day of days) {
    await pin(day);
    const plan = await call<{ tasks: { id: string; version: number }[] }>('plan.get', { projectId }, 'query');
    const version = new Map(plan.tasks.map((t) => [t.id, t.version]));
    const tasks = FORESIGHT_PROGRESS.filter(([d]) => d === day).map(([, key, percent]) => ({
      taskId: planId(key),
      version: version.get(planId(key))!,
      percent,
      status: percent === 100 ? 'done' : 'in_progress',
    }));
    await call('plan.setProgressMany', { projectId, tasks }, 'mutation');
  }
  await pin(until);
}
