/** Test database: a fresh copy migrated and seeded with the demo organisation plus a second, unrelated one. */
import pg from 'pg';
import { setup } from '../scripts/setup';
import { roleUrl } from '../scripts/env';
import { seedDemo, DEMO } from '../seed/demo';
import { insertOtherBenefits } from './benefits-fixture';
import { CONVERSATION_TABLES, insertOtherConversation } from './conversation-fixture';

/**
 * The test database. Each file makes it afresh, so two files must never share one at the same time: the
 * root configuration runs them one at a time, and where they run side by side (vitest started without it,
 * from a package's folder) each worker past the first has a database of its own.
 */
const BASE_DB = process.env.PG_TEST_DATABASE ?? 'almodeer_test';
const WORKER = process.env.VITEST_POOL_ID;
export const TEST_DB = WORKER && WORKER !== '1' ? `${BASE_DB}_w${WORKER}` : BASE_DB;

export const OTHER = {
  org: '01a2309f-0000-7000-8000-000000000001',
  project: '01a2309f-0000-7000-8000-000000000002',
  party: '01a2309f-0000-7000-8000-000000000003',
  doc: '01a2309f-0000-7000-8000-000000000004',
  passage: '01a2309f-0000-7000-8000-000000000005',
  pm: { id: '01a2309f-0000-7000-8000-000000000006', email: 'pm@other.example', name: 'Other PM' },
  invitation: '01a2309f-0000-7000-8000-000000000007',
  run: '01a2309f-0000-7000-8000-000000000008',
  item: '01a2309f-0000-7000-8000-000000000009',
  finding: '01a2309f-0000-7000-8000-00000000000a',
  question: '01a2309f-0000-7000-8000-00000000000b',
  job: '01a2309f-0000-7000-8000-00000000000c',
  person: '01a2309f-0000-7000-8000-00000000000d',
  taskA: '01a2309f-0000-7000-8000-00000000000e',
  taskB: '01a2309f-0000-7000-8000-00000000000f',
  planDoc: '01a2309f-0000-7000-8000-000000000010',
  planVersion: '01a2309f-0000-7000-8000-000000000011',
  planRun: '01a2309f-0000-7000-8000-000000000012',
  draft: '01a2309f-0000-7000-8000-000000000013',
  brief: '01a2309f-0000-7000-8000-000000000014',
  prompt: '01a2309f-0000-7000-8000-000000000015',
  contractSetup: '01a2309f-0000-7000-8000-000000000016',
  rule: '01a2309f-0000-7000-8000-000000000017',
  mark: '01a2309f-0000-7000-8000-000000000018',
  acceptance: '01a2309f-0000-7000-8000-000000000019',
  outgoing: '01a2309f-0000-7000-8000-00000000001a',
  approval: '01a2309f-0000-7000-8000-00000000001b',
  action: '01a2309f-0000-7000-8000-00000000001c',
  actionEvent: '01a2309f-0000-7000-8000-00000000001d',
  clientParty: '01a2309f-0000-7000-8000-00000000001e',
  entry: '01a2309f-0000-7000-8000-00000000001f',
  stakeholder: '01a2309f-0000-7000-8000-000000000020',
  assessment: '01a2309f-0000-7000-8000-000000000021',
  letter: '01a2309f-0000-7000-8000-000000000022',
  message: '01a2309f-0000-7000-8000-000000000023',
  check: '01a2309f-0000-7000-8000-000000000024',
  proposal: '01a2309f-0000-7000-8000-000000000025',
  line: '01a2309f-0000-7000-8000-000000000026',
  costImport: '01a2309f-0000-7000-8000-000000000027',
  cost: '01a2309f-0000-7000-8000-000000000028',
  change: '01a2309f-0000-7000-8000-000000000029',
  decision: '01a2309f-0000-7000-8000-00000000002a',
  link: '01a2309f-0000-7000-8000-00000000002b',
  gap: '01a2309f-0000-7000-8000-00000000002c',
  snapshot: '01a2309f-0000-7000-8000-00000000002d',
  note: '01a2309f-0000-7000-8000-00000000002e',
  template: '01a2309f-0000-7000-8000-00000000002f',
  report: '01a2309f-0000-7000-8000-000000000030',
  figure: '01a2309f-0000-7000-8000-000000000031',
  reportLink: '01a2309f-0000-7000-8000-000000000032',
  reportApproval: '01a2309f-0000-7000-8000-0000000000f7',
  reportFile: '01a2309f-0000-7000-8000-0000000000f8',
  paperFile: '01a2309f-0000-7000-8000-0000000000fd',
  savedReport: '01a2309f-0000-7000-8000-000000000033',
  comment: '01a2309f-0000-7000-8000-000000000034',
  reportQuestion: '01a2309f-0000-7000-8000-000000000035',
  sprint: '01a2309f-0000-7000-8000-000000000036',
  release: '01a2309f-0000-7000-8000-000000000037',
  story: '01a2309f-0000-7000-8000-000000000038',
  share: '01a2309f-0000-7000-8000-000000000039',
  itemAcceptance: '01a2309f-0000-7000-8000-00000000003a',
  standup: '01a2309f-0000-7000-8000-00000000003b',
  review: '01a2309f-0000-7000-8000-00000000003c',
  feedback: '01a2309f-0000-7000-8000-00000000003d',
  retrospective: '01a2309f-0000-7000-8000-00000000003e',
  retroNote: '01a2309f-0000-7000-8000-00000000003f',
  projectTemplate: '01a2309f-0000-7000-8000-000000000040',
  jiraImport: '01a2309f-0000-7000-8000-0000000000d1',
  askQuestion: '01a2309f-0000-7000-8000-0000000000d2',
  lesson: '01a2309f-0000-7000-8000-0000000000e1',
  knowledgeItem: '01a2309f-0000-7000-8000-0000000000e2',
  knowledgeLink: '01a2309f-0000-7000-8000-0000000000e3',
  lessonOffer: '01a2309f-0000-7000-8000-0000000000e4',
  archiveEvent: '01a2309f-0000-7000-8000-0000000000d6',
  archiveExport: '01a2309f-0000-7000-8000-0000000000d7',
  tombstone: '01a2309f-0000-7000-8000-0000000000d8',
  deletedProject: '01a2309f-0000-7000-8000-0000000000d9',
  scenario: '01a2309f-0000-7000-8000-0000000000f1',
  penaltyAnchor: '01a2309f-0000-7000-8000-0000000000f3',
  // Phase 4b: the rehearsal room (migration 0103).
  rehearsal: '01a2309f-0000-7000-8000-0000000004b1',
  rehearsalSign: '01a2309f-0000-7000-8000-0000000004b2',
  rehearsalWay: '01a2309f-0000-7000-8000-0000000004b3',
  rehearsalAnswer: '01a2309f-0000-7000-8000-0000000004b4',
  rehearsalDismissal: '01a2309f-0000-7000-8000-0000000004b5',
  notHeardAnswer: '01a2309f-0000-7000-8000-0000000000f4',
  privateReview: '01a2309f-0000-7000-8000-0000000000f5',
  privateReviewMade: '01a2309f-0000-7000-8000-0000000000f6',
  // Phase 5c: the portfolio (migration 0110).
  portfolioFigures: '01a2309f-0000-7000-8000-0000000005c1',
  // Phase 5a: a closure pack, one item, its link and its package (migration 0108).
  closurePack: '01a2309f-0000-7000-8000-0000000005a1',
  closurePackItem: '01a2309f-0000-7000-8000-0000000005a2',
  closurePackLink: '01a2309f-0000-7000-8000-0000000005a3',
  closurePackExport: '01a2309f-0000-7000-8000-0000000005a4',
} as const;

