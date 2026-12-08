/**
 * The sponsor never reads another person's confidence (decision E32; docs/spaces-and-registers.md
 * section 16, docs/architecture.md section 4.1). Signed in as Omar Saleh, the sponsor, this reads
 * every table and view the app role may read and calls every function it may call that reads, and
 * fails if any result holds another person's check-in (its id, its confidence or its words), a
 * people prompt, a stakeholder assessment, a rating of someone on our side, a draft or a proposed
 * change, a slip decision (which exists only because an owner said "will miss"), or an event of a draft
 * letter, a quality check or a decision in a task's history. The sponsor still reads their own
 * check-in on a commitment they own, and an issue drafted from Dana Yassin's check-in shows them
 * neither the check-in nor its words. Words are compared as the check-in scrub compares them
 * (packages/domain, comparedWords), so an apostrophe, a hyphen or an Arabic mark hides nothing.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { sharesWordRun } from '@almodeer/domain';
import { planId } from '../seed/plan';
import { Conn, DEMO, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { FIXTURE, SEEDED, TITLES, addObserver, insertRegisterFixture } from './registers-fixture';

let app: Conn;
let owner: pg.Client;

const TODAY = '2027-03-10';
const P = DEMO.people;

/** What the sponsor must never read, gathered with the owner role. */
const forbidden = { checkinIds: [] as string[], notes: [] as string[], promptIds: [] as string[], assessmentIds: [] as string[], draftIds: [] as string[], proposalIds: [] as string[] };
/** Omar's own check-in, on a task Omar owns. */
let ownCheckin = '';
/** A slip decision on the will-miss check-in of Dana Yassin, naming Omar among the people who agreed. */
const SLIP = '01a2309f-0000-7000-8000-0000000000f1';

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertRegisterFixture(owner);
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
  await owner.query('commit');

  const all = async (text: string) => (await owner.query(text)).rows;
  for (const r of await all(`select id, note from commitment_checkin where project_id = '${DEMO.project}' and person_id <> '${P.omar}'`)) {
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
  const one = (sql: string, args: unknown[] = []) => [[sql, args]] as [string, unknown[]][];
  const each = (sql: string, list: string[], extra: unknown[] = []) => list.map((id) => [sql, [id, ...extra]] as [string, unknown[]]);
  return {
    can_see_project: one('select app.can_see_project($1) as r', [project]),
    document_access: each('select app.document_access($1) as r', docs),
    guest_party: one('select app.guest_party($1) as r', [project]),
    holds_ra: one('select app.holds_ra($1, $2) as r', [project, 'deliverable:solution design document']),
    in_my_party: each('select app.in_my_party($1, $2) as r', people, [project]),
    is_me: each('select app.is_me($1) as r', people),
    is_project_manager: one('select app.is_project_manager($1) as r', [project]),
    manages_document_project: each('select app.manages_document_project($1) as r', docs),
    manages_project: one('select app.manages_project($1) as r', [project]),
    my_org_ids: one('select * from app.my_org_ids()'),
    my_party_acceptances: one('select * from app.my_party_acceptances($1)', [project]),
    my_party_commitments: one('select * from app.my_party_commitments($1)', [project]),
    my_party_links: one('select * from app.my_party_links($1)', [project]),
    my_pending_invitations: one('select * from app.my_pending_invitations()'),
    names_me: one('select app.names_me($1, $2) as r', [P.yousef, [P.dana]]),
    // The next progress report's date, for the owner's "Still likely" (migration 0024): a date, nothing of the rules behind it.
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
    shared_outgoing: one('select * from app.shared_outgoing($1)', [project]),
    shared_stakeholders: one('select * from app.shared_stakeholders($1)', [project]),
    task_history: each('select * from app.task_history($1)', tasks),
    decision_runs: each('select app.decision_runs($1) as r', decisions),
    entry_checkin_source: each('select * from app.entry_checkin_source($1)', entries),
    decision_checkin_source: each('select * from app.decision_checkin_source($1)', decisions),
    user_id: one('select app.user_id() as r'),
    user_visible: each('select app.user_visible($1) as r', Object.values(DEMO.users).map((u) => u.id)),
    jsonb_date: one("select app.jsonb_date('\"2027-03-10\"') as r"),
    jsonb_date_or_null: one("select app.jsonb_date_or_null('null') as r"),
    // Project memory runs as the caller: the sponsor finds confirmed entries and shared stakeholder rows, nothing else.
    search_memory: ['Annex', 'booking flow', 'Salma', 'Dana', 'الاستضافه'].map((words) => ['select * from app.search_memory($1, $2)', [project, words]] as [string, unknown[]]),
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
    expect(Object.keys(read)).toEqual(expect.arrayContaining(['commitment_checkin', 'register_entry', 'risk_register', 'raid_log', 'decision', 'people_prompt', 'progress_draft']));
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
    for (const id of [...forbidden.checkinIds, ...forbidden.promptIds, ...forbidden.assessmentIds, ...forbidden.draftIds, ...forbidden.proposalIds]) {
      expect(text, id).not.toContain(id);
    }
    for (const note of forbidden.notes) expect(sharesSixWords(text, note), note).toBe(false);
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
    for (const id of [...forbidden.checkinIds, ...forbidden.promptIds, ...forbidden.assessmentIds, ...forbidden.draftIds, ...forbidden.proposalIds]) {
      expect(text, id).not.toContain(id);
    }
    for (const note of forbidden.notes) expect(sharesSixWords(text, note), note).toBe(false);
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
    // The stakeholders shared with the sponsor rate no one on our side.
    for (const s of results.shared_stakeholders as { our_side: boolean; influence: string | null; interest: string | null }[]) {
      if (s.our_side) expect([s.influence, s.interest]).toEqual([null, null]);
    }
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
    const all = Number((await owner.query('select count(*)::int as n from commitment_checkin where project_id = $1', [DEMO.project])).rows[0].n);
    for (const user of [U.layla, U.hana, U.yousef]) {
      await app.as(user.id, DEMO.org, async (q) => {
        expect([user.name, Number((await q('select count(*) as n from commitment_checkin'))[0]!.n)]).toEqual([user.name, all]);
      });
    }
  });
});
