/**
 * The registers on the server (docs/spaces-and-registers.md sections 5, 6, 8 and 16; migration 0021):
 * each register and view as the reader may read it, role by role; a manager's own entry confirmed
 * when saved; confirming, correcting and setting aside; the owner's one tap, seen in the risk register
 * and the RAID log alike; proposed changes applied only at the version they read; stakeholders with
 * the managers' assessments and the sponsor's shared view; the responsibility matrix, the
 * communication plan, quality checks, budget lines and costs, and links. The registers are the
 * HAND-WRITTEN fixture of the database tests (packages/db/test/registers-fixture.ts), never Deputy's work.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { emptyFields, type EntryInput } from '@almodeer/domain';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { FIXTURE, OBSERVER, SEEDED, TITLES, WHY, addObserver, insertRegisterFixture } from '../../../packages/db/test/registers-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, code, message, signIn } from './helpers';

const TODAY = '2027-03-10';
const P = DEMO.project;
const PEOPLE = DEMO.people;
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;

const WHO = ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami', 'faris', 'observer'] as const;
type Who = (typeof WHO)[number];
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);
const refused = (e: unknown) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND';
/** Everyone who reads no register row: the client and vendor representatives, the observer and the owner without a project role. */
const NO_READERS = ['salma', 'rami', 'observer', 'faris'] as const;