/** A reading of the demo contract written by the test harness (not by Deputy), so access rules have rows to act on. */
export const READING = {
  run: '01a2309f-0000-7000-8000-0000000000a1',
  item: '01a2309f-0000-7000-8000-0000000000a2',
  finding: '01a2309f-0000-7000-8000-0000000000a3',
  question: '01a2309f-0000-7000-8000-0000000000a4',
  job: '01a2309f-0000-7000-8000-0000000000a5',
  /** Filled in by prepareTestDatabase: a passage of the demo contract and a quote from it. */
  passage: '',
  quote: '',
} as { run: string; item: string; finding: string; question: string; job: string; passage: string; quote: string };

async function insertReading(
  c: pg.Client,
  ids: { run: string; item: string; finding: string; question: string; job: string },
  org: string,
  project: string,
  doc: string,
  passage: string,
  quote: string,
  user: string,
): Promise<void> {
  await c.query("insert into extraction_run (id, org_id, project_id, document_ids, language, status, step, requested_by, started_at, finished_at) values ($1, $2, $3, $4, 'en', 'succeeded', 'done', $5, now(), now())", [
    ids.run,
    org,
    project,
    [doc],
    user,
  ]);
  await c.query(
    "insert into contract_item (id, org_id, project_id, run_id, kind, fields, origin) values ($1, $2, $3, $4, 'obligation', $5, 'extracted')",
    [ids.item, org, project, ids.run, { owedBy: 'supplier', kind: 'report', description: 'Report progress', dueRule: null, recurrence: null, noticeDays: null }],
  );
  await c.query("insert into finding (id, org_id, project_id, run_id, kind, severity, title, explanation) values ($1, $2, $3, $4, 'ambiguity', 'low', 'T', 'E')", [
    ids.finding,
    org,
    project,
    ids.run,
  ]);
  await c.query("insert into question (id, org_id, project_id, run_id, text, why) values ($1, $2, $3, $4, 'Q?', 'Why')", [ids.question, org, project, ids.run]);
  for (const [type, subject] of [
    ['contract_item', ids.item],
    ['finding', ids.finding],
    ['question', ids.question],
  ] as const) {
    await c.query(
      'insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset) values (app.uuidv7(), $1, $2, $3, $4, $5, $6, 0, $7)',
      [org, project, type, subject, passage, quote, quote.length],
    );
  }
  await c.query("insert into extraction_rejection (id, org_id, project_id, run_id, subject, reason, raw) values (app.uuidv7(), $1, $2, $3, 'citation', 'quote_not_found', '{}')", [
    org,
    project,
    ids.run,
  ]);
  await c.query("insert into job (id, org_id, kind, subject_id, requested_by, status) values ($1, $2, 'read_documents', $3, $4, 'done')", [ids.job, org, ids.run, user]);
}

export async function prepareTestDatabase(): Promise<void> {
  await setup(TEST_DB, true);
  const owner = roleUrl('owner', TEST_DB);
  await seedDemo(owner);
  const c = new pg.Client({ connectionString: owner });
  await c.connect();
  try {
    await c.query('begin');
    await c.query('insert into auth."user" (id, name, email, email_verified) values ($1, $2, $3, true)', [OTHER.pm.id, OTHER.pm.name, OTHER.pm.email]);
    await c.query('insert into app_user (id, email, name, email_verified) values ($1, $2, $3, true)', [OTHER.pm.id, OTHER.pm.email, OTHER.pm.name]);
    await c.query("insert into organisation (id, name, kind) values ($1, 'Other Co', 'company')", [OTHER.org]);
    await c.query("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'owner')", [OTHER.org, OTHER.pm.id]);
    await c.query("insert into project (id, org_id, name, code) values ($1, $2, 'Other project', 'OTH')", [OTHER.project, OTHER.org]);
    await c.query("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Other Co', 'internal')", [OTHER.party, OTHER.org, OTHER.project]);
    await c.query(
      "insert into person (id, org_id, project_id, party_id, name) values ($4, $1, $2, $3, 'Other person')",
      [OTHER.org, OTHER.project, OTHER.party, OTHER.person],
    );
    await c.query(
      "insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'manager', $4)",
      [OTHER.org, OTHER.project, OTHER.pm.id, OTHER.party],
    );
    await c.query(
      "insert into source_document (id, org_id, project_id, kind, title, language, status, shared_with_roles) values ($1, $2, $3, 'contract', 'Other contract', 'en', 'parsed', '{team}')",
      [OTHER.doc, OTHER.org, OTHER.project],
    );
    await c.query("insert into document_text (document_id, org_id, text, page_starts) values ($1, $2, 'Secret clause.', '{0}')", [OTHER.doc, OTHER.org]);
    await c.query(
      "insert into passage (id, org_id, document_id, ordinal, page_start, page_end, text, start_offset, end_offset) values ($1, $2, $3, 1, 1, 1, 'Secret clause.', 0, 14)",
      [OTHER.passage, OTHER.org, OTHER.doc],
    );
    await c.query(
      "insert into invitation (id, org_id, email, org_role, invited_by, expires_at) values ($1, $2, 'someone@other.example', 'member', $3, now() + interval '7 days')",
      [OTHER.invitation, OTHER.org, OTHER.pm.id],
    );
    await insertReading(c, OTHER, OTHER.org, OTHER.project, OTHER.doc, OTHER.passage, 'Secret clause.', OTHER.pm.id);
    await insertPlan(c);
    await insertPlanSet(c);
    await insertCommitments(c);
    await insertLiving(c);
    await insertRegisters(c);
    await insertReports(c);
    await insertAgile(c);
    await insertKnowledge(c);
    await insertWhatIf(c);
    await insertForesight(c);
    await insertPortfolio(c);
    await insertOtherBenefits(c, { org: OTHER.org, project: OTHER.project, person: OTHER.person, userId: OTHER.pm.id });
    await insertClosure(c);
    await insertNewProjectFile(c);
    await insertOtherConversation(c, { org: OTHER.org, project: OTHER.project, person: OTHER.person, task: OTHER.taskA, userId: OTHER.pm.id });
    const p = await c.query('select id, text from passage where document_id = $1 and length(text) > 40 order by ordinal limit 1', [DEMO.docContract]);
    READING.passage = p.rows[0].id;
    READING.quote = (p.rows[0].text as string).slice(0, 30);
    await insertReading(c, READING, DEMO.org, DEMO.project, DEMO.docContract, READING.passage, READING.quote, DEMO.users.layla.id);
    await c.query('commit');
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    await c.end();
  }
}

