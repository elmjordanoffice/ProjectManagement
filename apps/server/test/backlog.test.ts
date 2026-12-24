/**
 * Plan → Backlog's routes (docs/delivery-and-agile.md sections 6, 8.2 and 13; docs/architecture.md
 * section 4.1), on Wadi Ghaim refill app as its fixture plays it: who reads the backlog and who is
 * refused; adding, editing, estimating, planning and ordering, each by those section 5.5 lets; the
 * release of an item; sharing with a party; the product owner's answers; and the client's product
 * owner's view, order and requests, with a request in scope turned into a backlog item shared back.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, DEMO, sql, withContext } from '@almodeer/db';
import { requestOptions } from '../src/decisions/changes';
import { code } from './helpers';
import { playedWadiGhaim, type Played, type Who } from './wadi-ghaim-setup';

let t: Played;
const refused = (e: unknown) => ['FORBIDDEN', 'NOT_FOUND'].includes(code(e) ?? '');
const named = (message: string) => (e: unknown) => e instanceof Error && e.message === message;

beforeAll(async () => {
  t = await playedWadiGhaim();
}, 180_000);

afterAll(async () => {
  await t?.close();
});

const page = (who: Who = 'layla') => t.api(who).backlog.page.query({ projectId: t.wg.project });
const itemOf = async (taskId: string) => (await t.api('layla').backlog.item.query({ projectId: t.wg.project, taskId })).item;
const ranks = async () => {
  const p = await page();
  return new Map([...(p.groups.current?.items ?? []), ...(p.groups.next?.items ?? []), ...p.groups.notInSprint, ...p.groups.done].map((i) => [i.name, i.rank]));
};

describe('who reads the backlog', () => {
  it('opens for the managers, the team and the sponsor, read-only for the sponsor and a team member who leads nothing', async () => {
    for (const who of ['layla', 'hana', 'yousef', 'lina', 'omar'] as const) expect((await page(who)).groups.notInSprint.length).toBeGreaterThan(0);
    expect((await page('layla')).can).toMatchObject({ add: ['story', 'bug', 'task'], order: true, estimate: true, plan: true, setRelease: true, share: true, accept: false, recordAcceptance: true });
    expect((await page('hana')).can).toMatchObject({ order: true, share: false, setRelease: true });
    expect((await page('yousef')).can).toMatchObject({ add: ['story', 'bug', 'task'], addEpic: true, order: true, estimate: true, plan: true, setRelease: false, share: false, recordAcceptance: false });
    expect((await page('lina')).can).toMatchObject({ add: ['bug'], addEpic: false, order: false, estimate: false, plan: false, share: false });
    expect((await page('omar')).can).toMatchObject({ add: [], order: false, estimate: false, plan: false, share: false, accept: false });
  });

  it('is refused to the client and vendor representatives, an observer and the organisation’s leaders without a role, and to Qamar’s client', async () => {
    for (const who of ['reem', 'observer', 'maha', 'salma', 'rami'] as const) await expect(page(who)).rejects.toSatisfy(refused);
  });

  it('has no backlog on the Qamar patient portal, which works step by step', async () => {
    await expect(t.api('layla').backlog.page.query({ projectId: (await t.owner.query("select id from project where code = 'QPP'")).rows[0].id })).rejects.toSatisfy(
      (e) => code(e) === 'NOT_FOUND',
    );
  });
});

describe('adding, estimating and ordering (journey F7)', () => {
  it('lets Yousef Karim add a story at the top of “Not in a sprint”, estimate it at 3 and move it, and nothing else moves', async () => {
    const before = await ranks();
    const added = await t.api('yousef').backlog.add.mutate({ projectId: t.wg.project, kind: 'story', name: 'Show the next refill date on the home screen', parentId: t.wg.epics.refill, criteria: ['The date shows under the medicine.'] });
    const p = await page('yousef');
    expect(p.groups.notInSprint[0]).toMatchObject({ id: added.id, name: 'Show the next refill date on the home screen', kind: 'story', epic: { name: 'Refill ordering' }, estimate: null });
    await t.api('yousef').backlog.estimate.mutate({ projectId: t.wg.project, taskId: added.id, version: added.version, estimate: 3 });
    expect((await itemOf(added.id)).estimate).toBe(3);
    // Moved down and back up again: the two rows swap their places, and no other row's place changes.
    await t.api('yousef').backlog.move.mutate({ projectId: t.wg.project, taskId: added.id, move: 'down' });
    const after = (await page()).groups.notInSprint;
    expect(after.slice(0, 2).map((i) => i.name)).toEqual(['Pay with a saved card', 'Show the next refill date on the home screen']);
    await t.api('yousef').backlog.move.mutate({ projectId: t.wg.project, taskId: added.id, move: 'top' });
    expect((await page()).groups.notInSprint[0]!.id).toBe(added.id);
    const now = await ranks();
    for (const [name, rank] of before) expect(now.get(name)).toBe(rank);
    // Moving to the top of its group when it is already there changes nothing.
    expect(await t.api('yousef').backlog.move.mutate({ projectId: t.wg.project, taskId: added.id, move: 'top' })).toEqual({ moved: false, at: expect.any(Number) });
  });

  it('moves an item past the rows shown next to it under “Not in a sprint”, an item of a later planned sprint among them', async () => {
    const before = await page();
    const item = await t.api('layla').backlog.item.query({ projectId: t.wg.project, taskId: before.groups.notInSprint[1]!.id });
    const later = before.sprints.filter((s) => s.number > 5).sort((a, b) => a.number - b.number)[0];
    expect(later).toBeDefined();
    // The second row goes into a planned sprint after the next one, so it is still shown under “Not in a sprint”.
    await t.api('yousef').backlog.plan.mutate({ projectId: t.wg.project, taskId: item.item.id, version: item.item.version, sprintId: later!.id });
    const shown = (await page()).groups.notInSprint.map((i) => i.id);
    expect(shown[1]).toBe(item.item.id);
    // Moving the first row down swaps it with the second, as shown; nothing else moves.
    await t.api('yousef').backlog.move.mutate({ projectId: t.wg.project, taskId: shown[0]!, move: 'down' });
    expect((await page()).groups.notInSprint.map((i) => i.id)).toEqual([shown[1], shown[0], ...shown.slice(2)]);
    await t.api('yousef').backlog.move.mutate({ projectId: t.wg.project, taskId: shown[0]!, move: 'up' });
    expect((await page()).groups.notInSprint.map((i) => i.id)).toEqual(shown);
    const back = await itemOf(item.item.id);
    await t.api('yousef').backlog.plan.mutate({ projectId: t.wg.project, taskId: back.id, version: back.version, sprintId: null });
  });

  it('lets Lina Farouk add a bug, at the foot of the backlog, and offers Lina no ordering; a direct call to reorder is refused', async () => {
    const bug = await t.api('lina').backlog.add.mutate({ projectId: t.wg.project, kind: 'bug', name: 'The reminder shows the wrong medicine', parentId: t.wg.epics.refill, criteria: [] });
    expect((await page()).groups.notInSprint.at(-1)!.id).toBe(bug.id);
    await expect(t.api('lina').backlog.add.mutate({ projectId: t.wg.project, kind: 'story', name: 'A story from Lina', parentId: t.wg.epics.refill, criteria: [] })).rejects.toSatisfy(refused);
    await expect(t.api('lina').backlog.move.mutate({ projectId: t.wg.project, taskId: bug.id, move: 'top' })).rejects.toSatisfy(refused);
    await expect(t.api('lina').backlog.estimate.mutate({ projectId: t.wg.project, taskId: bug.id, version: bug.version, estimate: 1 })).rejects.toSatisfy(refused);
    await expect(t.api('lina').backlog.edit.mutate({ projectId: t.wg.project, taskId: bug.id, version: bug.version, kind: 'bug', name: 'Renamed', parentId: t.wg.epics.refill, criteria: [] })).rejects.toSatisfy(refused);
  });

  it('refuses the sponsor every change, and the client’s product owner an item straight into the backlog', async () => {
    await expect(t.api('omar').backlog.add.mutate({ projectId: t.wg.project, kind: 'bug', name: 'From the sponsor', parentId: t.wg.epics.refill, criteria: [] })).rejects.toSatisfy(refused);
    await expect(t.api('omar').backlog.move.mutate({ projectId: t.wg.project, taskId: t.wg.items.b1!, move: 'down' })).rejects.toSatisfy(refused);
    await expect(t.api('reem').backlog.add.mutate({ projectId: t.wg.project, kind: 'story', name: 'From the client', parentId: t.wg.epics.refill, criteria: [] })).rejects.toSatisfy(refused);
  });

  it('keeps an estimate to one decimal between 0 and 100, and lets the team lead edit an item’s words and criteria', async () => {
    const b1 = await itemOf(t.wg.items.b1!);
    await expect(t.api('yousef').backlog.estimate.mutate({ projectId: t.wg.project, taskId: b1.id, version: b1.version, estimate: 2.25 })).rejects.toSatisfy(named('badEstimate'));
    await expect(t.api('yousef').backlog.estimate.mutate({ projectId: t.wg.project, taskId: b1.id, version: b1.version, estimate: 101 })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    const edited = await t.api('yousef').backlog.edit.mutate({ projectId: t.wg.project, taskId: b1.id, version: b1.version, kind: 'story', name: 'Pay with a saved card', parentId: t.wg.epics.pickup, criteria: ['A patient saves a card for later payments.', 'A saved card can be removed.', 'The card number is never shown in full.'] });
    expect((await itemOf(b1.id)).criteria).toHaveLength(3);
    await expect(t.api('yousef').backlog.estimate.mutate({ projectId: t.wg.project, taskId: b1.id, version: b1.version, estimate: 5 })).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
    expect(edited.version).toBeGreaterThan(b1.version);
  });

  it('plans an item into the next sprint and back, and refuses a closed sprint', async () => {
    const b4 = await itemOf(t.wg.items.b4!);
    const planned = await t.api('yousef').backlog.plan.mutate({ projectId: t.wg.project, taskId: b4.id, version: b4.version, sprintId: t.wg.sprints[5]! });
    expect((await page()).groups.next!.items.map((i) => i.name)).toEqual(['Show a pick-up code at the counter']);
    await expect(t.api('yousef').backlog.plan.mutate({ projectId: t.wg.project, taskId: b4.id, version: planned.version, sprintId: t.wg.sprints[2]! })).rejects.toSatisfy(named('sprintNotOpen'));
    await expect(t.api('lina').backlog.plan.mutate({ projectId: t.wg.project, taskId: b4.id, version: planned.version, sprintId: null })).rejects.toSatisfy(refused);
    await t.api('yousef').backlog.plan.mutate({ projectId: t.wg.project, taskId: b4.id, version: planned.version, sprintId: null });
    expect((await page()).groups.next!.items).toEqual([]);
  });

  it('lets the managers set an item’s release, and no one else', async () => {
    const pipeline = await itemOf(t.wg.items.pipeline!);
    await expect(t.api('yousef').backlog.setRelease.mutate({ projectId: t.wg.project, taskId: pipeline.id, version: pipeline.version, releaseId: t.wg.releases[1] })).rejects.toSatisfy(refused);
    const set = await t.api('hana').backlog.setRelease.mutate({ projectId: t.wg.project, taskId: pipeline.id, version: pipeline.version, releaseId: t.wg.releases[2] });
    expect((await itemOf(pipeline.id)).release).toMatchObject({ number: 2 });
    await t.api('hana').backlog.setRelease.mutate({ projectId: t.wg.project, taskId: pipeline.id, version: set.version, releaseId: null });
    expect((await itemOf(pipeline.id)).release).toBeNull();
  });
});

describe('sharing with a party', () => {
  it('is the project manager’s alone, by item, epic or release, and stops when asked', async () => {
    await expect(t.api('hana').backlog.share.mutate({ projectId: t.wg.project, partyId: t.wg.partyClient, subject: 'item', id: t.wg.items.r2a! })).rejects.toSatisfy(refused);
    await expect(t.api('yousef').backlog.share.mutate({ projectId: t.wg.project, partyId: t.wg.partyClient, subject: 'item', id: t.wg.items.r2a! })).rejects.toSatisfy(refused);
    const share = await t.api('layla').backlog.share.mutate({ projectId: t.wg.project, partyId: t.wg.partyClient, subject: 'item', id: t.wg.items.r2a! });
    expect((await itemOf(t.wg.items.r2a!)).sharedWith).toEqual(['Wadi Ghaim Pharmacies']);
    expect((await t.api('reem').backlog.shared.query({ projectId: t.wg.project })).items.map((i) => i.name)).toContain('Branch stock of each medicine');
    await expect(t.api('hana').backlog.unshare.mutate({ projectId: t.wg.project, shareId: share.id })).rejects.toSatisfy(refused);
    await t.api('layla').backlog.unshare.mutate({ projectId: t.wg.project, shareId: share.id });
    expect((await itemOf(t.wg.items.r2a!)).sharedWith).toEqual([]);
    await expect(t.api('layla').backlog.unshare.mutate({ projectId: t.wg.project, shareId: share.id })).rejects.toSatisfy(named('alreadyStopped'));
  });
});

describe('the client’s product owner (journey F8)', () => {
  it('shows Reem Khatib Release 1’s items with their estimates, and not the build pipeline or Release 2', async () => {
    const shared = await t.api('reem').backlog.shared.query({ projectId: t.wg.project });
    expect(shared).toMatchObject({ party: 'Wadi Ghaim Pharmacies', productOwner: true, can: { order: true, ask: true, accept: true }, estimates: 'points' });
    const names = shared.items.map((i) => i.name);
    expect(names).toContain('Reorder a refill from the prescription history');
    expect(names).not.toContain('Set up the build pipeline');
    expect(names).not.toContain('Branch stock of each medicine');
    expect(shared.items.every((i) => i.release?.number === 1)).toBe(true);
    expect(shared.items.find((i) => i.name === 'Reorder a refill from the prescription history')).toMatchObject({ estimate: 5, owners: ['Tariq Habib'], sprint: { number: 4 } });
    expect(shared.definitionOfDone).toEqual(['Meets its acceptance criteria.', 'Reviewed by someone who did not build it.']);
    expect(shared.releases).toEqual([expect.objectContaining({ number: 1, due: '2027-04-29', unit: 'points', scope: 96, done: 60 })]);
    // Nothing of the team's own: the shared view holds no notes, check-ins, history or ids of anything not shared.
    expect(JSON.stringify(shared)).not.toContain(t.wg.items.pipeline!);
  });

  it('reorders two shared items among their own places, and the unshared build pipeline keeps its place in Layla’s backlog', async () => {
    const before = await ranks();
    const shared = await t.api('reem').backlog.shared.query({ projectId: t.wg.project });
    const open = shared.items.filter((i) => i.status !== 'done');
    const last = open.at(-1)!;
    await t.api('reem').backlog.moveShared.mutate({ projectId: t.wg.project, taskId: last.id, move: 'up' });
    const after = (await t.api('reem').backlog.shared.query({ projectId: t.wg.project })).items.filter((i) => i.status !== 'done');
    expect(after.at(-1)!.id).toBe(open.at(-2)!.id);
    expect(after.at(-2)!.id).toBe(last.id);
    const now = await ranks();
    expect(now.get('Set up the build pipeline')).toBe(before.get('Set up the build pipeline'));
    expect(now.get('Branch stock of each medicine')).toBe(before.get('Branch stock of each medicine'));
    await expect(t.api('layla').backlog.moveShared.mutate({ projectId: t.wg.project, taskId: last.id, move: 'up' })).rejects.toSatisfy(refused);
    await expect(t.api('reem').backlog.move.mutate({ projectId: t.wg.project, taskId: last.id, move: 'up' })).rejects.toSatisfy(refused);
    await expect(t.api('reem').backlog.moveShared.mutate({ projectId: t.wg.project, taskId: t.wg.items.pipeline!, move: 'up' })).rejects.toSatisfy(refused);
  });

  it('asks for something new as a client request the managers read in Changes, and Layla adds it to the backlog, shared, once it is decided in scope', async () => {
    const asked = await t.api('reem').backlog.ask.mutate({ projectId: t.wg.project, text: 'Show the pharmacist’s name on the refill', language: 'en' });
    expect((await t.api('reem').backlog.shared.query({ projectId: t.wg.project })).requests).toEqual([expect.objectContaining({ id: asked.id, request: 'Show the pharmacist’s name on the refill', state: 'looking' })]);
    const log = await t.api('layla').changes.list.query({ projectId: t.wg.project });
    expect(log.log.find((c) => c.id === asked.id)).toMatchObject({ origin: 'client' });
    await expect(t.api('lina').backlog.ask.mutate({ projectId: t.wg.project, text: 'From the team', language: 'en' })).rejects.toSatisfy(refused);
    await expect(t.api('layla').backlog.ask.mutate({ projectId: t.wg.project, text: 'From the manager', language: 'en' })).rejects.toSatisfy(refused);

    expect(await t.api('layla').backlog.requestState.query({ projectId: t.wg.project, requestId: asked.id })).toEqual({ offered: true, inScope: false, added: null });
    await expect(t.api('layla').backlog.requestToBacklog.mutate({ projectId: t.wg.project, requestId: asked.id })).rejects.toSatisfy(named('notInScope'));
    const change = await t.api('layla').changes.get.query({ projectId: t.wg.project, id: asked.id });
    expect(change.canDecide).toBe(true);
    const decision = change.decisions.find((d) => d.id === change.currentDecisionId)!;
    expect(decision.options.map((o) => o.id)).toEqual(['in_scope', 'change', 'ask_client']);
    await t.api('layla').decisions.decide.mutate({ id: decision.id, version: decision.version, optionId: 'in_scope', reason: 'Clause 2.1 covers what the patient sees of a refill.', agreedWith: [], lookBackOn: null, language: 'en' });
    await expect(t.api('hana').backlog.requestToBacklog.mutate({ projectId: t.wg.project, requestId: asked.id })).rejects.toSatisfy(refused);
    const item = await t.api('layla').backlog.requestToBacklog.mutate({ projectId: t.wg.project, requestId: asked.id });
    expect(await itemOf(item.id)).toMatchObject({ name: 'Show the pharmacist’s name on the refill', kind: 'story', sharedWith: ['Wadi Ghaim Pharmacies'] });
    expect((await t.api('layla').backlog.requestState.query({ projectId: t.wg.project, requestId: asked.id })).added).toMatchObject({ id: item.id });
    await expect(t.api('layla').backlog.requestToBacklog.mutate({ projectId: t.wg.project, requestId: asked.id })).rejects.toSatisfy(named('alreadyAdded'));
    const shared = await t.api('reem').backlog.shared.query({ projectId: t.wg.project });
    expect(shared.requests.find((r) => r.id === asked.id)!.state).toBe('added');
    expect(shared.items.map((i) => i.name)).toContain('Show the pharmacist’s name on the refill');
  });

  it('opens a client request’s decision once, for the product owner who sent it, with the three options code words', async () => {
    const db = createDb(t.pools.app);
    // The database's own words for a refusal, which the query's wrapper carries as its cause.
    const as = (user: string, statement: ReturnType<typeof sql>) =>
      withContext(db, { userId: user, orgId: DEMO.org }, (tx) => tx.execute(statement)).then(
        () => null,
        (e: { cause?: { message?: string } }) => e.cause?.message ?? null,
      );
    const options = JSON.stringify(requestOptions('en'));
    const sent = await t.api('reem').backlog.ask.mutate({ projectId: t.wg.project, text: 'Let a patient pick the language of the reminders', language: 'ar' });
    const decision = (await t.owner.query('select options from decision where change_request_id = $1', [sent.id])).rows;
    expect(decision).toHaveLength(1);
    expect((decision[0].options as { id: string }[]).map((o) => o.id)).toEqual(['in_scope', 'change', 'ask_client']);
    expect(await as(DEMO.users.reem.id, sql`select app.open_client_decision(${sent.id}, ${options}::jsonb)`)).toMatch(/decisionOpen/);
    expect(await as(DEMO.users.layla.id, sql`select app.open_client_decision(${sent.id}, ${options}::jsonb)`)).toMatch(/request not found/);
    const other = (
      await withContext(db, { userId: DEMO.users.reem.id, orgId: DEMO.org }, (tx) =>
        tx.execute<{ id: string }>(sql`select app.client_request(${t.wg.project}, 'Show the branch on the receipt', '2027-03-10') as id`),
      )
    ).rows[0]!.id;
    const two = JSON.stringify(requestOptions('en').slice(0, 2));
    expect(await as(DEMO.users.reem.id, sql`select app.open_client_decision(${other}, ${two}::jsonb)`)).toMatch(/request options/);
    const worded = JSON.stringify(requestOptions('en').map((o) => ({ ...o, origin: 'manager' })));
    expect(await as(DEMO.users.reem.id, sql`select app.open_client_decision(${other}, ${worded}::jsonb)`)).toMatch(/request options/);
  });

  it('returns nothing to Reem of a stand-up, a retrospective, a comment or an unshared item, and nothing at all to Salma Rahman', async () => {
    await expect(t.api('reem').backlog.item.query({ projectId: t.wg.project, taskId: t.wg.items.pipeline! })).rejects.toSatisfy(refused);
    await expect(t.api('reem').sprints.current.query({ projectId: t.wg.project })).rejects.toSatisfy(refused);
    await expect(t.api('reem').sprints.board.query({ projectId: t.wg.project })).rejects.toSatisfy(refused);
    await expect(t.api('salma').backlog.shared.query({ projectId: t.wg.project })).rejects.toSatisfy(refused);
    await expect(t.api('layla').backlog.shared.query({ projectId: t.wg.project })).rejects.toSatisfy(refused);
    const rows = await t.owner.query('select count(*)::int as n from standup_answer a join sprint s on s.id = a.sprint_id where s.project_id = $1', [t.wg.project]);
    expect(rows.rows[0].n).toBe(0);
  });
});

describe('the product owner’s answers', () => {
  it('lets Reem accept a done item and return another with a reason, which moves it back to In progress', async () => {
    await t.api('reem').backlog.accept.mutate({ projectId: t.wg.project, taskId: t.wg.items.s4b!, outcome: 'accepted', reason: null });
    expect((await itemOf(t.wg.items.s4b!)).answer).toMatchObject({ outcome: 'accepted', productOwner: 'Reem Khatib', recordedBy: null, evidence: 'in_app' });
    await expect(t.api('reem').backlog.accept.mutate({ projectId: t.wg.project, taskId: t.wg.items.s4b!, outcome: 'accepted', reason: null })).rejects.toSatisfy(named('alreadyAccepted'));
    await expect(t.api('reem').backlog.accept.mutate({ projectId: t.wg.project, taskId: t.wg.items.s4d!, outcome: 'returned', reason: null })).rejects.toSatisfy(named('reasonRequired'));
    await t.api('reem').backlog.accept.mutate({ projectId: t.wg.project, taskId: t.wg.items.s4d!, outcome: 'returned', reason: 'The card payment step is missing.' });
    const returned = await itemOf(t.wg.items.s4d!);
    expect(returned).toMatchObject({ status: 'in_progress', answer: { outcome: 'returned', reason: 'The card payment step is missing.' } });
    const board = await t.api('yousef').sprints.board.query({ projectId: t.wg.project });
    expect(board.columns.find((c) => c.preset === 'in_progress')!.items.map((i) => i.name)).toContain('Pay on pick-up or online');
    await expect(t.api('reem').backlog.accept.mutate({ projectId: t.wg.project, taskId: t.wg.items.s4e!, outcome: 'accepted', reason: null })).rejects.toSatisfy(named('notDone'));
  });

  it('refuses everyone else, the project manager included while a product owner is named', async () => {
    for (const who of ['layla', 'yousef', 'omar', 'lina'] as const) {
      await expect(t.api(who).backlog.accept.mutate({ projectId: t.wg.project, taskId: t.wg.items.s4a!, outcome: 'accepted', reason: null })).rejects.toSatisfy(refused);
    }
  });

  it('lets a manager record Reem’s answer said in the review, with who recorded it, never as Reem’s own tap', async () => {
    await expect(
      t.api('yousef').backlog.recordAcceptance.mutate({ projectId: t.wg.project, taskId: t.wg.items.s4a!, outcome: 'accepted', reason: null, evidence: 'said_in_review', note: null }),
    ).rejects.toSatisfy(refused);
    await t.api('layla').backlog.recordAcceptance.mutate({ projectId: t.wg.project, taskId: t.wg.items.s4a!, outcome: 'accepted', reason: null, evidence: 'said_in_review', note: 'Said when the reorder was shown.' });
    expect((await itemOf(t.wg.items.s4a!)).answer).toMatchObject({ outcome: 'accepted', productOwner: 'Reem Khatib', recordedBy: 'Layla Haddad', evidence: 'said_in_review' });
  });
});

describe('our side only (section 13.1; D11 without the client)', () => {
  it('leaves Reem Khatib no backlog item, lets Hana Aziz answer as the product owner, and has Wadi Ghaim accept Release 1 through step 3a', async () => {
    // Layla Haddad leaves the client out of the sprints, with Hana Aziz as product owner, through how the work runs.
    const db = createDb(t.pools.app);
    await withContext(db, { userId: DEMO.users.layla.id, orgId: DEMO.org }, async (tx) => {
      await tx.execute(
        sql`select app.set_agile_setup(${t.wg.project}, (select version from agile_setup where project_id = ${t.wg.project}), 2::smallint, 'points', 'our_side',
                                       ${t.wg.people['Hana Aziz']!}, ${t.wg.people['Yousef Karim']!})`,
      );
    });
    // Nothing is shared with Wadi Ghaim's party now, so Reem is offered no Backlog (projects.get's facts, which agileNav reads).
    expect((await t.api('reem').projects.get.query({ projectId: t.wg.project })).agile.sharedWithParty).toBe(false);
    expect((await t.api('reem').backlog.shared.query({ projectId: t.wg.project })).items).toEqual([]);
    await expect(t.api('reem').backlog.accept.mutate({ projectId: t.wg.project, taskId: t.wg.items.bug!, outcome: 'accepted', reason: null })).rejects.toSatisfy(refused);
    await expect(t.api('reem').backlog.ask.mutate({ projectId: t.wg.project, text: 'Something new', language: 'en' })).rejects.toSatisfy(refused);
    expect((await page('hana')).can.accept).toBe(true);
    await t.api('hana').backlog.accept.mutate({ projectId: t.wg.project, taskId: t.wg.items.bug!, outcome: 'accepted', reason: null });
    expect((await itemOf(t.wg.items.bug!)).answer).toMatchObject({ outcome: 'accepted', productOwner: 'Hana Aziz' });

    const r1 = (await t.api('layla').releases.get.query({ projectId: t.wg.project, number: 1 })).release;
    const delivered = await t.api('layla').releases.deliver.mutate({ projectId: t.wg.project, releaseId: r1.id, version: r1.version, deliveredOn: '2027-03-10', reviewRuleId: null });
    const acceptance = (await t.api('layla').acceptance.forTask.query({ taskId: t.wg.tasks.firstRelease })).delivery!;
    expect(acceptance.id).toBe(delivered.acceptanceId);
    await t.api('layla').acceptance.share.mutate({ id: acceptance.id, version: acceptance.version });
    const waiting = await t.api('reem').acceptance.waiting.query({ projectId: t.wg.project });
    await t.api('reem').acceptance.answer.mutate({ id: waiting[0]!.id, version: waiting[0]!.version, projectId: t.wg.project, accept: true, note: null });
    expect((await t.api('layla').acceptance.forTask.query({ taskId: t.wg.tasks.firstRelease })).delivery).toMatchObject({ status: 'accepted' });
  });
});
