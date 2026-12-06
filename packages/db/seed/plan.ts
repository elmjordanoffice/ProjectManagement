/**
 * The demo project plan: the patient portal's schedule, built from the demo contract's milestones
 * and dates (clause 4 and Annex B). Fictional demo data, written for the product, like the demo
 * contract. It uses every kind of link (finish-to-start, start-to-start, finish-to-finish,
 * start-to-finish), a lead and a lag, deadlines from the contract, a task owned by the hosting
 * subcontractor, and a baseline saved before the integration estimate grew, so the plan shows
 * variance from day one. Two months in, start-up and the workshops are done and the design is
 * part-written, behind its dates.
 */
import { createHash } from 'node:crypto';
import type pg from 'pg';
import { createCalendar, SAUDI_WEEK, schedule, type ConstraintType, type LinkType } from '@almodeer/schedule';

export const PLAN_START = '2027-01-10';

/** The step between sibling positions (the server's POSITION_GAP). */
const POSITION_GAP = 1024;

type Who = 'layla' | 'hana' | 'yousef' | 'dana' | 'tariq' | 'sami' | 'lina' | 'rami';

interface SeedTask {
  key: string;
  parent: string | null;
  name: string;
  duration?: number;
  who?: Who[];
  constraint?: [ConstraintType, string | null];
  deadline?: string;
  percent?: number;
  notes?: string;
}

/** Outline order is the order here; a task's parent appears before it. */
const TASKS: SeedTask[] = [
  { key: 'startup', parent: null, name: 'Start-up' },
  { key: 'sponsor', parent: 'startup', name: 'Confirm the sponsor and single point of contact', duration: 5, who: ['layla'], percent: 100, notes: 'Clause 3.1: the client names them within five working days of the start.' },
  { key: 'mobilise', parent: 'startup', name: 'Mobilise the team and tools', duration: 5, who: ['hana'], percent: 100 },
  { key: 'kickoff', parent: 'startup', name: 'Project kick-off', duration: 0, who: ['layla'], constraint: ['SNET', '2027-01-17'], percent: 100, notes: 'Annex B, M1.' },

  { key: 'design', parent: null, name: 'Design' },
  { key: 'workshops', parent: 'design', name: 'Requirements workshops', duration: 10, who: ['dana', 'yousef'], percent: 100 },
  { key: 'sdd', parent: 'design', name: 'Write the solution design document', duration: 15, who: ['yousef'], percent: 60 },
  { key: 'ux', parent: 'design', name: 'UX design and clickable prototype', duration: 15, who: ['dana'], percent: 50 },
  { key: 'review', parent: 'design', name: 'Client review of the design', duration: 10, who: ['layla'], notes: 'Clause 5.2: ten working days to accept or list defects.' },
  { key: 'm2', parent: 'design', name: 'Solution design accepted', duration: 0, who: ['layla'], deadline: '2027-03-07', notes: 'Annex B, M2. Triggers the 20% instalment (clause 8.2).' },

  { key: 'build', parent: null, name: 'Build and integrate' },
  { key: 'envs', parent: 'build', name: 'Set up development and test environments', duration: 10, who: ['tariq'] },
  { key: 'booking', parent: 'build', name: 'Build appointment booking', duration: 30, who: ['tariq'] },
  { key: 'results', parent: 'build', name: 'Build test results and prescription renewals', duration: 30, who: ['tariq'] },
  { key: 'messaging', parent: 'build', name: 'Build secure messaging', duration: 20, who: ['sami'] },
  { key: 'his', parent: 'build', name: 'Integrate with the hospital information system', duration: 40, who: ['sami', 'yousef'] },
  { key: 'm3', parent: 'build', name: 'Integration complete', duration: 0, who: ['yousef'], deadline: '2027-04-30', notes: 'Annex B, M3.' },
  { key: 'hosting', parent: 'build', name: 'Production environment ready', duration: 30, who: ['rami'], deadline: '2027-05-13', notes: 'Annex B: ready by 15 May 2027, a Saturday, so the last working day before it.' },

  { key: 'testing', parent: null, name: 'Testing' },
  { key: 'system', parent: 'testing', name: 'System testing', duration: 30, who: ['lina'] },
  { key: 'data', parent: 'testing', name: 'Anonymised test data from the client', duration: 5, who: ['layla'], constraint: ['ALAP', null], notes: 'Clause 3.3: at least ten working days before testing starts.' },
  { key: 'm4', parent: 'testing', name: 'Release for user acceptance testing', duration: 0, who: ['yousef'], deadline: '2027-06-15', notes: 'Clause 4.3 says 15 June; Annex B says 22 June. Open issue with the client.' },
  { key: 'uat', parent: 'testing', name: 'User acceptance testing', duration: 35, who: ['lina'] },
  { key: 'm5', parent: 'testing', name: 'User acceptance testing complete', duration: 0, who: ['lina'], deadline: '2027-08-03', notes: 'Annex B, M5.' },

  { key: 'golive', parent: null, name: 'Training and go-live' },
  { key: 'materials', parent: 'golive', name: 'Prepare the training materials', duration: 20, who: ['dana'] },
  { key: 'training', parent: 'golive', name: 'Train forty client staff as trainers', duration: 10, who: ['hana'], notes: 'Clause 2.3: before go-live.' },
  { key: 'handbook', parent: 'golive', name: 'Write the operations handbook', duration: 10, who: ['yousef'] },
  { key: 'cutover', parent: 'golive', name: 'Migrate data and rehearse go-live', duration: 20, who: ['tariq', 'yousef'] },
  { key: 'oldline', parent: 'golive', name: 'Keep the phone booking line running', duration: 10, who: ['hana'], notes: 'Runs until the portal goes live (start-to-finish).' },
  { key: 'm6', parent: 'golive', name: 'Go-live', duration: 0, who: ['layla'], deadline: '2027-08-31', notes: 'Clause 4.1: no later than 31 August 2027.' },

  { key: 'warranty', parent: null, name: 'Warranty and handover' },
  { key: 'hypercare', parent: 'warranty', name: 'Hypercare support', duration: 20, who: ['yousef', 'sami'] },
  { key: 'handover', parent: 'warranty', name: 'Hand over and close the project', duration: 5, who: ['layla'] },
];