/** A two-task plan for the other organisation, so the plan's isolation checks have rows to miss. */
async function insertPlan(c: pg.Client): Promise<void> {
  for (const [id, name, position] of [[OTHER.taskA, 'Other task A', 0], [OTHER.taskB, 'Other task B', 1024]] as const) {
    await c.query('insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values ($1, $2, $3, $4, $5, 3, $6)', [
      id, OTHER.org, OTHER.project, position, name, OTHER.pm.id,
    ]);
  }
  await c.query('insert into task_link (id, org_id, project_id, predecessor_id, successor_id) values (app.uuidv7(), $1, $2, $3, $4)', [
    OTHER.org, OTHER.project, OTHER.taskA, OTHER.taskB,
  ]);
  await c.query('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [
    OTHER.org, OTHER.project, OTHER.taskA, OTHER.person,
  ]);
  const comment = await c.query("insert into task_comment (id, org_id, project_id, task_id, author_id, body) values (app.uuidv7(), $1, $2, $3, $4, 'Other comment') returning id", [
    OTHER.org, OTHER.project, OTHER.taskA, OTHER.pm.id,
  ]);
  await c.query('insert into task_comment_mention (org_id, project_id, comment_id, person_id) values ($1, $2, $3, $4)', [
    OTHER.org, OTHER.project, comment.rows[0].id, OTHER.person,
  ]);
  await c.query(
    "insert into task_attachment (id, org_id, project_id, task_id, comment_id, file_key, sha256, file_name, file_size, uploaded_by) values (app.uuidv7(), $1, $2, $3, $4, 'other/key', repeat('a', 64), 'other.pdf', 10, $5)",
    [OTHER.org, OTHER.project, OTHER.taskA, comment.rows[0].id, OTHER.pm.id],
  );
  await c.query("insert into plan_baseline (id, org_id, project_id, saved_by, tasks) values (app.uuidv7(), $1, $2, $3, '{}')", [
    OTHER.org, OTHER.project, OTHER.pm.id,
  ]);
}

/** One of each plan-set row for the other organisation: an approved charter with a second opinion, a kickoff draft and a readiness mark. */
async function insertPlanSet(c: pg.Client): Promise<void> {
  await c.query("insert into plan_document (id, org_id, project_id, kind, created_by) values ($1, $2, $3, 'charter', $4)", [OTHER.planDoc, OTHER.org, OTHER.project, OTHER.pm.id]);
  await c.query(
    "insert into plan_run (id, org_id, project_id, kind, document_id, language, status, requested_by) values ($1, $2, $3, 'draft', $4, 'en', 'succeeded', $5)",
    [OTHER.planRun, OTHER.org, OTHER.project, OTHER.planDoc, OTHER.pm.id],
  );
  await c.query(
    "insert into plan_version (id, org_id, project_id, document_id, number, content, summary, status, run_id, created_by, approved_by, approved_at) values ($1, $2, $3, $4, 1, $5, '{}', 'approved', $6, $7, $7, now())",
    [OTHER.planVersion, OTHER.org, OTHER.project, OTHER.planDoc, { language: 'en', sections: {} }, OTHER.planRun, OTHER.pm.id],
  );
  await c.query('update plan_document set current_version_id = $1, approved_version_id = $1 where id = $2', [OTHER.planVersion, OTHER.planDoc]);
  const review = await c.query(
    "insert into plan_run (id, org_id, project_id, kind, document_id, plan_version_id, seen_version, language, status, requested_by) values (app.uuidv7(), $1, $2, 'challenge', $3, $4, 1, 'en', 'succeeded', $5) returning id",
    [OTHER.org, OTHER.project, OTHER.planDoc, OTHER.planVersion, OTHER.pm.id],
  );
  await c.query(
    "insert into plan_challenge (id, org_id, project_id, run_id, plan_version_id, origin, section, weakness, why, fix, response, reason, responded_by, responded_at) values (app.uuidv7(), $1, $2, $3, $4, 'deputy', 'purpose', 'Other weakness', 'Other why', 'Other fix', 'dismissed', 'Other reason', $5, now())",
    [OTHER.org, OTHER.project, review.rows[0].id, OTHER.planVersion, OTHER.pm.id],
  );
  await c.query("insert into kickoff_draft (id, org_id, project_id, kind, content, created_by) values (app.uuidv7(), $1, $2, 'client_email', $3, $4)", [
    OTHER.org, OTHER.project, { language: 'en', subject: 'Other subject', body: 'Other body', refs: [] }, OTHER.pm.id,
  ]);
  await c.query("insert into readiness_mark (id, org_id, project_id, key, status, note, marked_by) values (app.uuidv7(), $1, $2, 'handover', 'not_applicable', 'Other note', $3)", [
    OTHER.org, OTHER.project, OTHER.pm.id,
  ]);
}

/** A check-in, a progress draft, a meeting brief and a people prompt for the other organisation. */
async function insertCommitments(c: pg.Client): Promise<void> {
  await c.query(
    "insert into progress_draft (id, org_id, project_id, task_id, person_id, evidence_key, status, note, requested_by) values ($1, $2, $3, $4, $5, 'x', 'succeeded', 'Other draft', $6)",
    [OTHER.draft, OTHER.org, OTHER.project, OTHER.taskA, OTHER.person, OTHER.pm.id],
  );
  await c.query(
    "insert into commitment_checkin (id, org_id, project_id, task_id, person_id, confidence, checked_on, created_by) values (app.uuidv7(), $1, $2, $3, $4, 'at_risk', '2027-03-01', $5)",
    [OTHER.org, OTHER.project, OTHER.taskA, OTHER.person, OTHER.pm.id],
  );
  await c.query("insert into meeting_brief (id, org_id, project_id, meets_on, with_kind, created_by) values ($1, $2, $3, '2027-03-11', 'team', $4)", [
    OTHER.brief, OTHER.org, OTHER.project, OTHER.pm.id,
  ]);
  await c.query(
    "insert into people_prompt (id, org_id, project_id, owner_user_id, person_id, kind, signal_key, facts) values ($1, $2, $3, $4, $5, 'quiet', 'quiet:2027-03-01', '{}')",
    [OTHER.prompt, OTHER.org, OTHER.project, OTHER.pm.id, OTHER.person],
  );
}

/**
 * One row of each table of the contract's dates and money for the other organisation: its contract
 * basics, a rule with a mark, a delivery, an approved payment request and Deputy's log.
 */
