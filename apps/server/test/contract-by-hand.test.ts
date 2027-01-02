/**
 * What the contract asks, added by hand (migration 0199; apps/server/src/reading/byHand.ts): a project with no file and no Deputy goes
 * from its first deliverable to its acceptance and its payment request; who may add, change and take back, and who may not; and what
 * Deputy reads later of what somebody had typed, which never stands twice.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { itemKey } from '@almodeer/ai';
import { DEMO } from '@almodeer/db';
import type { ContractItemKind } from '@almodeer/domain';
import { DEPUTY_OFF, deputyOn, refusal, startHarness, type Harness, type Who } from './new-project-setup';
import { docText } from './living-setup';

/** A contract whose words give a fee. */
const WITH_FEE = readFileSync(new URL('../../e2e/fixtures/contracts/qamar-lab-contract.docx', import.meta.url));

let h: Harness;
/** Made with nothing in it: no file, no plan. */
let empty: string;
const P = DEMO.project;

const create = async (code: string, name: string) =>
  (
    await h.api('layla').newProject.create.mutate({
      name, code, client: 'Wadi Ghaim Pharmacies', ourParty: null, startsOn: '2026-12-01', finishesOn: '2027-06-30', template: 'blank', approach: 'step_by_step', managerId: null, clientPart: 'with_client',
      people: [{ name: 'Hana Aziz', email: 'hana@sarab.example', roleTitle: null, role: 'co_manager' }], language: 'en',
    })
  ).projectId;

const items = async (projectId = empty) => h.api('layla').reading.items.query({ projectId });
const item = async (id: string, projectId = empty) => (await items(projectId)).find((i) => i.id === id)!;
const checks = async (projectId = empty) => (await h.api('layla').quality.checks.query({ projectId })).checks;
const deliverable = (title: string, more: Record<string, unknown> = {}) => ({ title, description: null, dueDate: null, dueRule: null, ...more });
/** What stands in About the contract. */
const setup = async (projectId = empty) => (await h.api('layla').contract.setup.query({ projectId })).setup!;

beforeAll(async () => {
  h = await startHarness();
  h.setAi(DEPUTY_OFF);
  empty = await create('RWD', 'Al Rawda archive');
  const invite = await h.api('layla').invitations.create.mutate({ email: 'hana@sarab.example', orgRole: 'member', projectId: empty, projectRole: 'co_manager' });
  await h.api('hana').invitations.accept.mutate({ id: invite.id });
}, 60_000);

afterAll(async () => {
  await h?.close();
});

