/**
 * The demo project plan: the patient portal's schedule, built from the demo contract's milestones
 * and dates (clause 4 and Annex B). Fictional demo data, written for the product, like the demo
 * contract. It uses every kind of link (finish-to-start, start-to-start, finish-to-finish,
 * start-to-finish), a lead and a lag, deadlines from the contract, a task owned by the hosting
 * subcontractor, and a baseline saved before the integration estimate grew, so the plan shows
 * variance from day one. Two months in, start-up and the workshops are done and the design is
 * part-written, behind its dates. The client owns the tasks the contract puts on the client (the
 * design review and the test data), the contract's milestones are owed to the client, and a few
 * earlier check-ins and comments give the commitments a history (docs/commitments.md section 11).
 */
import { createHash } from 'node:crypto';
import type pg from 'pg';
import { createCalendar, SAUDI_WEEK, schedule, type ConstraintType, type LinkType } from '@almodeer/schedule';

export const PLAN_START = '2027-01-10';

/**
 * The day the story's baseline was saved, and how long before the demo's today, 10 March 2027, that is. Its
 * time is kept that many days back, as the check-ins' are, so the project's clock reads it as that day.
 */
export const BASELINE_SAVED_ON = '2026-12-01';
const BASELINE_DAYS_AGO = 99;

/** The step between sibling positions (the server's POSITION_GAP). */
const POSITION_GAP = 1024;

type Who = 'layla' | 'hana' | 'yousef' | 'dana' | 'tariq' | 'sami' | 'lina' | 'rami' | 'salma';
type Account = 'layla' | 'hana' | 'yousef' | 'salma' | 'rami';

export interface SeedTask {
  key: string;
  parent: string | null;
  name: string;
  duration?: number;
  who?: Who[];
  constraint?: [ConstraintType, string | null];
  deadline?: string;
  /** Where the contract sets the deadline. */
  deadlineSource?: string;
  /** A second date the contract gives for the same deadline, and where, while it is open with the client. */
  altDeadline?: [string, string];
  percent?: number;
  notes?: string;
  /** Owed to the client: the contract's milestones and what the contract says the client receives. */
  owedToClient?: boolean;
}