async function insertLiving(c: pg.Client): Promise<void> {
  const link = (prefix: string) => [`${prefix}:other`, 'f'.repeat(64), `Other ${prefix}`];
  await c.query("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Other client', 'client')", [OTHER.clientParty, OTHER.org, OTHER.project]);
  // No fee yet: a fee would need its quote, and these rows only need to exist.
  await c.query(
    "insert into contract_setup (id, org_id, project_id, client_party_id, vat_basis, confirmed_by) values ($1, $2, $3, $4, 'not_stated', $5)",
    [OTHER.contractSetup, OTHER.org, OTHER.project, OTHER.clientParty, OTHER.pm.id],
  );
  await c.query(
    `insert into due_rule (id, org_id, project_id, mode, label, owed_by, source, anchor, anchor_on, offset_n, offset_unit, offset_direction,
       confirmed_by, confirmed_on)
     values ($1, $2, $3, 'once', 'Other rule', 'supplier', 'manager', 'date', '2027-03-01', 5, 'working_days', 'after', $4, '2027-03-01')`,
    [OTHER.rule, OTHER.org, OTHER.project, OTHER.pm.id],
  );
  await c.query("insert into due_mark (id, org_id, project_id, rule_id, occurs_on, status, marked_by) values ($1, $2, $3, $4, '2027-03-08', 'done', $5)", [
    OTHER.mark, OTHER.org, OTHER.project, OTHER.rule, OTHER.pm.id,
  ]);
  await c.query(
    `insert into acceptance (id, org_id, project_id, task_id, party_id, delivered_on, status, accepted_on, evidence, pay_fact_id, pay_fact_key, pay_fact_hash,
       pay_fact_label, recorded_by)
     values ($1, $2, $3, $4, $5, '2027-03-01', 'accepted', '2027-03-02', 'letter', $6, $7, $8, $9, $10)`,
    [OTHER.acceptance, OTHER.org, OTHER.project, OTHER.taskA, OTHER.clientParty, OTHER.item, ...link('pay'), OTHER.pm.id],
  );
  await c.query(
    `insert into outgoing (id, org_id, project_id, kind, title, language, to_party_id, acceptance_id, trigger_fact_id, trigger_fact_key,
       trigger_fact_hash, trigger_fact_label, content, status, approved_by, approved_at, created_by)
     values ($1, $2, $3, 'payment_request', 'Other payment request', 'en', $4, $5, $6, $7, $8, $9, $10, 'approved', $11, now(), $11)`,
    [OTHER.outgoing, OTHER.org, OTHER.project, OTHER.clientParty, OTHER.acceptance, OTHER.item, ...link('trigger'), { kind: 'payment_request' }, OTHER.pm.id],
  );
  await c.query(
    'insert into outgoing_approval (id, org_id, project_id, outgoing_id, content_hash, approved_by) select $1, org_id, project_id, id, content_hash, $2 from outgoing where id = $3',
    [OTHER.approval, OTHER.pm.id, OTHER.outgoing],
  );
  await c.query(
    `insert into paper_file (id, org_id, project_id, outgoing_id, approval_id, format, language, file_key, sha256) values ($1, $2, $3, $4, $5, 'pdf', 'en', 'other/paper', repeat('e', 64))`,
    [OTHER.paperFile, OTHER.org, OTHER.project, OTHER.outgoing, OTHER.approval],
  );
  await c.query(
    `insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, input_key, status)
     values ($1, $2, $3, 'read_documents', 'extraction_run', $4, $5, $6, 'succeeded')`,
    [OTHER.action, OTHER.org, OTHER.project, OTHER.run, OTHER.pm.id, 'e'.repeat(64)],
  );
  await c.query("insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id) values ($1, $2, $3, $4, 'approved', $5)", [
    OTHER.actionEvent, OTHER.org, OTHER.project, OTHER.action, OTHER.pm.id,
  ]);
}

/**
 * One row of each register table for the other organisation (step 3b): a confirmed risk with a
 * proposed change and a link, a stakeholder with an assessment, a letter of the matrix, a message, a
 * quality check, a budget line with a typed and an imported cost, a change request, a decision and a
 * dismissed gap check.
 */
async function insertRegisters(c: pg.Client): Promise<void> {
  const base = [OTHER.org, OTHER.project];
  const by = OTHER.pm.id;
  await c.query(
    `insert into register_entry (id, org_id, project_id, kind, title, owner_person_id, status, raised_on, fields, state, origin, confirmed_by, created_by)
     values ($1, $2, $3, 'risk', 'Other risk', $4, 'open', '2027-03-01', '{}', 'confirmed', 'manager', $5, $5)`,
    [OTHER.entry, ...base, OTHER.person, by],
  );
  await c.query(
    `insert into stakeholder (id, org_id, project_id, person_id, party_id, role, state, origin, confirmed_by, created_by)
     values ($1, $2, $3, $4, $5, 'Other role', 'confirmed', 'team', $6, $6)`,
    [OTHER.stakeholder, ...base, OTHER.person, OTHER.party, by],
  );
  await c.query(
    "insert into stakeholder_assessment (id, org_id, project_id, stakeholder_id, attitude, needs, assessed_by) values ($1, $2, $3, $4, 'neutral', 'Other needs', $5)",
    [OTHER.assessment, ...base, OTHER.stakeholder, by],
  );
  await c.query(
    `insert into raci_assignment (id, org_id, project_id, subject_kind, task_id, person_id, letter, state, origin, confirmed_by, created_by)
     values ($1, $2, $3, 'task', $4, $5, 'A', 'confirmed', 'manager', $6, $6)`,
    [OTHER.letter, ...base, OTHER.taskA, OTHER.person, by],
  );
  await c.query(
    `insert into communication_item (id, org_id, project_id, what, owner_person_id, state, origin, confirmed_by, created_by)
     values ($1, $2, $3, 'Other message', $4, 'confirmed', 'manager', $5, $5)`,
    [OTHER.message, ...base, OTHER.person, by],
  );
  await c.query(
    `insert into quality_check (id, org_id, project_id, subject_kind, task_id, check_text, state, origin, confirmed_by, created_by)
     values ($1, $2, $3, 'task', $4, 'Other check', 'confirmed', 'manager', $5, $5)`,
    [OTHER.check, ...base, OTHER.taskA, by],
  );
  await c.query(
    `insert into register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, changes, reason, origin, created_by)
     values ($1, $2, $3, 'register_entry', $4, 1, 'change', '{"title": "Other proposal"}', 'Other reason', 'deputy', $5)`,
    [OTHER.proposal, ...base, OTHER.entry, by],
  );
  await c.query("insert into budget_line (id, org_id, project_id, name, planned_minor, task_id, created_by) values ($1, $2, $3, 'Other line', 100000, $4, $5)", [
    OTHER.line, ...base, OTHER.taskA, by,
  ]);
  await c.query(
    `insert into cost_import (id, org_id, project_id, file_key, sha256, file_name, mapping, rows_read, rows_kept, imported_by)
     values ($1, $2, $3, 'other/costs', repeat('b', 64), 'other.xlsx', '{}', 2, 1, $4)`,
    [OTHER.costImport, ...base, by],
  );
  await c.query(
    `insert into cost_entry (id, org_id, project_id, line_id, amount_minor, incurred_on, description, source, import_id, created_by)
     values ($1, $2, $3, $4, 5000, '2027-03-01', 'Other cost', 'import', $5, $6)`,
    [OTHER.cost, ...base, OTHER.line, OTHER.costImport, by],
  );
  await c.query(
    "insert into cost_entry (id, org_id, project_id, line_id, amount_minor, incurred_on, description, created_by) values (app.uuidv7(), $1, $2, $3, 7000, '2027-03-02', 'Other typed cost', $4)",
    [...base, OTHER.line, by],
  );
  await c.query("insert into change_request (id, org_id, project_id, origin, request, received_on, created_by) values ($1, $2, $3, 'client', 'Other request', '2027-03-01', $4)", [
    OTHER.change, ...base, by,
  ]);
  await c.query(
    `insert into decision (id, org_id, project_id, kind, question, change_request_id, options, raised_on, created_by)
     values ($1, $2, $3, 'request', 'Other question?', $4, '[{"id": "a", "label": "Other option", "origin": "code", "consequence": null}]', '2027-03-01', $5)`,
    [OTHER.decision, ...base, OTHER.change, by],
  );
  await c.query(
    "insert into record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by) values ($1, $2, $3, 'register_entry', $4, 'plan_task', $5, 'threatens', $6)",
    [OTHER.link, ...base, OTHER.entry, OTHER.taskA, by],
  );
  await c.query(
    "insert into gap_check_answer (id, org_id, project_id, check_code, subject_key, fingerprint, reason, answered_by) values ($1, $2, $3, 'risk_without_response', $4, repeat('c', 64), 'Other reason', $5)",
    [OTHER.gap, ...base, OTHER.entry, by],
  );
}