describe('a project with no file and no Deputy', () => {
  let guide: string;

  it('takes a deliverable with its day and how it is accepted, in one step, confirmed and said to be added by hand', async () => {
    const added = await h.api('layla').reading.add.mutate({
      projectId: empty, kind: 'deliverable', fields: deliverable(' Search guide ', { dueDate: '2026-12-20' }), acceptedWhen: 'The archive’s staff find a record with it in two minutes',
    });
    expect(added).toMatchObject({ facts: [{ version: 1 }, { version: 1 }], check: { version: 1 } });
    guide = added.facts[0]!.id;
    const [found, test] = [await item(guide), await item(added.facts[1]!.id)];
    expect(found).toMatchObject({ kind: 'deliverable', origin: 'manual', reviewStatus: 'confirmed', citations: [], added: { by: 'Layla Haddad', on: '2026-12-31' }, sameAs: null, fields: { title: 'Search guide', dueDate: '2026-12-20' } });
    expect(test).toMatchObject({ kind: 'acceptance_criterion', reviewStatus: 'confirmed', fields: { deliverable: 'Search guide' } });
    expect(await checks()).toEqual([expect.objectContaining({ subject: 'Search guide', check: 'The archive’s staff find a record with it in two minutes', criterion: 'The archive’s staff find a record with it in two minutes', status: 'not_checked', origin: 'manager' })]);
    const page = await h.api('layla').registerPages.deliverables.query({ projectId: empty });
    expect(page.deliverables).toEqual([expect.objectContaining({ factId: guide, label: 'Search guide' })]);
    expect(page.unattached).toEqual([]);
  });

  it('takes every other kind, and refuses what a fact can’t be', async () => {
    const add = (kind: ContractItemKind, fields: unknown) => h.api('hana').reading.add.mutate({ projectId: empty, kind, fields });
    const given: [ContractItemKind, Record<string, unknown>][] = [
      ['scope', { statement: 'Scan the paper archive', boundary: 'included' }],
      ['acceptance_criterion', { deliverable: null, criterion: 'Every deliverable is in Arabic and in English', measurable: true }],
      ['milestone', { title: 'Reading room opens', date: '2027-03-01', dateRule: null }],
      ['payment_term', { trigger: 'Acceptance of the search guide', amount: null, currency: null, percentage: 25, daysToPay: null }],
      ['penalty', { kind: 'delay', trigger: 'The reading room opens late', ratePercent: 1, ratePer: 'week', rateBase: 'the fee', capPercent: 10, capAmount: null, currency: null }],
      ['obligation', { owedBy: 'client', kind: 'provide', description: 'Give the team a key to the reading room', dueRule: null, recurrence: null, noticeDays: null }],
      ['party', { name: 'Rawda Trust', side: 'client' }],
      ['agreement', { subject: 'Reading room and archive', startDate: '2026-12-01', startRule: null, finishDate: '2027-06-30', finishRule: null }],
    ];
    for (const [kind, fields] of given) {
      const it = await add(kind, fields).catch(async (e) => ({ facts: [], said: await refusal(Promise.reject(e)), kind }));
      expect(it).toEqual({ facts: [{ id: expect.any(String), version: 1 }], check: null });
    }
    expect((await items()).filter((i) => i.added?.by === 'Hana Aziz').map((i) => i.kind).sort()).toEqual(given.map(([kind]) => kind).sort());
    for (const [kind, fields] of [
      ['deliverable', deliverable('  ')],
      ['deliverable', deliverable('Guide', { dueDate: '2026-02-30' })],
      ['payment_term', { trigger: 'On signing', amount: null, currency: null, percentage: 140, daysToPay: null }],
      ['obligation', { owedBy: 'nobody', kind: 'provide', description: 'x', dueRule: null, recurrence: null, noticeDays: null }],
    ] as [ContractItemKind, unknown][])
      expect(await refusal(add(kind, fields)), JSON.stringify(fields)).toEqual({ code: 'BAD_REQUEST', message: 'invalidFields' });
    // Too much for one field, and too much for the whole.
    expect(await refusal(add('deliverable', deliverable('x'.repeat(601))))).toEqual({ code: 'BAD_REQUEST', message: 'invalidFields' });
    expect(await refusal(add('deliverable', deliverable('x'.repeat(600), { description: 'y'.repeat(600) })))).toEqual({ code: 'BAD_REQUEST', message: 'factTooLong' });
  });

  it('doesn’t take the same thing twice, whoever adds it and however its letters are written', async () => {
    expect(await refusal(h.api('hana').reading.add.mutate({ projectId: empty, kind: 'deliverable', fields: deliverable('search  Guide', { dueDate: '2027-01-20' }) }))).toEqual({ code: 'CONFLICT', message: 'factThere' });
    // Two at once: one is kept.
    const both = await Promise.allSettled((['layla', 'hana'] as Who[]).map((who) => h.api(who).reading.add.mutate({ projectId: empty, kind: 'deliverable', fields: deliverable('Catalogue') })));
    expect(both.map((b) => b.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect((await items()).filter((i) => i.kind === 'deliverable' && i.fields && (i.fields as { title: string }).title === 'Catalogue')).toHaveLength(1);
  });

  it('changes what was typed, keeps who added it, and finds it again after it was taken back', async () => {
    const it = await item(guide);
    const { version } = await h.api('hana').reading.review.mutate({ action: 'correct', itemId: guide, version: it.version, fields: deliverable('Search guide', { dueDate: '2027-01-10' }) });
    expect(await item(guide)).toMatchObject({ reviewStatus: 'corrected', added: { by: 'Layla Haddad' }, fields: { dueDate: '2027-01-10' }, extractedFields: { dueDate: '2026-12-20' } });
    const left = await h.api('layla').reading.review.mutate({ action: 'reject', itemId: guide, version, reason: 'not_relevant' });
    expect((await h.api('layla').registerPages.deliverables.query({ projectId: empty })).deliverables.map((d) => d.factId)).not.toContain(guide);
    const back = await h.api('layla').reading.review.mutate({ action: 'reopen', itemId: guide, version: left.version });
    expect(await item(guide)).toMatchObject({ reviewStatus: 'corrected', fields: { dueDate: '2027-01-10' }, version: back.version });
    // Its first words again: it is what it was, and its check is still its own.
    await h.api('layla').reading.review.mutate({ action: 'correct', itemId: guide, version: back.version, fields: deliverable('Search guide', { dueDate: '2026-12-20' }) });
    expect(await item(guide)).toMatchObject({ reviewStatus: 'confirmed', extractedFields: null });
    expect((await checks()).map((c) => c.subjectKey)).toEqual([`deliverable:${itemKey({ kind: 'deliverable', fields: deliverable('Search guide', { dueDate: '2026-12-20' }) } as never)}`]);
  });

  it('takes an addition back in one step, with the test and the check that came with it, and only as it stands', async () => {
    const added = await h.api('layla').reading.add.mutate({ projectId: empty, kind: 'deliverable', fields: deliverable('Shelving plan'), acceptedWhen: 'Every shelf has its number' });
    const late = { ...added, facts: added.facts.map((f) => ({ ...f, version: 7 })) };
    expect(await refusal(h.api('layla').reading.takeBack.mutate({ projectId: empty, ...late, reason: 'Taken back' }))).toEqual({ code: 'CONFLICT', message: 'changedElsewhere' });
    expect((await checks()).map((c) => c.subject)).toContain('Shelving plan');
    await h.api('layla').reading.takeBack.mutate({ projectId: empty, ...added, reason: 'Taken back' });
    expect((await checks()).map((c) => c.subject)).not.toContain('Shelving plan');
    expect(await Promise.all(added.facts.map(async ({ id }) => (await item(id)).reviewStatus))).toEqual(['rejected', 'rejected']);
    // The name is free again.
    await h.api('layla').reading.add.mutate({ projectId: empty, kind: 'deliverable', fields: deliverable('Shelving plan') });
  });

  it('lets the project manager say in Starting up that the contract is understood', async () => {
    const said = async () => {
      const r = await h.api('layla').readiness.get.query({ projectId: empty });
      if (!r.visible) throw new Error('not visible');
      return r.lists.find((l) => l.stage === 'initiating')!.items.filter((i) => i.key === 'contractUnderstood' || i.key === 'gapsRaised').map((i) => [i.status, i.reason, i.auto]);
    };
    expect(await said()).toEqual([['missing', 'facts_by_hand', false], ['missing', 'needs_your_mark', false]]);
    for (const key of ['contractUnderstood', 'gapsRaised']) await h.api('layla').readiness.mark.mutate({ projectId: empty, key, status: 'ready', note: 'Read with the client on Monday' });
    expect(await said()).toEqual([['ready', 'marked_ready', false], ['ready', 'marked_ready', false]]);
    // What Almodeer checks is still its own to say, and so are these two where nothing was added.
    const other = await create('NIL', 'Nothing yet');
    for (const [projectId, key] of [[empty, 'sponsorNamed'], [other, 'contractUnderstood']] as const)
      expect(await refusal(h.api('layla').readiness.mark.mutate({ projectId, key, status: 'ready', note: 'It is' })), key).toEqual({ code: 'BAD_REQUEST', message: 'checkedAutomatically' });
  });

  it('is linked, checked, delivered and accepted, and its share of a typed fee is asked for', async () => {
    const api = h.api('layla');
    const owed = (await api.projects.people.query({ projectId: empty })).parties.find((p) => p.kind === 'client')!;
    // Nothing is in the plan yet, so its milestone is made for it: named after it, on its day, owed to the client, and tied to it.
    const first = await api.registers.milestoneFor.mutate({ projectId: empty, factId: guide });
    const made = (await api.plan.get.query({ projectId: empty })).tasks.find((t) => t.id === first.task.id)!;
    expect(made).toMatchObject({ name: 'Search guide', milestone: true, owedToPartyId: owed.id, version: first.task.version, deadlines: [{ date: '2026-12-20' }] });
    expect((await api.registerPages.links.query({ projectId: empty })).links.map((l) => l.id)).toEqual([first.linkId]);
    // It has one now, and a second press, or a second person, makes no other.
    expect(await refusal(h.api('hana').registers.milestoneFor.mutate({ projectId: empty, factId: guide }))).toEqual({ code: 'CONFLICT', message: 'changedElsewhere' });
    // Taken back, neither is there, and it can be made again.
    await api.plan.deleteTasks.mutate({ projectId: empty, tasks: [{ taskId: first.task.id, version: first.task.version }] });
    expect((await api.registerPages.links.query({ projectId: empty })).links).toEqual([]);
    const { task: milestone } = await api.registers.milestoneFor.mutate({ projectId: empty, factId: guide });
    const check = (await checks())[0]!;
    await api.quality.record.mutate({ id: check.id, version: check.version, status: 'passed', checkedOn: '2026-12-30', evidence: { acceptanceId: null, documentId: null, note: 'Three of the staff tried it' } });

    // The fee, whether VAT is in it and the days to pay, with no clause behind them: the project manager's own word.
    const found = await api.contract.propose.query({ projectId: empty });
    expect([found.fees, found.vat]).toEqual([[], []]);
    const basics = { projectId: empty, clientPartyId: owed.id, fee: { amount: '80000', currency: 'SAR' }, vat: { basis: 'excluded' as const }, payFactId: null, payDays: 30, payUnit: 'working_days' as const };
    for (const who of ['hana', 'yousef', 'maha'] as Who[]) expect((await refusal(h.api(who).contract.confirm.mutate(basics))).code, who).toMatch(/FORBIDDEN/);
    for (const wrong of [{ fee: { amount: '0', currency: 'SAR' } }, { payUnit: undefined }, { fee: { amount: '80000', currency: 'SAR', quote: 'The fee is SAR 80,000' } }])
      expect(await refusal(api.contract.confirm.mutate({ ...basics, ...wrong })), JSON.stringify(wrong)).toEqual({ code: 'BAD_REQUEST', message: 'invalid' });
    await api.contract.confirm.mutate(basics);
    expect(await setup()).toMatchObject({ fee: { minor: '8000000', currency: 'SAR', quote: null }, vat: { basis: 'excluded', quote: null }, payment: { daysToPay: 30, unit: 'working_days', clause: null, state: 'current' }, confirmed: { by: 'Layla Haddad', on: '2026-12-31' } });

    const share = (await items()).find((i) => i.kind === 'payment_term' && (i.fields as { percentage: number | null }).percentage === 25)!;
    const delivered = await api.acceptance.deliver.mutate({ taskId: milestone.id, deliveredOn: '2026-12-30', reviewRuleId: null, payFactId: share.id });
    await api.acceptance.record.mutate({ id: delivered.id, version: delivered.version, answer: { kind: 'accepted', on: '2026-12-31', evidence: 'email', note: null } });
    const [request] = await api.outgoing.list.query({ projectId: empty, view: 'outgoing' });
    expect(request).toMatchObject({ kind: 'payment_request', status: 'draft', amount: { minor: '2000000', digits: 2, currency: 'SAR' } });
    const doc = await api.outgoing.get.query({ projectId: empty, id: request!.id });
    if (doc.view !== 'manager') throw new Error('expected the manager’s view');
    const text = docText(doc.doc);
    expect(text).toEqual(expect.arrayContaining(['Total fee: SAR 80,000', 'Instalment: 25%', 'Amount requested: SAR 20,000', 'Due 30 working days after Wadi Ghaim Pharmacies receives the valid invoice']));
    // It quotes nothing, because nothing stands behind these but the project manager's word.
    expect(text.filter((line) => line.startsWith('Clause'))).toEqual([]);
    expect(doc.sources.map((s) => s.state)).toEqual(['current', 'current']);
    const approved = await api.outgoing.approve.mutate({ id: request!.id, version: doc.version });
    expect(approved).toMatchObject({ version: expect.any(Number) });
    const page = await api.registerPages.deliverables.query({ projectId: empty });
    expect(page.deliverables.find((d) => d.factId === guide)).toMatchObject({ taskId: milestone.id, deliveredOn: '2026-12-30', acceptedOn: '2026-12-31' });
  });

  it('says the days given last, in the one term that was typed for them', async () => {
    const terms = async () => (await items()).filter((i) => i.kind === 'payment_term' && (i.fields as { daysToPay: number | null }).daysToPay !== null).map((i) => (i.fields as { daysToPay: number }).daysToPay);
    expect(await terms()).toEqual([30]);
    const now = await setup();
    await h.api('layla').contract.confirm.mutate({ projectId: empty, version: now.version, clientPartyId: now.clientPartyId, fee: { amount: '80000', currency: 'SAR' }, vat: { basis: 'not_stated' }, payFactId: null, payDays: 45, payUnit: 'calendar_days' });
    expect(await terms()).toEqual([45]);
    expect(await setup()).toMatchObject({ vat: { basis: 'not_stated' }, payment: { daysToPay: 45, unit: 'calendar_days', state: 'current' } });
    // Its name is in the language of whoever typed it first. Whoever types the next days in the other one changes the same term.
    await h.api('layla').me.updatePreferences.mutate({ locale: 'ar' });
    try {
      const then = await setup();
      await h.api('layla').contract.confirm.mutate({ projectId: empty, version: then.version, clientPartyId: then.clientPartyId, fee: { amount: '80000', currency: 'SAR' }, vat: { basis: 'not_stated' }, payFactId: null, payDays: 60, payUnit: 'calendar_days' });
    } finally {
      await h.api('layla').me.updatePreferences.mutate({ locale: 'en' });
    }
    expect(await terms()).toEqual([60]);
    expect(await setup()).toMatchObject({ payment: { daysToPay: 60, state: 'current' } });
  });
});

describe('who adds to the contract', () => {
  it('is its managers alone', async () => {
    const there = await h.api('hana').reading.add.mutate({ projectId: P, kind: 'deliverable', fields: deliverable('Help pages'), acceptedWhen: 'Each page opens' });
    for (const who of ['yousef', 'omar', 'salma', 'rami', 'maha', 'noura', 'faris', 'reem', 'lina'] as Who[]) {
      const api = h.api(who);
      expect(await refusal(api.reading.add.mutate({ projectId: P, kind: 'deliverable', fields: deliverable('Theirs') })), who).toEqual({ code: 'FORBIDDEN', message: 'notAllowed' });
      expect((await refusal(api.reading.takeBack.mutate({ projectId: P, ...there, reason: 'x' }))).code, who).toBe('FORBIDDEN');
      expect((await refusal(api.reading.review.mutate({ action: 'correct', itemId: there.facts[0]!.id, version: 1, fields: deliverable('Theirs'), clauses: [] }))).code, who).toMatch(/FORBIDDEN|NOT_FOUND/);
      expect((await refusal(api.registers.milestoneFor.mutate({ projectId: P, factId: there.facts[0]!.id }))).code, who).toBe('FORBIDDEN');
      await expect(api.reading.items.query({ projectId: P }), who).rejects.toThrow();
    }
    await h.api('hana').reading.takeBack.mutate({ projectId: P, ...there, reason: 'Taken back' });
  });

  it('stays in the project: another’s facts, checks and clauses are not found', async () => {
    const [mine, theirs] = [await h.api('layla').reading.add.mutate({ projectId: P, kind: 'deliverable', fields: deliverable('Help pages') }), await items()];
    // Layla manages both; what belongs to one is still not taken back through the other.
    expect((await refusal(h.api('layla').reading.takeBack.mutate({ projectId: P, facts: [{ id: theirs[0]!.id, version: theirs[0]!.version }], check: null, reason: 'x' }))).code).toBe('NOT_FOUND');
    const passage = (await h.owner.query<{ id: string; text: string }>('select p.id, p.text from passage p join source_document d on d.id = p.document_id where d.project_id = $1 order by p.ordinal limit 1', [P])).rows[0]!;
    const clause = { passageId: passage.id, quote: passage.text };
    expect((await refusal(h.api('layla').reading.add.mutate({ projectId: empty, kind: 'deliverable', fields: deliverable('Borrowed'), clause }))).code).toBe('NOT_FOUND');
    expect((await items()).some((i) => (i.fields as { title?: string }).title === 'Borrowed')).toBe(false);
    await h.api('layla').reading.takeBack.mutate({ projectId: P, ...mine, reason: 'Taken back' });
  });
});

describe('what the contract’s own words prove', () => {
  const passage = async (clause: string) =>
    (await h.owner.query<{ id: string; text: string }>('select p.id, p.text from passage p join source_document d on d.id = p.document_id where d.project_id = $1 and p.clause_ref = $2', [P, clause])).rows[0]!;

  it('names a clause, another one, or none, word for word', async () => {
    const [a, b] = [await passage('4.3'), await passage('8.1')];
    const quote = 'is due on 15 June 2027';
    const { facts } = await h.api('layla').reading.add.mutate({ projectId: P, kind: 'deliverable', fields: deliverable('Test release'), clause: { passageId: a.id, quote } });
    const fact = facts[0]!;
    expect((await item(fact.id, P)).citations).toEqual([expect.objectContaining({ clauseRef: '4.3', quote })]);
    expect((await refusal(h.api('layla').reading.add.mutate({ projectId: P, kind: 'deliverable', fields: deliverable('Not so'), clause: { passageId: a.id, quote: 'is due on 16 June 2027' } }))).code).toBe('BAD_REQUEST');
    const change = async (clauses?: { passageId: string; quote: string }[]) =>
      h.api('hana').reading.review.mutate({ action: 'correct', itemId: fact.id, version: (await item(fact.id, P)).version, fields: deliverable('Test release'), ...(clauses ? { clauses } : {}) });
    await change([{ passageId: b.id, quote: b.text }]);
    expect((await item(fact.id, P)).citations.map((c) => c.clauseRef)).toEqual(['8.1']);
    // Nothing said of the clause: it stays.
    await change();
    expect((await item(fact.id, P)).citations.map((c) => c.clauseRef)).toEqual(['8.1']);
    // Both, as an Undo gives them back where Deputy found it in two places.
    await change([{ passageId: b.id, quote: b.text }, { passageId: a.id, quote }]);
    expect((await item(fact.id, P)).citations.map((c) => c.clauseRef).sort()).toEqual(['4.3', '8.1']);
    await change([]);
    expect((await item(fact.id, P)).citations).toEqual([]);
    await h.api('layla').reading.takeBack.mutate({ projectId: P, facts: [{ id: fact.id, version: (await item(fact.id, P)).version }], check: null, reason: 'Taken back' });
  });

  it('gives the fee with its sentence from a contract nobody has read', async () => {
    await h.owner.query("delete from contract_item where project_id = $1 and review_status = 'rejected'", [P]);
    const found = await h.api('layla').contract.propose.query({ projectId: P });
    expect(found.fees).toEqual([expect.objectContaining({ clause: '8.1', amount: '4800000', currency: 'SAR' })]);
  });
});

describe('what Deputy reads later of what was typed', () => {
  const read = async () => {
    await h.api('layla').reading.start.mutate({ projectId: P });
    await h.built.worker.drain();
  };
  const titled = async (title: string) => (await items(P)).filter((i) => (i.fields as { title?: string }).title === title);
  const ids: Record<string, string> = {};

  it('is there once: what adds nothing is put away, and lends its clause; what says more waits and says so', async () => {
    h.setAi(deputyOn());
    const add = async (title: string, more: Record<string, unknown> = {}) =>
      (ids[title] = (await h.api('hana').reading.add.mutate({ projectId: P, kind: 'deliverable', fields: deliverable(title, more) })).facts[0]!.id);
    await add('Training materials', { description: 'Slides and a workbook' });
    await add('Release for user acceptance testing');
    await add('Site survey');
    await read();
    const [same, twin] = [(await titled('Training materials')).find((i) => i.origin !== 'manual')!, await item(ids['Training materials']!, P)];
    expect(same).toMatchObject({ reviewStatus: 'rejected', rejectionReason: 'duplicate', sameAs: twin.id });
    // The clause it was read from stands behind what was typed, whose words stay the person's own.
    expect(twin).toMatchObject({ reviewStatus: 'confirmed', added: { by: 'Hana Aziz' }, fields: { description: 'Slides and a workbook' }, citations: [expect.objectContaining({ quote: 'the training materials' })] });
    const more = (await titled('Release for user acceptance testing')).find((i) => i.origin !== 'manual')!;
    expect(more).toMatchObject({ reviewStatus: 'proposed', sameAs: ids['Release for user acceptance testing'], fields: { dueDate: '2027-06-15' } });
    // Deputy didn't find this one, and it stays; and of the ones nobody had typed, each waits as before.
    expect(await item(ids['Site survey']!, P)).toMatchObject({ reviewStatus: 'confirmed' });
    expect(await titled('Operations handbook')).toEqual([expect.objectContaining({ reviewStatus: 'proposed', sameAs: null, added: null })]);
  });

  it('puts what was read into what was typed once a person says that it is so, and takes it out again', async () => {
    const [typed, waiting] = [ids['Release for user acceptance testing']!, (await titled('Release for user acceptance testing')).find((i) => i.origin !== 'manual')!];
    const page = async () => (await h.api('layla').registerPages.deliverables.query({ projectId: P })).deliverables.filter((d) => /user acceptance/.test(d.label)).map((d) => d.factId);
    const { version } = await h.api('layla').reading.review.mutate({ action: 'confirm', itemId: waiting.id, version: waiting.version });
    expect(await item(typed, P)).toMatchObject({ reviewStatus: 'corrected', fields: { dueDate: '2027-06-15' }, added: { by: 'Hana Aziz' }, citations: [expect.objectContaining({ quote: 'is due on 15 June 2027' })] });
    expect(await item(waiting.id, P)).toMatchObject({ reviewStatus: 'rejected', sameAs: typed });
    expect(await page()).toEqual([typed]);
    await h.api('layla').reading.review.mutate({ action: 'reopen', itemId: waiting.id, version });
    expect(await item(typed, P)).toMatchObject({ reviewStatus: 'confirmed', fields: { dueDate: null }, citations: [] });
    expect(await item(waiting.id, P)).toMatchObject({ reviewStatus: 'proposed', sameAs: typed });
  });

  it('carries that through the next reading, and never adds beside it', async () => {
    const waiting = (await titled('Release for user acceptance testing')).find((i) => i.origin !== 'manual')!;
    await h.api('layla').reading.review.mutate({ action: 'confirm', itemId: waiting.id, version: waiting.version });
    await read();
    const rows = await titled('Release for user acceptance testing');
    expect(rows.filter((r) => ['confirmed', 'corrected'].includes(r.reviewStatus)).map((r) => r.id)).toEqual([ids['Release for user acceptance testing']]);
    expect(rows.filter((r) => r.reviewStatus === 'proposed')).toEqual([]);
    // What was read and confirmed isn't typed a second time either.
    const handbook = (await titled('Operations handbook'))[0]!;
    await h.api('layla').reading.review.mutate({ action: 'confirm', itemId: handbook.id, version: handbook.version });
    expect(await refusal(h.api('layla').reading.add.mutate({ projectId: P, kind: 'deliverable', fields: deliverable('Operations handbook') }))).toEqual({ code: 'CONFLICT', message: 'factThere' });
    // One that Deputy found and nobody has looked at yet is typed all the same: the waiting one then says what it is.
    const { id } = (await h.api('layla').reading.add.mutate({ projectId: P, kind: 'deliverable', fields: deliverable('Production release') })).facts[0]!;
    expect((await titled('Production release')).find((i) => i.origin !== 'manual')).toMatchObject({ reviewStatus: 'proposed', sameAs: id });
  });
});

it('reads a contract in a project whose facts were typed first', async () => {
  // The words are typed before the file is there; the file is then read for its fee, without Deputy.
  h.setAi(DEPUTY_OFF);
  const later = await create('LTR', 'Lab results app');
  await h.api('layla').reading.add.mutate({ projectId: later, kind: 'deliverable', fields: deliverable('Lab results app') });
  expect((await h.upload('layla', later, WITH_FEE, 'contract.docx')).status).toBe(201);
  await h.built.worker.drain();
  const { fees } = await h.api('layla').contract.propose.query({ projectId: later });
  expect(fees).toEqual([expect.objectContaining({ amount: '1200000.00', currency: 'SAR', quote: expect.stringContaining('SAR 1,200,000.00') })]);
  expect((await items(later)).map((i) => (i.fields as { title: string }).title)).toEqual(['Lab results app']);
});

it('takes the days to pay from the sentence that gives them, before anybody confirms a payment term', async () => {
  const api = h.api('layla');
  await h.owner.query("delete from contract_item where project_id = $1 and kind = 'payment_term'", [P]);
  const found = await api.contract.propose.query({ projectId: P });
  expect(found.paymentPeriods).toEqual([]);
  const says = 'The Client shall pay each valid invoice within forty-five (45) days of receipt.';
  expect(found.paymentWords).toEqual([expect.objectContaining({ clause: '8.3', days: 45, unit: 'calendar_days', quote: says })]);
  const [fee, words] = [found.fees[0]!, found.paymentWords[0]!];
  const four = { projectId: P, clientPartyId: found.clientParties[0]!.id, fee: { passageId: fee.passageId, quote: fee.quote, amount: fee.amount, currency: fee.currency }, vat: { basis: 'not_stated' as const }, payFactId: null };
  // Words that give no days, and words that the contract doesn't have.
  expect(await refusal(api.contract.confirm.mutate({ ...four, payWords: { passageId: fee.passageId, quote: fee.quote } }))).toEqual({ code: 'BAD_REQUEST', message: 'invalid' });
  expect((await refusal(api.contract.confirm.mutate({ ...four, payWords: { passageId: words.passageId, quote: says.replace('forty-five (45)', 'sixty (60)') } }))).message).toBe('quoteNotFound');
  const { version } = await api.contract.confirm.mutate({ ...four, payWords: { passageId: words.passageId, quote: words.quote } });
  const payment = async () => (await api.contract.setup.query({ projectId: P })).setup!.payment;
  expect(await payment()).toMatchObject({ daysToPay: 45, unit: 'calendar_days', clause: '8.3', state: 'current', quote: { quote: says } });
  // It is a term now, offered once. Written over by hand, it stands on no clause.
  expect(await api.contract.propose.query({ projectId: P })).toMatchObject({ paymentPeriods: [{ daysToPay: 45, clause: '8.3' }], paymentWords: [] });
  await api.contract.confirm.mutate({ ...four, version, payDays: 60, payUnit: 'working_days' });
  expect(await payment()).toMatchObject({ daysToPay: 60, unit: 'working_days', clause: null, quote: null });
});
