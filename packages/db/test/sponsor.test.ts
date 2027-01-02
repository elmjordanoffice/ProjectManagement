/**
 * The sponsor never reads another person's confidence (decision E32; docs/spaces-and-registers.md
 * section 16, docs/reports-and-sponsor.md section 16, docs/delivery-and-agile.md section 20,
 * docs/architecture.md section 4.1). Signed in as
 * Omar Saleh, the sponsor, this reads every table and view the app role may read and calls every
 * function it may call that reads, every request the sponsor's home makes included (the status, the
 * budget, the questions addressed to them, "Since you last looked", comments, sent reports and a live
 * link), and fails if any result holds another person's check-in (its id, its confidence or its
 * words), a people prompt, a stakeholder assessment, a rating of someone on our side, a draft or a
 * proposed change, a slip decision (which exists only because an owner said "will miss"), an event of
 * a draft letter, a quality check or a decision in a task's history, or a task, entry or person id
 * under the status's confidence reason. From step 3f the sponsor is also on Wadi Ghaim refill app, whose
 * work runs in sprints (test/agile-fixture.ts): every table and function of step 3f is read and called
 * there too, and the test fails if any result holds a stand-up answer (its id or its words), a
 * retrospective note (its id or its words), a stuck line or the check-ins our people gave on the
 * stand-up. From step 3g-a the same holds of the team channel: no word said in it, no file's name and no
 * sign that it is there. The private review is Phase 4's: no table holds one yet, and
 * no table or function the sponsor reaches holds anything of it. The sponsor still reads their own
 * check-in on a commitment they own, and an issue drafted from Dana Yassin's check-in shows them
 * neither the check-in nor its words. Words are compared as the check-in scrub compares them
 * (packages/domain, comparedWords), so an apostrophe, a hyphen or an Arabic mark hides nothing.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { sharesWordRun } from '@almodeer/domain';
import { planId } from '../seed/plan';
import { CONVERSATION_TABLES } from './conversation-fixture';
import { Conn, DEMO, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { FIXTURE, SEEDED, TITLES, addObserver, insertRegisterFixture } from './registers-fixture';
import { REPORTS, SNAPSHOT, WRITTEN, insertReportFixture } from './reports-fixture';
import { TEAM_WORDS, WG, insertAgileFixture } from './agile-fixture';

let app: Conn;
let owner: pg.Client;

const TODAY = '2027-03-10';
const P = DEMO.people;

/** What the sponsor must never read, gathered with the owner role. */
const forbidden = {
  checkinIds: [] as string[], notes: [] as string[], promptIds: [] as string[], assessmentIds: [] as string[], draftIds: [] as string[], proposalIds: [] as string[],
  /** Step 3f: the team's own words and records, which the sponsor never reads. */
  standupIds: [] as string[], retroIds: [] as string[], teamWords: [] as string[],
};
/** Omar's own check-in, on a task Omar owns. */
let ownCheckin = '';
/** The team channel (migration 0112), with what the team said in it: a message, an announcement and a file, none of which the sponsor reads (E147). */
const TALK = {
  channel: '',
  message: '01a2309f-0000-7000-8000-0000000003c1',
  announcement: '01a2309f-0000-7000-8000-0000000003c2',
  file: '01a2309f-0000-7000-8000-0000000003c3',
  words: ['Between us, section 5 will not be ready for the design review on Sunday.', 'Please send no draft of the design to Qamar before it is complete.', 'honest-list-of-delays.pdf'],
};
/** A slip decision on the will-miss check-in of Dana Yassin, naming Omar among the people who agreed. */
const SLIP = '01a2309f-0000-7000-8000-0000000000f1';

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertRegisterFixture(owner);
  await insertReportFixture(owner);
  await insertAgileFixture(owner);
  // More for the sponsor to miss: Yousef's check-in today, the project manager's people prompt about
  // Dana, Yousef's progress draft, Deputy's draft letter and a draft quality check on Yousef's task, a
  // slip decision from a will-miss check-in naming Omar, and Omar's own check-in on a task assigned to them.
  await owner.query('begin');
  await owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.yousef.id, DEMO.org]);
  await owner.query("select app.check_in($1, $2, 'at_risk', 70::smallint, 'Section 5 can’t be finished until the hospital’s interface specification arrives, and the go-live plan waits on it.', null, $3)", [
    planId('sdd'), P.yousef, TODAY,
  ]);
  await owner.query(
    "insert into progress_draft (id, org_id, project_id, task_id, person_id, evidence_key, status, note, requested_by) values (app.uuidv7(), $1, $2, $3, $4, 'k:1', 'succeeded', 'Sections 1 to 5 are drafted.', $5)",
    [DEMO.org, DEMO.project, planId('sdd'), P.yousef, U.yousef.id],
  );
  await owner.query("select set_config('app.user_id', $1, true)", [U.layla.id]);
  await owner.query("insert into people_prompt (id, org_id, project_id, owner_user_id, person_id, kind, signal_key, facts) values (app.uuidv7(), $1, $2, $3, $4, 'quiet', 'quiet:2027-03-10', '{}')", [
    DEMO.org, DEMO.project, U.layla.id, P.dana,
  ]);
  await owner.query(
    `insert into raci_assignment (id, org_id, project_id, subject_kind, task_id, person_id, letter, why, state, origin, created_by)
     values (app.uuidv7(), $1, $2, 'task', $3, $4, 'A', 'Dana designs the screens.', 'draft', 'deputy', $5)`,
    [DEMO.org, DEMO.project, planId('sdd'), P.dana, U.layla.id],
  );
  await owner.query(
    `insert into quality_check (id, org_id, project_id, subject_kind, task_id, check_text, state, origin, created_by)
     values (app.uuidv7(), $1, $2, 'task', $3, 'The client signs off every section.', 'draft', 'manager', $4)`,
    [DEMO.org, DEMO.project, planId('sdd'), U.layla.id],
  );
  // Written past the rule that refuses the sponsor on a slip (migration 0025), as a slip recorded before
  // that rule could be: the sponsor still reads none.
  await owner.query('alter table decision disable trigger decision_people');
  await owner.query(
    `insert into decision (id, org_id, project_id, kind, question, task_id, checkin_id, involved_person_ids, agreed_with_person_ids, options, raised_on, created_by)
     values ($1, $2, $3, 'slip', 'UX design and clickable prototype', $4, $5, $6, $7, $8, $9, $10)`,
    [SLIP, DEMO.org, DEMO.project, planId('ux'), SEEDED.danaCheckin, [P.dana, P.omar], [P.omar], JSON.stringify([{ id: 'move_date', label: 'move_date', origin: 'code', consequence: null }]), TODAY, U.layla.id],
  );
  await owner.query('alter table decision enable trigger decision_people');
  await owner.query('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, DEMO.project, planId('handover'), P.omar]);
  await owner.query("select set_config('app.user_id', $1, true)", [U.omar.id]);
  ownCheckin = (await owner.query("select checkin_id from app.check_in($1, $2, 'likely', null, 'On track for the handover.', null, $3)", [planId('handover'), P.omar, TODAY])).rows[0].checkin_id;
  // Yousef says at risk on a commitment owed to Qamar: the status records the count, as the server would.
  await owner.query("select set_config('app.user_id', $1, true)", [U.yousef.id]);
  await owner.query("select app.check_in($1, $2, 'at_risk', null, 'The hospital has not granted access to its test system.', null, $3)", [planId('m3'), P.yousef, TODAY]);
  await owner.query("select set_config('app.user_id', $1, true)", [U.layla.id]);
  const evidence = (await owner.query('select fingerprint from app.status_evidence($1, $2)', [DEMO.project, TODAY])).rows[0].fingerprint;
  await owner.query('select * from app.record_status($1, $2, $3, $4, $5, $6, $7, $8, $9, 1)', [
    DEMO.project, TODAY, evidence, SNAPSHOT.status, SNAPSHOT.since, SNAPSHOT.likely, SNAPSHOT.earliest, SNAPSHOT.latest,
    JSON.stringify([...SNAPSHOT.reasons, { key: 'owed_work_at_risk', count: 1, counting: false, from: TODAY }]),
  ]);
  // Yousef says something in the team channel, with a file, and Layla announces.
  await owner.query("select set_config('app.user_id', $1, true), set_config('app.today', $2, true)", [U.yousef.id, TODAY]);
  await owner.query("select app.add_message_file($1, null, $2, 'file', $3, $4, $5, 900, 'application/pdf')", [DEMO.project, TALK.file, `${DEMO.org}/${'c'.repeat(64)}`, 'c'.repeat(64), TALK.words[2]]);
  TALK.channel = (await owner.query("select channel_id from app.post_message($1, null, $2, $3, null, array[$4::uuid], null, null)", [DEMO.project, TALK.message, TALK.words[0], TALK.file])).rows[0].channel_id;
  await owner.query("select set_config('app.user_id', $1, true)", [U.layla.id]);
  await owner.query('select app.announce($1, $2, $3, null, null, null, null)', [DEMO.project, TALK.announcement, TALK.words[1]]);
  // One that Deputy is to read again, so that there is something for the sponsor not to be told.
  await owner.query('update message set deputy_reads_again = array[$2::uuid] where id = $1', [TALK.message, TALK.announcement]);
  await owner.query('commit');

  const all = async (text: string) => (await owner.query(text)).rows;
  for (const r of await all(`select id, note from commitment_checkin where person_id not in ('${P.omar}', '${WG.people.omar}')`)) {
    forbidden.checkinIds.push(r.id);
    if (r.note) forbidden.notes.push(r.note);
  }
  forbidden.promptIds = (await all('select id from people_prompt')).map((r) => r.id);
  forbidden.assessmentIds = (await all('select id from stakeholder_assessment')).map((r) => r.id);
  forbidden.draftIds = (
    await all(
      `select id from register_entry where state <> 'confirmed' union all select id from stakeholder where state <> 'confirmed'
       union all select id from raci_assignment where state <> 'confirmed' union all select id from quality_check where state <> 'confirmed'`,
    )
  ).map((r) => r.id);
  forbidden.proposalIds = (await all('select id from register_proposal')).map((r) => r.id);
  forbidden.standupIds = (await all('select id from standup_answer')).map((r) => r.id);
  forbidden.retroIds = (await all('select id from retro_note union all select id from retrospective')).map((r) => r.id);
  forbidden.teamWords = [
    ...(await all("select today_line as w from standup_answer where today_line is not null union all select s->>'line' from standup_answer, jsonb_array_elements(stuck) s union all select body from retro_note")).map((r) => r.w as string),
    ...TALK.words,
  ];
  expect(forbidden.standupIds.length).toBeGreaterThan(0);
  expect(forbidden.teamWords).toEqual(expect.arrayContaining(Object.values(TEAM_WORDS)));
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.end();
});

