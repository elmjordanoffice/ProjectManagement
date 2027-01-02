/**
 * New projects (docs/delivery-and-agile.md section 4; gate 3f-a items 1, 3, 5 and 6): who may create
 * a project, by organisation role and by the organisation's setting; creating one with its people in
 * one transaction; an owner or admin naming another member its project manager and holding no role
 * on it; templates applied; and the contract's milestones added to the Schedule from confirmed facts
 * only, with one undo.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { DEPUTY_OFF, deputyOn, refusal, startHarness, WADI_CONTRACT, WADI_GHAIM, type Harness, type Who } from './new-project-setup';

let h: Harness;

beforeAll(async () => {
  h = await startHarness();
}, 60_000);

afterAll(async () => {
  await h?.close();
});

/** A project as small as the sheet allows, for the refusals. */
const small = (code: string, extra: Record<string, unknown> = {}) => ({
  name: `Project ${code}`,
  code,
  client: null,
  ourParty: null,
  startsOn: null,
  finishesOn: null,
  template: 'blank',
  approach: 'step_by_step',
  managerId: null,
  clientPart: 'our_side',
  people: [],
  language: 'en',
  ...extra,
}) as Parameters<ReturnType<Harness['api']>['newProject']['create']['mutate']>[0];

const projectCodes = async () => (await h.owner.query<{ code: string }>('select code from project where org_id = $1 order by code', [DEMO.org])).rows.map((r) => r.code);

describe('who may create a project', () => {
  it('every member, portfolio lead, admin and owner by default; never a guest', async () => {
    for (const who of ['layla', 'yousef', 'noura', 'maha', 'faris'] as Who[]) expect((await h.api(who).newProject.access.query()).canCreate, who).toBe(true);
    for (const who of ['salma', 'rami', 'reem'] as Who[]) expect((await h.api(who).newProject.access.query()).canCreate, who).toBe(false);
    expect(await refusal(h.api('salma').newProject.create.mutate(small('GST')))).toEqual({ code: 'FORBIDDEN', message: 'notAllowed' });
    expect(await refusal(h.api('salma').newProject.setup.query())).toEqual({ code: 'FORBIDDEN', message: 'notAllowed' });
    expect(await projectCodes()).not.toContain('GST');
  });

  it('with "Only the members listed", a member not listed is refused and a listed one is not; owners and admins always may', async () => {
    const general = await h.api('maha').organisation.general.query();
    await h.api('maha').organisation.updateGeneral.mutate({ name: general.name, projectCreation: 'listed', version: general.version });
    await h.api('maha').organisation.setMayCreate.mutate({ userId: DEMO.users.layla.id, on: true });
    expect((await h.api('yousef').newProject.access.query()).canCreate).toBe(false);
    expect(await refusal(h.api('yousef').newProject.create.mutate(small('YKP')))).toEqual({ code: 'FORBIDDEN', message: 'notAllowed' });
    expect((await h.api('layla').newProject.access.query()).canCreate).toBe(true);
    expect((await h.api('maha').newProject.access.query()).canCreate).toBe(true);
    expect((await h.api('noura').newProject.access.query()).canCreate).toBe(false);
    // Put back as seeded: every member may.
    const now = await h.api('maha').organisation.general.query();
    await h.api('maha').organisation.updateGeneral.mutate({ name: now.name, projectCreation: 'members', version: now.version });
    expect((await h.api('yousef').newProject.access.query()).canCreate).toBe(true);
  });

  it('an admin names another member the project manager and holds no role on the project, and adds none of its people', async () => {
    const created = await h.api('maha').newProject.create.mutate(small('MAH', { managerId: DEMO.users.layla.id }));
    expect(created.joined).toBe(false);
    const roles = await h.owner.query<{ user_id: string; role: string }>('select user_id, role from project_member where project_id = $1', [created.projectId]);
    expect(roles.rows).toEqual([{ user_id: DEMO.users.layla.id, role: 'manager' }]);
    expect((await h.api('layla').projects.get.query({ projectId: created.projectId })).myRole).toBe('manager');
    expect((await h.api('maha').projects.get.query({ projectId: created.projectId })).myRole).toBeNull();
    // Only the project manager adds the people: an admin naming someone else is refused people, and nothing is made.
    const people = [{ name: 'Someone', email: null, roleTitle: null, role: 'team' as const }];
    expect(await refusal(h.api('maha').newProject.create.mutate(small('MAP', { managerId: DEMO.users.layla.id, people })))).toEqual({ code: 'FORBIDDEN', message: 'notAllowed' });
    expect(await projectCodes()).not.toContain('MAP');
    // A member cannot name someone else, and nobody names a guest.
    expect((await refusal(h.api('yousef').newProject.create.mutate(small('YNL', { managerId: DEMO.users.layla.id })))).code).toBe('FORBIDDEN');
    expect(await refusal(h.api('maha').newProject.create.mutate(small('MNG', { managerId: DEMO.users.salma.id })))).toEqual({ code: 'BAD_REQUEST', message: 'managerNotMember' });
  });
});

