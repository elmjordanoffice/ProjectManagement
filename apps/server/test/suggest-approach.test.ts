/**
 * The suggested approach (docs/delivery-and-agile.md sections 4.4 and 18; gate 3f-a item 2): once
 * the contract is read, with Deputy on, a `suggest_approach` job runs as the project manager, and its
 * answer is checked by code: each quote is found word for word, and a sentence whose quote is not in
 * the contract is dropped. With Deputy off, code lists the passages that bear on how the work runs
 * and suggests nothing. The project manager chooses, and the suggestion records whether the choice
 * matched it. Deputy answers from the hand-written end-to-end fixtures.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { doneLineText } from '@almodeer/i18n';
import { wadiGhaimApproachDropped } from '../../e2e/fixtures/wadi-ghaim-reading';
import { toldAtWork } from './helpers';
import { DEPUTY_OFF, deputyOn, refusal, startHarness, WADI_CONTRACT, WADI_GHAIM, type Harness } from './new-project-setup';

let h: Harness;

beforeAll(async () => {
  h = await startHarness();
}, 60_000);

afterAll(async () => {
  await h?.close();
});

/** Creates a copy of Wadi Ghaim refill app with its contract, as journey F1 does, and runs the queue. */
async function wadiGhaim(code: string): Promise<string> {
  const created = await h.api('layla').newProject.create.mutate({ ...WADI_GHAIM, code, name: `Wadi Ghaim ${code}`, people: [...WADI_GHAIM.people] });
  expect((await h.upload('layla', created.projectId, WADI_CONTRACT, 'wadi-ghaim-contract.docx', { read: true })).status).toBe(201);
  await h.built.worker.drain();
  return created.projectId;
}

const suggestionJobs = async (projectId: string) =>
  (await h.owner.query<{ status: string; requested_by: string }>("select status, requested_by from job where kind = 'suggest_approach' and subject_id = $1", [projectId])).rows;