/**
 * One row of each table of step 3c for the other organisation: a status snapshot with its note, a
 * person's "Since you last looked", a report template, a draft report with a figure and a live link,
 * a saved custom report, a comment on the status, and a question in words waiting for Deputy.
 */
async function insertReports(c: pg.Client): Promise<void> {
  const base = [OTHER.org, OTHER.project];
  const by = OTHER.pm.id;
  await c.query(
    `insert into status_snapshot (id, org_id, project_id, status, since_on, computed_on, rule_version, evidence_key)
     values ($1, $2, $3, 'on_track', '2027-03-01', '2027-03-10', 1, repeat('a', 64))`,
    [OTHER.snapshot, ...base],
  );
  await c.query("insert into status_note (id, org_id, project_id, snapshot_id, body, written_by) values ($1, $2, $3, $4, 'Other note', $5)", [
    OTHER.note, ...base, OTHER.snapshot, by,
  ]);
  await c.query("insert into last_seen (org_id, project_id, user_id, space, seen_at) values ($1, $2, $3, 'today', now())", [...base, by]);
  await c.query(
    `insert into report_template (id, org_id, name, file_key, sha256, file_type, fields, language, uploaded_by)
     values ($1, $2, 'Other template', 'other/template', repeat('c', 64), 'docx', '{org.name}', 'en', $3)`,
    [OTHER.template, OTHER.org, by],
  );
  await c.query(
    `insert into outgoing (id, org_id, project_id, kind, title, language, content, created_by) values ($1, $2, $3, 'report', 'Other report', 'en', '{"kind": "report"}', $4)`,
    [OTHER.report, ...base, by],
  );
  await c.query("insert into report (outgoing_id, org_id, project_id, kind, audience, template_id) values ($1, $2, $3, 'weekly_status', 'team', $4)", [
    OTHER.report, ...base, OTHER.template,
  ]);
  await c.query(
    `insert into report_figure (id, org_id, project_id, report_id, key, label, unit, source, computed)
     values ($1, $2, $3, $4, 'tasks.done', 'Tasks done', 'count', '{"measure": "tasks"}', '3')`,
    [OTHER.figure, ...base, OTHER.report],
  );
  await c.query(
    `insert into report_link (id, org_id, project_id, report_id, token_hash, approval_hash, expires_at, created_by)
     values ($1, $2, $3, $4, repeat('d', 64), repeat('e', 64), now() + interval '30 days', $5)`,
    [OTHER.reportLink, ...base, OTHER.report, by],
  );
  await c.query("insert into outgoing_approval (id, org_id, project_id, outgoing_id, content_hash, approved_by) values ($1, $2, $3, $4, repeat('e', 64), $5)", [
    OTHER.reportApproval, ...base, OTHER.report, by,
  ]);
  await c.query(
    `insert into report_file (id, org_id, project_id, report_id, approval_id, format, language, file_key, sha256)
     values ($1, $2, $3, $4, $5, 'pdf', 'en', 'other/report', repeat('f', 64))`,
    [OTHER.reportFile, ...base, OTHER.report, OTHER.reportApproval],
  );
  await c.query("insert into report_given (approval_id, org_id, project_id, report_id) values ($1, $2, $3, $4)", [OTHER.reportApproval, ...base, OTHER.report]);
  await c.query("insert into report_reopened (report_id, org_id, project_id, approval_id, title, language, content) values ($1, $2, $3, $4, 'Other report', 'en', '{}')", [
    OTHER.report, ...base, OTHER.reportApproval,
  ]);
  await c.query(
    `insert into saved_report (id, org_id, project_id, owner_id, name, query, catalogue_version)
     values ($1, $2, $3, $4, 'Other saved report', '{"measures": ["tasks"], "period": "this_month"}', 1)`,
    [OTHER.savedReport, ...base, by],
  );
  await c.query("insert into comment (id, org_id, project_id, subject_type, subject_id, author_id, body) values ($1, $2, $3, 'status_snapshot', $4, $5, 'Other comment')", [
    OTHER.comment, ...base, OTHER.snapshot, by,
  ]);
  await c.query("insert into report_question (id, org_id, project_id, asked_by, request) values ($1, $2, $3, $4, 'Other question')", [OTHER.reportQuestion, ...base, by]);
  await c.query("insert into ask_question (id, org_id, project_id, asked_by, scope, question, language) values ($1, $2, $3, $4, 'project', 'Other asked question', 'en')", [
    OTHER.askQuestion, ...base, by,
  ]);
}

/**
 * One row of each table of step 3f for the other organisation: its project's work runs in sprints, with
 * a board, a sprint that has started, a release, a story in both with its history, an answer, a share,
 * a stand-up answer, a review with a feedback line, a retrospective with a note, and a project template.
 */
