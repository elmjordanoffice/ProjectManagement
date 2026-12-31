/**
 * Phase 1b on the server: the plan set drafted from the demo contract's confirmed facts, edited,
 * challenged, answered, approved and exported; the kickoff drafts; readiness. Deputy is replaced by
 * hand-written test fixtures (plan-fixtures.ts), never shown as its work.
 */
import pg from 'pg';
import { unzipSync, strFromU8 } from 'fflate';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AiError, type AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { parseDocument } from '@almodeer/documents';
import { dayIn, PLAN_KINDS } from '@almodeer/domain';
import { messages, textDirection } from '@almodeer/i18n';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { signExportLink, verifyExportLink } from '../src/plans/export';
import { DEMO_ANSWERS, FixtureProvider } from './fixture-provider';
import { PLAN_ANSWERS, PURPOSE } from './plan-fixtures';
import { baseEnv, client as clientFor, code, message, signIn } from './helpers';

let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
const provider = new FixtureProvider({ ...DEMO_ANSWERS, ...PLAN_ANSWERS });
let ai: AiSetup = { available: true, provider, effort: 'high' };
const cookies: Record<'layla' | 'hana' | 'yousef' | 'omar' | 'salma', string> = { layla: '', hana: '', yousef: '', omar: '', salma: '' };
const P = DEMO.project;

