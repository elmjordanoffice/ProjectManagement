/**
 * The demo organisation: Sarab Systems (fictional) delivering a patient portal to Qamar Health
 * Cluster (fictional), with Bayan Hosting (fictional) as the hosting subcontractor.
 * Seeded with the owner role, which is not subject to row-level security.
 */
import pg from 'pg';
import { createHash } from 'node:crypto';
import type { ProjectRole } from '@almodeer/domain';
import { ANNEX, ANNEX_TITLE, CONTRACT, CONTRACT_TITLE, assemble, type DemoClause } from './contract';
import { planId, seedPlan } from './plan';
import { seedRegisters } from './registers';
import { seedSponsor } from './sponsor';
import { clientConfig, type Connection } from '../src/connection';

export const DEMO = {
  org: '01a2309e-2400-7474-937c-3092767fea7f',
  project: '01a2309e-27e8-727b-948b-9670cde03c71',
  partyUs: '01a2309e-2bd0-72d9-a986-15099790d0c5',
  partyClient: '01a2309e-2fb8-726a-9fa9-80a6771b47b7',
  partyVendor: '01a2309e-33a0-79e5-a2ca-a14df9f98f9f',
  docContract: '01a2309e-7608-7f97-b5f3-182256018489',
  docAnnex: '01a2309e-79f0-77bd-82cb-f7066afb86ad',
  users: {
    faris: { id: '01a2309e-3788-7cc6-8f83-57da7a016020', email: 'faris@sarab.example', name: 'Faris Nasser', orgRole: 'owner', projectRole: null as ProjectRole | null },
    noura: { id: '01a2309e-3b70-721b-b23a-c67c6672df00', email: 'noura@sarab.example', name: 'Noura Al-Faisal', orgRole: 'portfolio_lead', projectRole: null as ProjectRole | null },
    layla: { id: '01a2309e-3f58-7912-b3c2-0ce960fb1f33', email: 'layla@sarab.example', name: 'Layla Haddad', orgRole: 'member', projectRole: 'manager' as ProjectRole | null },
    hana: { id: '01a2309e-4340-703a-8742-2f677efec9a0', email: 'hana@sarab.example', name: 'Hana Aziz', orgRole: 'member', projectRole: 'co_manager' as ProjectRole | null },
    yousef: { id: '01a2309e-4728-734b-bae4-a05df14be32e', email: 'yousef@sarab.example', name: 'Yousef Karim', orgRole: 'member', projectRole: 'team' as ProjectRole | null },
    omar: { id: '01a2309e-4b10-7b4b-9ddc-35f76baa1834', email: 'omar@sarab.example', name: 'Omar Saleh', orgRole: 'member', projectRole: 'sponsor' as ProjectRole | null },
    maha: { id: '01a2309e-56c8-7d17-82e3-98b52f1dd58c', email: 'maha@sarab.example', name: 'Maha Qasim', orgRole: 'admin', projectRole: null as ProjectRole | null },
    salma: { id: '01a2309e-4ef8-7171-856f-fd8c2b2ef3e2', email: 'salma@qamar-health.example', name: 'Salma Rahman', orgRole: 'guest', projectRole: 'client_rep' as ProjectRole | null },
    rami: { id: '01a2309e-52e0-7ff4-9e05-ad0078c609cd', email: 'rami@bayan-hosting.example', name: 'Rami Aoun', orgRole: 'guest', projectRole: 'vendor_rep' as ProjectRole | null },
    // Demo data for step 3f (docs/delivery-and-agile.md section 22.1): accounts with no role on the Qamar patient portal, for the second
    // demo project, Wadi Ghaim refill app, which a script creates through the server's routes after this seed. Reem Khatib is a guest who
    // represents Wadi Ghaim Pharmacies (fictional); Lina Farouk, a person on the Qamar patient portal with no account there, is a member of
    // Sarab Systems, whose account links to a project's person only when an invitation to that project is accepted.
    reem: { id: '01a2309e-8a01-7001-8001-0000000000e1', email: 'reem@wadi-ghaim.example', name: 'Reem Khatib', orgRole: 'guest', projectRole: null as ProjectRole | null },
    lina: { id: '01a2309e-8a01-7001-8001-0000000000e2', email: 'lina@sarab.example', name: 'Lina Farouk', orgRole: 'member', projectRole: null as ProjectRole | null },
  },
  people: {
    layla: '01a2309e-5ab0-7a99-8926-695991c7e895',
    hana: '01a2309e-5e98-71ca-b43d-e4ff06202846',
    yousef: '01a2309e-6280-73b2-b9a4-93c8d2112b07',
    omar: '01a2309e-6668-7215-9cdb-07ca3604286e',
    salma: '01a2309e-6a50-704d-afc7-e23dd2ef03bd',
    khalid: '01a2309e-6e38-7e29-bc90-5cc1f451188c',
    rami: '01a2309e-7220-70b5-85f4-955e5c497728',
    dana: '01a2309e-8a01-7001-8001-0000000000d1',
    tariq: '01a2309e-8a01-7001-8001-0000000000d2',
    sami: '01a2309e-8a01-7001-8001-0000000000d3',
    lina: '01a2309e-8a01-7001-8001-0000000000d4',
  },
} as const;