async function insertAgile(c: pg.Client): Promise<void> {
  const base = [OTHER.org, OTHER.project];
  const by = OTHER.pm.id;
  // As the other organisation's project manager, so the story takes its column as a manager's would.
  await c.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [by, OTHER.org]);
  await c.query("update project set approach = 'agile', approach_chosen_at = now(), approach_chosen_by = $2 where id = $1", [OTHER.project, by]);
  await c.query('insert into agile_setup (project_id, org_id) values ($1, $2)', [OTHER.project, OTHER.org]);
  await c.query(
    `insert into board_column (id, org_id, project_id, position, preset, category)
     values (app.uuidv7(), $1, $2, 0, 'to_do', 'not_started'), (app.uuidv7(), $1, $2, 1, 'in_progress', 'in_progress'), (app.uuidv7(), $1, $2, 2, 'done', 'done')`,
    base,
  );
  await c.query("insert into sprint (id, org_id, project_id, number, starts_on, ends_on, created_by) values ($1, $2, $3, 1, '2027-03-07', '2027-03-18', $4)", [
    OTHER.sprint, ...base, by,
  ]);
  await c.query("insert into release (id, org_id, project_id, number, planned_on, created_by) values ($1, $2, $3, 1, '2027-04-01', $4)", [OTHER.release, ...base, by]);
  await c.query(
    "insert into plan_task (id, org_id, project_id, position, name, duration, kind, estimate, sprint_id, release_id, created_by) values ($1, $2, $3, 4096, 'Other story', 1, 'story', 3, $4, $5, $6)",
    [OTHER.story, ...base, OTHER.sprint, OTHER.release, by],
  );
  await c.query(
    `update sprint set state = 'active', started_by = $2, started_at = now(), started_on = '2027-03-07', planned_items = 1, planned_points = 3,
       planned_unestimated = 0 where id = $1`,
    [OTHER.sprint, by],
  );
  await c.query(
    `insert into item_acceptance (id, org_id, project_id, task_id, outcome, reason, product_owner_id, recorded_by, evidence, on_day)
     values ($1, $2, $3, $4, 'returned', 'Other reason', $5, $6, 'in_app', '2027-03-10')`,
    [OTHER.itemAcceptance, ...base, OTHER.story, OTHER.person, by],
  );
  await c.query("insert into backlog_share (id, org_id, project_id, party_id, subject, task_id, shared_by) values ($1, $2, $3, $4, 'item', $5, $6)", [
    OTHER.share, ...base, OTHER.clientParty, OTHER.story, by,
  ]);
  await c.query(
    `insert into standup_answer (id, org_id, project_id, sprint_id, person_id, on_day, today_line, stuck, recorded_by, as_told)
     values ($1, $2, $3, $4, $5, '2027-03-10', 'Other line', $6, $7, true)`,
    [OTHER.standup, ...base, OTHER.sprint, OTHER.person, JSON.stringify([{ taskId: OTHER.story, line: 'Other stuck line' }]), by],
  );
  await c.query('insert into standup_issue (answer_id, task_id, org_id, project_id, entry_id, created_by) values ($1, $2, $3, $4, $5, $6)', [OTHER.standup, OTHER.story, ...base, OTHER.entry, by]);
  await c.query("insert into sprint_review (id, org_id, project_id, sprint_id, held_on, people, recorded_by) values ($1, $2, $3, $4, '2027-03-18', $5, $6)", [
    OTHER.review, ...base, OTHER.sprint, [OTHER.person], by,
  ]);
  await c.query("insert into review_feedback (id, org_id, project_id, review_id, line, from_person_id, created_by) values ($1, $2, $3, $4, 'Other feedback', $5, $6)", [
    OTHER.feedback, ...base, OTHER.review, OTHER.person, by,
  ]);
  await c.query("insert into retrospective (id, org_id, project_id, sprint_id, held_on, recorded_by) values ($1, $2, $3, $4, '2027-03-18', $5)", [
    OTHER.retrospective, ...base, OTHER.sprint, by,
  ]);
  await c.query("insert into retro_note (id, org_id, project_id, retrospective_id, list, body, author_id) values ($1, $2, $3, $4, 'helped', 'Other note', $5)", [
    OTHER.retroNote, ...base, OTHER.retrospective, by,
  ]);
  await c.query("insert into project_template (id, org_id, name, approach, outline, links, made_from, made_by) values ($1, $2, 'Other template', 'predictive', $3, '[]', $4, $5)", [
    OTHER.projectTemplate, OTHER.org, JSON.stringify([{ name: 'Other phase', level: 0, kind: 'task', duration: 5 }]), OTHER.project, by,
  ]);
  // Step 3f-b: a Jira import that brought the story in.
  await c.query(
    `insert into jira_import (id, org_id, project_id, file_key, sha256, file_name, format, choices, issues_read, issues_imported, issues_here, left_out, tasks, imported_by)
     values ($1, $2, $3, $4, repeat('b', 64), 'other-jira.csv', 'csv', '{}', 1, 1, 0, '{}', $5, $6)`,
    [OTHER.jiraImport, ...base, `${OTHER.org}/${'b'.repeat(64)}`, JSON.stringify({ [OTHER.story]: { key: 'OTH-1', version: 1, sprints: ['Other sprint'] } }), by],
  );
  // Step 3h-a: an export of its archive, the restoring of its project, and the tombstone of a project it deleted.
  await c.query("insert into archive_export (id, org_id, project_id, requested_by, language) values ($1, $2, $3, $4, 'en')", [OTHER.archiveExport, ...base, by]);
  await c.query(
    "insert into project_archive_event (id, org_id, project_id, event, by_user, on_day, note) values ($1, $2, $3, 'restored', $4, '2027-01-04', 'Other reason.')",
    [OTHER.archiveEvent, ...base, by],
  );
  await c.query("insert into project_tombstone (id, org_id, project_id, name, code, files, records) values ($1, $2, $3, 'Other old project', 'OLD', 0, 1)", [
    OTHER.tombstone,
    OTHER.org,
    OTHER.deletedProject,
  ]);
  await c.query("select set_config('app.user_id', '', true), set_config('app.org_id', '', true)");
}

/**
 * Phase 4a's What if for the other organisation: a scenario worked out on its plan, and the
 * milestone its confirmed delay penalty counts from, so another organisation's scenarios have rows to miss.
 */
async function insertWhatIf(c: pg.Client): Promise<void> {
  const by = OTHER.pm.id;
  await c.query(
    `insert into scenario (id, org_id, project_id, name, changes, fingerprint, basis, worked_out_on, made_by)
     values ($1, $2, $3, 'Other scenario', $4, md5('other'), '{}', '2027-03-10', $5)`,
    [OTHER.scenario, OTHER.org, OTHER.project, JSON.stringify([{ kind: 'duration', taskId: OTHER.taskA, days: 5 }]), by],
  );
  // Written by the harness as the table's owner, against the other organisation's one contract fact: app.set_penalty_anchor checks the kind.
  await c.query('insert into penalty_anchor (id, org_id, project_id, penalty_id, task_id, set_by) values ($1, $2, $3, $4, $5, $6)', [
    OTHER.penaltyAnchor, OTHER.org, OTHER.project, OTHER.item, OTHER.taskB, by,
  ]);
  // What an applied scenario showed (migration 0107), written as the table's owner: only app.keep_applied_scenario writes it in the app.
  await c.query("insert into scenario_applied (scenario_id, org_id, project_id, applied_at, record) values ($1, $2, $3, now(), '{}')", [OTHER.scenario, OTHER.org, OTHER.project]);
}