/** [predecessor, successor, type, lag in working days] */
const LINKS: [string, string, LinkType, number][] = [
  ['sponsor', 'kickoff', 'FS', 0],
  ['mobilise', 'kickoff', 'FS', 0],
  ['kickoff', 'workshops', 'FS', 0],
  ['workshops', 'sdd', 'SS', 5],
  ['workshops', 'ux', 'SS', 3],
  ['sdd', 'review', 'FS', 0],
  ['ux', 'review', 'FS', 0],
  ['review', 'm2', 'FS', 0],
  ['sdd', 'envs', 'FS', -5],
  ['m2', 'booking', 'FS', 0],
  ['booking', 'results', 'SS', 10],
  ['envs', 'messaging', 'FS', 0],
  ['m2', 'his', 'FS', 0],
  ['his', 'm3', 'FS', 0],
  ['his', 'hosting', 'SS', 10],
  ['results', 'system', 'FS', 0],
  ['messaging', 'system', 'FS', 0],
  ['his', 'system', 'FF', 5],
  ['system', 'm4', 'FS', 0],
  ['m4', 'uat', 'FS', 0],
  ['data', 'uat', 'FS', 10],
  ['uat', 'm5', 'FS', 0],
  ['uat', 'materials', 'SS', 0],
  ['materials', 'training', 'FS', 0],
  ['uat', 'handbook', 'FF', 0],
  ['m6', 'oldline', 'SF', 0],
  ['m5', 'cutover', 'FS', 0],
  ['cutover', 'm6', 'FS', 0],
  ['training', 'm6', 'FS', 0],
  ['hosting', 'm6', 'FS', 0],
  ['m6', 'hypercare', 'FS', 0],
  ['hypercare', 'handover', 'FS', 0],
];