type DemoUserKey = keyof typeof DEMO.users;

const PROJECT_MEMBERS: { user: DemoUserKey; role: string; party: string; person: string | null }[] = [
  { user: 'layla', role: DEMO.users.layla.projectRole!, party: DEMO.partyUs, person: DEMO.people.layla },
  { user: 'hana', role: DEMO.users.hana.projectRole!, party: DEMO.partyUs, person: DEMO.people.hana },
  { user: 'yousef', role: DEMO.users.yousef.projectRole!, party: DEMO.partyUs, person: DEMO.people.yousef },
  { user: 'omar', role: DEMO.users.omar.projectRole!, party: DEMO.partyUs, person: DEMO.people.omar },
  { user: 'salma', role: DEMO.users.salma.projectRole!, party: DEMO.partyClient, person: DEMO.people.salma },
  { user: 'rami', role: DEMO.users.rami.projectRole!, party: DEMO.partyVendor, person: DEMO.people.rami },
];

const PEOPLE: { id: string; party: string; name: string; title: string; email: string; user: DemoUserKey | null }[] = [
  { id: DEMO.people.layla, party: DEMO.partyUs, name: 'Layla Haddad', title: 'Project manager', email: 'layla@sarab.example', user: 'layla' },
  { id: DEMO.people.hana, party: DEMO.partyUs, name: 'Hana Aziz', title: 'PMO analyst', email: 'hana@sarab.example', user: 'hana' },
  { id: DEMO.people.yousef, party: DEMO.partyUs, name: 'Yousef Karim', title: 'Technical lead', email: 'yousef@sarab.example', user: 'yousef' },
  { id: DEMO.people.omar, party: DEMO.partyUs, name: 'Omar Saleh', title: 'Delivery director', email: 'omar@sarab.example', user: 'omar' },
  { id: DEMO.people.salma, party: DEMO.partyClient, name: 'Salma Rahman', title: 'Director of digital health', email: 'salma@qamar-health.example', user: 'salma' },
  { id: DEMO.people.khalid, party: DEMO.partyClient, name: 'Khalid Mansour', title: 'Procurement manager', email: 'khalid@qamar-health.example', user: null },
  { id: DEMO.people.rami, party: DEMO.partyVendor, name: 'Rami Aoun', title: 'Account manager', email: 'rami@bayan-hosting.example', user: 'rami' },
  // Team members who are on the plan but have not been invited to Almodeer.
  { id: DEMO.people.dana, party: DEMO.partyUs, name: 'Dana Yassin', title: 'UX designer', email: 'dana@sarab.example', user: null },
  { id: DEMO.people.tariq, party: DEMO.partyUs, name: 'Tariq Habib', title: 'Software engineer', email: 'tariq@sarab.example', user: null },
  { id: DEMO.people.sami, party: DEMO.partyUs, name: 'Sami Odeh', title: 'Integration engineer', email: 'sami@sarab.example', user: null },
  { id: DEMO.people.lina, party: DEMO.partyUs, name: 'Lina Farouk', title: 'Test lead', email: 'lina@sarab.example', user: null },
];

