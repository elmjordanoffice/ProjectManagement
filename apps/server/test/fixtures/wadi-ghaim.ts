/**
 * WADI GHAIM REFILL APP, WRITTEN BY US: fictional demo data (docs/delivery-and-agile.md section 22.2).
 * "Wadi Ghaim refill app", "Wadi Ghaim Pharmacies" and "wadi-ghaim.example" were checked against public
 * listings before the design named them (section 22.4).
 *
 * The project's history from Thursday 31 December 2026 to Wednesday 10 March 2027, played day by day
 * through the database's own functions as each person would make each change, with the project's day
 * set for every transaction, so every `item_state` row carries the day it would have had. After each
 * day's changes the status rule runs for that day and records any change, as the server does after a
 * change made through its routes, so the status's history is the one the days would have given.
 *
 * - `demo`: Sprints 1 to 3 finished 13, 18 and 17 points; Sprint 4 started with 19, a bug of 2 was
 *   added on Wednesday 3 March, and 12 points are done by 10 March.
 * - `slow`: the same project, made the same way, but its first three sprints finished 6, 9 and 9
 *   points, and Sprint 4 has 4 done. Its likely finish moves to Thursday 2 December 2027.
 *
 * Who did what follows the design: Layla Haddad creates the project, its outline, its releases and its
 * people; Yousef Karim, the team lead, writes and estimates the backlog and runs the sprints; Lina
 * Farouk finds the bug. The people with no account are written by the database's owner, as a person
 * accepting an invitation would be; the baseline Layla approved on 31 December is written the same way,
 * with the dates the engine gave the outline then. No stand-up, review or retrospective is played here:
 * those are the ceremonies' own (scripts/fixture-wadi-ghaim-ceremonies.ts).
 */
import { createHash } from 'node:crypto';
import { createCalendar, SAUDI_WEEK, sprintSchedule, type MoveTaskInput } from '@almodeer/schedule';
import { DEMO, sql, withContext, type Db, type Tx } from '@almodeer/db';
import { EPICS, ITEMS, LINKS, outlineTasks, RELEASES, SPRINT_DATES, WG_CREATED, WG_FINISH, WG_PLAYS, WG_START, type SprintPlay } from '../../../../packages/domain/src/test/wadiGhaim';
import { refreshStatus } from '../../src/status/pipeline';

/** Runs a statement as the database's owner. */
export type OwnerQuery = (text: string, params?: unknown[]) => Promise<unknown>;

const U = DEMO.users;
const ORG = DEMO.org;