/** Outline order is the order here; a task's parent appears before it. */
export const TASKS: SeedTask[] = [
  { key: 'startup', parent: null, name: 'Start-up' },
  { key: 'sponsor', parent: 'startup', name: 'Confirm the sponsor and single point of contact', duration: 5, who: ['layla'], percent: 100, notes: 'Clause 5.1: the client names them within five working days of the start.' },
  { key: 'mobilise', parent: 'startup', name: 'Mobilise the team and tools', duration: 5, who: ['hana'], percent: 100 },
  { key: 'kickoff', parent: 'startup', name: 'Project kick-off', duration: 0, who: ['layla'], constraint: ['SNET', '2027-01-17'], percent: 100, notes: 'Annex B, M1.', owedToClient: true },

  { key: 'design', parent: null, name: 'Design' },
  { key: 'workshops', parent: 'design', name: 'Requirements workshops', duration: 10, who: ['dana', 'yousef'], percent: 100 },
  { key: 'sdd', parent: 'design', name: 'Write the solution design document', duration: 15, who: ['yousef'], percent: 60 },
  { key: 'ux', parent: 'design', name: 'UX design and clickable prototype', duration: 15, who: ['dana'], percent: 50 },
  { key: 'review', parent: 'design', name: 'Client review of the design', duration: 10, who: ['salma'], notes: 'Clause 7.1: ten working days to accept or list defects.' },
  { key: 'm2', parent: 'design', name: 'Solution design accepted', duration: 0, who: ['layla'], deadline: '2027-03-07', deadlineSource: 'Annex B, M2', notes: 'Annex B, M2. Triggers the 20% instalment (clause 8.2).', owedToClient: true },

  { key: 'build', parent: null, name: 'Build and integrate' },
  { key: 'envs', parent: 'build', name: 'Set up development and test environments', duration: 10, who: ['tariq'] },
  { key: 'booking', parent: 'build', name: 'Build appointment booking', duration: 30, who: ['tariq'] },
  { key: 'results', parent: 'build', name: 'Build test results and prescription renewals', duration: 30, who: ['tariq'] },
  { key: 'messaging', parent: 'build', name: 'Build secure messaging', duration: 20, who: ['sami'] },
  { key: 'his', parent: 'build', name: 'Integrate with the hospital information system', duration: 40, who: ['sami', 'yousef'] },
  { key: 'm3', parent: 'build', name: 'Integration complete', duration: 0, who: ['yousef'], deadline: '2027-04-30', deadlineSource: 'Annex B, M3', notes: 'Annex B, M3.', owedToClient: true },
  { key: 'hosting', parent: 'build', name: 'Production environment ready', duration: 30, who: ['rami'], deadline: '2027-05-13', deadlineSource: 'Annex B, B.5', notes: 'Annex B (B.5): ready by 15 May 2027, a Saturday, so the last working day before it.' },

  { key: 'testing', parent: null, name: 'Testing' },
  { key: 'system', parent: 'testing', name: 'System testing', duration: 30, who: ['lina'] },
  { key: 'data', parent: 'testing', name: 'Anonymised test data from the client', duration: 5, who: ['salma'], constraint: ['ALAP', null], notes: 'Clause 5.3: at least ten working days before testing starts.' },
  { key: 'm4', parent: 'testing', name: 'Release for user acceptance testing', duration: 0, who: ['yousef'], deadline: '2027-06-15', deadlineSource: 'Clause 4.3', altDeadline: ['2027-06-22', 'Annex B, M4'], notes: 'Clause 4.3 says 15 June; Annex B says 22 June. Open issue with the client.', owedToClient: true },
  { key: 'uat', parent: 'testing', name: 'User acceptance testing', duration: 35, who: ['lina'] },
  { key: 'm5', parent: 'testing', name: 'User acceptance testing complete', duration: 0, who: ['lina'], deadline: '2027-08-03', deadlineSource: 'Annex B, M5', notes: 'Annex B, M5.', owedToClient: true },

  { key: 'golive', parent: null, name: 'Training and go-live' },
  { key: 'materials', parent: 'golive', name: 'Prepare the training materials', duration: 20, who: ['dana'] },
  { key: 'training', parent: 'golive', name: 'Train forty client staff as trainers', duration: 10, who: ['hana'], notes: 'Clause 2.3: before go-live.', owedToClient: true },
  { key: 'handbook', parent: 'golive', name: 'Write the operations handbook', duration: 10, who: ['yousef'] },
  { key: 'cutover', parent: 'golive', name: 'Migrate data and rehearse go-live', duration: 20, who: ['tariq', 'yousef'] },
  { key: 'oldline', parent: 'golive', name: 'Keep the phone booking line running', duration: 10, who: ['hana'], notes: 'Runs until the portal goes live (start-to-finish).' },
  { key: 'm6', parent: 'golive', name: 'Go-live', duration: 0, who: ['layla'], deadline: '2027-08-31', deadlineSource: 'Clause 4.4', notes: 'Clause 4.4: no later than 31 August 2027.', owedToClient: true },

  { key: 'warranty', parent: null, name: 'Warranty and handover' },
  { key: 'hypercare', parent: 'warranty', name: 'Hypercare support', duration: 20, who: ['yousef', 'sami'] },
  { key: 'handover', parent: 'warranty', name: 'Hand over and close the project', duration: 5, who: ['layla'], owedToClient: true },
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

/**
 * Earlier check-ins, as [task, person, confidence, percent reported, note, project date, who made it,
 * days before the seed]. Dana, Tariq and the others have no account, so the managers recorded what
 * they said. Salma has not checked in since 17 February.
 */
const CHECKINS: [string, Who, 'sure' | 'likely' | 'at_risk' | 'will_miss', number | null, string | null, string, Account, number][] = [
  ['review', 'salma', 'sure', null, null, '2027-02-17', 'salma', 21],
  ['envs', 'tariq', 'likely', null, null, '2027-03-01', 'hana', 9],
  ['sdd', 'yousef', 'likely', 60, 'Sections 1 to 4 are drafted.', '2027-03-02', 'yousef', 8],
  ['hosting', 'rami', 'sure', null, null, '2027-03-03', 'rami', 7],
  ['ux', 'dana', 'at_risk', 50, 'The booking flow needs another round with the clinicians.', '2027-03-04', 'layla', 6],
];

/**
 * QPP's progress history (docs/foresight.md section 14.1), written by us as demo data: each task's
 * percent on the days it moved, as [task, project date, percent], ending at the percents the tasks hold
 * on 10 March 2027, so step 3c's pace is unchanged. It gives Requirements workshops its actual start of
 * 24 January 2027 and finish of 4 February 2027, and the agreeing check-ins above their percents.
 */
export const PROGRESS: [string, string, number][] = [
  ['sponsor', '2027-01-11', 40],
  ['sponsor', '2027-01-14', 100],
  ['mobilise', '2027-01-12', 60],
  ['mobilise', '2027-01-17', 100],
  ['kickoff', '2027-01-21', 100],
  ['workshops', '2027-01-24', 10],
  ['workshops', '2027-01-27', 40],
  ['workshops', '2027-02-01', 80],
  ['workshops', '2027-02-04', 100],
  ['ux', '2027-01-31', 10],
  ['ux', '2027-02-09', 20],
  ['ux', '2027-02-17', 35],
  ['ux', '2027-02-25', 45],
  ['ux', '2027-03-04', 50],
  ['sdd', '2027-02-02', 10],
  ['sdd', '2027-02-10', 25],
  ['sdd', '2027-02-18', 40],
  ['sdd', '2027-02-24', 50],
  ['sdd', '2027-03-02', 60],
];

/** The day QPP's progress history begins: the day its plan and baseline were set up. */
export const PROGRESS_KEPT_FROM = '2026-12-01';

/** Comments since the last check-in: the evidence Deputy drafts progress from. [task, author, text, days before the seed] */
const COMMENTS: [string, Account, string, number][] = [
  ['sdd', 'yousef', 'Section 5, the integration design, is half written. It needs the interface specification of the hospital information system.', 2],
  ['sdd', 'yousef', 'Sent sections 1 to 4 to Layla for an early read.', 1],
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
  ids: { org: string; project: string; createdBy: string; people: Record<Who, string>; users: Record<Account, string>; clientParty: string },
): Promise<{ baseline: Record<string, { start: string; finish: string; duration: number }> }> {
  const positions = new Map<string | null, number>();
  let assigned = 0;
  for (const t of TASKS) {
    // Positions leave gaps, as the server does, so a task can be added between two without moving others.
    const position = positions.get(t.parent) ?? 0;
    positions.set(t.parent, position + POSITION_GAP);
    const percent = t.percent ?? 0;
    await client.query(
      `insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, constraint_type, constraint_date, deadline, percent_complete, status, notes, created_by, owed_to_party_id,
                              deadline_source, alt_deadline, alt_deadline_source)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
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
        t.owedToClient ? ids.clientParty : null,
        t.deadlineSource ?? null,
        t.altDeadline?.[0] ?? null,
        t.altDeadline?.[1] ?? null,
      ],
    );
    for (const who of t.who ?? []) {
      // Owners are listed in the order they were assigned. Every row here shares the transaction's
      // now(), so each is set a millisecond after the one before: otherwise the order would fall to
      // the random part of the ids and change each time the demo is seeded.
      await client.query(
        "insert into task_assignment (id, org_id, project_id, task_id, person_id, created_at) values (app.uuidv7(), $1, $2, $3, $4, now() + $5 * interval '1 millisecond')",
        [ids.org, ids.project, planId(t.key), ids.people[who], assigned++],
      );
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
  // Check-ins and comments carry real timestamps a few days back, so anything done after seeding is
  // newer; check-ins also carry the project date they were made on.
  for (const [task, who, level, percent, note, on, by, daysAgo] of CHECKINS) {
    await client.query(
      `insert into commitment_checkin (id, org_id, project_id, task_id, person_id, confidence, percent_complete, note, note_source, checked_on, created_by, created_at)
       values (app.uuidv7(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now() - make_interval(days => $11))`,
      [ids.org, ids.project, planId(task), ids.people[who], level, percent, note, note ? 'owner' : null, on, ids.users[by], daysAgo],
    );
  }
  for (const [task, by, body, daysAgo] of COMMENTS) {
    await client.query(
      'insert into task_comment (id, org_id, project_id, task_id, author_id, body, created_at) values (app.uuidv7(), $1, $2, $3, $4, $5, now() - make_interval(days => $6))',
      [ids.org, ids.project, planId(task), ids.users[by], body, daysAgo],
    );
  }

  // The progress history: the seed writes the tasks at their percents of 10 March 2027, which the
  // database records as made today; the demo's history replaces it, with the actual dates it gives.
  await client.query('delete from task_progress_event where project_id = $1', [ids.project]);
  await client.query('update project set progress_kept_from = $2 where id = $1', [ids.project, PROGRESS_KEPT_FROM]);
  for (const [i, [task, on, percent]] of PROGRESS.entries()) {
    await client.query(
      "insert into task_progress_event (org_id, project_id, task_id, percent, on_day, at, by_user, source) values ($1, $2, $3, $4, $5, $5::date + time '09:00' + $6 * interval '1 millisecond', $7, 'edit')",
      [ids.org, ids.project, planId(task), percent, on, i, ids.users.layla],
    );
  }
  await client.query(
    `update plan_task t set actual_start_on = (select min(e.on_day) from task_progress_event e where e.task_id = t.id and e.percent > 0),
                            actual_finish_on = case when t.percent_complete = 100 then (select min(e.on_day) from task_progress_event e where e.task_id = t.id and e.percent = 100) end
     where t.project_id = $1`,
    [ids.project],
  );

  const saved = Object.fromEntries(baseline.tasks.map((t) => [t.id, { start: t.start, finish: t.finish, duration: t.duration }]));
  await client.query("insert into plan_baseline (id, org_id, project_id, saved_by, saved_at, tasks) values (app.uuidv7(), $1, $2, $3, now() - make_interval(days => $5), $4)", [
    ids.org,
    ids.project,
    ids.createdBy,
    saved,
    BASELINE_DAYS_AGO,
  ]);
  return { baseline: saved };
}