describe('creating a project', () => {
  let wadi: string;

  it('makes Wadi Ghaim refill app as journey F1 does: code WGR, Layla its project manager, the client party, and Hana, Reem and Bilal as people', async () => {
    h.setAi(DEPUTY_OFF);
    const created = await h.api('layla').newProject.create.mutate({ ...WADI_GHAIM, people: [...WADI_GHAIM.people] });
    wadi = created.projectId;
    expect(created.joined).toBe(true);
    const project = await h.api('layla').projects.get.query({ projectId: wadi });
    expect(project).toMatchObject({ name: 'Wadi Ghaim refill app', code: 'WGR', myRole: 'manager', clientName: 'Wadi Ghaim Pharmacies', startsOn: '2027-01-03', finishesOn: '2027-07-29' });
    // Decided after the contract is read: it reads as Step by step until then, and offers no sprint page.
    expect(project.approachChoice).toEqual({ choice: 'step_by_step', chosen: false });
    const people = await h.api('layla').projects.people.query({ projectId: wadi });
    expect(people.parties.map((p) => [p.kind, p.name, p.people.map((x) => x.name).sort()])).toEqual([
      ['internal', 'Sarab Systems', ['Hana Aziz', 'Layla Haddad']],
      ['client', 'Wadi Ghaim Pharmacies', ['Bilal Saad', 'Reem Khatib']],
    ]);
    expect(created.people.map((p) => [p.email, p.role])).toEqual([
      ['hana@sarab.example', 'co_manager'],
      ['reem@wadi-ghaim.example', 'client_rep'],
      [null, 'client_rep'],
    ]);
    // Each with an email is then invited, as their own request: Reem for the client's party.
    const reem = created.people[1]!;
    await h.api('layla').invitations.create.mutate({ email: reem.email!, orgRole: 'guest', projectId: wadi, projectRole: 'client_rep', partyId: reem.partyId });
    await h.api('layla').invitations.create.mutate({ email: 'hana@sarab.example', orgRole: 'member', projectId: wadi, projectRole: 'co_manager' });
    const invitations = await h.api('layla').invitations.list.query({ projectId: wadi });
    expect(invitations.map((i) => [i.email, i.projectRole]).sort()).toEqual([
      ['hana@sarab.example', 'co_manager'],
      ['reem@wadi-ghaim.example', 'client_rep'],
    ]);
    const audit = await h.owner.query<{ action: string }>("select action from audit_event where project_id = $1 and action in ('project.create', 'person.add') order by at, cmin::text::bigint", [wadi]);
    expect(audit.rows.map((r) => r.action)).toEqual(['project.create', 'person.add', 'person.add', 'person.add']);
  });

  it('refuses a short code already used here, and makes nothing when any part of the creation is refused', async () => {
    expect(await refusal(h.api('yousef').newProject.create.mutate(small('WGR')))).toEqual({ code: 'BAD_REQUEST', message: 'codeTaken' });
    const clientRep = [{ name: 'Someone', email: null, roleTitle: null, role: 'client_rep' as const }];
    expect(await refusal(h.api('yousef').newProject.create.mutate(small('NCL', { people: clientRep })))).toEqual({ code: 'BAD_REQUEST', message: 'clientNeeded' });
    const twice = [
      { name: 'One', email: 'same@sarab.example', roleTitle: null, role: 'team' as const },
      { name: 'Two', email: 'same@sarab.example', roleTitle: null, role: 'team' as const },
    ];
    expect((await refusal(h.api('yousef').newProject.create.mutate(small('TWO', { people: twice })))).code).toBe('CONFLICT');
    expect(await projectCodes()).not.toContain('NCL');
    expect(await projectCodes()).not.toContain('TWO');
  });

  it('starts a project in Sprints with its board and two-week sprints, its definition of done in the creator’s language, and the client taking part', async () => {
    const created = await h.api('yousef').newProject.create.mutate(small('SPR', { template: 'sprints', approach: 'sprints', client: 'Acme', clientPart: 'with_client', language: 'ar' }));
    const setup = await h.owner.query('select cadence, sprint_weeks, estimates, client_part, definition_of_done from agile_setup where project_id = $1', [created.projectId]);
    expect(setup.rows).toEqual([{ cadence: 'sprints', sprint_weeks: 2, estimates: 'points', client_part: 'with_client', definition_of_done: ['يستوفي معايير قبوله.'] }]);
    const columns = await h.owner.query('select preset, category from board_column where project_id = $1 order by position', [created.projectId]);
    expect(columns.rows.map((c) => c.preset)).toEqual(['to_do', 'in_progress', 'in_review', 'done']);
    expect((await h.api('yousef').projects.get.query({ projectId: created.projectId })).approachChoice).toEqual({ choice: 'sprints', chosen: true });
  });
});