/** When the baseline was saved, integration was estimated at 35 days; it has since grown to 40. */
const BASELINE_DURATIONS: Record<string, number> = { his: 35 };

/** Deterministic ids, so reseeding keeps links in the app stable. */
export function planId(key: string): string {
  const h = createHash('sha256').update(`almodeer-demo-plan:${key}`).digest('hex');
  const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
  return `01a2309e-${h.slice(0, 4)}-7${h.slice(5, 8)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export async function seedPlan(
  client: pg.Client,
  ids: { org: string; project: string; createdBy: string; people: Record<Who, string> },
): Promise<void> {
  const positions = new Map<string | null, number>();
  for (const t of TASKS) {
    // Positions leave gaps, as the server does, so a task can be added between two without moving others.
    const position = positions.get(t.parent) ?? 0;
    positions.set(t.parent, position + POSITION_GAP);
    const percent = t.percent ?? 0;
    await client.query(
      `insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, constraint_type, constraint_date, deadline, percent_complete, status, notes, created_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        planId(t.key),
        ids.org,
        ids.project,
        t.parent ? planId(t.parent) : null,
        position,
        t.name,
        t.duration ?? 1,
        t.constraint?.[0] ?? 'ASAP',
        t.constraint?.[1] ?? null,
        t.deadline ?? null,
        percent,
        percent === 100 ? 'done' : percent > 0 ? 'in_progress' : 'not_started',
        t.notes ?? null,
        ids.createdBy,
      ],
    );
    for (const who of t.who ?? []) {
      await client.query('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [
        ids.org,
        ids.project,
        planId(t.key),
        ids.people[who],
      ]);
    }
  }
  for (const [pred, succ, type, lag] of LINKS) {
    await client.query(
      'insert into task_link (id, org_id, project_id, predecessor_id, successor_id, type, lag, lag_unit) values (app.uuidv7(), $1, $2, $3, $4, $5, $6, $7)',
      [ids.org, ids.project, planId(pred), planId(succ), type, lag, 'd'],
    );
  }

  // The baseline: the plan as it stood before the integration estimate grew.
  const calendar = createCalendar({ workingWeekdays: SAUDI_WEEK });
  const parents = new Set(TASKS.map((t) => t.parent).filter((p): p is string => p !== null));
  const order = new Map<string | null, number>();
  const baseline = schedule({
    projectStart: PLAN_START,
    calendar,
    tasks: TASKS.map((t) => {
      const o = order.get(t.parent) ?? 0;
      order.set(t.parent, o + 1);
      return {
        id: planId(t.key),
        parentId: t.parent ? planId(t.parent) : null,
        order: o,
        duration: parents.has(t.key) ? 0 : (BASELINE_DURATIONS[t.key] ?? t.duration ?? 1),
        mode: 'auto' as const,
        constraint: { type: t.constraint?.[0] ?? 'ASAP', date: t.constraint?.[1] ?? null },
        deadline: t.deadline ?? null,
        percentComplete: 0,
      };
    }),
    links: LINKS.map(([pred, succ, type, lag], i) => ({ id: `l${i}`, predecessorId: planId(pred), successorId: planId(succ), type, lag: { value: lag, unit: 'd' as const } })),
  });
  const saved = Object.fromEntries(baseline.tasks.map((t) => [t.id, { start: t.start, finish: t.finish, duration: t.duration }]));
  await client.query("insert into plan_baseline (id, org_id, project_id, saved_by, saved_at, tasks) values (app.uuidv7(), $1, $2, $3, '2026-12-01T09:00:00Z', $4)", [
    ids.org,
    ids.project,
    ids.createdBy,
    saved,
  ]);
}