describe('with Deputy on', () => {
  let p: string;

  it('suggests Mixed in two sentences, each with its clauses and quotes found word for word, as the project manager', async () => {
    h.setAi(deputyOn());
    p = await wadiGhaim('WGA');
    expect(await suggestionJobs(p)).toEqual([{ status: 'done', requested_by: DEMO.users.layla.id }]);
    const view = await h.api('layla').approach.get.query({ projectId: p });
    expect(view).toMatchObject({ choice: 'step_by_step', chosen: false, asks: true, deputy: true, passages: [] });
    const latest = view.suggestion?.latest;
    expect(latest?.state).toBe('suggested');
    if (latest?.state !== 'suggested') return;
    expect(latest).toMatchObject({ choice: 'mixed', kept: 2, dropped: 0, handWritten: true });
    expect(latest.sentences.map((s) => s.text)).toEqual([
      'The contract asks for each release to be built in two-week iterations with the customer’s product owner (Clause 3.1).',
      'It also fixes acceptance dates for each release and a rollout to every branch by 29 July 2027 (Clauses 3.2 and 3.4).',
    ]);
    // Each sentence also in Arabic, so a manager who reads Arabic reads it in Arabic (section 4.4).
    expect(latest.sentences.map((s) => s.texts?.ar)).toEqual([
      'يطلب العقد بناء كل إصدار في دورات مدتها أسبوعان بالتعاون مع مالك المنتج لدى العميل (البند 3.1).',
      'ويحدد أيضًا مواعيد لقبول كل إصدار، ولإتمام التشغيل في جميع الفروع بحلول 29 يوليو 2027 (البندان 3.2 و3.4).',
    ]);
    expect(latest.sentences.map((s) => s.quotes.map((q) => [q.clauseRef, q.quote]))).toEqual([
      [['3.1', "build each release in two-week iterations, working with the Customer's product owner"]],
      [
        ['3.2', 'The first release shall be accepted by 29 April 2027'],
        ['3.4', 'complete the rollout to every branch by 29 July 2027'],
      ],
    ]);
    // Each quote sits in its passage at the offsets kept, so the chip opens the passage with the quote marked.
    for (const q of latest.sentences.flatMap((s) => s.quotes)) expect(q.passageText.slice(q.start, q.end)).toBe(q.quote);
    // What Deputy did logs the task, its counts and the answer as ids and offsets, never the contract's words.
    const action = (await h.owner.query("select status, kept, dropped, proposal from assistant_action where project_id = $1 and task = 'suggest_approach'", [p])).rows[0];
    expect(action).toMatchObject({ status: 'succeeded', kept: 2, dropped: 0 });
    expect(JSON.stringify(action.proposal)).not.toContain('Customer');
    // The co-manager reads it once on the project, and cannot choose; anyone not on the project finds nothing.
    const invite = await h.api('layla').invitations.create.mutate({ email: 'hana@sarab.example', orgRole: 'member', projectId: p, projectRole: 'co_manager' });
    await h.api('hana').invitations.accept.mutate({ id: invite.id });
    const hana = await h.api('hana').approach.get.query({ projectId: p });
    expect(hana.suggestion?.latest?.state).toBe('suggested');
    expect(hana.can.choose).toBe(false);
    expect((await refusal(h.api('yousef').approach.get.query({ projectId: p }))).code).toBe('NOT_FOUND');
  });

  it('the project manager chooses Mixed, which matches the suggestion: recorded as approved, and the work comes to run in sprints', async () => {
    const view = await h.api('layla').approach.get.query({ projectId: p });
    for (const who of ['maha', 'hana'] as const) {
      expect(await refusal(h.api(who).approach.choose.mutate({ projectId: p, choice: 'mixed', version: view.projectVersion, language: 'en' }))).toMatchObject({ code: 'FORBIDDEN' });
    }
    await h.api('layla').approach.choose.mutate({ projectId: p, choice: 'mixed', version: view.projectVersion, language: 'en' });
    const after = await h.api('layla').approach.get.query({ projectId: p });
    expect(after).toMatchObject({ choice: 'mixed', chosen: true, asks: false, chosenBy: 'Layla Haddad', suggestion: null });
    // The Mixed template's definition of done, two-week sprints and points.
    expect(after.setup).toMatchObject({ cadence: 'sprints', sprintWeeks: 2, estimates: 'points', clientPart: 'our_side', definitionOfDone: ['Meets its acceptance criteria.'] });
    const events = await h.owner.query<{ event: string; actor_user_id: string }>(
      "select e.event, e.actor_user_id from assistant_action_event e join assistant_action a on a.id = e.action_id where a.project_id = $1 and a.task = 'suggest_approach'",
      [p],
    );
    expect(events.rows).toEqual([{ event: 'approved', actor_user_id: DEMO.users.layla.id }]);
    expect((await h.api('layla').projects.get.query({ projectId: p })).approachChoice).toEqual({ choice: 'mixed', chosen: true });
  });

  it('a choice that differs from the suggestion is recorded as rejected', async () => {
    const q = await wadiGhaim('WGB');
    const view = await h.api('layla').approach.get.query({ projectId: q });
    await h.api('layla').approach.choose.mutate({ projectId: q, choice: 'step_by_step', version: view.projectVersion, language: 'en' });
    const events = await h.owner.query<{ event: string }>(
      "select e.event from assistant_action_event e join assistant_action a on a.id = e.action_id where a.project_id = $1 and a.task = 'suggest_approach'",
      [q],
    );
    expect(events.rows).toEqual([{ event: 'rejected' }]);
    expect((await h.api('layla').approach.get.query({ projectId: q })).setup).toBeNull();
  });

  it('a way chosen for a project that began without one brings the first line of what done means, in the language of the person choosing', async () => {
    const { projectId } = await h.api('layla').newProject.create.mutate({ ...WADI_GHAIM, template: 'blank', code: 'WGN', name: 'Wadi Ghaim WGN', people: [] });
    const { projectVersion } = await h.api('layla').approach.get.query({ projectId });
    await h.api('layla').approach.choose.mutate({ projectId, choice: 'mixed', version: projectVersion, language: 'ar' });
    expect((await h.api('layla').approach.get.query({ projectId })).setup).toMatchObject({ cadence: 'sprints', definitionOfDone: [doneLineText('ar', 'meets_criteria')] });
  });

  it('drops a sentence whose quote is not in the contract: "Kept 1, dropped 1"', async () => {
    h.setAi(deputyOn({ suggest_approach: (r) => wadiGhaimApproachDropped(r.documents) }));
    const q = await wadiGhaim('WGD');
    const latest = (await h.api('layla').approach.get.query({ projectId: q })).suggestion?.latest;
    expect(latest).toMatchObject({ state: 'suggested', choice: 'mixed', kept: 1, dropped: 1 });
    if (latest?.state !== 'suggested') return;
    expect(latest.sentences.map((s) => s.quotes.map((x) => x.clauseRef))).toEqual([['3.1']]);
    const action = (await h.owner.query("select kept, dropped from assistant_action where project_id = $1 and task = 'suggest_approach'", [q])).rows[0];
    expect(action).toEqual({ kept: 1, dropped: 1 });
  });

  it('says to either manager that the suggestion is on its way, though it runs as the project manager; the team is told nothing', async () => {
    h.setAi(deputyOn());
    const { projectId } = await h.api('layla').newProject.create.mutate({ ...WADI_GHAIM, code: 'WGP', name: 'Wadi Ghaim WGP', people: [] });
    for (const [who, projectRole] of [['hana', 'co_manager'], ['yousef', 'team']] as const) {
      const invite = await h.api('layla').invitations.create.mutate({ email: DEMO.users[who].email, orgRole: 'member', projectId, projectRole });
      await h.api(who).invitations.accept.mutate({ id: invite.id });
    }
    expect((await h.upload('layla', projectId, WADI_CONTRACT, 'wadi-ghaim-contract.docx', { read: true })).status).toBe(201);
    // The contract is read, and the suggestion waits its turn.
    while (!(await suggestionJobs(projectId)).length) expect(await h.built.worker.runOnce()).toBe(true);
    const pending = async (who: 'layla' | 'hana') => (await h.api(who).approach.get.query({ projectId })).suggestion?.pending;
    const told = (who: 'layla' | 'hana' | 'yousef') => toldAtWork(h.owner, DEMO.users[who].id, 'suggest_approach', projectId);
    expect([await pending('layla'), await pending('hana')]).toEqual([true, true]);
    expect((await h.api('yousef').approach.get.query({ projectId })).suggestion).toBeNull();
    expect([await told('layla'), await told('hana'), await told('yousef')]).toEqual([true, true, false]);
    await h.built.worker.drain();
    expect([await pending('layla'), await pending('hana'), await told('hana')]).toEqual([false, false, false]);
  });

  it('runs again only when a new contract or annex is read, and not on a project made before the approach had any effect', async () => {
    h.setAi(deputyOn());
    // Reading the same documents again asks for no second suggestion.
    const q = await wadiGhaim('WGR');
    await h.api('layla').reading.start.mutate({ projectId: q });
    await h.built.worker.drain();
    expect(await suggestionJobs(q)).toHaveLength(1);
    // The Qamar patient portal, seeded before step 3f, reads as Step by step and is asked nothing.
    const qamar = await h.api('layla').approach.get.query({ projectId: DEMO.project });
    expect(qamar).toMatchObject({ choice: 'step_by_step', chosen: false, asks: false, suggestion: null, passages: [] });
  });
});