describe('templates', () => {
  let templateId: string;

  it('the project manager saves the Qamar patient portal as a template; it holds its outline, durations and links, and no person, date, deadline, progress, note or entry', async () => {
    // Maha Qasim, an admin with no role on it, and Yousef Karim, on its team, may not; Layla Haddad, its project manager, may.
    for (const who of ['maha', 'faris', 'yousef'] as const) {
      expect((await refusal(h.api(who).projects.saveAsTemplate.mutate({ projectId: DEMO.project, name: 'Mine', line: null }))).code, who).toBe('FORBIDDEN');
    }
    templateId = (await h.api('layla').projects.saveAsTemplate.mutate({ projectId: DEMO.project, name: 'Contract delivery, phases', line: 'For a contract delivered phase by phase.' })).id;
    // Maha finds it under Organisation → Templates.
    expect((await h.api('maha').organisation.projectTemplates.query()).templates).toEqual([
      expect.objectContaining({ id: templateId, name: 'Contract delivery, phases', madeBy: 'Layla Haddad', madeFrom: 'Qamar patient portal', active: true }),
    ]);
    const row = (await h.owner.query('select outline, links, setup, approach from project_template where id = $1', [templateId])).rows[0];
    // Its page says what it holds: its phases in order, and its tasks, milestones and links counted.
    const { holds } = (await h.api('maha').organisation.projectTemplates.query()).templates[0]!;
    const rows = row.outline as { name: string; level: number; duration: number }[];
    const leaves = rows.filter((r, i) => (rows[i + 1]?.level ?? 0) <= r.level);
    expect(holds.tops.map((x) => x.name)).toEqual(rows.filter((r) => r.level === 0).map((r) => r.name));
    expect([holds.tasks, holds.milestones, holds.links]).toEqual([leaves.filter((r) => r.duration > 0).length, leaves.filter((r) => r.duration === 0).length, row.links.length]);
    expect(row.approach).toBe('predictive');
    expect(row.setup).toBeNull();
    expect(row.outline.length).toBeGreaterThan(10);
    expect(row.links.length).toBeGreaterThan(5);
    const json = JSON.stringify(row);
    for (const value of ['Layla', 'Dana', '@', '2027-', 'Annex B', 'percent', 'note']) expect(json, value).not.toContain(value);
    const keys = new Set((row.outline as Record<string, unknown>[]).flatMap((r) => Object.keys(r)));
    expect([...keys].every((k) => ['name', 'level', 'kind', 'duration', 'sprints'].includes(k))).toBe(true);
    // Those who may create a project list it by name, line and how the work will run only.
    const offered = (await h.api('hana').newProject.setup.query()).templates;
    expect(offered).toEqual([{ id: templateId, name: 'Contract delivery, phases', line: 'For a contract delivered phase by phase.', approach: 'step_by_step' }]);
  });

  it('a project made from it opens with the outline and links, no deadlines, people or progress, each row saying where it came from', async () => {
    const created = await h.api('hana').newProject.create.mutate(small('TPL', { template: templateId, startsOn: '2027-02-07' }));
    const tasks = await h.owner.query<{ name: string; deadline: string | null; percent_complete: number }>(
      'select name, deadline, percent_complete from plan_task where project_id = $1 order by position',
      [created.projectId],
    );
    const source = (await h.owner.query<{ n: number }>('select count(*)::int as n from plan_task where project_id = $1', [DEMO.project])).rows[0]!.n;
    expect(tasks.rows.length).toBe((await h.owner.query('select jsonb_array_length(outline) as n from project_template where id = $1', [templateId])).rows[0].n);
    expect(tasks.rows.length).toBeLessThanOrEqual(source);
    expect(tasks.rows.every((t) => t.deadline === null && t.percent_complete === 0)).toBe(true);
    const assigned = await h.owner.query('select count(*)::int as n from task_assignment where project_id = $1', [created.projectId]);
    expect(assigned.rows[0].n).toBe(0);
    expect((await h.owner.query('select count(*)::int as n from task_link where project_id = $1', [created.projectId])).rows[0].n).toBeGreaterThan(5);
    const plan = await h.api('hana').plan.get.query({ projectId: created.projectId });
    expect(plan.projectStart).toBe('2027-02-07');
    // A retired template is offered no more.
    await h.api('maha').organisation.retireTemplate.mutate({ id: templateId });
    expect((await h.api('hana').newProject.setup.query()).templates).toEqual([]);
  });
});

