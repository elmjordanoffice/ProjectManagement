/**
 * Wadi Ghaim refill app (docs/delivery-and-agile.md section 22.2): fictional demo data, written by the
 * test harness, not by the demo seed, which leaves the project to a script that plays it through the
 * server's routes. A Mixed project of Sarab Systems for Wadi Ghaim Pharmacies, created through
 * app.create_project and run through the database's own functions as each person would: how the work
 * runs, the outline with its phase that runs in sprints and the contract's milestones, two releases,
 * four epics, Sprint 3 closed with its review, retrospective and the client's acceptance, Sprint 4
 * running with the seven items of section 22.2, Sprint 5 planned, Release 1 shared with Wadi Ghaim
 * Pharmacies and the build pipeline shared with a vendor, the stand-up of 10 March 2027 with one answer
 * still to come, and check-ins of our people. The first two sprints are left out: these tests are about
 * who reads and writes what, and the server's tests draw the charts. Call after addObserver.
 */
import { createHash } from 'node:crypto';
import type pg from 'pg';
import { DEMO } from '../seed/demo';
import { OBSERVER } from './registers-fixture';

const U = DEMO.users;

/** Deterministic ids for the rows the fixture writes itself. */
export function agileId(key: string): string {
  const h = createHash('sha256').update(`almodeer-agile-fixture:${key}`).digest('hex');
  const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
  return `01a2309f-${h.slice(0, 4)}-7${h.slice(5, 8)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export const DEFINITION_OF_DONE = ['Meets its acceptance criteria.', 'Reviewed by someone who did not build it.'];

/** Words the fixture writes that only the team reads: stand-up lines, stuck lines and retrospective notes. */
export const TEAM_WORDS = {
  linaToday: 'Checking the expired prescriptions fix on the old phones.',
  tariqToday: 'Finishing the branch choice on the map.',
  samiStuck: 'Waiting for the branch hours from Wadi Ghaim.',
  helped: 'Pairing on the refill flow kept the reviews short.',
  heldBack: 'Waiting for test prescriptions from the pharmacists.',
  tryNext: 'Ask Wadi Ghaim for test data a sprint ahead.',
} as const;

/** The ids the fixture's rows have, filled in as it writes them. */
export const WG = {
  project: '',
  partyUs: '',
  partyClient: '',
  partyVendor: agileId('party:vendor'),
  people: {
    layla: '',
    hana: agileId('person:hana'),
    yousef: agileId('person:yousef'),
    omar: agileId('person:omar'),
    lina: agileId('person:lina'),
    dana: agileId('person:dana'),
    tariq: agileId('person:tariq'),
    sami: agileId('person:sami'),
    reem: agileId('person:reem'),
    bilal: agileId('person:bilal'),
    rami: agileId('person:rami'),
  },
  tasks: {
    discovery: agileId('task:discovery'),
    agree: agileId('task:agree'),
    write: agileId('task:write'),
    build: agileId('task:build'),
    rollout: agileId('task:rollout'),
    train: agileId('task:train'),
    rollOut: agileId('task:roll-out'),
    firstRelease: agileId('task:first-release'),
    fullRelease: agileId('task:full-release'),
    rolloutComplete: agileId('task:rollout-complete'),
  },
  releases: { r1: agileId('release:1'), r2: agileId('release:2') },
  sprints: { s3: agileId('sprint:3'), s4: agileId('sprint:4'), s5: agileId('sprint:5') },
  epics: { ordering: '', review: '', pickup: '', branchTools: '' },
  items: { pipeline: '', search: '', reorder: '', ready: '', approve: '', branch: '', pay: '', hours: '', bug: '' },
  review: agileId('review:3'),
  feedback: agileId('feedback:3'),
  retrospective: agileId('retrospective:3'),
  notes: { helped: agileId('note:helped'), heldBack: agileId('note:held-back'), tryNext: agileId('note:try') },
  answers: { lina: '', tariq: '', sami: '' },
  checkins: [] as string[],
  shares: { release1: '', pipeline: '' },
};

export async function insertAgileFixture(c: pg.Client): Promise<void> {
  const one = async (text: string, params: unknown[] = []) => (await c.query(text, params)).rows[0] as Record<string, unknown>;
  const as = (user: string) => c.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [user, DEMO.org]);
  const day = (d: string) => c.query("select set_config('app.today', $1, true)", [d]);
  const version = async (table: string, id: string) => Number((await one(`select version from ${table} where id = $1`, [id])).version);
  const column = async (preset: string) => (await one('select id from board_column where project_id = $1 and preset = $2', [WG.project, preset])).id as string;
  const item = async (key: keyof typeof WG.items, kind: string, name: string, parent: string, criteria: string[] = []) => {
    WG.items[key] = (await one('select task_id from app.save_backlog_item($1, null, null, $2, $3, $4, $5, null)', [WG.project, kind, name, parent, JSON.stringify(criteria)])).task_id as string;
  };
  const estimate = async (task: string, points: number) => one('select app.estimate_item($1, $2, $3)', [task, await version('plan_task', task), points]);
  const plan = async (task: string, sprint: string | null) => one('select app.plan_item($1, $2, $3)', [task, await version('plan_task', task), sprint]);
  const move = async (task: string, preset: string, on: string) => {
    await day(on);
    await one('select * from app.move_item($1, $2, $3)', [task, await column(preset), await version('plan_task', task)]);
  };

  await c.query('begin');
  try {
    // Layla Haddad creates the project from the Mixed template on 31 December 2026.
    await as(U.layla.id);
    await day('2026-12-31');
    WG.project = (
      await one("select app.create_project('Wadi Ghaim refill app', 'WGR', 'Wadi Ghaim Pharmacies', null, '2027-01-03', '2027-07-29', 'hybrid', 'mixed', null, $1) as id", [
        JSON.stringify(DEFINITION_OF_DONE),
      ])
    ).id as string;
    WG.partyUs = (await one("select id from party where project_id = $1 and kind = 'internal'", [WG.project])).id as string;
    WG.partyClient = (await one("select id from party where project_id = $1 and kind = 'client'", [WG.project])).id as string;
    WG.people.layla = (await one('select person_id from project_member where project_id = $1 and user_id = $2', [WG.project, U.layla.id])).person_id as string;
    await c.query("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Bayan Hosting', 'vendor')", [WG.partyVendor, DEMO.org, WG.project]);

    // The people, and the members who accepted their invitations.
    const P = WG.people;
    for (const [id, party, name, user] of [
      [P.hana, WG.partyUs, 'Hana Aziz', U.hana.id],
      [P.yousef, WG.partyUs, 'Yousef Karim', U.yousef.id],
      [P.omar, WG.partyUs, 'Omar Saleh', U.omar.id],
      [P.lina, WG.partyUs, 'Lina Farouk', U.lina.id],
      [P.dana, WG.partyUs, 'Dana Yassin', null],
      [P.tariq, WG.partyUs, 'Tariq Habib', null],
      [P.sami, WG.partyUs, 'Sami Odeh', null],
      [P.reem, WG.partyClient, 'Reem Khatib', U.reem.id],
      [P.bilal, WG.partyClient, 'Bilal Saad', null],
      [P.rami, WG.partyVendor, 'Rami Aoun', U.rami.id],
    ] as const) {
      await c.query('insert into person (id, org_id, project_id, party_id, name, user_id) values ($1, $2, $3, $4, $5, $6)', [id, DEMO.org, WG.project, party, name, user]);
    }
    for (const [user, role, party, person] of [
      [U.hana.id, 'co_manager', WG.partyUs, P.hana],
      [U.yousef.id, 'team', WG.partyUs, P.yousef],
      [U.omar.id, 'sponsor', WG.partyUs, P.omar],
      [U.lina.id, 'team', WG.partyUs, P.lina],
      [U.reem.id, 'client_rep', WG.partyClient, P.reem],
      [U.rami.id, 'vendor_rep', WG.partyVendor, P.rami],
      [OBSERVER.id, 'observer', WG.partyUs, null],
    ] as const) {
      await c.query('insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) values (app.uuidv7(), $1, $2, $3, $4, $5, $6)', [
        DEMO.org, WG.project, user, role, party, person,
      ]);
    }

    // How the work runs: two-week sprints in points, the client taking part with Reem Khatib as product
    // owner, Yousef Karim as team lead; In review holds three at most.
    await one("select app.set_agile_setup($1, (select version from agile_setup where project_id = $1), 2::smallint, 'points', 'with_client', $2, $3)", [
      WG.project, P.reem, P.yousef,
    ]);
    await c.query("update board_column set item_limit = 3 where project_id = $1 and preset = 'in_review'", [WG.project]);

    // The outline: Discovery step by step, Build in sprints, Rollout step by step, and the contract's three milestones owed to the client.
    const T = WG.tasks;
    const row = (id: string, parent: string | null, position: number, name: string, duration: number, extra: Record<string, unknown> = {}) =>
      c.query(
        `insert into plan_task (id, org_id, project_id, parent_id, position, name, duration, in_sprints, planned_sprints, deadline, deadline_source, owed_to_party_id, created_by)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [id, DEMO.org, WG.project, parent, position, name, duration, extra.inSprints ?? false, extra.plannedSprints ?? null, extra.deadline ?? null,
          extra.source ?? null, extra.owedTo ?? null, U.layla.id],
      );
    await row(T.discovery, null, 0, 'Discovery', 10);
    await row(T.agree, T.discovery, 0, 'Agree the refill journeys with the pharmacists', 5);
    await row(T.write, T.discovery, 1024, 'Write the first backlog', 5);
    await row(T.build, null, 1024, 'Build', 1, { inSprints: true, plannedSprints: 10 });
    await row(T.rollout, null, 2048, 'Rollout', 30);
    await row(T.train, T.rollout, 0, 'Train pharmacy staff', 10);
    await row(T.rollOut, T.rollout, 1024, 'Roll out to the branches', 20);
    await row(T.firstRelease, null, 3072, 'First release accepted', 0, { deadline: '2027-04-29', source: 'Clause 3.2', owedTo: WG.partyClient });
    await row(T.fullRelease, null, 4096, 'Full release accepted', 0, { deadline: '2027-07-01', source: 'Clause 3.3', owedTo: WG.partyClient });
    await row(T.rolloutComplete, null, 5120, 'Rollout complete', 0, { deadline: '2027-07-29', source: 'Clause 3.4', owedTo: WG.partyClient });
    for (const [from, to] of [[T.agree, T.write], [T.discovery, T.build], [T.build, T.rollout], [T.train, T.rollOut], [T.rollOut, T.rolloutComplete]]) {
      await c.query('insert into task_link (id, org_id, project_id, predecessor_id, successor_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, WG.project, from, to]);
    }
    for (const [task, person] of [[T.agree, P.dana], [T.write, P.yousef], [T.train, P.hana], [T.rollOut, P.tariq]]) {
      await c.query('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, WG.project, task, person]);
    }
    await c.query("update plan_task set status = 'done', percent_complete = 100 where id in ($1, $2)", [T.agree, T.write]);

    // The releases, each delivering a contract milestone.
    await c.query("insert into release (id, org_id, project_id, number, milestone_id, planned_on, created_by) values ($1, $2, $3, 1, $4, '2027-04-08', $5)", [
      WG.releases.r1, DEMO.org, WG.project, T.firstRelease, U.layla.id,
    ]);
    await c.query("insert into release (id, org_id, project_id, number, milestone_id, planned_on, created_by) values ($1, $2, $3, 2, $4, '2027-06-03', $5)", [
      WG.releases.r2, DEMO.org, WG.project, T.fullRelease, U.layla.id,
    ]);

    // Yousef Karim, the team lead, writes the epics and the items, estimates them and plans the sprints.
    await as(U.yousef.id);
    await day('2027-01-14');
    const E = WG.epics;
    for (const [key, name] of [['ordering', 'Refill ordering'], ['review', 'Pharmacist review'], ['pickup', 'Pick-up and payment'], ['branchTools', 'Branch tools']] as const) {
      E[key] = (await one("select task_id from app.save_backlog_item($1, null, null, 'epic', $2, $3, '[]', null)", [WG.project, name, T.build])).task_id as string;
    }
    await item('pipeline', 'task', 'Set up the build pipeline', T.build, ['Every change is built and tested.']);
    await item('search', 'story', 'Search the prescription history', E.ordering, ['Finds a prescription by medicine or date.']);
    await item('branch', 'story', 'Choose a branch for pick-up', E.pickup, ['Shows the branches near the patient.']);
    await item('reorder', 'story', 'Reorder a refill from the prescription history', E.ordering, ['One tap reorders a past prescription.']);
    await item('ready', 'story', 'See when a refill is ready', E.ordering, ['The patient sees the refill ready for pick-up.']);
    await item('approve', 'story', 'Pharmacist approves or queries a refill', E.review, ['The pharmacist answers within the app.']);
    await item('pay', 'story', 'Pay on pick-up or online', E.pickup);
    await item('hours', 'story', 'Show each branch’s opening hours', E.branchTools, ['Hours show for every branch.']);
    const I = WG.items;
    for (const [task, points] of [[I.search, 5], [I.branch, 3], [I.reorder, 5], [I.ready, 3], [I.approve, 5], [I.pay, 2], [I.hours, 1]] as const) await estimate(task, points);
    for (const [task, person] of [
      [I.search, P.tariq], [I.branch, P.tariq], [I.reorder, P.tariq], [I.ready, P.dana], [I.approve, P.sami], [I.pay, P.dana], [I.hours, P.sami], [I.pipeline, P.yousef],
    ]) {
      await c.query('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, WG.project, task, person]);
    }
    await c.query('update plan_task set release_id = $1 where id = any($2)', [WG.releases.r1, [I.search, I.branch, I.reorder, I.ready, I.approve, I.pay]]);
    await c.query('update plan_task set release_id = $1 where id = $2', [WG.releases.r2, I.hours]);
    for (const [id, n, starts, ends] of [
      [WG.sprints.s3, 3, '2027-02-14', '2027-02-25'],
      [WG.sprints.s4, 4, '2027-02-28', '2027-03-11'],
      [WG.sprints.s5, 5, '2027-03-14', '2027-03-25'],
    ] as const) {
      await c.query('insert into sprint (id, org_id, project_id, number, starts_on, ends_on, phase_id, created_by) values ($1, $2, $3, $4, $5, $6, $7, $8)', [
        id, DEMO.org, WG.project, n, starts, ends, T.build, U.yousef.id,
      ]);
    }
    await c.query("update sprint set goal = 'Patients find and reorder their refills.' where id = $1", [WG.sprints.s4]);

    // Layla shares Release 1 with Wadi Ghaim Pharmacies, and the build pipeline with Bayan Hosting.
    await as(U.layla.id);
    WG.shares.release1 = (await one("select app.share_backlog($1, $2, 'release', $3) as id", [WG.project, WG.partyClient, WG.releases.r1])).id as string;
    WG.shares.pipeline = (await one("select app.share_backlog($1, $2, 'item', $3) as id", [WG.project, WG.partyVendor, I.pipeline])).id as string;

    // Sprint 3: planned, started, the search done, closed with the branch choice carried to Sprint 4.
    await as(U.yousef.id);
    await plan(I.search, WG.sprints.s3);
    await plan(I.branch, WG.sprints.s3);
    await one("select app.start_sprint($1, $2, '2027-02-14')", [WG.sprints.s3, await version('sprint', WG.sprints.s3)]);
    await move(I.search, 'done', '2027-02-24');
    await one("select app.close_sprint($1, $2, $3, $4, '2027-02-25')", [WG.sprints.s3, await version('sprint', WG.sprints.s3), JSON.stringify({ [I.branch]: 'next' }), WG.sprints.s4]);
    await c.query(
      "insert into sprint_review (id, org_id, project_id, sprint_id, held_on, people, next_line, recorded_by) values ($1, $2, $3, $4, '2027-02-25', $5, 'Payment next.', $6)",
      [WG.review, DEMO.org, WG.project, WG.sprints.s3, [P.layla, P.yousef, P.reem], U.yousef.id],
    );
    await c.query("insert into review_feedback (id, org_id, project_id, review_id, line, from_person_id, created_by) values ($1, $2, $3, $4, 'Show the pharmacist’s name on the refill.', $5, $6)", [
      WG.feedback, DEMO.org, WG.project, WG.review, P.reem, U.yousef.id,
    ]);
    await c.query("insert into retrospective (id, org_id, project_id, sprint_id, held_on, recorded_by) values ($1, $2, $3, $4, '2027-02-25', $5)", [
      WG.retrospective, DEMO.org, WG.project, WG.sprints.s3, U.yousef.id,
    ]);
    for (const [id, list, body, author] of [
      [WG.notes.helped, 'helped', TEAM_WORDS.helped, U.yousef.id],
      [WG.notes.heldBack, 'held_back', TEAM_WORDS.heldBack, U.lina.id],
      [WG.notes.tryNext, 'try', TEAM_WORDS.tryNext, U.yousef.id],
    ] as const) {
      await c.query('insert into retro_note (id, org_id, project_id, retrospective_id, list, body, author_id) values ($1, $2, $3, $4, $5, $6, $7)', [
        id, DEMO.org, WG.project, WG.retrospective, list, body, author,
      ]);
    }
    // Reem Khatib accepts the search in the app.
    await as(U.reem.id);
    await one("select app.accept_item($1, 'accepted', null, '2027-02-25')", [I.search]);

    // Sprint 4: planned and started on 28 February with 19 points.
    await as(U.yousef.id);
    for (const task of [I.reorder, I.ready, I.approve, I.pay, I.hours]) await plan(task, WG.sprints.s4);
    await one("select app.start_sprint($1, $2, '2027-02-28')", [WG.sprints.s4, await version('sprint', WG.sprints.s4)]);
    await move(I.branch, 'in_progress', '2027-03-01');
    await move(I.reorder, 'done', '2027-03-02');
    // Lina Farouk finds a bug on 3 March; Yousef estimates it and adds it to the sprint.
    await as(U.lina.id);
    await day('2027-03-03');
    await item('bug', 'bug', 'The refill list shows expired prescriptions', E.ordering);
    await c.query('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, WG.project, I.bug, P.lina]);
    await c.query('update plan_task set release_id = $1 where id = $2', [WG.releases.r1, I.bug]);
    await as(U.yousef.id);
    await estimate(I.bug, 2);
    await plan(I.bug, WG.sprints.s4);
    await move(I.ready, 'done', '2027-03-04');
    await move(I.approve, 'in_review', '2027-03-07');
    await move(I.pay, 'done', '2027-03-08');
    await move(I.hours, 'in_progress', '2027-03-08');
    await as(U.lina.id);
    await move(I.bug, 'done', '2027-03-08');

    // The stand-up of 10 March: Lina answers; Yousef records Tariq's and Sami's, Sami's with an item stuck. Dana's is still to come.
    await day('2027-03-10');
    WG.answers.lina = (await one("select answer_id from app.answer_standup($1, $2, $3, '[]', '2027-03-10', null)", [WG.sprints.s4, P.lina, TEAM_WORDS.linaToday])).answer_id as string;
    WG.checkins.push((await one("select checkin_id from app.check_in($1, $2, 'sure', null, null, null, '2027-03-10')", [I.bug, P.lina])).checkin_id as string);
    await as(U.yousef.id);
    WG.answers.tariq = (await one("select answer_id from app.answer_standup($1, $2, $3, '[]', '2027-03-10', null)", [WG.sprints.s4, P.tariq, TEAM_WORDS.tariqToday])).answer_id as string;
    WG.checkins.push((await one("select checkin_id from app.check_in($1, $2, 'at_risk', null, null, null, '2027-03-10')", [I.branch, P.tariq])).checkin_id as string);
    WG.answers.sami = (
      await one("select answer_id from app.answer_standup($1, $2, null, $3, '2027-03-10', null)", [WG.sprints.s4, P.sami, JSON.stringify([{ taskId: I.hours, line: TEAM_WORDS.samiStuck }])])
    ).answer_id as string;
    WG.checkins.push((await one("select checkin_id from app.check_in($1, $2, 'will_miss', null, null, null, '2027-03-10')", [I.hours, P.sami])).checkin_id as string);
    await c.query("select set_config('app.today', '', true)");
    await c.query('commit');
  } catch (e) {
    await c.query('rollback');
    throw e;
  }
}