describe('with Deputy off', () => {
  it('suggests nothing: the card lists the passages of clauses 3.1, 3.2, 3.3, 5.1 and 7.1, found by their words, and nothing is chosen', async () => {
    h.setAi(DEPUTY_OFF);
    // The approach is left to choose, as a project made with Deputy on and switched off since would be.
    const created = await h.api('layla').newProject.create.mutate({ ...WADI_GHAIM, code: 'WGO', name: 'Wadi Ghaim off', people: [] });
    expect((await h.upload('layla', created.projectId, WADI_CONTRACT, 'wadi-ghaim-contract.docx', { read: true })).status).toBe(201);
    await h.built.worker.drain();
    expect(await suggestionJobs(created.projectId)).toEqual([]);
    const view = await h.api('layla').approach.get.query({ projectId: created.projectId });
    expect(view).toMatchObject({ choice: 'step_by_step', chosen: false, asks: true, deputy: false, suggestion: { pending: false, latest: null } });
    expect(view.passages.map((x) => [x.clauseRef, x.words])).toEqual([
      ['3.1', ['release', 'iterations', 'product owner']],
      ['3.2', ['release']],
      ['3.3', ['release']],
      ['5.1', ['product owner']],
      ['7.1', ['release']],
    ]);
    expect((await h.api('layla').projects.get.query({ projectId: created.projectId })).approachChoice).toEqual({ choice: 'step_by_step', chosen: false });
  });
});