function passageId(documentId: string, ordinal: number): string {
  // Deterministic, so reseeding keeps links stable: the document's time prefix plus a hash of the ordinal.
  const h = createHash('sha256').update(`${documentId}:${ordinal}`).digest('hex');
  const prefix = documentId.replace(/-/g, '').slice(0, 12);
  const variant = ((parseInt(h[3]!, 16) & 0x3) | 0x8).toString(16);
  return `${prefix.slice(0, 8)}-${prefix.slice(8, 12)}-7${h.slice(0, 3)}-${variant}${h.slice(4, 7)}-${h.slice(7, 19)}`;
}

/** The day the demo contract says it was made, on which it and its annex were added. */
const CONTRACT_MADE_ON = '2026-12-01';

async function insertDocument(
  client: pg.Client,
  doc: { id: string; title: string; kind: string; addedOn: string; clauses: DemoClause[]; roles: string[]; parties: string[] },
): Promise<void> {
  const { text, pageStarts, passages } = assemble(doc.clauses);
  const sha = createHash('sha256').update(text).digest('hex');
  await client.query(
    `insert into source_document (id, org_id, project_id, kind, title, language, sha256, page_count, status,
       shared_with_roles, shared_with_parties, uploaded_by, added_on)
     values ($1, $2, $3, $4, $5, 'en', $6, $7, 'parsed', $8::project_role[], $9::uuid[], $10, $11)`,
    [doc.id, DEMO.org, DEMO.project, doc.kind, doc.title, sha, pageStarts.length, doc.roles, doc.parties, DEMO.users.layla.id, doc.addedOn],
  );
  await client.query('insert into document_text (document_id, org_id, text, page_starts) values ($1, $2, $3, $4)', [
    doc.id,
    DEMO.org,
    text,
    pageStarts,
  ]);
  for (const [i, p] of passages.entries()) {
    await client.query(
      `insert into passage (id, org_id, document_id, ordinal, page_start, page_end, clause_ref, heading, text, start_offset, end_offset)
       values ($1, $2, $3, $4, $5, $5, $6, $7, $8, $9, $10)`,
      [passageId(doc.id, i + 1), DEMO.org, doc.id, i + 1, p.page, p.clauseRef, p.heading, p.text, p.start, p.end],
    );
  }
}

/**
 * Every audit trigger in the schema (test/schema.test.ts checks the list against the database).
 * All are paused while the old demo is removed, so no judgement is needed about which of them a
 * cascading delete would fire.
 */