/** Every table and view of the public schema, with the columns the app role may select. */
async function readable(): Promise<{ table: string; columns: string[] }[]> {
  const rows = await owner.query(
    `select c.relname as table, array_agg(quote_ident(a.attname) order by a.attnum) as columns
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
     join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
     where n.nspname = 'public' and c.relkind in ('r', 'v') and has_column_privilege('almodeer_app', c.oid, a.attnum, 'SELECT')
     group by c.relname order by c.relname`,
  );
  return rows.rows as { table: string; columns: string[] }[];
}

/**
 * The functions the app role may execute that change something, or need a job or an invitation of
 * their own: they are refused to the sponsor or act on the caller's own rows, and read nothing.
 */
const WRITES = new Set([
  'accept_invitation', 'answer_acceptance', 'apply_proposal', 'approve_outgoing', 'approve_plan', 'cancel_outgoing', 'check_in', 'claim_job', 'clear_reading_quotes', 'compose_plan_draft',
  'create_organisation', 'decide_decision', 'delete_tasks', 'expect_landing', 'finish_job', 'mark_outgoing_sent', 'record_deemed_acceptance',
  'renew_job', 'reopen_outgoing', 'restore_tasks', 'set_entry_status', 'set_invoice_received', 'set_outgoing_outcome', 'set_stage',
  'share_acceptance', 'update_project_details', 'update_task_progress', 'uuidv7',
  // Step 3c: recording the status, clearing "Since you last looked", live links and the logo.
  'record_status', 'open_seen_line', 'mark_all_seen', 'put_off_matters', 'open_given', 'remind_sponsor', 'ask_keeper', 'make_report_link', 'revoke_report_link', 'set_organisation_logo',
  // The paper that was given: a manager keeps the first file made of an approval, and whoever holds a link the one made for them; a file's key comes back (reports.test.ts).
  'keep_report_file', 'keep_linked_file', 'keep_given_file',
  // The same for what isn't a report, by whoever may take it along (migration 0216, living.test.ts).
  'keep_paper',
  // The code review of 24 December 2026: a manager takes back a delivery made again; it returns the row's version and refuses anyone else.
  'take_back_delivery', 'correct_payment_day',
  // Contract facts written down by hand: a manager puts another clause behind one, or none; a count comes back, and anyone else is refused (reading.test.ts).
  'take_off_quotes',
  // What a handover was accepted with becomes a task, by a manager alone; whoever accepted an item takes that back within the hour, and nobody else's is found (closure.test.ts, agile.test.ts).
  'make_exceptions_a_task', 'take_back_acceptance',
  // The new pages: whoever gave an answer takes it back the same day. It returns the task and its version, and refuses the sponsor another's (commitments.test.ts).
  'take_back_checkin',
  // An answer given without a connection is recorded with the moment it was given: only by whoever gave it, in the act that records it, and nothing comes back.
  'checkin_given',
  // The two lists of Commitments: the day somebody gives is given to whoever they name, in the act that records it; nothing comes back (told-days.test.ts).
  'tell_landing',
  // A comment, a note or a line of feedback is removed and put back by whoever may; nothing comes back, and nobody else's is found (removed-lines.test.ts).
  'remove_line', 'put_line_back',
  // The new pages: a manager takes back their own answer to the rehearsal, the same day; anyone else reads no and is refused (foresight.test.ts).
  'take_back_rehearsal_answer', 'may_take_back_rehearsal_answer',
  // Whoever changes their own name: the entries tied to their account follow it. It takes no name and no person, and a count of their own comes back (team.test.ts).
  'take_my_name_along',
  // A contract before its project: only the caller's own files, where they may start projects, opened, held and moved into the project they make (new-project-files.test.ts).
  'open_new_project_files', 'hold_new_project_files', 'move_new_project_files',
  // Step 3f: creating projects and adding their people, the organisation's members and templates, how the work runs, the
  // backlog, sprints, releases, sharing, the client's asks and answers, the stand-up, reviews and retrospectives.
  'create_project', 'add_person', 'set_organisation_settings', 'set_member_role', 'remove_member', 'set_may_create', 'save_project_template', 'retire_project_template',
  'choose_approach', 'set_agile_setup', 'set_definition_of_done', 'save_backlog_item', 'estimate_item', 'plan_item', 'order_backlog', 'order_shared',
  'move_item', 'start_sprint', 'close_sprint', 'cancel_sprint', 'share_backlog', 'unshare_backlog', 'client_request', 'open_client_decision', 'request_to_backlog',
  'mark_release_delivered', 'accept_item', 'record_item_acceptance', 'answer_standup', 'note_to_task', 'note_to_lesson', 'feedback_to_backlog',
  'feedback_to_request', 'stuck_to_issue',
  // Step 3f-b: importing from Jira and undoing an import.
  'apply_jira_import', 'record_jira_import', 'undo_jira_import',
  // Step 3f-b: converting the project, and the stand-up of continuous flow.
  'convert_approach', 'answer_flow_standup',
  // Step 3h-b: who may learn from a lesson, and the answers to a lesson offered (each refuses the sponsor).
  'set_lesson_scope', 'answer_lesson_offer', 'take_back_lesson_answer', 'lesson_to_risk', 'check_lesson_offer', 'put_back_draft',
  // Step 3h-b: the sweep deleting Ask's questions past their seven days (it refuses anyone signed in).
  'expire_questions',
  // Step 3h-a: the archive's files, its export, archiving, restoring, keeping and deleting, and the read-only guard's own grant.
  'add_archive_file', 'set_lifecycle', 'set_file_tags', 'set_file_sharing', 'set_file_details', 'set_file_thumbnail', 'keep_refused_source',
  'request_archive_export', 'finish_archive_export', 'archive_project', 'restore_project', 'set_keep_archived', 'request_project_deletion',
  'cancel_project_deletion', 'delete_project',
  // Step 3h after its review: the worker's own checks and sweeps, which refuse anyone signed in.
  'job_on_archived_project', 'expire_archive_exports',
  // Phase 4a: keeping, applying and undoing a scenario, keeping what it showed when applied, and naming a penalty's milestone (each refuses the sponsor).
  'save_scenario', 'apply_scenario', 'undo_scenario', 'keep_applied_scenario', 'set_penalty_anchor',
  // Phase 4b: keeping a rehearsal and answering it, and keeping the scenario tried on its answer, the managers' alone (each
  // refuses the sponsor).
  'start_rehearsal', 'answer_rehearsal', 'rehearsal_scenario',
  // Phase 4b: answering Not heard yet and asking for word (each refuses all but the managers), and the private review's
  // own saving and deleting, which touch only the caller's own reviews, and the names a review cannot hold, asked by
  // the project manager alone (it refuses the sponsor).
  'answer_not_heard', 'take_back_not_heard', 'ask_for_word', 'save_private_review', 'delete_private_review', 'review_names_someone',
  // Phase 5c: recording a project's portfolio figures, its managers' alone (it refuses the sponsor).
  'record_portfolio_figures',
  // Phase 5b: how a benefit is measured (the managers'), and its values, imports and verdicts: the sponsor writes only those of
  // the benefits they own (benefits.test.ts).
  'set_benefit_measure', 'record_benefit_value', 'apply_benefit_import', 'undo_benefit_import', 'record_benefit_verdict',
  // Phase 5a: preparing a closure pack, picking its items, its answers, its link and its package, and the package sweep (each refuses the sponsor but the party's answer, which refuses all but the party).
  'prepare_closure_pack', 'set_pack_items', 'answer_closure_pack', 'record_pack_answer', 'make_pack_link', 'revoke_pack_link', 'request_pack_export', 'finish_pack_export', 'expire_pack_exports',
  // Step 3g-a: writing in the team channel, one's own marks there, and the worker's sweep (each refuses the sponsor; conversation.test.ts calls them all as every role).
  'post_message', 'add_said', 'announce', 'end_announcement', 'edit_message', 'remove_message', 'pin_message', 'got_it', 'keep_place', 'set_channel',
  'add_message_file', 'drop_message_file', 'let_file_go', 'set_message_thumbnail', 'sweep_conversation',
  // Step 3g-a: what a message becomes, proposed, marked, recorded, taken back and set aside (each refuses the sponsor; conversation-records.test.ts calls them all as every role).
  'propose_record', 'save_proposals', 'say_right', 'not_a_commitment', 'dismiss_proposal', 'settle_proposal', 'undo_record', 'drop_quotes', 'log_conversation_run',
  // Who is on a running project: its managers add, correct and take back, and whoever may invite gives somebody the address they are invited at (each refuses the sponsor; team.test.ts).
  'add_company', 'correct_company', 'correct_person', 'address_person', 'take_back_person', 'take_back_company', 'take_off_project',
  // The worker's own row of a run that ended without words, for a job that is running and its attempt alone (reading.test.ts, migration 0191).
  'log_unwritten_words',
  // Migration 0195: a manager's own file is written down before it is imported, nothing comes back, and the sponsor is refused; and
  // which stored files nothing here names, for an operator outside any request: it refuses anyone signed in (kept-files.test.ts).
  'expect_import', 'unheld_file_keys',
  // The days that others' work had until a manager moved it: written by the managers, and the sponsor is refused (since.test.ts, migration 0209).
  'keep_moves',
  // What Deputy used is counted by the worker alone: it refuses anyone signed in (apps/server/test/deputy-limits.test.ts, migration 0218).
  'deputy_uses',
]);