/**
 * Step 3h-b for the other organisation: a lesson its project shares with its organisation, a Library
 * guide linked to its contract, and a lesson offered with its answer, so another organisation's
 * knowledge has rows to miss.
 */
async function insertKnowledge(c: pg.Client): Promise<void> {
  const by = OTHER.pm.id;
  await c.query(
    `insert into register_entry (id, org_id, project_id, kind, number, title, status, raised_on, fields, state, origin, confirmed_by, confirmed_at, scope,
       scope_set_by, scope_set_at, tags, created_by)
     values ($1, $2, $3, 'lesson', 1, 'Other lesson', 'open', '2027-03-01', '{"whatHappened": "Other happened", "learned": null, "nextTime": null}', 'confirmed',
       'manager', $4, now(), 'organisation', $4, now(), '{other}', $4)`,
    [OTHER.lesson, OTHER.org, OTHER.project, by],
  );
  await c.query(
    `insert into knowledge_item (id, org_id, kind, title, body, keeper_id, review_on, created_by, updated_by) values ($1, $2, 'guide', 'Other guide', 'Other way of working.', $3, '2028-03-01', $3, $3)`,
    [OTHER.knowledgeItem, OTHER.org, by],
  );
  await c.query(
    `insert into knowledge_link (id, org_id, item_id, target_type, target_id, target_project_id, created_by) values ($1, $2, $3, 'source_document', $4, $5, $6)`,
    [OTHER.knowledgeLink, OTHER.org, OTHER.knowledgeItem, OTHER.doc, OTHER.project, by],
  );
  await c.query(
    `insert into lesson_offer (id, org_id, project_id, lesson_id, score, why, offered_on, answer, answered_by) values ($1, $2, $3, $4, 2, '[{"kind": "client", "client": "Other Co"}]', '2027-03-10', 'useful', $5)`,
    [OTHER.lessonOffer, OTHER.org, OTHER.project, OTHER.lesson, by],
  );
  // The rehearsal room (migration 0103): a rehearsal with a sign, a way and an answer, and a dismissed offer.
  await c.query(
    `insert into rehearsal (id, org_id, project_id, held_on, held_by, stage, before_work, deputy, ways_state, kept, dropped) values ($1, $2, $3, '2027-03-10', $4, 'initiating', true, true, 'done', 1, 0)`,
    [OTHER.rehearsal, OTHER.org, OTHER.project, by],
  );
  await c.query(
    `insert into rehearsal_sign (id, org_id, project_id, rehearsal_id, ref, position, key, facts) values ($1, $2, $3, $4, 'S1', 1, 'holidays_missing', '{"source": "Clause 1"}')`,
    [OTHER.rehearsalSign, OTHER.org, OTHER.project, OTHER.rehearsal],
  );
  await c.query(
    `insert into rehearsal_way (id, org_id, project_id, rehearsal_id, position, title, how, changes, signs) values ($1, $2, $3, $4, 1, 'Other way.', 'Other how.', '[{"text": "Other change"}]', '{S1}')`,
    [OTHER.rehearsalWay, OTHER.org, OTHER.project, OTHER.rehearsal],
  );
  await c.query(
    `insert into rehearsal_answer (id, org_id, project_id, rehearsal_id, way_id, answer, reason, answered_by, answered_on) values ($1, $2, $3, $4, $5, 'not_likely', 'Other reason.', $6, '2027-03-10')`,
    [OTHER.rehearsalAnswer, OTHER.org, OTHER.project, OTHER.rehearsal, OTHER.rehearsalWay, by],
  );
  await c.query(`insert into rehearsal_dismissal (id, org_id, project_id, stage, dismissed_by) values ($1, $2, $3, 'planning', $4)`, [
    OTHER.rehearsalDismissal,
    OTHER.org,
    OTHER.project,
    by,
  ]);
  // Deputy's first drafts of the registers, turned down (migration 0215).
  await c.query('insert into register_draft_refusal (project_id, org_id, refused_by) values ($1, $2, $3)', [OTHER.project, OTHER.org, by]);
}

/**
 * Phase 4b for the other organisation: an answer on its Not heard yet and its manager's private review,
 * so another organisation's radar and reviews have rows to miss.
 */
async function insertForesight(c: pg.Client): Promise<void> {
  const by = OTHER.pm.id;
  await c.query(
    `insert into not_heard_answer (id, org_id, project_id, line_key, answer, note, answered_on, quiet_until, answered_by)
     values ($1, $2, $3, $4, 'heard', 'Other note', '2027-03-10', '2027-03-24', $5)`,
    [OTHER.notHeardAnswer, OTHER.org, OTHER.project, `commitment:${OTHER.taskA}`, by],
  );
  await c.query(
    `insert into private_review (id, org_id, project_id, milestone_task_id, occasion, owner_user_id, prepared_on, milestone_on, period_from, period_to, facts)
     values ($1, $2, $3, $4, 'done', $5, '2027-03-10', '2027-03-01', '2027-01-01', '2027-03-01', '{"early": [], "late": [], "decisions": []}')`,
    [OTHER.privateReview, OTHER.org, OTHER.project, OTHER.taskA, by],
  );
  await c.query(
    `insert into private_review_made (id, org_id, project_id, owner_user_id, milestone_task_id, occasion, milestone_on) values ($1, $2, $3, $4, $5, 'done', '2027-03-01')`,
    [OTHER.privateReviewMade, OTHER.org, OTHER.project, by, OTHER.taskA],
  );
}

/** Phase 5c for the other organisation: its project's portfolio figures, so the portfolio's isolation checks have a row to miss. */
async function insertPortfolio(c: pg.Client): Promise<void> {
  await c.query(
    `insert into portfolio_figures (id, org_id, project_id, computed_on, figures, evidence_key) values ($1, $2, $3, '2027-03-10', '{"commitmentsOpen": 7, "risksOpen": 2}', repeat('a', 64))`,
    [OTHER.portfolioFigures, OTHER.org, OTHER.project],
  );
}

/**
 * Phase 5a for the other organisation: a draft closure pack to its client, holding its contract, with a
 * link and a package, so another organisation's packs have rows to miss. Inserted as the table owner.
 */