/** Deterministic ids for the rows the fixture writes itself, one set per project. */
function fixedId(project: string, key: string): string {
  const h = createHash('sha256').update(`almodeer-wadi-ghaim:${project}:${key}`).digest('hex');
  const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
  return `01a2309f-${h.slice(0, 4)}-7${h.slice(5, 8)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export const WG_DEFINITION_OF_DONE = ['Meets its acceptance criteria.', 'Reviewed by someone who did not build it.'];

/** The people of the project, by the design's names. */
export const WG_PEOPLE = ['layla', 'hana', 'yousef', 'omar', 'lina', 'dana', 'tariq', 'sami', 'reem', 'bilal'] as const;
export type WgPerson = (typeof WG_PEOPLE)[number];

export interface WadiGhaimIds {
  project: string;
  code: string;
  partyUs: string;
  partyClient: string;
  people: Record<WgPerson, string>;
  /** The outline: Discovery, its two tasks, Build, Rollout, its two tasks, and the three milestones. */
  tasks: Record<'discovery' | 'agree' | 'write' | 'build' | 'rollout' | 'train' | 'roll' | 'm1' | 'm2' | 'm3', string>;
  epics: Record<(typeof EPICS)[number]['id'], string>;
  /** Every backlog item, by its key in the domain's fixture (ITEMS). */
  items: Record<string, string>;
  releases: { r1: string; r2: string };
  /** The ten sprints, by number. */
  sprints: Record<number, string>;
  columns: Record<'to_do' | 'in_progress' | 'in_review' | 'done', string>;
}

/** The names each variant is created with; the slow fixture is the same project under its own name and code. */
export const WG_VARIANTS = {
  demo: { name: 'Wadi Ghaim refill app', code: 'WGR' },
  slow: { name: 'Wadi Ghaim refill app, slow fixture', code: 'WGS' },
} as const;

const OWNER_OF: Record<string, WgPerson> = { tariq: 'tariq', dana: 'dana', sami: 'sami', lina: 'lina' };

/** Plays one variant of the project into the database, through the app's connection as each person, and the owner's for the people and the baseline. */
export async function playWadiGhaim(env: { db: Db; owner: OwnerQuery }, kind: 'demo' | 'slow'): Promise<WadiGhaimIds> {
  const { db, owner } = env;
  const variant = WG_VARIANTS[kind];
  const as = <T>(user: string, day: string, fn: (tx: Tx) => Promise<T>) =>
    withContext(db, { userId: user, orgId: ORG }, async (tx) => {
      await tx.execute(sql`select set_config('app.today', ${day}, true)`);
      return fn(tx);
    });
  const one = async <T>(tx: Tx, q: ReturnType<typeof sql>) => (await tx.execute<T & Record<string, unknown>>(q)).rows[0]!;
  const versionOf = async (tx: Tx, table: 'plan_task' | 'sprint', id: string) =>
    Number((await one<{ version: number }>(tx, table === 'plan_task' ? sql`select version from plan_task where id = ${id}` : sql`select version from sprint where id = ${id}`)).version);
  /** The status rule run for a day once its changes are made, as the server runs it after a change. */
  const settle = (day: string) => refreshStatus(db, ORG, U.layla.id, ids.project, day);

  // Thursday 31 December 2026: Layla creates the project from the Mixed template.
  const project = await as(U.layla.id, WG_CREATED, async (tx) =>
    String(
      (
        await one<{ id: string }>(
          tx,
          sql`select app.create_project(${variant.name}, ${variant.code}, 'Wadi Ghaim Pharmacies', null, ${WG_START}::date, ${WG_FINISH}::date, 'hybrid', 'mixed', null, ${JSON.stringify(WG_DEFINITION_OF_DONE)}::jsonb) as id`,
        )
      ).id,
    ),
  );
  const id = (key: string) => fixedId(project, key);
  const parties = await as(U.layla.id, WG_CREATED, async (tx) => (await tx.execute<{ id: string; kind: string }>(sql`select id, kind from party where project_id = ${project}`)).rows);
  const ids: WadiGhaimIds = {
    project,
    code: variant.code,
    partyUs: parties.find((p) => p.kind === 'internal')!.id,
    partyClient: parties.find((p) => p.kind === 'client')!.id,
    people: Object.fromEntries(WG_PEOPLE.map((p) => [p, id(`person:${p}`)])) as Record<WgPerson, string>,
    tasks: Object.fromEntries(['discovery', 'agree', 'write', 'build', 'rollout', 'train', 'roll', 'm1', 'm2', 'm3'].map((t) => [t, id(`task:${t}`)])) as WadiGhaimIds['tasks'],
    epics: {} as WadiGhaimIds['epics'],
    items: {},
    releases: { r1: id('release:1'), r2: id('release:2') },
    sprints: Object.fromEntries(SPRINT_DATES.map((_, i) => [i + 1, id(`sprint:${i + 1}`)])),
    columns: {} as WadiGhaimIds['columns'],
  };
  ids.people.layla = await as(U.layla.id, WG_CREATED, async (tx) => String((await one<{ person_id: string }>(tx, sql`select person_id from project_member where project_id = ${project} and user_id = ${U.layla.id}`)).person_id));

  // The people: those with an account accepted their invitations; Dana, Tariq, Sami and Bilal have none.
  const P = ids.people;
  for (const [person, party, name, user, role] of [
    [P.hana, ids.partyUs, 'Hana Aziz', U.hana.id, 'co_manager'],
    [P.yousef, ids.partyUs, 'Yousef Karim', U.yousef.id, 'team'],
    [P.omar, ids.partyUs, 'Omar Saleh', U.omar.id, 'sponsor'],
    [P.lina, ids.partyUs, 'Lina Farouk', U.lina.id, 'team'],
    [P.dana, ids.partyUs, 'Dana Yassin', null, null],
    [P.tariq, ids.partyUs, 'Tariq Habib', null, null],
    [P.sami, ids.partyUs, 'Sami Odeh', null, null],
    [P.reem, ids.partyClient, 'Reem Khatib', U.reem.id, 'client_rep'],
    [P.bilal, ids.partyClient, 'Bilal Saad', null, null],
  ] as const) {
    await owner('insert into person (id, org_id, project_id, party_id, name, user_id) values ($1, $2, $3, $4, $5, $6)', [person, ORG, project, party, name, user]);
    if (user && role) {
      await owner('insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) values (app.uuidv7(), $1, $2, $3, $4, $5, $6)', [ORG, project, user, role, party, person]);
    }
  }

  // How the work runs: two-week sprints in points, the client taking part with Reem Khatib as product
  // owner and Yousef Karim as team lead; In review holds three at most.
  await as(U.layla.id, WG_CREATED, async (tx) => {
    await tx.execute(sql`select app.set_agile_setup(${project}, (select version from agile_setup where project_id = ${project}), 2::smallint, 'points', 'with_client', ${P.reem}::uuid, ${P.yousef}::uuid)`);
    const columns = (await tx.execute<{ id: string; preset: keyof WadiGhaimIds['columns'] }>(sql`select id, preset from board_column where project_id = ${project}`)).rows;
    for (const c of columns) ids.columns[c.preset] = c.id;
    await tx.execute(sql`update board_column set item_limit = 3 where id = ${ids.columns.in_review}`);
  });

  // The outline, as the design's: Discovery step by step, Build in ten sprints, Rollout step by step, and the contract's three milestones owed to the client.
  const T = ids.tasks;
  const outline = outlineTasks(false);
  await as(U.layla.id, WG_CREATED, async (tx) => {
    for (const t of outline) {
      const build = t.id === 'build';
      await tx.execute(
        sql`insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, in_sprints, planned_sprints, deadline, deadline_source, created_by)
            values (${T[t.id as keyof typeof T]}, ${ORG}, ${project}, ${t.parentId ? T[t.parentId as keyof typeof T] : null}, ${t.position * 1024}, ${t.name}, ${build ? 1 : t.duration},
                    ${build}, ${build ? 10 : null}, ${t.deadline}::date, ${t.deadlineSource}, ${U.layla.id})`,
      );
      if (t.owedToParty) await tx.execute(sql`update plan_task set owed_to_party_id = ${ids.partyClient} where id = ${T[t.id as keyof typeof T]}`);
    }
    for (const l of LINKS) {
      await tx.execute(sql`insert into task_link (id, org_id, project_id, predecessor_id, successor_id) values (app.uuidv7(), ${ORG}, ${project}, ${T[l.predecessorId as keyof typeof T]}, ${T[l.successorId as keyof typeof T]})`);
    }
    for (const [task, person] of [[T.agree, P.dana], [T.write, P.yousef], [T.train, P.hana], [T.roll, P.tariq]] as const) {
      await tx.execute(sql`insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), ${ORG}, ${project}, ${task}, ${person})`);
    }
    for (const r of RELEASES) {
      await tx.execute(
        sql`insert into release (id, org_id, project_id, number, milestone_id, planned_on, created_by)
            values (${ids.releases[r.id as 'r1' | 'r2']}, ${ORG}, ${project}, ${r.number}, ${T[r.milestoneId as keyof typeof T]}, ${r.plannedOn}::date, ${U.layla.id})`,
      );
    }
  });

  // The baseline Layla approved on 31 December 2026: the outline as the engine scheduled it then, Build one block of its ten sprints.
  const calendar = createCalendar({ workingWeekdays: SAUDI_WEEK });
  const baseline = sprintSchedule({
    projectStart: WG_START,
    calendar,
    statusDate: WG_CREATED,
    tasks: outline.map((t): MoveTaskInput => ({ id: t.id, parentId: t.parentId, order: t.position, duration: t.duration, mode: 'auto', constraint: { type: 'ASAP', date: null }, deadline: t.deadline, percentComplete: 0, status: 'not_started' })),
    links: LINKS.map((l) => ({ id: l.id, predecessorId: l.predecessorId, successorId: l.successorId, type: l.type, lag: { value: 0, unit: 'd' } })),
    phases: [{ id: 'build', plannedSprints: 10 }],
    items: [],
    sprints: [],
    sprintWeeks: 2,
  });
  const spans = Object.fromEntries(
    baseline.schedule.tasks.filter((t) => !t.summary).map((t) => [T[t.id as keyof typeof T], { start: t.start, finish: t.finish, duration: t.duration }]),
  );
  await owner("insert into plan_baseline (id, org_id, project_id, saved_by, saved_at, tasks) values (app.uuidv7(), $1, $2, $3, '2026-12-31T06:00:00Z', $4)", [ORG, project, U.layla.id, JSON.stringify(spans)]);

  // Yousef Karim writes the epics and the backlog, in its order, and estimates it; Layla ties each item to its release and its owner.
  await as(U.yousef.id, WG_CREATED, async (tx) => {
    for (const e of EPICS) {
      ids.epics[e.id] = String((await one<{ task_id: string }>(tx, sql`select task_id from app.save_backlog_item(${project}, null, null, 'epic', ${e.name}, ${T.build}::uuid, '[]'::jsonb, ${WG_CREATED}::date)`)).task_id);
    }
    for (const item of ITEMS.filter((i) => i.id !== 's4bug')) {
      const parent = item.epic ? ids.epics[item.epic as keyof WadiGhaimIds['epics']] : T.build;
      const criteria = Array.from({ length: item.criteria }, (_, n) => `${item.name}: condition ${n + 1}.`);
      ids.items[item.id] = String(
        (await one<{ task_id: string }>(tx, sql`select task_id from app.save_backlog_item(${project}, null, null, ${item.kind}::task_kind, ${item.name}, ${parent}::uuid, ${JSON.stringify(criteria)}::jsonb, ${WG_CREATED}::date)`)).task_id,
      );
      if (item.points !== null) await tx.execute(sql`select app.estimate_item(${ids.items[item.id]}, ${await versionOf(tx, 'plan_task', ids.items[item.id]!)}, ${item.points})`);
    }
    await tx.execute(sql`select app.order_backlog(${project}, ${sql.param(ITEMS.filter((i) => i.id !== 's4bug').map((i) => ids.items[i.id]!))}::uuid[])`);
    for (const [n, dates] of SPRINT_DATES.entries()) {
      await tx.execute(
        sql`insert into sprint (id, org_id, project_id, number, starts_on, ends_on, phase_id, created_by) values (${ids.sprints[n + 1]}, ${ORG}, ${project}, ${n + 1}, ${dates.startsOn}::date, ${dates.endsOn}::date, ${T.build}, ${U.yousef.id})`,
      );
    }
  });
  const tieItem = async (tx: Tx, key: string) => {
    const item = ITEMS.find((i) => i.id === key)!;
    if (item.release) await tx.execute(sql`update plan_task set release_id = ${ids.releases[item.release]} where id = ${ids.items[key]}`);
    if (item.owner) await tx.execute(sql`insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), ${ORG}, ${project}, ${ids.items[key]}, ${P[OWNER_OF[item.owner]!]})`);
  };
  await as(U.layla.id, WG_CREATED, async (tx) => {
    for (const item of ITEMS.filter((i) => i.id !== 's4bug')) await tieItem(tx, item.id);
    // Layla shares Release 1 with Wadi Ghaim Pharmacies.
    await tx.execute(sql`select app.share_backlog(${project}, ${ids.partyClient}, 'release', ${ids.releases.r1})`);
  });
  await settle(WG_CREATED);

  // Discovery's two tasks, done on time on Thursday 7 and Thursday 14 January 2027.
  for (const [task, on] of [[T.agree, '2027-01-07'], [T.write, '2027-01-14']] as const) {
    await as(U.layla.id, on, (tx) => tx.execute(sql`update plan_task set percent_complete = 100, status = 'done', updated_at = now(), version = version + 1 where id = ${task}`));
    await settle(on);
  }

  // The sprints, as played: each started on its first day, changes made day by day, the first three closed on their last day.
  const plays: readonly SprintPlay[] = WG_PLAYS[kind];
  const inSprint = new Map<string, string | null>();
  const moved = new Set<string>();
  for (const [k, play] of plays.entries()) {
    const sprint = ids.sprints[k + 1]!;
    const dates = SPRINT_DATES[k]!;
    await as(U.yousef.id, dates.startsOn, async (tx) => {
      for (const key of play.planned) {
        if (inSprint.get(key) === sprint) continue;
        await tx.execute(sql`select app.plan_item(${ids.items[key]}, ${await versionOf(tx, 'plan_task', ids.items[key]!)}, ${sprint}::uuid)`);
        inSprint.set(key, sprint);
      }
    });
    await as(U.yousef.id, dates.startsOn, async (tx) => tx.execute(sql`select app.start_sprint(${sprint}, ${await versionOf(tx, 'sprint', sprint)}, ${dates.startsOn}::date)`));
    const events = [
      ...(play.progress ?? []).map((e) => ({ kind: 'progress' as const, item: e.item, on: e.on, hour: 8 })),
      ...(play.added ?? []).map((e) => ({ kind: 'added' as const, item: e.item, on: e.on, hour: 10 })),
      ...play.done.map((d) => ({ kind: 'done' as const, item: d.item, on: d.on, hour: 12 })),
    ].sort((a, b) => a.on.localeCompare(b.on) || a.hour - b.hour);
    const closing = k < plays.length - 1;
    const days = [...new Set([dates.startsOn, ...events.map((e) => e.on)])].sort();
    for (const day of days) {
      for (const e of events.filter((x) => x.on === day)) {
        if (e.kind === 'added') {
          // Lina Farouk finds a bug and adds it at the foot of the backlog; Yousef estimates it and adds it to the sprint.
          const item = ITEMS.find((i) => i.id === e.item)!;
          ids.items[e.item] = await as(U.lina.id, day, async (tx) =>
            String((await one<{ task_id: string }>(tx, sql`select task_id from app.save_backlog_item(${project}, null, null, ${item.kind}::task_kind, ${item.name}, ${ids.epics[item.epic as keyof WadiGhaimIds['epics']]}::uuid, ${JSON.stringify([`${item.name}: fixed.`])}::jsonb, ${day}::date)`)).task_id),
          );
          await as(U.layla.id, day, (tx) => tieItem(tx, e.item));
          await as(U.yousef.id, day, async (tx) => {
            await tx.execute(sql`select app.estimate_item(${ids.items[e.item]}, ${await versionOf(tx, 'plan_task', ids.items[e.item]!)}, ${item.points})`);
            await tx.execute(sql`select app.plan_item(${ids.items[e.item]}, ${await versionOf(tx, 'plan_task', ids.items[e.item]!)}, ${sprint}::uuid)`);
          });
          inSprint.set(e.item, sprint);
          continue;
        }
        // A second move into progress is the move into review.
        const column = e.kind === 'done' ? ids.columns.done : moved.has(e.item) ? ids.columns.in_review : ids.columns.in_progress;
        if (e.kind === 'progress') moved.add(e.item);
        const mover = e.item === 's4bug' ? U.lina.id : U.yousef.id;
        await as(mover, day, async (tx) => tx.execute(sql`select * from app.move_item(${ids.items[e.item]}, ${column}, ${await versionOf(tx, 'plan_task', ids.items[e.item]!)})`));
      }
      if (!(closing && day === dates.endsOn)) await settle(day);
    }
    if (closing) {
      const choices = Object.fromEntries(Object.entries(play.carried ?? {}).map(([key, choice]) => [ids.items[key]!, choice]));
      await as(U.yousef.id, dates.endsOn, async (tx) => tx.execute(sql`select app.close_sprint(${sprint}, ${await versionOf(tx, 'sprint', sprint)}, ${JSON.stringify(choices)}::jsonb, ${dates.endsOn}::date)`));
      for (const [key, choice] of Object.entries(play.carried ?? {})) inSprint.set(key, choice === 'next' ? ids.sprints[k + 2]! : null);
      await settle(dates.endsOn);
    }
  }
  return ids;
}