describe('a project whose contract nobody has read', () => {
  it('says so where Deputy will read it, and what to do instead where there is no Deputy', async () => {
    h.setAi(DEPUTY_OFF);
    const { projectId } = await h.api('layla').newProject.create.mutate(small('RBH'));
    const contract = async () => {
      const r = await h.api('layla').readiness.get.query({ projectId });
      return r.visible ? r.lists[0]!.items.flatMap((i) => (['contractUnderstood', 'gapsRaised'].includes(i.key) ? [i.reason] : [])) : null;
    };
    expect(await contract()).toEqual(['contract_by_hand', 'contract_by_hand']);
    h.setAi(deputyOn());
    expect(await contract()).toEqual(['reading_not_done', 'reading_not_done']);
  });
});

describe('the contract’s milestones', () => {
  it('offers only confirmed milestones with a date, adds them owed to the client with their clauses, and takes them back out with one undo', async () => {
    h.setAi(deputyOn());
    const created = await h.api('layla').newProject.create.mutate({ ...WADI_GHAIM, code: 'WGM', name: 'Wadi Ghaim milestones', people: [] });
    const p = created.projectId;
    expect((await h.upload('layla', p, WADI_CONTRACT, 'wadi-ghaim-contract.docx', { read: true })).status).toBe(201);
    // Parsed, then read once every document is parsed, as the sheet asks.
    await h.built.worker.drain();
    const state = await h.api('layla').reading.state.query({ projectId: p });
    expect(state.run?.status).toBe('succeeded');
    // Nothing is offered from a fact not confirmed.
    expect((await h.api('layla').newProject.contractMilestones.query({ projectId: p })).offered).toEqual([]);
    const items = (await h.api('layla').reading.items.query({ projectId: p })).filter((i) => i.kind === 'milestone');
    expect(items).toHaveLength(3);
    for (const item of items) await h.api('layla').reading.review.mutate({ action: 'confirm', itemId: item.id, version: item.version });
    const offer = await h.api('layla').newProject.contractMilestones.query({ projectId: p });
    expect(offer.client?.name).toBe('Wadi Ghaim Pharmacies');
    expect(offer.offered.map((m) => [m.name, m.date, m.clause, m.added])).toEqual([
      ['First release accepted', '2027-04-29', '3.2', false],
      ['Full release accepted', '2027-07-01', '3.3', false],
      ['Rollout complete', '2027-07-29', '3.4', false],
    ]);
    // The Qamar patient portal, made before step 3f, keeps its Schedule as it is: nothing is offered there.
    expect((await h.api('layla').newProject.contractMilestones.query({ projectId: DEMO.project })).offered).toEqual([]);
    // Not for anyone who does not manage this one.
    expect((await refusal(h.api('yousef').newProject.contractMilestones.query({ projectId: p }))).code).toBe('FORBIDDEN');
    const added = await h.api('layla').newProject.addContractMilestones.mutate({ projectId: p, factIds: offer.offered.map((m) => m.factId) });
    const rows = await h.owner.query('select name, duration, deadline::text, deadline_source, owed_to_party_id from plan_task where project_id = $1 order by position', [p]);
    expect(rows.rows).toEqual([
      { name: 'First release accepted', duration: 0, deadline: '2027-04-29', deadline_source: 'Clause 3.2', owed_to_party_id: created.clientPartyId },
      { name: 'Full release accepted', duration: 0, deadline: '2027-07-01', deadline_source: 'Clause 3.3', owed_to_party_id: created.clientPartyId },
      { name: 'Rollout complete', duration: 0, deadline: '2027-07-29', deadline_source: 'Clause 3.4', owed_to_party_id: created.clientPartyId },
    ]);
    expect((await h.api('layla').newProject.contractMilestones.query({ projectId: p })).offered.every((m) => m.added)).toBe(true);
    // Rollout complete's deadline is the contract date, so it is the key date.
    const plan = await h.api('layla').plan.get.query({ projectId: p });
    expect(plan.keyDate).toMatchObject({ name: 'Rollout complete' });
    // Nothing leads to them yet, so each stands on the date the contract gives it.
    expect(plan.tasks.map((t) => [t.name, t.start, t.finish])).toEqual(rows.rows.map((r) => [r.name, r.deadline, r.deadline]));
    // One that is called something else there is still the date of its clause.
    await h.owner.query(`update plan_task set name = 'Opening day' where project_id = $1 and name = 'Rollout complete'`, [p]);
    expect((await h.api('layla').newProject.contractMilestones.query({ projectId: p })).offered.every((m) => m.added)).toBe(true);
    await h.owner.query(`update plan_task set name = 'Rollout complete' where project_id = $1 and name = 'Opening day'`, [p]);
    // Adding them again while they are there is refused: the screen was out of date.
    expect((await refusal(h.api('layla').newProject.addContractMilestones.mutate({ projectId: p, factIds: [offer.offered[0]!.factId] }))).code).toBe('CONFLICT');
    await h.api('layla').transfer.undoImport.mutate({ projectId: p, tasks: added.tasks });
    expect((await h.owner.query('select count(*)::int as n from plan_task where project_id = $1', [p])).rows[0].n).toBe(0);
    // Pressed twice, as a double submit does: while the first adds them, the second waits, then finds them added and is refused as out of date.
    const first = new pg.Client({ connectionString: roleUrl('app', TEST_DB) });
    await first.connect();
    try {
      await first.query('begin');
      await first.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
      await first.query('select 1 from project where id = $1 for no key update', [p]);
      for (const [i, m] of offer.offered.entries()) {
        await first.query('insert into plan_task (id, org_id, project_id, position, name, duration, deadline, created_by) values (app.uuidv7(), $1, $2, $3, $4, 0, $5, $6)', [
          DEMO.org, p, i * 1024, m.name, m.date, DEMO.users.layla.id,
        ]);
      }
      const second = h.api('layla').newProject.addContractMilestones.mutate({ projectId: p, factIds: offer.offered.map((m) => m.factId) });
      const waited = await Promise.race([second.then(() => 'done', () => 'done'), new Promise((r) => setTimeout(() => r('waiting'), 300))]);
      await first.query('commit');
      expect(waited).toBe('waiting');
      expect((await refusal(second)).code).toBe('CONFLICT');
    } finally {
      await first.end();
    }
    expect((await h.owner.query('select count(*)::int as n from plan_task where project_id = $1', [p])).rows[0].n).toBe(3);
    // A delivery with a day of its own is offered as they are, until it is there as work; one that falls on a milestone's day is that milestone.
    for (const [title, dueDate] of [['Training material', '2027-05-20'], ['The full release', '2027-07-01']] as const) {
      await h.api('layla').reading.add.mutate({ projectId: p, kind: 'deliverable', fields: { title, description: null, dueDate, dueRule: null } });
    }
    const waiting = async () => (await h.api('layla').newProject.contractMilestones.query({ projectId: p })).offered.filter((m) => !m.added).map((m) => [m.name, m.date]);
    expect(await waiting()).toEqual([['Training material', '2027-05-20']]);
    await h.owner.query(`insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values (app.uuidv7(), $1, $2, 9000, 'Training material', 5, $3)`, [DEMO.org, p, DEMO.users.layla.id]);
    expect(await waiting()).toEqual([]);
  });
});