describe('how the work runs', () => {
  /** A project in Mixed whose people have joined: Hana co-manager, Yousef and Lina on the team, Reem for the client. */
  async function joined(code: string) {
    h.setAi(DEPUTY_OFF);
    const people = [
      { name: 'Hana Aziz', email: 'hana@sarab.example', roleTitle: null, role: 'co_manager' as const },
      { name: 'Yousef Karim', email: 'yousef@sarab.example', roleTitle: null, role: 'team' as const },
      { name: 'Lina Farouk', email: 'lina@sarab.example', roleTitle: null, role: 'team' as const },
      { name: 'Reem Khatib', email: 'reem@wadi-ghaim.example', roleTitle: null, role: 'client_rep' as const },
    ];
    const created = await h.api('layla').newProject.create.mutate({ ...WADI_GHAIM, code, name: `Wadi Ghaim ${code}`, approach: 'mixed', clientPart: 'with_client', people });
    for (const p of created.people) {
      const who = p.email!.split('@')[0] as 'hana' | 'yousef' | 'lina' | 'reem';
      const invite = await h.api('layla').invitations.create.mutate({
        email: p.email!,
        orgRole: p.role === 'client_rep' ? 'guest' : 'member',
        projectId: created.projectId,
        projectRole: p.role,
        partyId: p.role === 'client_rep' ? p.partyId : undefined,
      });
      await h.api(who).invitations.accept.mutate({ id: invite.id });
    }
    return { projectId: created.projectId, person: (email: string) => created.people.find((p) => p.email === email)!.personId };
  }

  it('the project manager names the client’s representative product owner while the client takes part, and a team member team lead; nobody else changes them', async () => {
    const { projectId, person } = await joined('HWR');
    const view = await h.api('layla').approach.get.query({ projectId });
    expect(view.candidates?.productOwner.map((c) => [c.name, c.client])).toEqual([
      ['Hana Aziz', false],
      ['Layla Haddad', false],
      ['Lina Farouk', false],
      ['Reem Khatib', true],
      ['Yousef Karim', false],
    ]);
    expect(view.candidates?.teamLead.map((c) => c.name)).toEqual(['Hana Aziz', 'Layla Haddad', 'Lina Farouk', 'Yousef Karim']);
    const setup = view.setup!;
    const input = { projectId, version: setup.version, sprintWeeks: 3 as const, estimates: 'items' as const, clientPart: 'with_client' as const, productOwnerId: person('reem@wadi-ghaim.example'), teamLeadId: person('yousef@sarab.example') };
    expect((await refusal(h.api('hana').approach.setup.mutate(input))).code).toBe('FORBIDDEN');
    await h.api('layla').approach.setup.mutate(input);
    const after = (await h.api('yousef').approach.get.query({ projectId })).setup;
    expect(after).toMatchObject({ sprintWeeks: 3, estimates: 'items', clientPart: 'with_client', productOwner: { name: 'Reem Khatib' }, teamLead: { name: 'Yousef Karim' } });
    // The client cannot stop taking part while their representative is the product owner.
    expect(await refusal(h.api('layla').approach.setup.mutate({ ...input, version: after!.version, clientPart: 'our_side' }))).toEqual({ code: 'BAD_REQUEST', message: 'productOwner' });
    // Navigation follows: Yousef leads the team, Reem is the product owner.
    expect((await h.api('yousef').projects.get.query({ projectId })).agile).toMatchObject({ teamLead: true, productOwner: false });
    expect((await h.api('reem').projects.get.query({ projectId })).agile).toMatchObject({ teamLead: false, productOwner: true, sharedWithParty: false });
  });

  it('the managers and the team lead write the definition of done; a team member who does not lead the team is refused', async () => {
    const { projectId, person } = await joined('HWD');
    const setup = (await h.api('layla').approach.get.query({ projectId })).setup!;
    await h.api('layla').approach.setup.mutate({ projectId, version: setup.version, sprintWeeks: 2, estimates: 'points', clientPart: 'with_client', productOwnerId: null, teamLeadId: person('yousef@sarab.example') });
    let version = (await h.api('yousef').approach.get.query({ projectId })).setup!.version;
    expect((await h.api('yousef').approach.get.query({ projectId })).can).toMatchObject({ definitionOfDone: true, setup: false, choose: false });
    version = (await h.api('yousef').approach.definitionOfDone.mutate({ projectId, version, lines: ['Meets its acceptance criteria.', 'Reviewed by someone who did not build it.'] })).version;
    expect((await refusal(h.api('lina').approach.definitionOfDone.mutate({ projectId, version, lines: [] }))).code).toBe('FORBIDDEN');
    version = (await h.api('hana').approach.definitionOfDone.mutate({ projectId, version, lines: ['Meets its acceptance criteria.', 'Reviewed by someone who did not build it.', 'Deployed to the test site.'] })).version;
    expect((await h.api('lina').approach.get.query({ projectId })).setup?.definitionOfDone).toEqual(['Meets its acceptance criteria.', 'Reviewed by someone who did not build it.', 'Deployed to the test site.']);
    // The client's representative reads none of it through this route.
    expect((await refusal(h.api('reem').approach.get.query({ projectId }))).code).toBe('FORBIDDEN');
  });

  it('once work runs in sprints, another approach needs a conversion', async () => {
    const { projectId } = await joined('HWC');
    // A phase that runs in sprints, as the Schedule's task sheet will mark one.
    const phase = await h.api('layla').plan.addTask.mutate({ projectId, name: 'Build', duration: 10 });
    await h.owner.query('update plan_task set in_sprints = true, planned_sprints = 4 where id = $1', [phase.id]);
    const view = await h.api('layla').approach.get.query({ projectId });
    expect(view.can.change).toBe(false);
    expect(await refusal(h.api('layla').approach.choose.mutate({ projectId, choice: 'step_by_step', version: view.projectVersion, language: 'en' }))).toEqual({ code: 'BAD_REQUEST', message: 'conversionNeeded' });
    expect((await h.api('layla').projects.get.query({ projectId })).agile.phaseInSprints).toBe(true);
  });
});