/** How each reading function is called: with every project, task, entry, decision, person or document it takes. */
async function calls(): Promise<Record<string, [string, unknown[]][]>> {
  const ids = async (text: string) => (await owner.query(text)).rows.map((r) => r.id as string);
  const project = DEMO.project;
  const tasks = await ids(`select id from plan_task where project_id = '${project}'`);
  const entries = await ids(`select id from register_entry where project_id = '${project}'`);
  const decisions = await ids(`select id from decision where project_id = '${project}'`);
  const people = Object.values(P);
  const docs = [DEMO.docContract, DEMO.docAnnex];
  const parties = [DEMO.partyUs, DEMO.partyClient, DEMO.partyVendor];
  const documents = await ids(`select id from plan_document where project_id = '${project}'`);
  const reports = await ids(`select outgoing_id as id from report where project_id = '${project}'`);
  const subjects = (await owner.query('select distinct subject_type, subject_id from comment where project_id = $1', [project])).rows as { subject_type: string; subject_id: string }[];
  const wgTasks = await ids(`select id from plan_task where project_id = '${WG.project}'`);
  const one = (sql: string, args: unknown[] = []) => [[sql, args]] as [string, unknown[]][];
  const each = (sql: string, list: string[], extra: unknown[] = []) => list.map((id) => [sql, [id, ...extra]] as [string, unknown[]]);
  return {
    // A milestone the client accepted counts as done for whoever reads the plan: that it is accepted, and nothing else (migration 0127).
    accepted_milestones: one('select * from app.accepted_milestones($1)', [project]),
    can_see_project: one('select app.can_see_project($1) as r', [project]),
    // A milestone delivered and waiting for its party, with the day it was delivered, and nothing else of the acceptance (E168).
    delivered_milestones: one('select * from app.delivered_milestones($1)', [project]),
    // Whether Deputy is writing something: told to the managers alone (migration 0187).
    deputy_at_work: [...each("select app.deputy_at_work('draft_report', $1) as r", reports), ...one("select app.deputy_at_work('suggest_approach', $1) as r", [project])],
    // How much Deputy has used today for the caller's organisation: one sum, and nobody's questions (migration 0218).
    deputy_used: one('select app.deputy_used() as r'),
    document_access: each('select app.document_access($1) as r', docs),
    guest_party: one('select app.guest_party($1) as r', [project]),
    // Whether a person can answer for themselves: they have an account, and it is on the project (migration 0188).
    has_account: each('select app.has_account($1) as r', people),
    holds_ra: one('select app.holds_ra($1, $2) as r', [project, 'deliverable:solution design document']),
    in_my_party: each('select app.in_my_party($1, $2) as r', people, [project]),
    is_me: each('select app.is_me($1) as r', people),
    // Whether the key date's milestone is done, and the day, which the sponsor's home gives too.
    key_date_done: one('select * from app.key_date_done($1)', [project]),
    is_project_manager: one('select app.is_project_manager($1) as r', [project]),
    manages_document_project: each('select app.manages_document_project($1) as r', docs),
    manages_project: one('select app.manages_project($1) as r', [project]),
    // The names of the migration files the database has had, for the server's own check that it is ready (0166): never a row of anyone's.
    migrations_applied: one('select * from app.migrations_applied() as name'),
    my_org_ids: one('select * from app.my_org_ids()'),
    // Their own work that others' new days moved: our own team's and managers' alone, so nothing for the sponsor (migration 0209).
    my_moves: one("select * from app.my_moves($1, now() - interval '30 days')", [project]),
    my_party_acceptances: one('select * from app.my_party_acceptances($1)', [project]),
    my_party_asked: one('select * from app.my_party_asked($1)', [project]),
    // The number a paper carries, worked out from what it is given: it reads no table (migration 0173).
    paper_number: one('select app.paper_number($1, $2, 1) as r', ['change_request', JSON.stringify({ request: { number: 3 } })]),
    my_party_commitments: one('select * from app.my_party_commitments($1)', [project]),
    my_party_deadlines: one('select * from app.my_party_deadlines($1)', [project]),
    my_party_delivered: one('select * from app.my_party_delivered($1)', [project]),
    my_party_done_days: one('select * from app.my_party_done_days($1)', [project]),
    my_party_links: one('select * from app.my_party_links($1)', [project]),
    // The client's terms, nobody else's; and a task deleted in the last day, by its name, as the plan names it.
    my_party_terms: one('select * from app.my_party_terms($1)', [project]),
    deleted_task: each('select * from app.deleted_task($1)', tasks),
    my_pending_invitations: one('select * from app.my_pending_invitations()'),
    // Whether an invitation sent to their own confirmed address was withdrawn, and of anybody else's only no (migration 0186).
    invitation_withdrawn: one('select app.invitation_withdrawn($1) as r', [project]),
    // Whether a day may be given to somebody, for the panel that says who will read it (migration 0208, told-days.test.ts).
    may_be_told: each('select app.may_be_told($1) as r', people),
    names_me: one('select app.names_me($1, $2) as r', [P.yousef, [P.dana]]),
    // The next progress report's date, for the owner's "Still likely" (migration 0024): a date, nothing of the rules behind it.
    // Whether 14 days have gone since the moment it is given, and nothing about anyone's file (migration 0211).
    new_project_file_over: one('select app.new_project_file_over(now()) as r'),
    next_report_date: one('select app.next_report_date($1, $2) as r', [project, TODAY]),
    on_our_side: each('select app.on_our_side($1, $2) as r', people, [project]),
    open_date_conflicts: one('select app.open_date_conflicts($1) as r', [project]),
    org_id: one('select app.org_id() as r'),
    org_role: one('select app.org_role() as r'),
    party_visible: each('select app.party_visible($1) as r', parties),
    project_role: one('select app.project_role($1) as r', [project]),
    proposable_columns: one('select app.proposable_columns($1) as r', ['register_entry']),
    readiness_evidence: one('select app.readiness_evidence($1) as r', [project]),
    reads_link_end: each("select app.reads_link_end('register_entry', $1, $2) as r", entries, [project]),
    reads_plan_version: each('select app.reads_plan_version($1, false) as r', documents),
    register_role: one('select app.register_role($1) as r', [project]),
    runs_project: one('select app.runs_project($1) as r', [project]),
    sees_plan: one('select app.sees_plan($1) as r', [project]),
    sees_readiness: one('select app.sees_readiness($1) as r', [project]),
    // The day each stage behind the project was left, which stands with the stages' checks (migration 0207).
    stages_left: one('select * from app.stages_left($1)', [project]),
    // The task each deliverable is handed over with, read as whoever asks: a manager's rows (migration 0207).
    deliverable_tasks: one('select * from app.deliverable_tasks($1)', [project]),
    shared_outgoing: one('select * from app.shared_outgoing($1)', [project]),
    shared_stakeholders: one('select * from app.shared_stakeholders($1)', [project]),
    task_history: each('select * from app.task_history($1)', tasks),
    // The days that were given to the caller, and never to the sponsor (migration 0208, told-days.test.ts).
    told_days: one('select * from app.told_days($1)', [project]),
    decision_runs: each('select app.decision_runs($1) as r', decisions),
    entry_checkin_source: each('select * from app.entry_checkin_source($1)', entries),
    decision_checkin_source: each('select * from app.decision_checkin_source($1)', decisions),
    user_id: one('select app.user_id() as r'),
    user_visible: each('select app.user_visible($1) as r', Object.values(DEMO.users).map((u) => u.id)),
    jsonb_date: one("select app.jsonb_date('\"2027-03-10\"') as r"),
    jsonb_date_or_null: one("select app.jsonb_date_or_null('null') as r"),
    // Project memory runs as the caller: the sponsor finds confirmed entries and shared stakeholder rows, nothing else, and no message by its words.
    search_memory: ['Annex', 'booking flow', 'Salma', 'Dana', 'الاستضافه', 'section 5', 'draft', 'delays'].map((words) => ['select * from app.search_memory($1, $2)', [project, words]] as [string, unknown[]]),
    register_draft_runs: one('select * from app.register_draft_runs($1)', [project]),
    fold: one("select app.fold('الإشعار') as r"),
    arabic_light: one("select app.arabic_light('الاستضافه') as r"),
    jsonb_strings: one(`select app.jsonb_strings('{"a": "words"}') as r`),
    search_vector: one("select app.search_vector('Annex A') as r"),
    search_query: one("select app.search_query('Annex') as r"),
    canonical_json: one(`select app.canonical_json('{"b": 1, "a": 2}') as r`),
    fold_plain: one("select app.fold_plain(' a  b ') as r"),
    fact_key: one(`select app.fact_key('deliverable', '{"title": "A"}') as r`),
    fact_hash: one(`select app.fact_hash('deliverable', '{"title": "A"}') as r`),
    // Step 3c: what the sponsor's home and Report ask for.
    project_status: one('select * from app.project_status($1)', [project]),
    status_reader: one('select app.status_reader($1) as r', [project]),
    status_changes: one('select * from app.status_changes($1, null)', [project]),
    status_evidence: one('select * from app.status_evidence($1, $2)', [project, TODAY]),
    // Phase 4a: the progress history, read as the Schedule is, and the outside view, the managers' only (migrations 0100 and 0101).
    progress_at: each('select app.progress_at($1, $2) as r', tasks, [TODAY]),
    percent_before_done: each('select app.percent_before_done($1) as r', tasks),
    forecast_inputs: one('select app.forecast_inputs($1, $2) as r', [project, TODAY]),
    outside_view: one('select app.outside_view($1) as r', [project]),
    report_rule_dates: one('select app.report_rule_dates($1) as r', [project]),
    budget_summary: one('select * from app.budget_summary($1)', [project]),
    changes_since: one('select * from app.changes_since($1, null)', [project]),
    visit_seen: one("select * from app.visit_seen($1, 'sponsor_home')", [project]),
    // A file of something that was sent to them, by its key alone: who may take one along is in closure.test.ts.
    kept_paper: one("select * from app.kept_paper($1, null, 'pdf', 'en', null)", [DEMO.project]),
    shared_outgoing_sent_at: one('select * from app.shared_outgoing_sent_at($1)', [project]),
    reads_comment_subject: subjects.map((s) => ['select app.reads_comment_subject($1, $2, $3) as r', [s.subject_type, s.subject_id, project]] as [string, unknown[]]),
    snapshot_of: one('select app.snapshot_of($1, $2) as r', [WRITTEN.snapshot, project]),
    is_latest_snapshot: one('select app.is_latest_snapshot($1, $2) as r', [WRITTEN.snapshot, project]),
    is_project_sponsor: each('select app.is_project_sponsor($1, $2) as r', people, [project]),
    report_is_draft: each('select app.report_is_draft($1) as r', reports),
    comment_subject_in: subjects.map((s) => ['select app.comment_subject_in($1, $2, $3, null) as r', [s.subject_type, s.subject_id, project]] as [string, unknown[]]),
    reads_report: each('select app.reads_report($1, $2) as r', reports, [project]),
    report_comment_readers: each('select * from app.report_comment_readers($1, $2)', reports, [project]),
    report_share_refusals: each('select * from app.report_share_refusals($1)', reports),
    report_by_link: one('select * from app.report_by_link($1)', [REPORTS.token]),
    report_corrected: one('select * from app.report_corrected($1)', [REPORTS.monthly]),
    report_file_by_link: one("select * from app.report_file_by_link($1, 'en')", [REPORTS.token]),
    given_report_file: reports.map((id) => ["select * from app.given_report_file($1, $2, 'en')", [project, id]] as [string, unknown[]]),
    report_rules_to_sweep: one('select * from app.report_rules_to_sweep()'),
    manages_any_project: one('select app.manages_any_project() as r'),
    valid_recipients: one(`select app.valid_recipients('[{"name": "Omar Saleh", "party": "Sarab Systems"}]') as r`),
    valid_template_fields: one("select app.valid_template_fields('{org.name}') as r"),
    valid_report_query: one(`select app.valid_report_query('{"measures": ["tasks"], "period": "this_month"}') as r`),
    // Step 3f, on Wadi Ghaim refill app: the sponsor reads the plan, sprints, releases and reviews there, and no stand-up or retrospective.
    can_create_project: one('select app.can_create_project() as r'),
    project_templates: one('select * from app.project_templates()'),
    valid_lines: one(`select app.valid_lines('["A line."]', 12, 200) as r`),
    valid_template_outline: one(`select app.valid_template_outline('[{"name": "A", "level": 0, "kind": "task", "duration": 1}]', '[]') as r`),
    valid_template_setup: one('select app.valid_template_setup(null) as r'),
    valid_stuck: one(`select app.valid_stuck('[]') as r`),
    rank_between: one("select app.rank_between('a', 'b') as r"),
    works_in_sprints: one('select app.works_in_sprints($1) as r', [WG.project]),
    column_for: one("select app.column_for($1, 'done') as r", [WG.project]),
    under_sprint_phase: each('select app.under_sprint_phase($1) as r', wgTasks),
    runs_sprints: one('select app.runs_sprints($1) as r', [WG.project]),
    is_product_owner: one('select app.is_product_owner($1) as r', [WG.project]),
    reads_team_records: one('select app.reads_team_records($1) as r', [WG.project]),
    sprint_state: each('select app.sprint_state($1, $2) as r', Object.values(WG.sprints), [WG.project]),
    shared_backlog: one('select * from app.shared_backlog($1)', [WG.project]),
    shared_releases: one('select * from app.shared_releases($1)', [WG.project]),
    shared_setup: one('select * from app.shared_setup($1)', [WG.project]),
    my_requests: one('select * from app.my_requests($1)', [WG.project]),
    // The rule that dates a client's request, for whoever records one: the managers and the client's product owner. No row for the sponsor.
    request_rule: one('select * from app.request_rule($1)', [WG.project]),
    standup_summary: each('select * from app.standup_summary($1, $2)', Object.values(WG.sprints), [TODAY]),
    my_retro_notes: one('select app.my_retro_notes($1) as r', [WG.retrospective]),
    jira_item: each('select * from app.jira_item($1)', wgTasks),
    // Step 3f-b: how the work runs, whether a sprint's records may change, and the stand-up of continuous flow.
    works_agile: one('select app.works_agile($1) as r', [WG.project]),
    work_cadence: one('select app.work_cadence($1) as r', [WG.project]),
    records_open: each('select app.records_open($1, $2) as r', Object.values(WG.sprints), [WG.project]).map(([sql, [sprint]]) => [sql, [WG.project, sprint]] as [string, unknown[]]),
    standup_said: each('select app.standup_said($1) as r', forbidden.standupIds),
    flow_standup_summary: one('select * from app.flow_standup_summary($1, $2)', [WG.project, TODAY]),
    // Step 3h-b: the organisation's lessons, those offered to a project, the Library and its checks.
    tags_ok: one("select app.tags_ok('{hosting}') as r"),
    tags_text: one("select app.tags_text('{hosting}') as r"),
    cost_or_saving_ok: one("select app.cost_or_saving_ok('null') as r"),
    reads_knowledge: one('select app.reads_knowledge() as r'),
    knowledge_fields_ok: one("select app.knowledge_fields_ok('guide', '{}') as r"),
    edits_knowledge: one('select app.edits_knowledge($1) as r', [project]),
    knowledge_target_project: each("select app.knowledge_target_project('register_entry', $1) as r", entries),
    reads_knowledge_target: each("select app.reads_knowledge_target('register_entry', $1) as r", entries),
    org_lessons: one("select * from app.org_lessons(null, '{}')"),
    lesson_offers: one('select * from app.lesson_offers($1)', [project]),
    search_library: one("select * from app.search_library('hosting')"),
    // One search everywhere runs as the caller: the sponsor finds what project memory gives them, the organisation's lessons and the Library.
    search_everywhere: ['Annex', 'booking flow', 'Salma', 'Dana', 'hosting', 'الاستضافه', 'section 5', 'draft', 'delays'].map((words) => ['select * from app.search_everywhere($1)', [words]] as [string, unknown[]]),
    wadi_ghaim: [
      ['select * from app.changes_since($1, null)', [WG.project]],
      ['select app.readiness_evidence($1) as r', [WG.project]],
      ['select * from app.status_evidence($1, $2)', [WG.project, TODAY]],
      ['select * from app.status_changes($1, null)', [WG.project]],
      ['select * from app.project_status($1)', [WG.project]],
      ['select * from app.my_party_commitments($1)', [WG.project]],
      ...wgTasks.map((id) => ['select * from app.task_history($1)', [id]] as [string, unknown[]]),
    ],
    // Phase 4a: What if's check of a scenario's changes, and the plan's fingerprint and versions, which name no one.
    // How many of the caller's own questions Deputy has yet to answer (migration 0218).
    questions_waiting: one('select app.questions_waiting() as r'),
    scenario_changes_ok: one("select app.scenario_changes_ok('[]') as r"),
    plan_fingerprint: one('select app.plan_fingerprint($1) as r', [project]),
    scenario_basis: one('select app.scenario_basis($1) as r', [project]),
    scenario_records: one('select app.scenario_records($1) as r', [project]),
    // Step 3h-a: the archive's index under the sponsor's own rules, and what it reads about archiving.
    archive_items: one('select * from app.archive_items($1)', [project]),
    project_archived: one('select app.project_archived($1) as r', [project]),
    stage_at: one('select app.stage_at($1, now()) as r', [project]),
    // The day a moment was where a project they read is.
    day_in_project: one('select app.day_in_project($1, now()) as r', [project]),
    file_versions: each('select * from app.file_versions($1)', docs),
    // Phase 4b: whether a rehearsal is held and whether work has started, a yes or no each, about no person.
    rehearsal_held: one('select app.rehearsal_held($1) as r', [project]),
    work_started: one('select app.work_started($1) as r', [project]),
    archived_guests: one('select * from app.archived_guests($1)', [project]),
    // Whom an owner or admin may name to manage a project they restore: nobody else is told.
    restore_managers: one('select * from app.restore_managers($1)', [project]),
    archived_projects: one('select * from app.archived_projects()'),
    projects_to_delete: one('select * from app.projects_to_delete(null)'),
    // Whether an action is someone else's question: a yes or no, never the row.
    others_question: one('select app.others_question($1) as r', [project]),
    // Phase 4b: whether an action is someone else's suggested habit, the same.
    others_habit: one('select app.others_habit($1) as r', [project]),
    fold_tag: one("select app.fold_tag('الموافقات') as r"),
    valid_tags: one("select app.valid_tags(array['hosting']) as r"),
    // Phase 4b: Not heard yet's facts are the managers' alone; the sponsor's own asks for word, none; working days on the calendar.
    not_heard: one('select * from app.not_heard($1)', [project]),
    my_word_requests: one('select * from app.my_word_requests($1)', [project]),
    add_working_days: one("select app.add_working_days($1, '2027-03-10', 10) as r", [project]),
    // Phase 5c: whether the caller leads the organisation, and the portfolio's fixed keys and their check: no row of anyone.
    leads_organisation: one('select app.leads_organisation() as r'),
    portfolio_figure_keys: one('select app.portfolio_figure_keys() as r'),
    // A digest of what was recorded about a project, for its managers alone: nothing for the sponsor.
    project_changes: one('select app.project_changes($1) as r', [project]),
    valid_portfolio_figures: one('select app.valid_portfolio_figures($1::jsonb) as r', ['{"risksOpen": 1}']),
    // Phase 5's join: benefits across the organisation, counts by state for the leaders alone; the sponsor gets no row.
    portfolio_benefits: one('select * from app.portfolio_benefits()'),
    // Phase 5b: each confirmed benefit with its values and newest verdict, the day measuring starts, a measure's shape, and its keys.
    benefit_states: one('select * from app.benefit_states($1)', [project]),
    benefit_start_milestone: one('select app.benefit_start_milestone($1) as r', [project]),
    benefit_started_on: one("select app.benefit_started_on($1, '{}'::jsonb) as r", [project]),
    // The day a milestone was done, by recorded evidence: a date of the Schedule they read, never a person's.
    milestone_done_on: one('select app.milestone_done_on($1) as r', [planId('sdd')]),
    valid_benefit_measure: one('select app.valid_benefit_measure(\'{"unit": "%"}\'::jsonb) as r'),
    benefit_measure_keys: one('select app.benefit_measure_keys() as r'),
    // Whether their own transaction holds the measure's grant: a yes or no about themselves.
    benefit_measure_granted: one('select app.benefit_measure_granted() as r'),
    // Phase 5a: a closure pack read through the pack, and through a link's token, which opens nothing else; what of it the team and observers
    // do not read, and whether a package still serves, both the managers' alone.
    reads_pack: each('select app.reads_pack($1) as r', reports),
    pack_items_unread: each('select * from app.pack_items_unread($1)', reports),
    pack_export_problem: each('select app.pack_export_problem($1) as r', reports),
    pack_items_hold: each('select app.pack_items_hold($1) as r', reports),
    pack_items: each('select * from app.pack_items($1)', reports),
    pack_answer: each('select * from app.pack_answer($1)', reports),
    pack_item_access: each('select * from app.pack_item_access($1, $1)', reports),
    pack_by_link: one('select * from app.pack_by_link($1)', [REPORTS.token]),
    pack_item_by_link: one('select * from app.pack_item_by_link($1, $2)', [REPORTS.token, project]),
    pack_document_by_link: one('select * from app.pack_document_by_link($1)', [REPORTS.token]),
    pack_link_holds: one('select * from app.pack_link_holds($1)', [REPORTS.token]),
    pack_link_answer: one('select * from app.pack_link_answer($1)', [REPORTS.token]),
    pack_approval: each('select * from app.pack_approval($1)', reports),
    // Step 3g-a: the team channel is not the sponsor's: a no each, no name of who reads it, and nothing found in it.
    reads_team_channel: one('select app.reads_team_channel($1) as r', [project]),
    reads_channel: one('select app.reads_channel($1) as r', [TALK.channel]),
    writes_channel: one('select app.writes_channel($1) as r', [TALK.channel]),
    my_channel_ids: one('select * from app.my_channel_ids()'),
    conversation_runs: one('select * from app.conversation_runs($1)', [TALK.channel]),
    messages_to_read_again: one('select * from app.messages_to_read_again($1, 0)', [TALK.channel]),
    channel_reader: one('select * from app.channel_reader($1)', [TALK.channel]),
    channel_readers: [null, TALK.channel].map((channel) => ['select * from app.channel_readers($1, $2)', [project, channel]] as [string, unknown[]]),
    // Read as the caller: of a message or a card they do not read, no card, no mark of its words and no one who said it.
    card_on: one("select app.card_on($1, 'commitment') as r", [TALK.message]),
    words_mark: one('select app.words_mark(array[$1::uuid]) as r', [TALK.message]),
    message_records: one('select app.message_records($1) as r', [TALK.message]),
    named_words: one("select app.named_words('words', '[]') as r"),
    says_it: one('select app.says_it(p) as r from message_proposal p'),
    same_thing: one("select app.same_thing('commitment', 'task') as r"),
    people_named: one('select * from app.people_named($1, array(select pe.id from person pe where pe.project_id = $1))', [project]),
    tasks_named: one('select * from app.tasks_named($1, array(select t.id from plan_task t where t.project_id = $1))', [project]),
    search_messages: ['section 5', 'draft', 'delays'].map((words) => ['select * from app.search_messages($1, $2)', [project, words]] as [string, unknown[]]),
    pack_offerable: docs.map((doc) => ["select app.pack_offerable($1, $2, 'source', $3) as r", [project, DEMO.partyClient, doc]] as [string, unknown[]]),
  };
}