export const AUDITED = [
  ['membership', 'membership_audit'],
  ['project_member', 'project_member_audit'],
  ['invitation', 'invitation_audit'],
  ['source_document', 'source_document_audit'],
  ['source_document', 'source_document_again_audit'],
  ['extraction_run', 'extraction_run_audit'],
  ['contract_item', 'contract_item_audit'],
  ['finding', 'finding_audit'],
  ['question', 'question_audit'],
  ['plan_task', 'plan_task_audit'],
  ['plan_task', 'plan_task_deadline_terms_audit'],
  ['task_link', 'task_link_audit'],
  ['task_assignment', 'task_assignment_audit'],
  ['task_comment', 'task_comment_audit'],
  ['plan_baseline', 'plan_baseline_audit'],
  ['plan_version', 'plan_version_audit'],
  ['plan_run', 'plan_run_audit'],
  ['plan_challenge', 'plan_challenge_audit'],
  ['kickoff_draft', 'kickoff_draft_audit'],
  ['readiness_mark', 'readiness_mark_audit'],
  ['commitment_checkin', 'commitment_checkin_audit'],
  ['commitment_checkin', 'commitment_checkin_taken_back_audit'],
  ['progress_draft', 'progress_draft_audit'],
  ['meeting_brief', 'meeting_brief_audit'],
  ['people_prompt', 'people_prompt_audit'],
  ['contract_setup', 'contract_setup_audit'],
  ['due_rule', 'due_rule_audit'],
  ['due_mark', 'due_mark_audit'],
  ['acceptance', 'acceptance_audit'],
  ['outgoing', 'outgoing_audit'],
  ['register_entry', 'register_entry_audit'],
  ['stakeholder', 'stakeholder_audit'],
  ['stakeholder_assessment', 'stakeholder_assessment_audit'],
  ['raci_assignment', 'raci_assignment_audit'],
  ['communication_item', 'communication_item_audit'],
  ['quality_check', 'quality_check_audit'],
  ['register_proposal', 'register_proposal_audit'],
  ['budget_line', 'budget_line_audit'],
  ['cost_import', 'cost_import_audit'],
  ['cost_entry', 'cost_entry_audit'],
  ['change_request', 'change_request_audit'],
  ['decision', 'decision_audit'],
  ['record_link', 'record_link_audit'],
  ['gap_check_answer', 'gap_check_answer_audit'],
  ['status_snapshot', 'status_snapshot_audit'],
  ['status_note', 'status_note_audit'],
  ['report_template', 'report_template_audit'],
  ['report', 'report_audit'],
  ['report_figure', 'report_figure_audit'],
  ['report_link', 'report_link_audit'],
  ['saved_report', 'saved_report_audit'],
  ['comment', 'comment_audit'],
  ['project_template', 'project_template_audit'],
  ['agile_setup', 'agile_setup_audit'],
  ['board_column', 'board_column_audit'],
  ['sprint', 'sprint_audit'],
  ['release', 'release_audit'],
  ['item_acceptance', 'item_acceptance_audit'],
  ['backlog_share', 'backlog_share_audit'],
  ['standup_answer', 'standup_answer_audit'],
  ['sprint_review', 'sprint_review_audit'],
  ['review_feedback', 'review_feedback_audit'],
  ['retrospective', 'retrospective_audit'],
  ['jira_import', 'jira_import_audit'],
  ['benefit_import', 'benefit_import_audit'], ['benefit_value', 'benefit_value_audit'], ['benefit_verdict', 'benefit_verdict_audit'],
] as const;

/** The demo's accounts, each a member of its organisation. Those that are there already stay as they are. */
export async function seedAccounts(client: Pick<pg.Client, 'query'>): Promise<void> {
  for (const u of Object.values(DEMO.users)) {
    await client.query('insert into auth."user" (id, name, email, email_verified) values ($1, $2, $3, true) on conflict do nothing', [u.id, u.name, u.email]);
    await client.query('insert into app_user (id, email, name, email_verified) values ($1, $2, $3, true) on conflict do nothing', [u.id, u.email, u.name]);
    await client.query('insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, $3) on conflict do nothing', [DEMO.org, u.id, u.orgRole]);
  }
}