const entryInput = (over: Partial<EntryInput> = {}): EntryInput => ({
  title: 'Testers are not trained in time.',
  description: null,
  ownerPersonId: PEOPLE.yousef,
  namedPersonIds: [],
  reviewOn: '2027-03-25',
  sharing: 'internal',
  ...over,
});

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertRegisterFixture(owner);
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const who of WHO) cookies[who] = await signIn(built.app, who === 'observer' ? OBSERVER.email : DEMO.users[who].email);
}, 90_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('reading the registers', () => {
  it('the managers read every confirmed entry of a view, numbered, with the risks that need attention, and the drafts waiting for them', async () => {
    for (const who of ['layla', 'hana'] as const) {
      const risks = await api(who).registers.entries.query({ projectId: P, view: 'risks' });
      expect(risks.canManage).toBe(true);
      expect(risks.entries.map((e) => e.label)).toEqual(['R1', 'R2', 'R3', 'R4', 'R5']);
      expect(risks.entries.filter((e) => e.needsAttention).map((e) => e.title)).toEqual([TITLES.testingDate, TITLES.annexA, TITLES.hosting]);
      expect(risks.entries.every((e) => e.canSetStatus)).toBe(true);
      expect(risks.entries[0]!.why).toBe(WHY[TITLES.testingDate]);
      const assumptions = await api(who).registers.entries.query({ projectId: P, view: 'assumptions' });
      expect(assumptions.drafts.map((d) => [d.title, d.label])).toEqual([[TITLES.testers, null]]);
      const raid = await api(who).registers.entries.query({ projectId: P, view: 'raid' });
      expect(raid.entries).toHaveLength(12);
      const interfaceSpec = raid.entries.find((e) => e.id === FIXTURE.dependencyInterface)!;
      expect(interfaceSpec).toMatchObject({ label: 'D2', dueOn: '2027-01-25', pastItsDate: true, owner: { name: 'Yousef Karim', onProject: true } });
    }
  });

  it('Yousef Karim reads the entries they own or are named in, with the one tap on their own; the sponsor reads every confirmed entry and taps none', async () => {
    const yousef = await api('yousef').registers.entries.query({ projectId: P, view: 'risks' });
    expect(yousef).toMatchObject({ canManage: false, drafts: [] });
    expect(yousef.entries.map((e) => [e.title, e.canSetStatus, e.why])).toEqual([[TITLES.hosting, true, null]]);
    const lessons = await api('yousef').registers.entries.query({ projectId: P, view: 'lessons' });
    expect(lessons.entries.map((e) => [e.label, e.canSetStatus])).toEqual([['L1', false]]);
    const omar = await api('omar').registers.entries.query({ projectId: P, view: 'raid' });
    expect(omar.entries).toHaveLength(12);
    expect(omar.drafts).toEqual([]);
    expect(omar.entries.some((e) => e.canSetStatus)).toBe(false);
    const benefits = await api('omar').registers.entries.query({ projectId: P, view: 'benefits' });
    expect(benefits.entries.map((e) => e.owner?.name)).toEqual(['Omar Saleh', 'Omar Saleh']);
  });

  it('client and vendor representatives, observers and the organisation’s leaders without a project role read no entry: their calls return nothing', async () => {
    for (const who of NO_READERS) {
      for (const view of ['risks', 'raid', 'issues', 'assumptions', 'dependencies', 'lessons', 'benefits'] as const) {
        expect([who, view, await api(who).registers.entries.query({ projectId: P, view })]).toEqual([who, view, { view, canManage: false, today: null, entries: [], drafts: [] }]);
      }
      await expect(api(who).registers.entry.query({ entryId: FIXTURE.risk('hosting') })).rejects.toSatisfy(refused);
    }
  });

  it('an entry shows the check-in it was drafted from to the managers only; the sponsor reads the issue without it', async () => {
    const layla = await api('layla').registers.entry.query({ entryId: FIXTURE.issue });
    expect(layla.checkin).toMatchObject({ id: SEEDED.danaCheckin, task: 'UX design and clickable prototype', person: 'Dana Yassin', checkedOn: '2027-03-04' });
    expect(layla.checkin!.note).toMatch(/another round/);
    const omar = await api('omar').registers.entry.query({ entryId: FIXTURE.issue });
    expect(omar.entry.title).toBe(TITLES.bookingFlow);
    expect(omar.checkin).toBeNull();
    expect(omar.quotes).toEqual([]);
    expect(JSON.stringify(omar)).not.toContain(SEEDED.danaCheckin);
    await expect(api('yousef').registers.entry.query({ entryId: FIXTURE.risk('annex') })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    const hosting = await api('layla').registers.entry.query({ entryId: FIXTURE.risk('hosting') });
    expect(hosting.links).toEqual([expect.objectContaining({ relation: 'threatens', direction: 'to', type: 'plan_task', recordId: planId('hosting') })]);
    expect(hosting.proposals).toEqual([FIXTURE.proposal]);
    expect((await api('yousef').registers.entry.query({ entryId: FIXTURE.risk('hosting') })).proposals).toEqual([]);
  });
});

describe('the owner’s one tap', () => {
  it('Yousef records “Still likely”: the review is recorded on the project’s today and the next review date moves, in the risk register and the RAID log alike', async () => {
    const before = (await api('yousef').registers.entries.query({ projectId: P, view: 'risks' })).entries[0]!;
    const { version } = await api('yousef').registers.setStatus.mutate({ entryId: before.id, version: before.version, status: 'open', reviewed: true, reviewOn: '2027-03-11', note: null });
    expect(version).toBe(before.version + 1);
    const risk = (await api('layla').registers.entries.query({ projectId: P, view: 'risks' })).entries.find((e) => e.id === before.id)!;
    const raid = (await api('omar').registers.entries.query({ projectId: P, view: 'raid' })).entries.find((e) => e.id === before.id)!;
    expect([risk.reviewOn, risk.lastReviewedOn, risk.title]).toEqual(['2027-03-11', TODAY, TITLES.hosting]);
    expect([raid.dueOn, raid.version]).toEqual(['2027-03-11', version]);
    // Out of date now: the same tap on the version read before is refused.
    await expect(
      api('yousef').registers.setStatus.mutate({ entryId: before.id, version: before.version, status: 'closed', reviewed: false, reviewOn: null, note: null }),
    ).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
  });

  it('nobody else taps: not someone only named in an entry, not the sponsor who owns one, not a guest; a status from another kind is refused', async () => {
    const lesson = (await api('yousef').registers.entries.query({ projectId: P, view: 'lessons' })).entries[0]!;
    await expect(api('yousef').registers.setStatus.mutate({ entryId: lesson.id, version: lesson.version, status: 'applied', reviewed: false, reviewOn: null, note: null })).rejects.toSatisfy(
      (e) => code(e) === 'FORBIDDEN',
    );
    const penalty = (await api('omar').registers.entries.query({ projectId: P, view: 'risks' })).entries.find((e) => e.id === FIXTURE.risk('penalty'))!;
    await expect(api('omar').registers.setStatus.mutate({ entryId: penalty.id, version: penalty.version, status: 'closed', reviewed: false, reviewOn: null, note: null })).rejects.toSatisfy(
      (e) => code(e) === 'FORBIDDEN',
    );
    await expect(api('salma').registers.setStatus.mutate({ entryId: penalty.id, version: penalty.version, status: 'closed', reviewed: false, reviewOn: null, note: null })).rejects.toSatisfy(refused);
    const hosting = (await api('yousef').registers.entries.query({ projectId: P, view: 'risks' })).entries[0]!;
    await expect(api('yousef').registers.setStatus.mutate({ entryId: hosting.id, version: hosting.version, status: 'met', reviewed: false, reviewOn: null, note: null })).rejects.toSatisfy(
      (e) => code(e) === 'BAD_REQUEST',
    );
  });
});

describe('adding, confirming, correcting and setting aside', () => {
  it('a manager’s own entry is confirmed when saved and numbered; nobody else adds one', async () => {
    const added = await api('hana').registers.create.mutate({ projectId: P, kind: 'risk', entry: entryInput(), fields: emptyFields('risk') });
    expect(added.number).toBe(7);
    const risk = (await api('layla').registers.entries.query({ projectId: P, view: 'risks' })).entries.find((e) => e.id === added.id)!;
    expect(risk).toMatchObject({ label: 'R7', state: 'confirmed', origin: 'manager', raisedOn: TODAY, status: 'open' });
    for (const who of ['yousef', 'omar', 'salma'] as const) {
      await expect(api(who).registers.create.mutate({ projectId: P, kind: 'risk', entry: entryInput(), fields: emptyFields('risk') })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    }
    // Fields are checked by the kind's schema; an owner is someone on our side.
    await expect(
      api('layla').registers.create.mutate({ projectId: P, kind: 'risk', entry: entryInput(), fields: { ...emptyFields('risk'), likelihood: 9 } }),
    ).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    await expect(
      api('layla').registers.create.mutate({ projectId: P, kind: 'risk', entry: entryInput({ ownerPersonId: PEOPLE.salma }), fields: emptyFields('risk') }),
    ).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
  });

  it('lists every draft of an entry in its own words, to the managers alone, and takes setting one aside back', async () => {
    const drafts = async () => (await api('layla').registers.drafts.query({ projectId: P })).drafts;
    const before = await drafts();
    expect(before.length).toBeGreaterThan(0);
    for (const who of ['yousef', 'omar', ...NO_READERS] as const) await expect(api(who).registers.drafts.query({ projectId: P }), who).rejects.toSatisfy(refused);
    const [first] = before;
    const { version } = (await api('layla').registers.entry.query({ entryId: first!.id })).entry;
    expect((await api('layla').registers.entry.query({ entryId: first!.id })).entry).toMatchObject({ state: 'draft', title: first!.title, kind: first!.kind });
    await api('layla').registers.setAside.mutate({ table: 'register_entry', id: first!.id, version, reason: null });
    expect((await drafts()).map((d) => d.id)).not.toContain(first!.id);
    await expect(api('hana').registers.putBack.mutate({ entryId: first!.id })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await api('layla').registers.putBack.mutate({ entryId: first!.id });
    expect(await drafts()).toEqual(before);
  });

  it('the co-manager confirms a draft as themselves; it is numbered and counts from then on', async () => {
    const draft = (await api('hana').registers.entries.query({ projectId: P, view: 'assumptions' })).drafts[0]!;
    await expect(api('yousef').registers.confirm.mutate({ table: 'register_entry', id: draft.id, version: draft.version })).rejects.toSatisfy(refused);
    await api('hana').registers.confirm.mutate({ table: 'register_entry', id: draft.id, version: draft.version });
    const after = await api('layla').registers.entries.query({ projectId: P, view: 'assumptions' });
    expect(after.drafts).toEqual([]);
    expect(after.entries.find((e) => e.id === draft.id)).toMatchObject({ label: 'A5', state: 'confirmed' });
    await expect(api('hana').registers.confirm.mutate({ table: 'register_entry', id: draft.id, version: draft.version })).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
  });

  it('a manager corrects a Deputy draft, which becomes theirs, and sets a confirmed row aside only with a reason', async () => {
    const testing = (await api('layla').registers.entries.query({ projectId: P, view: 'risks' })).entries.find((e) => e.id === FIXTURE.risk('testing'))!;
    const { version } = await api('layla').registers.correct.mutate({
      entryId: testing.id,
      version: testing.version,
      entry: entryInput({ title: testing.title, ownerPersonId: PEOPLE.layla, reviewOn: '2027-03-18' }),
      fields: testing.fields,
      status: 'open',
      closedOn: null,
    });
    const corrected = (await api('layla').registers.entries.query({ projectId: P, view: 'risks' })).entries.find((e) => e.id === testing.id)!;
    expect(corrected).toMatchObject({ origin: 'manager', why: null, reviewOn: '2027-03-18', version });
    await expect(api('layla').registers.setAside.mutate({ table: 'register_entry', id: testing.id, version, reason: null })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    await api('layla').registers.setAside.mutate({ table: 'register_entry', id: testing.id, version, reason: 'A duplicate of R2.' });
    const left = await api('omar').registers.entries.query({ projectId: P, view: 'raid' });
    expect(left.entries.map((e) => e.id)).not.toContain(testing.id);
    await expect(api('layla').registers.setAside.mutate({ table: 'register_entry', id: testing.id, version: version + 1, reason: 'Again.' })).rejects.toSatisfy(
      (e) => code(e) === 'CONFLICT',
    );
  });

  it('one thing of an entry changes by itself, by a manager, and what somebody else changed since is never written over', async () => {
    const read = async () => (await api('layla').registers.entries.query({ projectId: P, view: 'raid' })).entries;
    const before = (await read()).find((e) => e.kind === 'risk' && e.owner)!;
    const at = { entryId: before.id, version: before.version };
    for (const who of ['yousef', 'omar', ...NO_READERS] as const) {
      await expect(api(who).registers.change.mutate({ ...at, entry: { title: 'Theirs' } }), who).rejects.toSatisfy(refused);
    }
    const { version } = await api('hana').registers.change.mutate({ ...at, fields: { response: 'Ask the host for a date this week.' } });
    const owned = await api('layla').registers.change.mutate({ entryId: before.id, version, entry: { ownerPersonId: PEOPLE.hana } });
    const after = (await read()).find((e) => e.id === before.id)!;
    expect(after).toMatchObject({ title: before.title, reviewOn: before.reviewOn, status: before.status, sharing: before.sharing, version: owned.version });
    expect(after.fields).toEqual({ ...before.fields, response: 'Ask the host for a date this week.' });
    expect(after.owner?.id).toBe(PEOPLE.hana);
    // The first version is behind by now, a field of another kind is no field of a risk, and to change nothing is no change.
    await expect(api('layla').registers.change.mutate({ ...at, entry: { title: 'Late' } })).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
    for (const wrong of [{ fields: { neededBy: '2027-04-01' } }, { fields: { response: 4 } }, { entry: { title: ' ' } }, {}]) {
      await expect(api('layla').registers.change.mutate({ entryId: before.id, version: owned.version, ...wrong })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    }
    expect((await read()).find((e) => e.id === before.id)).toEqual(after);
  });

  it('two people correct one entry at once: the later is refused, sends only their own again, and nothing of the first is undone', async () => {
    const read = async () => (await api('layla').registers.entries.query({ projectId: P, view: 'raid' })).entries;
    const before = (await read()).find((e) => e.kind === 'issue' && e.open)!;
    const at = { entryId: before.id, version: before.version };
    // Hana settles the issue and says what was done; Layla's panel has been open since before.
    await api('hana').registers.change.mutate({ ...at, entry: { reviewOn: null }, fields: { action: 'The clinicians saw it on Tuesday.' }, status: 'resolved', closedOn: '2027-03-09' });
    const hers = { entry: { description: 'Two rounds, with the clinicians of both clinics.' }, fields: { impact: 'Two weeks of design.' } };
    await expect(api('layla').registers.change.mutate({ ...at, ...hers })).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
    const theirs = (await read()).find((e) => e.id === before.id)!;
    expect(theirs).toMatchObject({ description: before.description, status: 'resolved', closedOn: '2027-03-09', reviewOn: null });
    const { version } = await api('layla').registers.change.mutate({ entryId: before.id, version: theirs.version, ...hers });
    const after = (await read()).find((e) => e.id === before.id)!;
    expect(after).toEqual({ ...theirs, version, description: hers.entry.description, fields: { ...theirs.fields, ...hers.fields } });
    expect((after.fields as { action: string }).action).toBe('The clinicians saw it on Tuesday.');
    // The same thing changed by both: at the version Layla has seen since, hers takes its place, and the rest of Hana's stands.
    await api('layla').registers.change.mutate({ entryId: before.id, version, fields: { action: 'They see it again on Sunday.' } });
    expect((await read()).find((e) => e.id === before.id)).toMatchObject({ status: 'resolved', closedOn: '2027-03-09', fields: { ...after.fields, action: 'They see it again on Sunday.' } });
    // A state by itself is a change too, one of another kind is none, and an open entry has no day it was closed on.
    const open = (await read()).find((e) => e.id === before.id)!;
    for (const wrong of [{ status: 'met' }, { closedOn: 'soon' }]) await expect(api('layla').registers.change.mutate({ entryId: before.id, version: open.version, ...wrong })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    await api('layla').registers.change.mutate({ entryId: before.id, version: open.version, status: before.status, closedOn: null, entry: { reviewOn: before.reviewOn, description: before.description }, fields: before.fields });
    expect((await read()).find((e) => e.id === before.id)).toMatchObject({ status: before.status, closedOn: null, fields: before.fields });
  });

  it('who can see the entries someone chose changes for all of them at once, by a manager, and nothing else about them does', async () => {
    const read = async () => (await api('layla').registers.entries.query({ projectId: P, view: 'risks' })).entries;
    const before = (await read()).slice(0, 2);
    const rows = before.map((e) => ({ id: e.id, version: e.version }));
    for (const who of ['yousef', 'omar', ...NO_READERS] as const) {
      await expect(api(who).registers.setSharing.mutate({ sharing: 'external_safe', rows }), who).rejects.toSatisfy(refused);
    }
    // One of them changed since: none is changed.
    await expect(api('layla').registers.setSharing.mutate({ sharing: 'external_safe', rows: [rows[0]!, { ...rows[1]!, version: rows[1]!.version + 1 }] })).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
    expect((await read()).slice(0, 2)).toEqual(before);
    const { entries } = await api('hana').registers.setSharing.mutate({ sharing: 'external_safe', rows });
    const after = (await read()).slice(0, 2);
    expect(after.map((e) => ({ id: e.id, version: e.version }))).toEqual(entries);
    expect(after.map((e) => ({ ...e, sharing: null, version: null }))).toEqual(before.map((e) => ({ ...e, sharing: null, version: null })));
    expect(after.every((e) => e.sharing === 'external_safe')).toBe(true);
    // Put back as each was.
    for (const [i, e] of before.entries()) await api('layla').registers.setSharing.mutate({ sharing: e.sharing, rows: [entries[i]!] });
  });

  it('“Confirm all” confirms each draft at the version the manager saw', async () => {
    const draft = (
      await owner.query(
        `insert into communication_item (id, org_id, project_id, what, state, origin, created_by) values (app.uuidv7(), $1, $2, 'Weekly note to Bayan Hosting', 'draft', 'deputy', $3) returning id`,
        [DEMO.org, P, DEMO.users.layla.id],
      )
    ).rows[0].id as string;
    expect((await api('omar').communication.items.query({ projectId: P })).items.map((i) => i.what)).not.toContain('Weekly note to Bayan Hosting');
    const drafts = (await api('hana').communication.items.query({ projectId: P })).drafts;
    expect(drafts.map((d) => d.id)).toEqual([draft]);
    await expect(api('hana').registers.confirmAll.mutate({ table: 'communication_item', rows: drafts.map((d) => ({ id: d.id, version: d.version + 1 })) })).rejects.toSatisfy(
      (e) => code(e) === 'CONFLICT',
    );
    expect(await api('hana').registers.confirmAll.mutate({ table: 'communication_item', rows: drafts.map((d) => ({ id: d.id, version: d.version })) })).toEqual({ confirmed: 1 });
    expect((await api('omar').communication.items.query({ projectId: P })).items.map((i) => i.what)).toContain('Weekly note to Bayan Hosting');
  });
});

describe('proposed changes', () => {
  it('only the managers read and apply them; one applied at the version it read changes the row', async () => {
    for (const who of ['yousef', 'omar', 'salma'] as const) await expect(api(who).registers.proposals.query({ projectId: P })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    const proposal = (
      await owner.query(
        `insert into register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, changes, reason, origin, created_by)
         select app.uuidv7(), org_id, project_id, 'register_entry', id, version, 'change', '{"review_on": "2027-03-25"}', 'The approval is promised for 24 March.', 'deputy', $2
         from register_entry where id = $1 returning id`,
        [FIXTURE.risk('hosting'), DEMO.users.layla.id],
      )
    ).rows[0].id as string;
    const list = (await api('hana').registers.proposals.query({ projectId: P })).proposals;
    // The fixture's proposal read the risk before Yousef's tap, so it is out of date; the new one is not.
    expect(list.map((p) => [p.id, p.subject, p.outOfDate])).toEqual([
      [FIXTURE.proposal, TITLES.hosting, true],
      [proposal, TITLES.hosting, false],
    ]);
    await expect(api('yousef').registers.applyProposal.mutate({ proposalId: proposal, reason: null })).rejects.toSatisfy(refused);
    expect(await api('hana').registers.applyProposal.mutate({ proposalId: proposal, reason: null })).toEqual({ outcome: 'applied' });
    expect((await api('yousef').registers.entries.query({ projectId: P, view: 'risks' })).entries[0]!.reviewOn).toBe('2027-03-25');
  });

  it('a proposal read at an earlier version is not applied, turns stale and leaves the list', async () => {
    expect(await api('layla').registers.applyProposal.mutate({ proposalId: FIXTURE.proposal, reason: null })).toEqual({ outcome: 'stale' });
    expect((await api('layla').registers.entries.query({ projectId: P, view: 'risks' })).entries.find((e) => e.id === FIXTURE.risk('hosting'))!.reviewOn).toBe('2027-03-25');
    expect((await api('layla').registers.proposals.query({ projectId: P })).proposals).toEqual([]);
  });
});

describe('stakeholders', () => {
  it('the managers read every row with its quarter and newest assessment; the sponsor reads the shared rows; nobody else reads any', async () => {
    const layla = await api('layla').stakeholders.list.query({ projectId: P });
    expect(layla.rows).toHaveLength(10);
    expect(layla.drafts.map((d) => d.groupName)).toEqual(['Qamar’s clinic staff']);
    const salma = layla.rows.find((r) => r.person?.name === 'Salma Rahman')!;
    expect(salma).toMatchObject({ quarter: 'manage_closely', relationshipOwner: { name: 'Layla Haddad' }, assessment: { attitude: 'supportive', engagementWanted: 'high' } });
    expect(layla.rows.find((r) => r.person?.name === 'Omar Saleh')).toMatchObject({ ourSide: true, influence: 'high', interest: 'medium', quarter: 'keep_satisfied' });
    const omar = await api('omar').stakeholders.list.query({ projectId: P });
    expect(omar.rows).toHaveLength(10);
    expect(omar.rows.every((r) => r.assessment === null)).toBe(true);
    expect(omar.rows.find((r) => r.person?.name === 'Omar Saleh')).toMatchObject({ influence: null, interest: null, quarter: null });
    expect(omar.rows.filter((r) => r.quarter === 'manage_closely').map((r) => r.person?.name)).toEqual(['Salma Rahman']);
    for (const who of ['yousef', ...NO_READERS] as const) expect([who, await api(who).stakeholders.list.query({ projectId: P })]).toEqual([who, { canManage: false, me: [], rows: [], drafts: [] }]);
  });

  it('assessments are the managers’ alone, and each is a new row', async () => {
    const khalid = (await api('hana').stakeholders.list.query({ projectId: P })).rows.find((r) => r.person?.name === 'Khalid Mansour')!;
    await api('hana').stakeholders.assess.mutate({ stakeholderId: khalid.id, attitude: 'neutral', engagementNow: 'low', engagementWanted: 'medium', needs: null, approach: null });
    await api('layla').stakeholders.assess.mutate({ stakeholderId: khalid.id, attitude: 'supportive', engagementNow: 'medium', engagementWanted: 'medium', needs: null, approach: null });
    expect((await api('layla').stakeholders.assessments.query({ stakeholderId: khalid.id })).assessments.map((a) => [a.attitude, a.assessedBy])).toEqual([
      ['supportive', 'Layla Haddad'],
      ['neutral', 'Hana Aziz'],
    ]);
    // The row says that there is more to read, and only where there is.
    const { rows } = await api('layla').stakeholders.list.query({ projectId: P });
    expect(rows.find((r) => r.id === khalid.id)!.assessment).toMatchObject({ attitude: 'supportive', earlier: true });
    expect(rows.find((r) => r.person?.name === 'Salma Rahman')!.assessment).toMatchObject({ earlier: false });
    for (const who of ['yousef', 'omar', 'salma'] as const) {
      await expect(api(who).stakeholders.assess.mutate({ stakeholderId: khalid.id, attitude: 'opposed', engagementNow: null, engagementWanted: null, needs: null, approach: null })).rejects.toSatisfy(refused);
      await expect(api(who).stakeholders.assessments.query({ stakeholderId: khalid.id })).rejects.toSatisfy(refused);
    }
  });
});

describe('where somebody stands is never told to them', () => {
  const list = async (who: Who) => api(who).stakeholders.list.query({ projectId: P });
  const hanas = async (who: Who) => (await list(who)).rows.find((r) => r.person?.id === PEOPLE.hana)!;
  const words = { attitude: 'supportive', engagementNow: 'low', engagementWanted: 'high', needs: 'More time for the plan.', approach: 'A walk after lunch.' } as const;

  it('not to the co-manager, who reads everybody else’s: her own line says neither her place nor that anything is written', async () => {
    const before = await hanas('hana');
    const row = await hanas('layla');
    await api('layla').stakeholders.update.mutate({ id: row.id, version: row.version, ratings: { role: row.role, influence: 'high', interest: 'high', relationshipOwnerId: null } });
    for (const attitude of ['neutral', 'supportive'] as const) await api('layla').stakeholders.assess.mutate({ stakeholderId: row.id, ...words, attitude });
    expect(await hanas('layla')).toMatchObject({ influence: 'high', interest: 'high', quarter: 'manage_closely', assessment: { ...words, earlier: true } });
    const read = await hanas('hana');
    expect(read).toEqual({ ...before, version: read.version });
    expect(read).toMatchObject({ influence: null, interest: null, quarter: null, assessment: null });
    expect((await api('hana').stakeholders.assessments.query({ stakeholderId: row.id })).assessments).toEqual([]);
    expect((await api('layla').stakeholders.assessments.query({ stakeholderId: row.id })).assessments).toHaveLength(2);
    // It says which line is hers, and Layla, who has none, reads of herself too.
    expect([(await list('hana')).me, (await list('layla')).me, (await list('omar')).me]).toEqual([[PEOPLE.hana], [PEOPLE.layla], [PEOPLE.omar]]);
    const salma = (all: Awaited<ReturnType<typeof list>>) => all.rows.find((r) => r.person?.id === PEOPLE.salma);
    expect(salma(await list('hana'))).toEqual(salma(await list('layla')));
    // The figures under Health count it for Layla, and leave Hana out for Hana.
    const less = async (who: Who) => (await api(who).status.health.query({ projectId: P })).rings.flatMap((r) => r.checks).find((c) => c.key === 'engagement_gaps')!.count;
    expect(await less('layla')).toBe((await less('hana')) + 1);
  });

  it('and she writes none of it herself: what she corrects of her line leaves the place she was given', async () => {
    const row = await hanas('hana');
    const ratings = { role: 'Runs the plan with Layla', influence: null, interest: null, relationshipOwnerId: null };
    await expect(api('hana').stakeholders.assess.mutate({ stakeholderId: row.id, ...words })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('hana').stakeholders.update.mutate({ id: row.id, version: row.version, ratings: { ...ratings, interest: 'low' } })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await api('hana').stakeholders.update.mutate({ id: row.id, version: row.version, ratings });
    expect(await hanas('hana')).toMatchObject({ role: ratings.role, influence: null, interest: null });
    expect(await hanas('layla')).toMatchObject({ role: ratings.role, influence: 'high', interest: 'high', assessment: words });
    // Set aside and added again, her line is still hers.
    await api('hana').registers.setAside.mutate({ table: 'stakeholder', id: row.id, version: (await hanas('hana')).version, reason: 'Written twice.' });
    const add = (influence: 'high' | null) => api('hana').stakeholders.add.mutate({ projectId: P, who: { kind: 'person', personId: PEOPLE.hana }, ratings: { ...ratings, influence } });
    await expect(add('high')).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await add(null);
    expect((await api('hana').stakeholders.assessments.query({ stakeholderId: row.id })).assessments).toEqual([]);
  });

  it('nor in a change proposed to her line, which says the rest of it and that it is about her, but not why', async () => {
    const row = await hanas('layla');
    const propose = (changes: Record<string, string>) =>
      owner.query(
        "insert into register_proposal (id, org_id, project_id, subject_table, subject_id, read_version, action, changes, reason, origin, created_by) values (gen_random_uuid(), $1, $2, 'stakeholder', $3, $4, 'change', $5, 'The minutes say so.', 'code', $6)",
        [DEMO.org, P, row.id, row.version, changes, DEMO.users.layla.id],
      );
    await propose({ role: 'Plans the work', influence: 'low' });
    await propose({ influence: 'medium' });
    const read = async (who: Who) => (await api(who).registers.proposals.query({ projectId: P })).proposals.filter((p) => p.subjectId === row.id).map((p) => [p.changes, Object.keys(p.now!).sort(), p.reason, p.ofReader]);
    const all = ['influence', 'interest', 'relationship_owner_id', 'role'];
    expect((await read('layla')).sort((a, b) => Object.keys(a[0]!).length - Object.keys(b[0]!).length)).toEqual([[{ influence: 'medium' }, all, 'The minutes say so.', false], [{ role: 'Plans the work', influence: 'low' }, all, 'The minutes say so.', false]]);
    expect(await read('hana')).toEqual([[{ role: 'Plans the work' }, ['relationship_owner_id', 'role'], null, true]]);
    await owner.query('delete from register_proposal where subject_id = $1', [row.id]);
  });
});

describe('the matrix, the communication plan and the quality checks', () => {
  it('team members and the sponsor read every confirmed letter; only the managers set one', async () => {
    for (const who of ['layla', 'yousef', 'omar'] as const) expect([who, (await api(who).matrix.letters.query({ projectId: P })).letters.length]).toEqual([who, 24]);
    for (const who of NO_READERS) expect((await api(who).matrix.letters.query({ projectId: P })).letters).toEqual([]);
    const subject = { kind: 'activity' as const, activity: 'Progress report every two weeks' };
    await expect(api('yousef').matrix.setLetter.mutate({ projectId: P, subject, personId: PEOPLE.yousef, letter: 'C' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await api('hana').matrix.setLetter.mutate({ projectId: P, subject, personId: PEOPLE.yousef, letter: 'C' });
    await api('hana').matrix.setLetter.mutate({ projectId: P, subject, personId: PEOPLE.salma, letter: 'C' });
    // People who hold the same letter stand in the order they were given it, as the plan's document lists them, also once a row was written again.
    await owner.query("update raci_assignment set why = why where project_id = $1 and person_id = $2 and activity = 'Progress report every two weeks'", [P, PEOPLE.yousef]);
    const letters = (await api('yousef').matrix.letters.query({ projectId: P })).letters.filter((l) => l.subject === 'Progress report every two weeks');
    expect(letters.map((l) => [l.person.name, l.letter])).toEqual([['Layla Haddad', 'A'], ['Hana Aziz', 'R'], ['Yousef Karim', 'C'], ['Salma Rahman', 'C']]);
    await api('hana').matrix.setLetter.mutate({ projectId: P, subject, personId: PEOPLE.yousef, letter: null });
    expect((await api('omar').matrix.letters.query({ projectId: P })).letters).toHaveLength(24);
  });

  it('communication items reach a team member they own or are named in, the sponsor in full, and the obligation stays with the managers', async () => {
    expect((await api('yousef').communication.items.query({ projectId: P })).items.map((i) => [i.what, i.named.length])).toEqual([['Team stand-up', 5]]);
    const omar = await api('omar').communication.items.query({ projectId: P });
    expect(omar.items.map((i) => i.what)).toContain('Notify the Client of any personal data breach');
    expect(omar.items.every((i) => i.obligation === null && i.why === null)).toBe(true);
    for (const who of NO_READERS) expect((await api(who).communication.items.query({ projectId: P })).items).toEqual([]);
    const item = omar.items.find((i) => i.what === 'Team stand-up')!;
    await expect(
      api('yousef').communication.update.mutate({
        id: item.id,
        version: item.version,
        item: { what: 'Stand-up', audiencePartyId: null, audienceGroup: 'Delivery team', purpose: null, frequency: 'Daily', channel: null, ownerPersonId: PEOPLE.yousef, namedPersonIds: [], kind: 'meeting', language: null, obligationFactId: null, sharing: 'internal' },
      }),
    ).rejects.toSatisfy(refused);
  });

  it('a team member reads the checks of the deliverables where they hold R or A; the managers record them, and whoever records one checked it', async () => {
    expect((await api('yousef').quality.checks.query({ projectId: P })).checks.map((c) => c.subject)).toEqual(['Solution design document']);
    expect((await api('omar').quality.checks.query({ projectId: P })).checks).toHaveLength(2);
    for (const who of NO_READERS) expect((await api(who).quality.checks.query({ projectId: P })).checks).toEqual([]);
    const check = (await api('layla').quality.checks.query({ projectId: P })).checks.find((c) => c.subject === 'Solution design document')!;
    await expect(api('yousef').quality.record.mutate({ id: check.id, version: check.version, status: 'passed', checkedOn: null, evidence: { acceptanceId: null, documentId: null, note: null } })).rejects.toSatisfy(refused);
    await expect(api('layla').quality.record.mutate({ id: check.id, version: check.version, status: 'passed', checkedOn: '2027-03-11', evidence: { acceptanceId: null, documentId: null, note: null } })).rejects.toSatisfy(
      (e) => code(e) === 'BAD_REQUEST',
    );
    await api('layla').quality.record.mutate({ id: check.id, version: check.version, status: 'passed', checkedOn: null, evidence: { acceptanceId: null, documentId: null, note: 'Signed off at the workshop.' } });
    expect((await api('yousef').quality.checks.query({ projectId: P })).checks[0]).toMatchObject({ status: 'passed', checkedBy: 'Layla Haddad', checkedOn: TODAY, evidenceNote: 'Signed off at the workshop.' });
  });
});

describe('budget lines and costs', () => {
  it('the managers read the seeded lines and costs, typed by Hana Aziz: SAR 406,500.00 spent of SAR 3,600,000.00', async () => {
    const { lines, costs } = await api('layla').budget.lines.query({ projectId: P });
    expect(lines.map((l) => [l.name, l.plannedMinor, l.spentMinor, l.taskName])).toEqual([
      ['Start-up', '12000000', '11850000', 'Start-up'],
      ['Design', '48000000', '28800000', 'Design'],
      ['Build and integrate', '135000000', '0', 'Build and integrate'],
      ['Hosting (Bayan Hosting)', '42000000', '0', 'Production environment ready'],
      ['Testing', '54000000', '0', 'Testing'],
      ['Training and go-live', '33000000', '0', 'Training and go-live'],
      ['Warranty and handover', '36000000', '0', 'Warranty and handover'],
    ]);
    expect(lines.reduce((sum, l) => sum + BigInt(l.plannedMinor), 0n)).toBe(360_000_000n);
    expect(costs.reduce((sum, c) => sum + BigInt(c.amountMinor), 0n)).toBe(40_650_000n);
    expect(costs.map((c) => [c.incurredOn, c.description, c.typedBy]).sort()).toEqual([
      ['2027-01-31', 'Design costs for January', 'Hana Aziz'],
      ['2027-01-31', 'Start-up costs for January', 'Hana Aziz'],
      ['2027-02-28', 'Design costs for February', 'Hana Aziz'],
    ]);
    expect(costs[0]!.incurredOn).toBe('2027-02-28');
  });

  it('everyone else is refused, the sponsor included', async () => {
    for (const who of ['yousef', 'omar', ...NO_READERS] as const) {
      await expect(api(who).budget.lines.query({ projectId: P })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
      await expect(
        api(who).budget.addCost.mutate({ projectId: P, cost: { lineId: FIXTURE.risk('hosting'), amountMinor: '100', incurredOn: TODAY, description: 'x', reference: null } }),
      ).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    }
  });

  it('a manager types, changes and removes a cost and a line; names do not repeat, ignoring case and spacing', async () => {
    const design = (await api('hana').budget.lines.query({ projectId: P })).lines.find((l) => l.name === 'Design')!;
    const cost = await api('hana').budget.addCost.mutate({
      projectId: P,
      cost: { lineId: design.id, amountMinor: '6400000', incurredOn: '2027-03-07', description: 'Design tools for March', reference: 'INV-0311' },
    });
    expect((await api('layla').budget.lines.query({ projectId: P })).lines.find((l) => l.id === design.id)!.spentMinor).toBe('35200000');
    await api('hana').budget.updateCost.mutate({
      id: cost.id,
      version: cost.version,
      cost: { lineId: design.id, amountMinor: '-200000', incurredOn: '2027-03-07', description: 'Credit for a returned licence', reference: null },
    });
    expect((await api('layla').budget.lines.query({ projectId: P })).lines.find((l) => l.id === design.id)!.spentMinor).toBe('28600000');
    // What hasn't been spent yet is no cost: today is 10 March 2027.
    const ahead = { lineId: design.id, amountMinor: '100', incurredOn: '2027-03-11', description: 'Not spent yet', reference: null };
    await expect(api('hana').budget.addCost.mutate({ projectId: P, cost: ahead })).rejects.toSatisfy((e) => message(e) === 'dateInFuture');
    await expect(api('hana').budget.updateCost.mutate({ id: cost.id, version: cost.version + 1, cost: ahead })).rejects.toSatisfy((e) => message(e) === 'dateInFuture');
    await api('hana').budget.removeCost.mutate({ id: cost.id, version: cost.version + 1 });
    expect((await api('layla').budget.lines.query({ projectId: P })).lines.find((l) => l.id === design.id)!.spentMinor).toBe('28800000');
    await expect(
      api('layla').budget.addLine.mutate({ projectId: P, line: { name: ' design', category: null, role: null, plannedMinor: '100', taskId: null } }),
    ).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
    await expect(api('layla').budget.removeLine.mutate({ id: design.id, version: design.version })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    const travel = await api('layla').budget.addLine.mutate({ projectId: P, line: { name: 'Travel', category: 'Expenses', role: null, plannedMinor: '1500000', taskId: null } });
    await api('layla').budget.removeLine.mutate({ id: travel.id, version: travel.version });
  });
});

describe('links between records', () => {
  it('a manager links a register entry to a task and removes the link; nobody else does', async () => {
    const { id } = await api('layla').registers.link.mutate({
      projectId: P,
      from: { type: 'register_entry', id: FIXTURE.dependencyHosting },
      to: { type: 'plan_task', id: planId('hosting') },
      relation: 'depends_on',
    });
    expect((await api('omar').registers.entry.query({ entryId: FIXTURE.dependencyHosting })).links.map((l) => l.id)).toEqual([id]);
    await expect(
      api('yousef').registers.link.mutate({ projectId: P, from: { type: 'register_entry', id: FIXTURE.risk('hosting') }, to: { type: 'plan_task', id: planId('m6') }, relation: 'threatens' }),
    ).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api('omar').registers.unlink.mutate({ linkId: id })).rejects.toSatisfy(refused);
    await api('hana').registers.unlink.mutate({ linkId: id });
    expect((await api('layla').registers.entry.query({ entryId: FIXTURE.dependencyHosting })).links).toEqual([]);
  });

  it('a link takes the place of another in one act: neither goes without the other', async () => {
    const from = { type: 'register_entry' as const, id: FIXTURE.dependencyHosting };
    const link = (task: string, instead?: string) => api('layla').registers.link.mutate({ projectId: P, from, to: { type: 'plan_task', id: task }, relation: 'depends_on', instead });
    const links = async () => (await api('layla').registers.entry.query({ entryId: from.id })).links.map((l) => [l.id, l.recordId]);
    const first = await link(planId('hosting'));
    const second = await link(planId('m6'), first.id);
    expect(await links()).toEqual([[second.id, planId('m6')]]);
    // The task is in no project of theirs, so the link can't be made: the one it was to replace stays.
    await expect(link('00000000-0000-7000-8000-000000000000', second.id)).rejects.toThrow();
    expect(await links()).toEqual([[second.id, planId('m6')]]);
    // Somebody took the first off already: nothing is made in its place.
    await expect(link(planId('hosting'), first.id)).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    expect(await links()).toEqual([[second.id, planId('m6')]]);
    await api('layla').registers.unlink.mutate({ linkId: second.id });
  });
});
