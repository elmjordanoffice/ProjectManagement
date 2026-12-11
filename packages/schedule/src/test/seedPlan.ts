/**
 * The seeded Qamar patient portal's plan, read from the seed's own TypeScript (packages/db/seed)
 * without a database: `seedPlan` is run against a client that only records the rows it would
 * insert. So the dates the tests pin are computed from exactly what the seed writes, and a change
 * to the seed shows up here as a changed date.
 *
 * The project's own row is written by `seedDemo`, which needs a database; its finish date, calendar
 * and time zone are the values that function and the schema's defaults give: the contract's finish
 * of 31 August 2027, Sunday to Thursday with no holidays, in Riyadh. Today is pinned to Wednesday
 * 10 March 2027, as for the demo.
 */
import { PLAN_START, planId, seedPlan } from '../../../db/seed/plan';
import { createCalendar, SAUDI_WEEK, type Calendar } from '../calendar';
import type { MoveInput, MoveTaskInput, TaskStatus } from '../catchUp';
import type { ConstraintType, LinkType } from '../types';

export const SEED_TODAY = '2027-03-10';
export const SEED_FINISHES_ON = '2027-08-31';
export const SEED_TIME_ZONE = 'Asia/Riyadh';
export { planId };

/** The ids the recording client gives the seed for the rows it refers to. */
export const SEED_IDS = {
  org: 'org',
  project: 'project',
  createdBy: 'user-layla',
  clientParty: 'party-client',
  people: { layla: 'person-layla', hana: 'person-hana', yousef: 'person-yousef', dana: 'person-dana', tariq: 'person-tariq', sami: 'person-sami', lina: 'person-lina', rami: 'person-rami', salma: 'person-salma' },
  users: { layla: 'user-layla', hana: 'user-hana', yousef: 'user-yousef', salma: 'user-salma', rami: 'user-rami' },
} as const;

export interface SeedTaskRow {
  id: string;
  parentId: string | null;
  position: number;
  name: string;
  duration: number;
  constraint: { type: ConstraintType; date: string | null };
  deadline: string | null;
  deadlineSource: string | null;
  altDeadline: string | null;
  altDeadlineSource: string | null;
  percentComplete: number;
  status: TaskStatus;
  owedToPartyId: string | null;
}

export type SeedConfidence = 'sure' | 'likely' | 'at_risk' | 'will_miss';

export interface SeedPlan {
  today: string;
  startsOn: string;
  finishesOn: string;
  timeZone: string;
  calendar: Calendar;
  tasks: SeedTaskRow[];
  links: { id: string; predecessorId: string; successorId: string; type: LinkType; lag: number }[];
  assignments: { taskId: string; personId: string }[];
  checkins: { taskId: string; personId: string; confidence: SeedConfidence; percent: number | null; checkedOn: string }[];
  baseline: { savedAt: string; tasks: Record<string, { start: string; finish: string; duration: number }> };
}

/** A recording client: every query is kept with its parameters, and nothing is run. */
export function recordingClient(): { client: Parameters<typeof seedPlan>[0]; rows: { text: string; params: unknown[] }[] } {
  const rows: { text: string; params: unknown[] }[] = [];
  const client = { query: async (text: string, params: unknown[] = []) => void rows.push({ text, params }) } as unknown as Parameters<typeof seedPlan>[0];
  return { client, rows };
}

/** The parameters of every insert into a table, in the order the seed made them. */
export function insertsInto(rows: readonly { text: string; params: unknown[] }[], table: string): unknown[][] {
  return rows.filter((r) => new RegExp(`^\\s*insert into ${table} `).test(r.text)).map((r) => r.params);
}

const text = (v: unknown) => (v === null || v === undefined ? null : String(v));

/** Reads the seed's plan by recording the rows it inserts. */
export async function seedPlanData(): Promise<SeedPlan> {
  const { client, rows } = recordingClient();
  const { baseline } = await seedPlan(client, SEED_IDS);
  const tasks = insertsInto(rows, 'plan_task').map(
    (p): SeedTaskRow => ({
      id: String(p[0]),
      parentId: text(p[3]),
      position: Number(p[4]),
      name: String(p[5]),
      duration: Number(p[6]),
      constraint: { type: p[7] as ConstraintType, date: text(p[8]) },
      deadline: text(p[9]),
      percentComplete: Number(p[10]),
      status: p[11] as TaskStatus,
      owedToPartyId: text(p[14]),
      deadlineSource: text(p[15]),
      altDeadline: text(p[16]),
      altDeadlineSource: text(p[17]),
    }),
  );
  const savedAt = /'(\d{4}-\d{2}-\d{2})T/.exec(rows.find((r) => /insert into plan_baseline/.test(r.text))!.text)![1]!;
  return {
    today: SEED_TODAY,
    startsOn: PLAN_START,
    finishesOn: SEED_FINISHES_ON,
    timeZone: SEED_TIME_ZONE,
    calendar: createCalendar({ workingWeekdays: SAUDI_WEEK }),
    tasks,
    links: insertsInto(rows, 'task_link').map((p, i) => ({ id: `link-${i + 1}`, predecessorId: String(p[2]), successorId: String(p[3]), type: p[4] as LinkType, lag: Number(p[5]) })),
    assignments: insertsInto(rows, 'task_assignment').map((p) => ({ taskId: String(p[2]), personId: String(p[3]) })),
    checkins: insertsInto(rows, 'commitment_checkin').map((p) => ({
      taskId: String(p[2]),
      personId: String(p[3]),
      confidence: p[4] as SeedConfidence,
      percent: p[5] === null ? null : Number(p[5]),
      checkedOn: String(p[8]),
    })),
    baseline: { savedAt, tasks: baseline },
  };
}

/** The seed's plan in the engine's terms, as the server's computePlan schedules it. */
export function seedMoveInput(seed: SeedPlan, today: string = seed.today): MoveInput {
  return {
    projectStart: seed.startsOn,
    calendar: seed.calendar,
    today,
    tasks: seed.tasks.map(
      (t): MoveTaskInput => ({
        id: t.id,
        parentId: t.parentId,
        order: t.position,
        duration: t.duration,
        mode: 'auto',
        start: null,
        constraint: t.constraint,
        deadline: t.deadline,
        percentComplete: t.percentComplete,
        status: t.status,
      }),
    ),
    links: seed.links.map((l) => ({ id: l.id, predecessorId: l.predecessorId, successorId: l.successorId, type: l.type, lag: { value: l.lag, unit: 'd' } })),
  };
}