/** Replaces the demo organisation and its users. Safe to run repeatedly. */
export async function seedDemo(owner: Connection): Promise<void> {
  const client = new pg.Client(clientConfig(owner));
  await client.connect();
  try {
    await client.query('begin');
    const userIds = Object.values(DEMO.users).map((u) => u.id);
    // Removing the old demo is setup, not activity: the audit triggers are paused for this
    // transaction only (the table owner may do this), so deleting rows does not write new audit rows.
    for (const [table, trigger] of AUDITED) await client.query(`alter table ${table} disable trigger ${trigger}`);
    // An archived demo project is read-only (migration 0083); removing it is the one write this transaction is granted.
    await client.query('insert into archive_write_grant (txid) values (txid_current())');
    await client.query('delete from audit_event where org_id = $1 or actor_user_id = any($2::uuid[])', [DEMO.org, userIds]);
    await client.query('delete from organisation where id = $1', [DEMO.org]);
    await client.query('delete from app_user where id = any($1::uuid[])', [userIds]);
    await client.query('delete from auth."user" where id = any($1::uuid[])', [userIds]);
    await client.query('delete from archive_write_grant where txid = txid_current()');
    for (const [table, trigger] of AUDITED) await client.query(`alter table ${table} enable trigger ${trigger}`);

    await client.query("insert into organisation (id, name, kind) values ($1, 'Sarab Systems', 'company')", [DEMO.org]);
    await seedAccounts(client);
    await client.query(
      `insert into project (id, org_id, name, code, phase, approach, starts_on, finishes_on, currency)
       values ($1, $2, 'Qamar patient portal', 'QPP', 'initiating', 'hybrid', '2027-01-10', '2027-08-31', 'SAR')`,
      [DEMO.project, DEMO.org],
    );
    for (const [id, name, kind] of [
      [DEMO.partyUs, 'Sarab Systems', 'internal'],
      [DEMO.partyClient, 'Qamar Health Cluster', 'client'],
      [DEMO.partyVendor, 'Bayan Hosting', 'vendor'],
    ] as const) {
      await client.query('insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, $4, $5)', [id, DEMO.org, DEMO.project, name, kind]);
    }
    for (const p of PEOPLE) {
      await client.query(
        'insert into person (id, org_id, project_id, party_id, name, role_title, email, user_id) values ($1, $2, $3, $4, $5, $6, $7, $8)',
        [p.id, DEMO.org, DEMO.project, p.party, p.name, p.title, p.email, p.user ? DEMO.users[p.user].id : null],
      );
    }
    for (const m of PROJECT_MEMBERS) {
      await client.query(
        'insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) values (app.uuidv7(), $1, $2, $3, $4, $5, $6)',
        [DEMO.org, DEMO.project, DEMO.users[m.user].id, m.role, m.party, m.person],
      );
    }
    await insertDocument(client, {
      id: DEMO.docContract,
      title: CONTRACT_TITLE,
      kind: 'contract',
      addedOn: CONTRACT_MADE_ON,
      clauses: CONTRACT,
      roles: ['team', 'sponsor'],
      parties: [DEMO.partyClient],
    });
    await insertDocument(client, {
      id: DEMO.docAnnex,
      title: ANNEX_TITLE,
      kind: 'annex',
      addedOn: CONTRACT_MADE_ON,
      clauses: ANNEX,
      roles: ['team', 'sponsor'],
      parties: [DEMO.partyClient, DEMO.partyVendor],
    });
    const { baseline } = await seedPlan(client, {
      org: DEMO.org,
      project: DEMO.project,
      createdBy: DEMO.users.layla.id,
      people: {
        layla: DEMO.people.layla,
        hana: DEMO.people.hana,
        yousef: DEMO.people.yousef,
        dana: DEMO.people.dana,
        tariq: DEMO.people.tariq,
        sami: DEMO.people.sami,
        lina: DEMO.people.lina,
        rami: DEMO.people.rami,
        salma: DEMO.people.salma,
      },
      users: { layla: DEMO.users.layla.id, hana: DEMO.users.hana.id, yousef: DEMO.users.yousef.id, salma: DEMO.users.salma.id, rami: DEMO.users.rami.id },
      clientParty: DEMO.partyClient,
    });
    const review = baseline[planId('review')]!;
    await seedRegisters(client, {
      org: DEMO.org,
      project: DEMO.project,
      users: { layla: DEMO.users.layla.id, hana: DEMO.users.hana.id },
      people: { layla: DEMO.people.layla, yousef: DEMO.people.yousef },
      reviewDates: { start: review.start, finish: review.finish },
    });
    await seedSponsor(client, {
      org: DEMO.org,
      project: DEMO.project,
      users: { layla: DEMO.users.layla.id },
      people: { omar: DEMO.people.omar },
    });
    // Seeding is setup, not activity: the audit trail starts empty for the demo.
    await client.query('delete from audit_event where org_id = $1', [DEMO.org]);
    await client.query('commit');
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    await client.end();
  }
}