async function insertClosure(c: pg.Client): Promise<void> {
  const by = OTHER.pm.id;
  const base = [OTHER.org, OTHER.project] as const;
  await c.query(
    `insert into outgoing (id, org_id, project_id, kind, sequence, title, language, to_party_id, content, content_hash, created_by)
     values ($1, $2, $3, 'closure_pack', 1, 'Other closure pack', 'en', $4, '{"kind": "closure_pack", "items": []}', repeat('0', 64), $5)`,
    [OTHER.closurePack, ...base, OTHER.clientParty, by],
  );
  await c.query("insert into closure_pack (outgoing_id, org_id, project_id, party_id, number, answer_by) values ($1, $2, $3, $4, 1, '2027-03-24')", [
    OTHER.closurePack, ...base, OTHER.clientParty,
  ]);
  await c.query(
    `insert into closure_pack_item (id, org_id, project_id, pack_id, place, item_type, item_id, identity, title, kind, lifecycle, dated_on, shared_before, flagged)
     values ($1, $2, $3, $4, 0, 'source', $5, repeat('d', 64), 'Other contract', 'contract', 'received', '2027-03-01', true, false)`,
    [OTHER.closurePackItem, ...base, OTHER.closurePack, OTHER.doc],
  );
  await c.query(
    `insert into closure_pack_link (id, org_id, project_id, pack_id, token_hash, approval_hash, expires_at, created_by)
     values ($1, $2, $3, $4, repeat('e', 64), repeat('f', 64), now() + interval '30 days', $5)`,
    [OTHER.closurePackLink, ...base, OTHER.closurePack, by],
  );
  await c.query("insert into closure_pack_export (id, org_id, project_id, pack_id, requested_by, language, approval_hash) values ($1, $2, $3, $4, $5, 'en', repeat('f', 64))", [
    OTHER.closurePackExport, ...base, OTHER.closurePack, by,
  ]);
}

/** A contract somebody of the other organisation chose for a project that isn't started, so what waits there has a row to miss. */
async function insertNewProjectFile(c: pg.Client): Promise<void> {
  await c.query(
    `insert into new_project_file (id, org_id, person, kind, title, file_name, file_size, file_key, sha256, language, page_count, text, page_starts, passages)
     values (app.uuidv7(), $1, $2, 'contract', 'Other draft', 'other-draft.pdf', 10, $3, repeat('9', 64), 'en', 1, 'Other terms.', '{0}', '[]')`,
    [OTHER.org, OTHER.pm.id, `${OTHER.org}/${'9'.repeat(64)}`],
  );
}

export type Role = 'app' | 'auth' | 'owner';

/** A connection as one of the database roles, with helpers to run statements in a request context. */
export class Conn {
  private constructor(private readonly client: pg.Client) {}

  static async open(role: Role = 'app'): Promise<Conn> {
    const client = new pg.Client({ connectionString: roleUrl(role, TEST_DB) });
    await client.connect();
    return new Conn(client);
  }

  async close(): Promise<void> {
    await this.client.end();
  }

  /** Runs fn inside a transaction acting as userId in orgId, then rolls back so tests stay independent. */
  async as<T>(userId: string | null, orgId: string | null, fn: (q: Query) => Promise<T>): Promise<T> {
    await this.client.query('begin');
    try {
      await this.client.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [userId ?? '', orgId ?? '']);
      const q: Query = async (text, params) => (await this.client.query(text, params as unknown[])).rows;
      return await fn(q);
    } finally {
      await this.client.query('rollback');
    }
  }

  /** Like `as`, but commits. */
  async commitAs<T>(userId: string | null, orgId: string | null, fn: (q: Query) => Promise<T>): Promise<T> {
    await this.client.query('begin');
    try {
      await this.client.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [userId ?? '', orgId ?? '']);
      const q: Query = async (text, params) => (await this.client.query(text, params as unknown[])).rows;
      const result = await fn(q);
      await this.client.query('commit');
      return result;
    } catch (e) {
      await this.client.query('rollback');
      throw e;
    }
  }
}

export type Query = (text: string, params?: readonly unknown[]) => Promise<Record<string, unknown>[]>;

export const U = DEMO.users;
export { DEMO };

export const TENANT_TABLES = [
  'organisation',
  'membership',
  'project',
  'party',
  'person',
  'project_member',
  'invitation',
  'source_document',
  'document_text',
  'passage',
  'audit_event',
  'extraction_run',
  'contract_item',
  'finding',
  'question',
  'citation',
  'extraction_rejection',
  'job',
  'plan_task',
  'task_progress_event',
  'task_link',
  'task_assignment',
  'task_comment',
  'task_comment_mention',
  'task_attachment',
  'plan_baseline',
  'plan_document',
  'plan_run',
  'plan_version',
  'plan_challenge',
  'kickoff_draft',
  'readiness_mark',
  'progress_draft',
  'commitment_checkin',
  'meeting_brief',
  'people_prompt',
  'contract_setup',
  'due_rule',
  'due_mark',
  'acceptance',
  'outgoing',
  'outgoing_approval',
  'paper_file',
  'assistant_action',
  'assistant_action_event',
  'register_entry',
  'stakeholder',
  'stakeholder_assessment',
  'raci_assignment',
  'communication_item',
  'quality_check',
  'register_proposal',
  'budget_line',
  'cost_import',
  'cost_entry',
  'change_request',
  'decision',
  'record_link',
  'gap_check_answer',
  'status_snapshot',
  'status_note',
  'last_seen',
  'report_template',
  'report',
  'report_figure',
  'report_link',
  'report_file',
  'report_reopened',
  'report_given',
  'saved_report',
  'comment',
  'report_question',
  'project_template',
  'agile_setup',
  'board_column',
  'sprint',
  'release',
  'item_state',
  'item_acceptance',
  'backlog_share',
  'standup_answer',
  'standup_issue',
  'sprint_review',
  'review_feedback',
  'retrospective',
  'retro_note',
  'jira_import',
  'ask_question',
  'knowledge_item',
  'knowledge_link',
  'lesson_offer',
  // Step 3h-a: the archive.
  'project_archive_event',
  'archive_export',
  'project_tombstone',
  // Phase 4a: What if.
  'scenario',
  'penalty_anchor',
  'scenario_applied',
  // Phase 4b: the rehearsal room.
  'rehearsal',
  'rehearsal_sign',
  'rehearsal_way',
  'rehearsal_answer',
  'rehearsal_dismissal',
  'register_draft_refusal',
  // Phase 4b: Not heard yet's answers and the private review.
  'not_heard_answer',
  'private_review',
  'private_review_made',
  // Phase 5c: the portfolio.
  'portfolio_figures',
  // Phase 5b: benefits after go-live.
  'benefit_import',
  'benefit_value',
  'benefit_verdict',
  // Phase 5a: the closure pack.
  'closure_pack',
  'closure_pack_item',
  'closure_pack_link',
  'closure_pack_export',
  // Step 3g-a: the project conversation.
  ...CONVERSATION_TABLES,
  'message_proposal',
  // The contract chosen before its project exists (migration 0211).
  'new_project_file',
] as const;

export function orgColumn(table: (typeof TENANT_TABLES)[number]): string {
  return table === 'organisation' ? 'id' : 'org_id';
}