const api = (who: keyof typeof cookies) => clientFor(built.app, cookies[who]);
const deputyOff = () => (ai = { available: false, reason: 'off', effort: 'high' });
const deputyOn = () => (ai = { available: true, provider, effort: 'high' });
const plan = (who: keyof typeof cookies, kind: (typeof PLAN_KINDS)[number], versionId?: string) => api(who).plans.get.query({ projectId: P, kind, versionId });

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv(baseEnv), pools, { ai: () => ai });
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  // The database harness seeds a reading of the demo project for its access tests; these tests read the contract themselves.
  await owner.query('delete from extraction_run where project_id = $1', [P]);
  await owner.query('delete from job where org_id = $1', [DEMO.org]);
  for (const who of Object.keys(cookies) as (keyof typeof cookies)[]) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  await api('layla').reading.start.mutate({ projectId: P });
  await built.worker.drain();
}, 90_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('drafting the plan set', () => {
  it('waits for confirmed facts, and only the manager and co-manager draft', async () => {
    await expect(api('layla').plans.draft.mutate({ projectId: P, kinds: ['charter'], language: 'en' })).rejects.toSatisfy((e) => message(e) === 'noFacts');
    await expect(api('yousef').plans.draft.mutate({ projectId: P, kinds: ['charter'], language: 'en' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    for (const item of await api('layla').reading.items.query({ projectId: P })) {
      await api('layla').reading.review.mutate({ action: 'confirm', itemId: item.id, version: item.version });
    }
    expect((await api('layla').plans.list.query({ projectId: P })).visible && (await api('layla').plans.list.query({ projectId: P }))).toMatchObject({ factCount: 4 });
  });

  it('opening a plan whose register has nothing confirmed writes none, so nothing waits to be checked or approved', async () => {
    for (const kind of ['stakeholders', 'risks', 'communication'] as const) expect(await plan('layla', kind)).toMatchObject({ version: null, versions: [], fromRegister: true });
    // The matrix has the contract's deliverable in it already, so opening it draws it up.
    expect(await plan('layla', 'responsibilities')).toMatchObject({ version: { status: 'draft', composed: true, summary: { filled: 1 } } });
    const list = await api('layla').plans.list.query({ projectId: P });
    if (!list.visible) throw new Error('hidden');
    expect(list.plans.filter((p) => p.fromRegister).map((p) => [p.kind, p.status])).toEqual([['stakeholders', 'none'], ['responsibilities', 'draft'], ['risks', 'none'], ['communication', 'none']]);
    // Its first page says how much it holds, and then what.
    const drawn = (await api('layla').shelf.covers.query({ projectId: P })).covers[list.plans.find((p) => p.kind === 'responsibilities')!.current!.id]!;
    expect(drawn.lines.slice(0, 2)).toEqual([{ as: 'title', text: 'Responsibility matrix' }, { as: 'heading', text: '1 deliverable' }]);
    expect(drawn.lines[2]!.text).not.toMatch(/, [RACI]$/);
  });

  it('without Deputy, every plan still gets the sections that come from the facts, the team and the Project plan', async () => {
    deputyOff();
    const result = await api('hana').plans.draft.mutate({ projectId: P, kinds: [...PLAN_KINDS], language: 'en' });
    expect(result).toEqual({ kinds: [...PLAN_KINDS], deputy: false });
    const list = await api('layla').plans.list.query({ projectId: P });
    if (!list.visible) throw new Error('hidden');
    expect(list.plans.map((p) => [p.kind, p.status, p.draftRun])).toEqual(PLAN_KINDS.map((k) => [k, 'draft', null]));

    const charter = await plan('layla', 'charter');
    const s = charter.version!.content.sections;
    expect(s.purpose).toMatchObject({ block: 'text', text: '' });
    const deliverables = s.deliverables!.block === 'table' ? s.deliverables!.rows : [];
    expect(deliverables).toHaveLength(1);
    expect(deliverables[0]).toMatchObject({ origin: 'contract', cells: { deliverable: 'Release for user acceptance testing' } });
    expect(deliverables[0]!.refs.map((r) => r.label)).toEqual(['Clause 4.3']);
    const people = s.people!.block === 'table' ? s.people!.rows : [];
    expect(people.map((r) => r.cells.name)).toContain('Layla Haddad');
    deputyOn();
  });

  it('with Deputy, the judgement sections are filled in the background, citing confirmed facts', async () => {
    await api('layla').plans.draft.mutate({ projectId: P, kinds: ['charter'], language: 'en' });
    let charter = await plan('layla', 'charter');
    expect(charter.draftRun).toMatchObject({ status: 'queued' });
    // Nothing changes under Deputy while it writes.
    await expect(
      api('layla').plans.editSection.mutate({ versionId: charter.version!.id, rowVersion: charter.version!.rowVersion, section: 'purpose', value: charter.version!.content.sections.purpose }),
    ).rejects.toSatisfy((e) => message(e) === 'drafting');
    await built.worker.drain();
    charter = await plan('layla', 'charter');
    expect(charter.draftRun).toEqual({ status: 'succeeded', errorCode: null, handWritten: false });
    const s = charter.version!.content.sections;
    expect(s.purpose).toMatchObject({ text: PURPOSE, origin: 'deputy' });
    expect(s.purpose!.block === 'text' && s.purpose!.refs.map((r) => r.label)).toEqual(['Clause 4.3']);
    const assumptions = s.assumptions!.block === 'list' ? s.assumptions!.items : [];
    expect(assumptions[0]).toMatchObject({ origin: 'deputy', check: 'number_not_in_sources', why: 'Staffing for testing is not in the contract.' });
    const run = (await owner.query("select model, prompt_version, input_tokens from plan_run where kind = 'draft' and status = 'succeeded' and project_id = $1", [P])).rows[0];
    expect(run).toEqual({ model: 'test-fixture', prompt_version: 'plan-draft-2026-12-06/charter', input_tokens: 1000 });
  });

  it('Stages gives what the scope’s draft lacks, the number Health and the plan’s own tile give, to those who may read the draft', async () => {
    const criteria = async (who: 'layla' | 'omar') => {
      const r = await api(who).readiness.get.query({ projectId: P });
      if (!r.visible) throw new Error('hidden');
      return r.lists.find((l) => l.stage === 'planning')!.items.find((i) => i.key === 'acceptanceCriteria');
    };
    const list = await api('layla').plans.list.query({ projectId: P });
    const tile = list.visible ? list.plans.find((x) => x.kind === 'scope')!.current!.summary : null;
    const health = await api('layla').status.health.query({ projectId: P });
    const check = health.rings.find((r) => r.domain === 'scope')!.checks.find((c) => c.key === 'no_criteria')!;
    expect([tile!.deliverablesWithoutAcceptance, check.count]).toEqual([1, 1]);
    expect(await criteria('layla')).toMatchObject({ status: 'missing', reason: 'scope_draft_without_acceptance', count: 1, plan: 'scope' });
    expect(await criteria('omar')).toMatchObject({ status: 'missing', reason: 'plan_not_approved', count: null, plan: 'scope' });
  });

  it('records the runs, never the words: no plan text in a run or the audit trail', async () => {
    const runs = JSON.stringify((await owner.query('select * from plan_run where project_id = $1', [P])).rows);
    expect(runs).not.toContain('Qamar Health a patient portal');
    const audit = (await owner.query("select action, details from audit_event where project_id = $1 and action like 'plan%'", [P])).rows;
    expect(audit.map((a) => a.action)).toEqual(expect.arrayContaining(['plan.draft', 'plan.edit', 'plan_run.draft']));
    expect(JSON.stringify(audit)).not.toContain(PURPOSE.slice(0, 20));
  });
});

describe('editing a plan', () => {
  it('an entry the manager changes or adds becomes theirs; sources can be removed, never added', async () => {
    const charter = await plan('hana', 'charter');
    const v = charter.version!;
    const objectives = v.content.sections.objectives!;
    if (objectives.block !== 'list') throw new Error('list');
    const kept = objectives.items[0]!;
    const invented = { kind: 'fact' as const, id: '01a2309e-27e8-727b-948b-000000000001', label: 'Clause 99' };
    const value = {
      block: 'list',
      items: [
        kept,
        { id: 'new-entry', text: 'Train the client’s support desk.', origin: 'deputy', refs: [invented], why: 'Pretending to be Deputy', check: null },
      ],
    };
    const { rowVersion } = await api('hana').plans.editSection.mutate({ versionId: v.id, rowVersion: v.rowVersion, section: 'objectives', value });
    const after = (await plan('hana', 'charter')).version!;
    expect(after.rowVersion).toBe(rowVersion);
    const items = after.content.sections.objectives!.block === 'list' ? after.content.sections.objectives!.items : [];
    expect(items[0]).toEqual(kept);
    expect(items[1]).toEqual({ id: 'new-entry', text: 'Train the client’s support desk.', origin: 'manager', refs: [], why: null, check: null });

    // The same text, its source taken off: still Deputy's, one source fewer.
    const purpose = after.content.sections.purpose!;
    await api('hana').plans.editSection.mutate({ versionId: v.id, rowVersion, section: 'purpose', value: { ...purpose, refs: [] } });
    const purposeAfter = (await plan('hana', 'charter')).version!.content.sections.purpose!;
    expect(purposeAfter).toMatchObject({ origin: 'deputy', refs: [] });
  });

  it('refuses an edit made from an out-of-date copy, a section of the wrong kind, and people outside the manager pair', async () => {
    const v = (await plan('layla', 'charter')).version!;
    const purpose = v.content.sections.purpose!;
    await expect(api('layla').plans.editSection.mutate({ versionId: v.id, rowVersion: v.rowVersion - 1, section: 'purpose', value: purpose })).rejects.toSatisfy(
      (e) => code(e) === 'CONFLICT',
    );
    await expect(api('layla').plans.editSection.mutate({ versionId: v.id, rowVersion: v.rowVersion, section: 'purpose', value: { block: 'list', items: [] } })).rejects.toSatisfy(
      (e) => message(e) === 'invalid',
    );
    await expect(api('layla').plans.editSection.mutate({ versionId: v.id, rowVersion: v.rowVersion, section: 'nonsense', value: purpose })).rejects.toSatisfy(
      (e) => message(e) === 'invalid',
    );
    await expect(api('yousef').plans.editSection.mutate({ versionId: v.id, rowVersion: v.rowVersion, section: 'purpose', value: purpose })).rejects.toSatisfy(
      (e) => code(e) === 'NOT_FOUND',
    );
  });

  it('a plan drawn from a register is edited in its register: here it is neither edited nor started again (section 13)', async () => {
    const matrix = (await plan('layla', 'responsibilities')).version!;
    expect(matrix.composed).toBe(true);
    const m = matrix.content.sections.matrix!;
    if (m.block !== 'matrix') throw new Error('matrix');
    await expect(api('layla').plans.editSection.mutate({ versionId: matrix.id, rowVersion: matrix.rowVersion, section: 'matrix', value: m })).rejects.toSatisfy(
      (e) => message(e) === 'fromRegisters',
    );
    const doc = (await plan('layla', 'responsibilities')).documentId!;
    await expect(api('hana').plans.newVersion.mutate({ documentId: doc })).rejects.toSatisfy((e) => message(e) === 'fromRegisters');
  });
});

describe('the second opinion and approval', () => {
  it('runs Almodeer’s checks at once and Deputy’s review in the background', async () => {
    const v = (await plan('layla', 'charter')).version!;
    await api('layla').plans.challenge.mutate({ versionId: v.id });
    await expect(api('layla').plans.challenge.mutate({ versionId: v.id })).rejects.toSatisfy((e) => message(e) === 'reviewRunning');
    let charter = await plan('layla', 'charter');
    expect(charter.review).toMatchObject({ status: 'queued', stale: false });
    expect(charter.points.map((p) => [p.origin, p.code, p.section])).toEqual([
      ['check', 'number_not_in_sources', 'assumptions'],
      ['check', 'empty_section', 'constraints'],
    ]);
    await built.worker.drain();
    charter = await plan('layla', 'charter');
    expect(charter.review).toMatchObject({ status: 'succeeded', open: 3, total: 3, errorCode: null });
    expect(charter.points[2]).toMatchObject({ origin: 'deputy', section: 'purpose', response: 'open', weakness: 'It does not say which of the two testing dates applies.' });
    expect(charter.points[2]!.refs.map((r) => r.kind)).toEqual(['finding']);
    // Deputy's "23 working days" is in neither the issue it cites nor the charter, so the manager is asked to check it.
    expect(charter.points[2]!.unverified).toEqual(['23']);
    // Its ready words come with the figure that no record gives left blank.
    expect(charter.points[2]!.words).toBe('The client confirms the testing date by ____.');
  });

  it('approval waits for every answer, and is the project manager’s alone', async () => {
    let charter = await plan('layla', 'charter');
    const v = charter.version!;
    await expect(api('layla').plans.approve.mutate({ versionId: v.id, rowVersion: v.rowVersion })).rejects.toSatisfy((e) => message(e) === 'reviewOpen');
    const [number, empty, deputy] = charter.points;
    await expect(api('layla').plans.respond.mutate({ challengeId: empty!.id, rowVersion: empty!.rowVersion, response: 'dismissed' })).rejects.toSatisfy(
      (e) => message(e) === 'reasonRequired',
    );
    await api('layla').plans.respond.mutate({ challengeId: number!.id, rowVersion: number!.rowVersion, response: 'accepted' });
    await api('hana').plans.respond.mutate({ challengeId: empty!.id, rowVersion: empty!.rowVersion, response: 'dismissed', reason: 'The contract sets no constraints we know of yet.' });
    await api('layla').plans.respond.mutate({ challengeId: deputy!.id, rowVersion: deputy!.rowVersion, response: 'adjusted', reason: 'We will name the date in the email to the client.' });
    charter = await plan('layla', 'charter');
    expect(charter.points.map((p) => [p.response, p.respondedBy])).toEqual([
      ['accepted', 'Layla Haddad'],
      ['dismissed', 'Hana Aziz'],
      ['adjusted', 'Layla Haddad'],
    ]);
    await expect(api('hana').plans.approve.mutate({ versionId: v.id, rowVersion: v.rowVersion })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await api('layla').plans.approve.mutate({ versionId: v.id, rowVersion: v.rowVersion });
    const list = await api('layla').plans.list.query({ projectId: P });
    expect(list.visible && list.plans.find((p) => p.kind === 'charter')).toMatchObject({ status: 'approved', approved: { number: 1, approvedBy: 'Layla Haddad' } });
  });

  it('the team and the sponsor read approved plans only; client and vendor representatives see none', async () => {
    const team = await api('yousef').plans.list.query({ projectId: P });
    if (!team.visible) throw new Error('hidden');
    expect(team.plans.filter((p) => p.status !== 'none').map((p) => p.kind)).toEqual(['charter']);
    expect(team.canManage).toBe(false);
    const read = await plan('omar', 'charter');
    expect(read.version).toMatchObject({ number: 1, status: 'approved' });
    expect(read.points).toEqual([]);
    expect((await plan('omar', 'scope')).version).toBeNull();
    expect(await api('salma').plans.list.query({ projectId: P })).toEqual({ visible: false });
    await expect(plan('salma', 'charter')).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });

  it('approving without a second opinion asks first; approving the schedule saves a baseline', async () => {
    const schedule = (await plan('layla', 'schedule')).version!;
    await expect(api('layla').plans.approve.mutate({ versionId: schedule.id, rowVersion: schedule.rowVersion })).rejects.toSatisfy((e) => message(e) === 'reviewMissing');
    const before = (await owner.query('select count(*)::int as n from plan_baseline where project_id = $1', [P])).rows[0].n;
    await api('layla').plans.approve.mutate({ versionId: schedule.id, rowVersion: schedule.rowVersion, withoutReview: true });
    expect((await owner.query('select count(*)::int as n from plan_baseline where project_id = $1', [P])).rows[0].n).toBe(before + 1);
    const audit = (await owner.query("select details from audit_event where action = 'plan.approve' and subject_id = $1", [schedule.id])).rows[0];
    expect(audit.details).toMatchObject({ reviewed: false });
  });

  it('a schedule whose milestones no longer show the Project plan’s dates is not approved until they are taken from it again', async () => {
    const { documentId } = await plan('layla', 'schedule');
    await api('layla').plans.newVersion.mutate({ documentId: documentId! });
    const baselines = async () => (await owner.query('select count(*)::int as n from plan_baseline where project_id = $1', [P])).rows[0].n as number;
    const uatDone = async () => (await api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.name === 'User acceptance testing complete')!;
    const before = await uatDone();
    // The contract date of a milestone moves in the Project plan after the schedule was drafted.
    await api('layla').plan.updateTask.mutate({ taskId: before.id, version: before.version, deadline: '2027-08-10' });
    try {
      let schedule = await plan('layla', 'schedule');
      expect(schedule.scheduleOutOfDate).toBe(true);
      const count = await baselines();
      await expect(api('layla').plans.approve.mutate({ versionId: schedule.version!.id, rowVersion: schedule.version!.rowVersion, withoutReview: true })).rejects.toSatisfy(
        (e) => message(e) === 'scheduleOutOfDate',
      );
      expect(await baselines()).toBe(count);
      expect((await plan('layla', 'schedule')).version).toMatchObject({ status: 'draft' });

      // Taking the milestones from the Project plan again keeps the rest of the schedule.
      await expect(api('yousef').plans.refreshMilestones.mutate({ versionId: schedule.version!.id, rowVersion: schedule.version!.rowVersion })).rejects.toSatisfy(
        (e) => code(e) === 'NOT_FOUND' || code(e) === 'FORBIDDEN',
      );
      const { rowVersion } = await api('hana').plans.refreshMilestones.mutate({ versionId: schedule.version!.id, rowVersion: schedule.version!.rowVersion });
      const refreshed = await plan('layla', 'schedule');
      expect(refreshed.scheduleOutOfDate).toBe(false);
      const rows = refreshed.version!.content.sections.milestones!;
      expect(rows.block === 'table' && rows.rows.find((r) => r.cells.milestone === 'User acceptance testing complete')!.cells.contract).toBe('2027-08-10');
      expect(refreshed.version!.content.sections.approach).toEqual(schedule.version!.content.sections.approach);
      await api('layla').plans.approve.mutate({ versionId: schedule.version!.id, rowVersion, withoutReview: true });
      expect(await baselines()).toBe(count + 1);
      schedule = await plan('layla', 'schedule');
      expect(schedule.version).toMatchObject({ number: 2, status: 'approved' });
    } finally {
      const after = await uatDone();
      await api('layla').plan.updateTask.mutate({ taskId: after.id, version: after.version, deadline: before.deadline });
    }
  });

  it('changing an approved plan starts the next version; the approved one stays in force', async () => {
    const charter = await plan('layla', 'charter');
    const approvedId = charter.version!.id;
    await expect(
      api('layla').plans.editSection.mutate({ versionId: approvedId, rowVersion: charter.version!.rowVersion, section: 'purpose', value: charter.version!.content.sections.purpose }),
    ).rejects.toSatisfy((e) => message(e) === 'noLongerValid');
    const { versionId } = await api('hana').plans.newVersion.mutate({ documentId: charter.documentId! });
    expect(await api('hana').plans.newVersion.mutate({ documentId: charter.documentId! })).toEqual({ versionId });
    const next = await plan('layla', 'charter');
    expect(next.version).toMatchObject({ id: versionId, number: 2, status: 'draft' });
    expect(next.version!.content).toEqual(charter.version!.content);
    expect(next.versions.map((v) => [v.number, v.status])).toEqual([
      [2, 'draft'],
      [1, 'approved'],
    ]);
    const list = await api('layla').plans.list.query({ projectId: P });
    expect(list.visible && list.plans.find((p) => p.kind === 'charter')!.status).toBe('changes');
    expect((await plan('yousef', 'charter')).version!.id).toBe(approvedId);
    await expect(plan('yousef', 'charter', versionId)).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
  });

  it('a second opinion on an earlier state of the draft must be asked again, or set aside knowingly', async () => {
    const v = (await plan('layla', 'charter')).version!;
    await api('layla').plans.challenge.mutate({ versionId: v.id });
    await built.worker.drain();
    let charter = await plan('layla', 'charter');
    // The answers given to the same checks in the previous review of this version are kept.
    for (const p of charter.points.filter((x) => x.response === 'open')) {
      await api('layla').plans.respond.mutate({ challengeId: p.id, rowVersion: p.rowVersion, response: 'dismissed', reason: 'Settled with the client.' });
    }
    const authority = charter.version!.content.sections.authority!;
    const edited = authority.block === 'text' ? { ...authority, text: `${authority.text} The sponsor signs off spending above the contract value.` } : authority;
    const { rowVersion } = await api('layla').plans.editSection.mutate({ versionId: v.id, rowVersion: charter.version!.rowVersion, section: 'authority', value: edited });
    charter = await plan('layla', 'charter');
    expect(charter.review).toMatchObject({ stale: true, open: 0 });
    expect(charter.version!.content.sections.authority).toMatchObject({ origin: 'manager', why: null });
    await expect(api('layla').plans.approve.mutate({ versionId: v.id, rowVersion })).rejects.toSatisfy((e) => message(e) === 'reviewStale');
    await api('layla').plans.approve.mutate({ versionId: v.id, rowVersion, withoutReview: true });
    const versions = (await plan('layla', 'charter')).versions;
    expect(versions.map((x) => [x.number, x.status])).toEqual([
      [2, 'approved'],
      [1, 'superseded'],
    ]);
  });

  it('a review Deputy could not finish keeps Almodeer’s checks, and says why', async () => {
    const scope = (await plan('layla', 'scope')).version!;
    provider.failures.push(new AiError('refused', 'challenge_plan'));
    await api('layla').plans.challenge.mutate({ versionId: scope.id });
    await built.worker.drain();
    const after = await plan('layla', 'scope');
    expect(after.review).toMatchObject({ status: 'failed', errorCode: 'refused' });
    expect(after.points.every((p) => p.origin === 'check')).toBe(true);
    expect(after.points.length).toBeGreaterThan(0);
  });

  it('without Deputy, the second opinion is Almodeer’s checks alone', async () => {
    deputyOff();
    const risks = (await plan('layla', 'risks')).version!;
    // Written on purpose while its register has nothing confirmed: its first page says so.
    expect((await api('layla').shelf.covers.query({ projectId: P })).covers[risks.id]!.lines.at(-1)).toEqual({ as: 'heading', text: 'Nothing in it yet' });
    await api('layla').plans.challenge.mutate({ versionId: risks.id });
    const after = await plan('layla', 'risks');
    expect(after.review).toMatchObject({ status: 'succeeded', errorCode: 'not_configured' });
    deputyOn();
  });

  it('a check that names something missing is accepted only once the plan has it, with the contract’s criterion offered to start from', async () => {
    deputyOff();
    await owner.query(
      `insert into contract_item (id, org_id, project_id, kind, fields, origin, review_status, reviewed_at)
       values (app.uuidv7(), $1, $2, 'acceptance_criterion', $3, 'manual', 'confirmed', now())`,
      [DEMO.org, P, JSON.stringify({ deliverable: 'Release for user acceptance testing', criterion: 'The client signs the acceptance form.', measurable: true })],
    );
    let scope = await plan('layla', 'scope');
    await api('layla').plans.challenge.mutate({ versionId: scope.version!.id });
    scope = await plan('layla', 'scope');
    expect(scope.acceptance).toEqual([
      { id: expect.any(String), deliverable: 'Release for user acceptance testing', text: 'The client signs the acceptance form.', label: messages('en').plans.labels.manual },
    ]);
    // Only the managers are offered the contract's words for a draft.
    expect((await plan('yousef', 'scope')).acceptance).toEqual([]);

    const gap = scope.points.find((p) => p.code === 'deliverable_without_acceptance')!;
    await expect(api('layla').plans.respond.mutate({ challengeId: gap.id, rowVersion: gap.rowVersion, response: 'accepted' })).rejects.toSatisfy((e) => message(e) === 'stillMissing');
    await expect(api('layla').plans.respondAll.mutate({ challengeIds: [gap.id], response: 'accepted' })).rejects.toSatisfy((e) => message(e) === 'stillMissing');

    const deliverables = scope.version!.content.sections.deliverables!;
    if (deliverables.block !== 'table') throw new Error('table');
    const fill = (text: string) => ({ ...deliverables, rows: deliverables.rows.map((r) => (r.id === gap.entryId ? { ...r, cells: { ...r.cells, acceptance: text } } : r)) });
    const edited = await api('layla').plans.editSection.mutate({ versionId: scope.version!.id, rowVersion: scope.version!.rowVersion, section: 'deliverables', value: fill(scope.acceptance[0]!.text) });
    await api('layla').plans.respond.mutate({ challengeId: gap.id, rowVersion: gap.rowVersion, response: 'accepted' });
    expect((await plan('layla', 'scope')).points.find((p) => p.id === gap.id)).toMatchObject({ response: 'accepted', respondedBy: 'Layla Haddad' });

    // Emptied again and checked again, the gap is open again: the earlier "accepted" no longer holds.
    await api('layla').plans.editSection.mutate({ versionId: scope.version!.id, rowVersion: edited.rowVersion, section: 'deliverables', value: fill('') });
    await api('layla').plans.challenge.mutate({ versionId: scope.version!.id });
    expect((await plan('layla', 'scope')).points.find((p) => p.code === 'deliverable_without_acceptance')).toMatchObject({ response: 'open' });
    deputyOn();
  });

  it('one answer settles a group of identical points, leaving those answered one by one as they were', async () => {
    const scope = await plan('layla', 'scope');
    const empties = scope.points.filter((p) => p.code === 'empty_section' && p.response === 'open');
    expect(empties.length).toBeGreaterThan(2);
    const [first, ...rest] = empties;
    await api('hana').plans.respond.mutate({ challengeId: first!.id, rowVersion: first!.rowVersion, response: 'adjusted', reason: 'We will write it with the client at the kickoff.' });
    const ids = empties.map((p) => p.id);
    await expect(api('layla').plans.respondAll.mutate({ challengeIds: ids, response: 'dismissed' })).rejects.toSatisfy((e) => message(e) === 'reasonRequired');
    await expect(api('yousef').plans.respondAll.mutate({ challengeIds: ids, response: 'dismissed', reason: 'x' })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    const risksPoint = (await plan('layla', 'risks')).points[0]!;
    await expect(api('layla').plans.respondAll.mutate({ challengeIds: [first!.id, risksPoint.id], response: 'dismissed', reason: 'x' })).rejects.toSatisfy((e) => message(e) === 'invalid');

    expect(await api('layla').plans.respondAll.mutate({ challengeIds: ids, response: 'dismissed', reason: 'Deputy drafts these once it is set up.' })).toEqual({ answered: rest.length });
    const after = (await plan('layla', 'scope')).points.filter((p) => ids.includes(p.id));
    expect(after.find((p) => p.id === first!.id)).toMatchObject({ response: 'adjusted', respondedBy: 'Hana Aziz' });
    expect(after.filter((p) => p.id !== first!.id).every((p) => p.response === 'dismissed' && p.reason === 'Deputy drafts these once it is set up.' && p.respondedBy === 'Layla Haddad')).toBe(true);
  });
});

describe('exports', () => {
  const download = (url: string) => built.app.fetch(new Request(`http://localhost:8787${url}`));

  it('takes each paragraph’s direction from its own text', () => {
    expect(textDirection('Clause 4.3', 'rtl')).toBe('ltr');
    expect(textDirection('البند 4.3', 'ltr')).toBe('rtl');
    expect(textDirection('2027-06-15', 'rtl')).toBe('rtl');
  });

  it('signs links for one person, one version, one format, for five minutes', () => {
    const grant = { versionId: DEMO.project, format: 'pdf' as const, language: 'ar' as const, userId: DEMO.users.layla.id, orgId: DEMO.org };
    const url = new URL(`http://x${signExportLink(baseEnv.FILE_SIGNING_SECRET, grant, 1000)}`);
    const query = Object.fromEntries(url.searchParams);
    expect(verifyExportLink(baseEnv.FILE_SIGNING_SECRET, grant.versionId, query, 1000)).toEqual(grant);
    expect(verifyExportLink(baseEnv.FILE_SIGNING_SECRET, grant.versionId, { ...query, f: 'docx' }, 1000)).toBeNull();
    expect(verifyExportLink(baseEnv.FILE_SIGNING_SECRET, grant.versionId, query, 1000 + 5 * 60 * 1000 + 1)).toBeNull();
  });

  it('writes a Word document that opens, with Arabic headings right to left and English facts left to right', async () => {
    const v = (await plan('yousef', 'charter')).version!;
    const { url } = await api('yousef').plans.export.mutate({ versionId: v.id, format: 'docx', language: 'ar' });
    const res = await download(url);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('wordprocessingml');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    const bytes = new Uint8Array(await res.arrayBuffer());
    const xml = strFromU8(unzipSync(bytes)['word/document.xml']!);
    const paragraphs = xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? [];
    const holding = (text: string) => paragraphs.find((p) => p.includes(text));
    // The Arabic title reads right to left; the English deliverable in the same document reads left to right.
    expect(holding(messages('ar').planKinds.charter)).toContain('<w:bidi/>');
    expect(holding('Release for user acceptance testing')).toBeDefined();
    expect(holding('Release for user acceptance testing')).not.toMatch(/<w:bidi\/>|<w:rtl\/>/);
    const parsed = await parseDocument(bytes);
    expect(parsed.ok && parsed.text).toContain('Release for user acceptance testing');
  });

  it('prints a PDF with the font embedded, in English and in Arabic', async () => {
    const v = (await plan('layla', 'charter')).version!;
    for (const language of ['en', 'ar'] as const) {
      const { url } = await api('layla').plans.export.mutate({ versionId: v.id, format: 'pdf', language });
      const res = await download(url);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('application/pdf');
      const bytes = new Uint8Array(await res.arrayBuffer());
      expect(Buffer.from(bytes).toString('latin1')).toContain('IBMPlexSansArabic');
      const parsed = await parseDocument(bytes);
      if (!parsed.ok) throw new Error(parsed.refused);
      expect(parsed.text).toContain(messages(language).planKinds.charter);
      expect(parsed.text).toContain('Release for user acceptance testing');
    }
  }, 60_000);

  it('starts a new browser for the next PDF when the one it kept has gone', async () => {
    const v = (await plan('layla', 'charter')).version!;
    const print = async () => download((await api('layla').plans.export.mutate({ versionId: v.id, format: 'pdf', language: 'en' })).url);
    expect((await print()).status).toBe(200);
    // The kept browser stops, as it would if the system ended it.
    await (await built.pdf['browser'])!.close();
    const res = await print();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
  }, 60_000);

  it('prints a matrix with many people across the page, and other plans upright', async () => {
    const pageOf = async (kind: 'responsibilities' | 'charter', format: 'docx' | 'pdf') => {
      const v = (await plan('layla', kind)).version!;
      const { url } = await api('layla').plans.export.mutate({ versionId: v.id, format, language: 'ar' });
      const bytes = new Uint8Array(await (await download(url)).arrayBuffer());
      if (format === 'docx') return strFromU8(unzipSync(bytes)['word/document.xml']!).includes('w:orient="landscape"') ? 'across' : 'upright';
      const box = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/.exec(Buffer.from(bytes).toString('latin1'))!;
      return Number(box[1]) > Number(box[2]) ? 'across' : 'upright';
    };
    // The matrix is drawn from its register: a letter for each of the project's people makes it wide.
    const people = (await owner.query<{ id: string }>('select id from person where project_id = $1 order by name', [P])).rows;
    for (const person of people) {
      await api('layla').matrix.setLetter.mutate({ projectId: P, subject: { kind: 'activity', activity: 'Progress report every two weeks' }, personId: person.id, letter: 'I' });
    }
    const matrix = (await plan('layla', 'responsibilities')).version!.content.sections.matrix!;
    expect(matrix.block === 'matrix' && matrix.columns.length).toBeGreaterThan(8);
    expect(await pageOf('responsibilities', 'docx')).toBe('across');
    expect(await pageOf('responsibilities', 'pdf')).toBe('across');
    expect(await pageOf('charter', 'docx')).toBe('upright');
    expect(await pageOf('charter', 'pdf')).toBe('upright');
  }, 60_000);

  it('a link is checked again when used, and only versions the person may read are exported', async () => {
    const list = await api('layla').plans.list.query({ projectId: P });
    const draft = list.visible ? list.plans.find((p) => p.kind === 'scope')!.current! : null;
    await expect(api('yousef').plans.export.mutate({ versionId: draft!.id, format: 'pdf', language: 'en' })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    const forged = signExportLink(baseEnv.FILE_SIGNING_SECRET, { versionId: draft!.id, format: 'docx', language: 'en', userId: DEMO.users.salma.id, orgId: DEMO.org });
    expect((await download(forged)).status).toBe(404);
    const { url } = await api('layla').plans.export.mutate({ versionId: draft!.id, format: 'docx', language: 'en' });
    expect((await download(url.replace(/s=[^&]+/, 's=AAAA'))).status).toBe(403);
  });
});

describe('kickoff drafts', () => {
  it('Deputy drafts both from the approved charter; Almodeer sends neither', async () => {
    await api('layla').kickoff.draft.mutate({ projectId: P, kind: 'kickoff_outline' });
    await api('hana').kickoff.draft.mutate({ projectId: P, kind: 'client_email' });
    await expect(api('hana').kickoff.draft.mutate({ projectId: P, kind: 'client_email' })).rejects.toSatisfy((e) => message(e) === 'drafting');
    await built.worker.drain();
    const state = await api('layla').kickoff.state.query({ projectId: P });
    if (!state.visible) throw new Error('hidden');
    const [outline, email] = state.drafts;
    expect(outline!.draft!.outline!.slides.map((s) => s.title)).toEqual(['Why we are here', 'What we need from you']);
    expect(outline!.draft!.outline!.unverified).toEqual(['19']);
    expect(email!.draft!.email).toMatchObject({ subject: 'Starting the Qamar patient portal', unverified: [] });
    expect(email!.draft!.sentOn).toBeNull();
    expect(await api('yousef').kickoff.state.query({ projectId: P })).toEqual({ visible: false });
  });

  it('writes one in the client’s language when that is asked for, in the place of the one that was there', async () => {
    await api('layla').kickoff.draft.mutate({ projectId: P, kind: 'kickoff_outline', language: 'ar' });
    await built.worker.drain();
    const state = await api('layla').kickoff.state.query({ projectId: P });
    if (!state.visible) throw new Error('hidden');
    expect(state.drafts.map((d) => d.draft!.outline?.language ?? d.draft!.email!.language)).toEqual(['ar', 'en']);
  });

  it('the manager edits a draft; the project manager marks the email sent, and then it no longer changes', async () => {
    let state = await api('layla').kickoff.state.query({ projectId: P });
    if (!state.visible) throw new Error('hidden');
    let email = state.drafts[1]!.draft!;
    const { rowVersion } = await api('hana').kickoff.edit.mutate({
      projectId: P,
      kind: 'client_email',
      rowVersion: email.rowVersion,
      content: { ...email.email!, body: `${email.email!.body}\n\nWith thanks.` },
    });
    await expect(api('hana').kickoff.markSent.mutate({ projectId: P, rowVersion })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await api('layla').kickoff.markSent.mutate({ projectId: P, rowVersion });
    state = await api('layla').kickoff.state.query({ projectId: P });
    if (!state.visible) throw new Error('hidden');
    email = state.drafts[1]!.draft!;
    expect(email).toMatchObject({ sentBy: 'Layla Haddad' });
    expect(email.email!.body).toContain('With thanks.');
    await expect(api('layla').kickoff.edit.mutate({ projectId: P, kind: 'client_email', rowVersion: email.rowVersion, content: email.email })).rejects.toSatisfy(
      (e) => message(e) === 'emailSent',
    );
    await expect(api('layla').kickoff.draft.mutate({ projectId: P, kind: 'client_email' })).rejects.toSatisfy((e) => message(e) === 'emailSent');
  });
});

describe('readiness', () => {
  it('reflects what is actually done, for everyone on our side of the project', async () => {
    const r = await api('omar').readiness.get.query({ projectId: P });
    if (!r.visible) throw new Error('hidden');
    expect(r).toMatchObject({ stage: 'initiating', canMark: false, canMove: false });
    // The stage is a manager's word, so the tasks that have started are counted beside it.
    const started = await owner.query<{ n: number }>("select count(*)::int as n from plan_task t where t.project_id = $1 and t.status <> 'not_started' and t.duration > 0 and not exists (select 1 from plan_task c where c.parent_id = t.id)", [P]);
    expect(r.begun).toBe(started.rows[0]!.n);
    expect(r.begun).toBeGreaterThan(0);
    const initiating = r.lists.find((l) => l.stage === 'initiating')!.items;
    expect(initiating.map((i) => [i.key, i.status, i.reason])).toEqual([
      ['contractUnderstood', 'ready', 'facts_reviewed'],
      ['objectiveStated', 'ready', 'purpose_stated'],
      ['sponsorNamed', 'ready', 'sponsor_named'],
      ['partiesKnown', 'missing', 'plan_not_approved'],
      ['gapsRaised', 'ready', 'email_sent'],
    ]);
    expect(await api('salma').readiness.get.query({ projectId: P })).toEqual({ visible: false });
  });

  it('the manager marks what Almodeer cannot see, never what it checks itself', async () => {
    await expect(api('hana').readiness.mark.mutate({ projectId: P, key: 'contractUnderstood', status: 'ready', note: 'Done' })).rejects.toSatisfy(
      (e) => message(e) === 'checkedAutomatically',
    );
    await api('hana').readiness.mark.mutate({ projectId: P, key: 'partiesKnown', status: 'not_applicable', note: 'One client contact only.' });
    await api('hana').readiness.mark.mutate({ projectId: P, key: 'commitmentsTracked', status: 'ready', note: 'Kept in the weekly sheet.' });
    await expect(api('yousef').readiness.mark.mutate({ projectId: P, key: 'lessons', status: 'ready', note: 'x' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    const r = await api('layla').readiness.get.query({ projectId: P });
    if (!r.visible) throw new Error('hidden');
    expect(r.lists.find((l) => l.stage === 'initiating')!.items.find((i) => i.key === 'partiesKnown')).toMatchObject({ status: 'not_applicable', note: 'One client contact only.' });
    expect(r.lists.find((l) => l.stage === 'executing')!.items[0]).toMatchObject({ key: 'commitmentsTracked', status: 'ready', reason: 'marked_ready' });
    await api('hana').readiness.clear.mutate({ projectId: P, key: 'commitmentsTracked' });
    const cleared = await api('layla').readiness.get.query({ projectId: P });
    expect(cleared.visible && cleared.lists.find((l) => l.stage === 'executing')!.items[0]!.status).toBe('missing');
  });

  it('the project manager moves the project to the next stage, which Today says can start once nothing is missing', async () => {
    const ready = async (who: Parameters<typeof api>[0]) => (await api(who).matters.list.query({ projectId: P })).later?.filter((row) => row.kind === 'stage');
    expect(await ready('layla')).toEqual([{ key: 'stage', kind: 'stage', count: 1, stage: 'planning' }]);
    // Hana manages the project too, and can't move it.
    expect(await ready('hana')).toEqual([]);
    await api('hana').readiness.clear.mutate({ projectId: P, key: 'partiesKnown' });
    expect(await ready('layla')).toEqual([]);
    await api('hana').readiness.mark.mutate({ projectId: P, key: 'partiesKnown', status: 'not_applicable', note: 'One client contact only.' });
    const r = await api('layla').readiness.get.query({ projectId: P });
    if (!r.visible) throw new Error('hidden');
    await expect(api('hana').readiness.moveStage.mutate({ projectId: P, stage: 'planning', rowVersion: r.rowVersion })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('layla').readiness.moveStage.mutate({ projectId: P, stage: 'planning', rowVersion: r.rowVersion - 1 })).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
    await api('layla').readiness.moveStage.mutate({ projectId: P, stage: 'planning', rowVersion: r.rowVersion });
    const after = await api('layla').readiness.get.query({ projectId: P });
    // Starting up is behind it, with the project's day it was moved on.
    expect(r.stagesLeft).toEqual([]);
    expect(after.visible && after).toMatchObject({ stage: 'planning', monitoring: true, stagesLeft: [{ stage: 'initiating', on: dayIn('Asia/Riyadh', new Date()) }] });
    expect(await ready('layla')).toEqual([]);
  });
});