/** A run of six words or more of a check-in note, found anywhere in what was read, compared as the scrub compares them. */
const sharesSixWords = (text: string, note: string) => sharesWordRun(text, note, 6);

describe('the sponsor reads no one else’s confidence', () => {
  it('every table and view Omar Saleh can read holds no other person’s check-in, prompt, assessment, draft or proposal', async () => {
    const read: Record<string, Record<string, unknown>[]> = {};
    await app.as(U.omar.id, DEMO.org, async (q: Query) => {
      for (const { table, columns } of await readable()) read[table] = await q(`select ${columns.join(', ')} from ${table}`);
    });
    expect(Object.keys(read)).toEqual(
      expect.arrayContaining([
        'commitment_checkin', 'register_entry', 'risk_register', 'raid_log', 'decision', 'people_prompt', 'progress_draft',
        'status_snapshot', 'status_note', 'last_seen', 'report', 'report_figure', 'report_link', 'report_template', 'saved_report', 'comment',
        'agile_setup', 'board_column', 'sprint', 'release', 'item_state', 'item_acceptance', 'backlog_share', 'standup_answer', 'standup_issue', 'sprint_review',
        'review_feedback', 'retrospective', 'retro_note', 'project_template',
      ]),
    );
    // The status reaches the sponsor through app.project_status only, and reports through app.shared_outgoing.
    for (const table of ['status_snapshot', 'report', 'report_figure', 'report_link', 'report_template']) expect([table, read[table]]).toEqual([table, []]);
    // No stand-up answer and no retrospective, of any sprint.
    for (const table of ['standup_answer', 'standup_issue', 'retrospective', 'retro_note']) expect([table, read[table]]).toEqual([table, []]);
    // No row of the team channel.
    for (const table of CONVERSATION_TABLES) expect([table, read[table]]).toEqual([table, []]);
    // The plan of Wadi Ghaim refill app, its sprints, releases and reviews, which hold no one's confidence.
    for (const table of ['sprint', 'release', 'board_column', 'item_state', 'sprint_review', 'review_feedback']) expect([table, read[table]!.length > 0]).toEqual([table, true]);
    // Only their own check-in, and no one's progress draft or people prompt.
    expect(read.commitment_checkin!.map((r) => r.id)).toEqual([ownCheckin]);
    expect(read.progress_draft).toEqual([]);
    expect(read.people_prompt).toEqual([]);
    expect(read.stakeholder).toEqual([]);
    expect(read.stakeholder_assessment).toEqual([]);
    expect(read.register_proposal).toEqual([]);
    // No slip decision: not the one naming Omar, and not any other.
    expect(read.decision!.filter((d) => d.kind === 'slip')).toEqual([]);
    const text = JSON.stringify(read);
    expect(text).not.toContain(SLIP);
    for (const id of [...forbidden.checkinIds, ...forbidden.promptIds, ...forbidden.assessmentIds, ...forbidden.draftIds, ...forbidden.proposalIds, ...forbidden.standupIds, ...forbidden.retroIds]) {
      expect(text, id).not.toContain(id);
    }
    for (const note of forbidden.notes) expect(sharesSixWords(text, note), note).toBe(false);
    for (const words of forbidden.teamWords) expect(sharesSixWords(text, words) || text.includes(words), words).toBe(false);
    // No column anywhere hands the sponsor a confidence level tied to a person, apart from their own check-in.
    for (const [table, rows] of Object.entries(read)) {
      for (const row of rows) {
        if (table === 'commitment_checkin') continue;
        expect([table, 'confidence' in row && row.confidence !== null]).toEqual([table, false]);
      }
    }
  });

  it('every function Omar can call that reads returns no other person’s check-in, confidence, prompt, assessment, draft or proposal', async () => {
    const executable = (
      await owner.query(
        "select distinct p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' and has_function_privilege('almodeer_app', p.oid, 'EXECUTE')",
      )
    ).rows.map((r) => r.name as string);
    const plan = await calls();
    // Each function the role can reach is either called here or listed as one that only writes.
    expect(executable.filter((f) => !WRITES.has(f) && !(f in plan))).toEqual([]);
    const results: Record<string, unknown[]> = {};
    await app.as(U.omar.id, DEMO.org, async (q: Query) => {
      for (const [name, list] of Object.entries(plan)) {
        results[name] = [];
        for (const [sql, args] of list) results[name]!.push(...(await q(sql, args)));
      }
    });
    const text = JSON.stringify(results);
    for (const id of [...forbidden.checkinIds, ...forbidden.promptIds, ...forbidden.assessmentIds, ...forbidden.draftIds, ...forbidden.proposalIds, ...forbidden.standupIds, ...forbidden.retroIds]) {
      expect(text, id).not.toContain(id);
    }
    for (const note of forbidden.notes) expect(sharesSixWords(text, note), note).toBe(false);
    for (const words of forbidden.teamWords) expect(sharesSixWords(text, words) || text.includes(words), words).toBe(false);
    // The stand-up's summary and the retrospective's notes are the team's: nothing reaches the sponsor.
    expect([results.standup_summary, results.my_retro_notes, results.flow_standup_summary]).toEqual([[], [], []]);
    expect(results.standup_said!.every((r) => (r as { r: boolean | null }).r === null)).toBe(true);
    // Nor whether Deputy is writing for the managers, whatever is under way.
    expect(results.deputy_at_work!.length).toBeGreaterThan(1);
    expect(results.deputy_at_work!.every((r) => (r as { r: boolean }).r === false)).toBe(true);
    // Nor of the team channel: not that there is one, who reads it, or a word found in it.
    expect([results.reads_team_channel, results.reads_channel, results.writes_channel]).toEqual([[{ r: false }], [{ r: false }], [{ r: false }]]);
    expect([results.my_channel_ids, results.channel_reader, results.channel_readers, results.people_named, results.tasks_named, results.search_messages, results.messages_to_read_again]).toEqual([[], [], [], [], [], [], []]);
    // A manager is told the message to read again, so the sponsor's empty answer is a refusal.
    expect(await app.as(U.layla.id, DEMO.org, (q: Query) => q(...plan.messages_to_read_again![0]!))).toEqual([{ id: TALK.message, beside: [TALK.announcement] }]);
    expect([...results.search_memory!, ...results.search_everywhere!].filter((r) => (r as { kind?: string }).kind === 'message')).toEqual([]);
    expect(results.archive_items!.filter((r) => (r as { item_type?: string }).item_type === 'conversation_file')).toEqual([]);
    expect(results.status_evidence!.length + (results.wadi_ghaim as unknown[]).filter((r) => (r as Record<string, unknown>).evidence).length).toBe(0);
    expect(results.entry_checkin_source).toEqual([]);
    expect(results.decision_checkin_source).toEqual([]);
    expect(text).not.toMatch(/"confidence":"(sure|likely|at_risk|will_miss)"/);
    // The task history shows the sponsor their own check-in and no one else's, and no event of a
    // letter, a quality check or a decision: not Deputy's draft letter, not the draft check, not the slip.
    const history = results.task_history as { action: string; details: { person?: string } }[];
    const checkIns = history.filter((h) => h.action === 'commitment.check_in');
    expect(checkIns.map((h) => h.details.person)).toEqual([P.omar]);
    expect(history.filter((h) => /^(raci_assignment|quality_check|decision)\./.test(h.action))).toEqual([]);
    expect(text).not.toContain(SLIP);
    expect(results.decision_runs!.every((r) => (r as { r: number }).r === 0)).toBe(true);
    // Benefits across the organisation are the leaders' counts: the sponsor reads none of them.
    expect(results.portfolio_benefits).toEqual([]);
    // The stakeholders shared with the sponsor rate no one on our side.
    for (const s of results.shared_stakeholders as { our_side: boolean; influence: string | null; interest: string | null }[]) {
      if (s.our_side) expect([s.influence, s.interest]).toEqual([null, null]);
    }
  });

  it('Omar neither writes down a file for an import nor asks which stored files nothing names, and Layla does only the first', async () => {
    const writeDown = (who: string, project: string) => app.as(who, DEMO.org, (q: Query) => q('select app.expect_import($1, $2)', [project, `${DEMO.org}/${'a'.repeat(64)}`]));
    const ask = (who: string) => app.as(who, DEMO.org, (q: Query) => q('select * from app.unheld_file_keys($1)', [[`${DEMO.org}/${'a'.repeat(64)}`]]));
    await expect(writeDown(U.omar.id, DEMO.project)).rejects.toThrow('only the project\'s managers import into it');
    await expect(ask(U.omar.id)).rejects.toThrow('only an operator looks over the stored files');
    await expect(ask(U.layla.id)).rejects.toThrow('only an operator looks over the stored files');
    await expect(writeDown(U.layla.id, DEMO.project)).resolves.toHaveLength(1);
  });

  it('app.project_status gives Omar exactly what it gives Layla Haddad, apart from the reasons still building up, and its confidence reason is a count', async () => {
    const status = (id: string) => app.as(id, DEMO.org, async (q) => (await q('select * from app.project_status($1)', [DEMO.project]))[0]!);
    const layla = await status(U.layla.id);
    const omar = await status(U.omar.id);
    const counting = (layla.reasons as { counting: boolean }[]).filter((r) => r.counting);
    expect(omar).toEqual({ ...layla, reasons: counting });
    // Layla reads the confidence reason building up: its key, its count and its first day, and nothing behind it.
    const confidence = (layla.reasons as Record<string, unknown>[]).find((r) => r.key === 'owed_work_at_risk');
    expect(confidence).toEqual({ key: 'owed_work_at_risk', count: 1, counting: false, from: TODAY });
    // The evidence it was computed from is the managers' alone, and counts confidence per day, with no task and no person.
    expect(await app.as(U.omar.id, DEMO.org, async (q) => q('select evidence from app.status_evidence($1, $2)', [DEMO.project, TODAY]))).toEqual([]);
    const evidence = await app.as(U.layla.id, DEMO.org, async (q) => (await q('select evidence from app.status_evidence($1, $2)', [DEMO.project, TODAY]))[0]!.evidence);
    expect((evidence as { confidence: unknown[] }).confidence).toEqual([{ on: '2027-03-03', count: 0 }, { on: TODAY, count: 1 }]);
    const text = JSON.stringify(evidence);
    for (const person of Object.values(P)) expect(text).not.toContain(person);
  });

  it('the sponsor’s home holds the questions Layla asked them, and Omar answers them without reading anyone’s check-in', async () => {
    await app.as(U.omar.id, DEMO.org, async (q) => {
      const asked = await q('select id, asks, question, context, options from decision where addressed_to_person_id is not null order by decide_by');
      expect(asked.map((d) => d.id)).toEqual([REPORTS.secondDeveloper, REPORTS.interfaceSpecification]);
      await q("select app.decide_decision($1, (select version from decision where id = $1), 'approve', 'Yes, for eight weeks.', '{}', null, null, '{}', $2)", [
        REPORTS.secondDeveloper, TODAY,
      ]);
      const text = JSON.stringify(await q('select * from app.changes_since($1, null)', [DEMO.project]));
      for (const id of forbidden.checkinIds) expect(text).not.toContain(id);
      expect(text).not.toMatch(/commitment|check_in/);
    });
  });

  it('Omar approves without a reason, and nothing else is decided without one (migration 0203)', async () => {
    const answer = (q: Query, id: string, option: string, reason: string | null) =>
      q("select app.decide_decision($1, (select version from decision where id = $1), $2, $3, '{}', null, null, '{}', $4)", [id, option, reason, TODAY]);
    await app.as(U.omar.id, DEMO.org, async (q) => {
      const [escalated] = await q('select asks, options from decision where id = $1', [REPORTS.interfaceSpecification]);
      expect(escalated!.asks).toBe('escalate');
      for (const [id, option] of [[REPORTS.secondDeveloper, 'decline'], [REPORTS.interfaceSpecification, 'take_on'], [REPORTS.interfaceSpecification, 'back_to_project']] as const) {
        await q('savepoint s');
        await expect(answer(q, id, option, null), option).rejects.toThrow(/with its reason/);
        await q('rollback to savepoint s');
        await expect(answer(q, id, option, '  '), option).rejects.toThrow(/with its reason/);
        await q('rollback to savepoint s');
      }
      await answer(q, REPORTS.secondDeveloper, 'approve', null);
      expect(await q('select status, chosen_option, reason from decision where id = $1', [REPORTS.secondDeveloper])).toEqual([{ status: 'decided', chosen_option: 'approve', reason: null }]);
    });
    // The project manager records an approval for the sponsor with its reason, as ever.
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await expect(answer(q, REPORTS.secondDeveloper, 'approve', null)).rejects.toThrow(/with its reason/);
    });
  });

  it('the issue drafted from Dana Yassin’s check-in shows Omar neither the check-in nor its words', async () => {
    await app.as(U.omar.id, DEMO.org, async (q) => {
      const [issue] = await q('select title, description, note, fields, refs from register_entry where id = $1', [FIXTURE.issue]);
      expect(issue!.title).toBe(TITLES.bookingFlow);
      const note = (await owner.query('select note from commitment_checkin where id = $1', [SEEDED.danaCheckin])).rows[0].note as string;
      expect(sharesSixWords(JSON.stringify(issue), note)).toBe(false);
      expect(JSON.stringify(issue)).not.toMatch(/at.risk|will.miss|\bsure\b|likely/i);
      await expect(q('select source_checkin_id from register_entry where id = $1', [FIXTURE.issue])).rejects.toThrow(/permission denied/);
    });
  });

  it('Omar is never named on a slip: adding the sponsor to its people, or as someone who agreed when deciding it, is refused in plain words', async () => {
    const slip = '01a2309f-0000-7000-8000-0000000000f2';
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q('savepoint s');
      await expect(
        q(
          `insert into decision (id, org_id, project_id, kind, question, task_id, involved_person_ids, options, raised_on, created_by)
           values ($1, $2, $3, 'slip', 'Production environment ready', $4, $5, '[]', $6, $7)`,
          [slip, DEMO.org, DEMO.project, planId('hosting'), [P.yousef, P.omar], TODAY, U.layla.id],
        ),
      ).rejects.toThrow(/sponsorOnSlip/);
      await q('rollback to savepoint s');
      const options = JSON.stringify([{ id: 'move_date', label: 'move_date', origin: 'code', consequence: null }]);
      await q(
        `insert into decision (id, org_id, project_id, kind, question, task_id, involved_person_ids, options, raised_on, created_by)
         values ($1, $2, $3, 'slip', 'Production environment ready', $4, $5, $6, $7, $8)`,
        [slip, DEMO.org, DEMO.project, planId('hosting'), [P.yousef], options, TODAY, U.layla.id],
      );
      await q('savepoint s');
      await expect(q('update decision set involved_person_ids = involved_person_ids || $2::uuid where id = $1', [slip, P.omar])).rejects.toThrow(/sponsorOnSlip/);
      await q('rollback to savepoint s');
      await expect(
        q("select app.decide_decision($1, 1, 'move_date', 'The hospital is late.', $2, null, '2027-05-14', '{}', $3)", [slip, [P.omar], TODAY]),
      ).rejects.toThrow(/sponsorOnSlip/);
      await q('rollback to savepoint s');
      // Anyone else may be named, and a general decision may name the sponsor.
      await q("select app.decide_decision($1, 1, 'move_date', 'The hospital is late.', $2, null, '2027-05-14', '{}', $3)", [slip, [P.yousef], TODAY]);
      await q(
        `insert into decision (id, org_id, project_id, kind, question, involved_person_ids, options, raised_on, created_by)
         values (app.uuidv7(), $1, $2, 'general', 'Do we ask the sponsor to agree a new date?', $3, '[]', $4, $5)`,
        [DEMO.org, DEMO.project, [P.omar], TODAY, U.layla.id],
      );
    });
  });

  it('the managers and the team still read every check-in, as Phase 2 set', async () => {
    for (const project of [DEMO.project, WG.project]) {
      const all = Number((await owner.query('select count(*)::int as n from commitment_checkin where project_id = $1', [project])).rows[0].n);
      for (const user of [U.layla, U.hana, U.yousef]) {
        await app.as(user.id, DEMO.org, async (q) => {
          expect([user.name, Number((await q('select count(*) as n from commitment_checkin where project_id = $1', [project]))[0]!.n)]).toEqual([user.name, all]);
        });
      }
    }
  });
});
