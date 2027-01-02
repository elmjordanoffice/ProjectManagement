/**
 * The contract of a project that doesn't exist yet (docs/delivery-and-agile.md section 4.2, decision E187): it goes up once and is
 * read once by code, whoever chose it alone reaches it, and it moves into the project in the change that makes the project, with the
 * people's invitations. What the database holds to by itself is in packages/db/test/new-project-files.test.ts.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEMO } from '@almodeer/db';
import { ORG_HEADER } from '../src/app';
import { lookThrough, NotLookedThrough } from '../src/apart';
import type { ContractSays } from '../src/newProject/contract';
import { baseEnv, signIn } from './helpers';
import { DEPUTY_OFF, deputyOn, refusal, startHarness, WADI_CONTRACT, WADI_GHAIM, type Harness, type Who } from './new-project-setup';

vi.mock('../src/apart', async (given) => {
  const real = await given<typeof import('../src/apart')>();
  return { ...real, lookThrough: vi.fn(real.lookThrough) };
});

let h: Harness;
const cookies = new Map<string, string>();
const fixture = (at: string) => readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..', at));
const ANNEX = fixture('packages/eval/fixtures/demo-2.pdf');

beforeAll(async () => {
  h = await startHarness();
  h.setAi(DEPUTY_OFF);
  for (const who of ['layla', 'salma', 'yousef', 'maha'] as const) cookies.set(who, await signIn(h.built.app, DEMO.users[who].email));
}, 120_000);

afterAll(async () => {
  await h?.close();
});
afterEach(async () => {
  h.setAi(DEPUTY_OFF);
  await h.owner.query('delete from new_project_file where org_id = $1', [DEMO.org]);
});

const send = (who: string, bytes: Buffer = WADI_CONTRACT, name = 'wadi-ghaim-contract.docx', kind = 'contract', headers: Record<string, string> = {}) => {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(bytes)]), name);
  form.append('kind', kind);
  return h.built.app.fetch(new Request('http://localhost:8787/api/new-project/files', { method: 'POST', headers: { cookie: cookies.get(who)!, [ORG_HEADER]: DEMO.org, origin: baseEnv.APP_ORIGIN, ...headers }, body: form }));
};
const kept = async (who: string, ...file: [Buffer?, string?, string?]) => {
  const answer = await send(who, ...file);
  expect(answer.status).toBe(201);
  return (await answer.json()) as ContractSays;
};
const ids = (says: ContractSays) => says.files.map((f) => f.id);
const start = (who: Who, code: string, files: string[], more: Record<string, unknown> = {}) =>
  h.api(who).newProject.create.mutate({ ...WADI_GHAIM, people: [], code, files, invite: true, ...more } as Parameters<ReturnType<Harness['api']>['newProject']['create']['mutate']>[0]);
const count = async (from: string, params: unknown[] = []) => (await h.owner.query<{ n: number }>(`select count(*)::int as n from ${from}`, params)).rows[0]!.n;

describe('sending the contract', () => {
  it('answers with its dates and its details, each with its clause, and makes no document, job or project', async () => {
    const before = [await count('source_document'), await count('job'), await count('project')];
    const says = await kept('layla');
    expect(says.files).toEqual([{ id: expect.any(String), name: 'wadi-ghaim-contract.docx', kind: 'contract', pages: expect.any(Number), clauses: expect.any(Number) }]);
    expect(says.days.map((d) => [d.on, d.places[0]!.clauseRef])).toEqual(expect.arrayContaining([['2027-01-03', '2.1'], ['2027-07-29', '3.4']]));
    // The whole clause of every date comes with it.
    for (const { places } of says.days) for (const place of places) expect(says.clauses[place.passageId]).toContain(place.sentence);
    expect(Object.fromEntries(Object.entries(says.details).map(([key, d]) => [key, [d?.value, d?.clause]]))).toEqual({
      // What its title says the contract is for. The whole title is offered beside it.
      name: ['Wadi Ghaim refill app', null],
      client: ['Wadi Ghaim Pharmacies', '1.1'],
      startsOn: ['2027-01-03', '2.1'],
      finishesOn: ['2027-07-29', '3.4'],
    });
    expect([says.offers.names.map((n) => n.value), says.offers.clients.map((c) => [c.value, c.clause])]).toEqual([['Services agreement: Wadi Ghaim refill app'], [['Wadi Ghaim Pharmacies', '1.1']]]);
    expect(says.ways.map(({ clause, quote }) => [clause, quote])).toEqual([['3.1', 'release'], ['3.2', 'release']]);
    expect([await count('source_document'), await count('job'), await count('project')]).toEqual(before);
    // Pages that offer to start a project know that it waits, and asking them doesn't open it.
    await h.owner.query("update new_project_file set opened_at = now() - interval '3 days' where org_id = $1", [DEMO.org]);
    expect([(await h.api('layla').newProject.access.query()).contractWaits, (await h.api('maha').newProject.access.query()).contractWaits]).toEqual([true, false]);
    expect(await count("new_project_file where org_id = $1 and opened_at < now() - interval '2 days'", [DEMO.org])).toBe(1);
    // It is there when the page is opened again, for the person who chose it and for nobody else.
    expect(await h.api('layla').newProject.kept.query()).toEqual(says);
    for (const who of ['maha', 'faris', 'yousef', 'salma'] as Who[]) expect(await h.api(who).newProject.kept.query(), who).toBeNull();
  });

  it('takes an annex to it, and the same file twice as one', async () => {
    const one = await kept('layla');
    const two = await kept('layla', ANNEX, 'Annex B.pdf', 'annex');
    expect(two.files.map((f) => [f.name, f.kind])).toEqual([['wadi-ghaim-contract.docx', 'contract'], ['Annex B.pdf', 'annex']]);
    expect(two.days.length).toBeGreaterThan(one.days.length);
    expect(await kept('layla', ANNEX, 'Annex B again.pdf', 'annex')).toEqual(two);
    expect(await kept('layla')).toEqual(two);
  });

  it('says why a file can’t be read, and keeps nothing of it', async () => {
    for (const [bytes, name, status, error] of [
      [Buffer.alloc(0), 'empty.pdf', 422, 'empty'],
      [Buffer.from('just words'), 'notes.pdf', 422, 'unsupported'],
      [fixture('packages/documents/test/fixtures/scan.pdf'), 'scan.pdf', 422, 'scanned'],
    ] as const) {
      const answer = await send('layla', bytes as Buffer, name);
      expect([name, answer.status, await answer.json()]).toEqual([name, status, { error }]);
    }
    expect(await h.api('layla').newProject.kept.query()).toBeNull();
    expect(await count('new_project_file where org_id = $1', [DEMO.org])).toBe(0);
  });

  it('says so of one whose words had to be left, and keeps nothing of it', async () => {
    vi.mocked(lookThrough).mockRejectedValueOnce(new NotLookedThrough('contract'));
    const answer = await send('layla');
    expect([answer.status, await answer.json()]).toEqual([422, { error: 'unreadable' }]);
    expect(await count('new_project_file where org_id = $1', [DEMO.org])).toBe(0);
  });

  it('leaves the contract that is there alone when another window sends one, and says so with what is there', async () => {
    const first = await kept('layla');
    const answer = await send('layla', ANNEX, 'another.pdf');
    expect(answer.status).toBe(409);
    expect(await answer.json()).toEqual({ error: 'another', kept: first });
    // An annex whose contract was taken away meanwhile has nothing to join.
    await h.api('layla').newProject.forget.mutate({ file: null });
    const alone = await send('layla', ANNEX, 'Annex B.pdf', 'annex');
    expect([alone.status, await alone.json()]).toEqual([409, { error: 'another', kept: null }]);
  });

  it('is refused to a guest, to a member who may not start projects here, from another site and without an account', async () => {
    expect((await send('salma')).status).toBe(403);
    expect((await send('layla', undefined, undefined, undefined, { origin: 'https://elsewhere.example' })).status).toBe(403);
    expect((await send('layla', undefined, undefined, undefined, { cookie: '' })).status).toBe(401);
    await h.owner.query("update organisation set project_creation = 'listed' where id = $1", [DEMO.org]);
    try {
      expect((await send('yousef')).status).toBe(403);
      expect((await send('maha')).status).toBe(201);
    } finally {
      await h.owner.query("update organisation set project_creation = 'members' where id = $1", [DEMO.org]);
    }
  });

  it('writes no word of it, nor its name, into the log', async () => {
    const lines: string[] = [];
    const spy = vi.spyOn(process.stdout, 'write').mockImplementation((line) => (lines.push(String(line)), true));
    try {
      const says = await kept('layla');
      await send('layla', Buffer.from('just words'), 'secret-notes.pdf', 'annex');
      await start('layla', 'WGL', ids(says));
    } finally {
      spy.mockRestore();
    }
    const all = lines.join('').toLowerCase();
    expect(all).toContain('new_project.file');
    for (const word of ['wadi', 'ghaim', 'pharmac', 'refill', 'secret', '.docx']) expect(all).not.toContain(word);
  });
});

describe('taking it back', () => {
  it('deletes one annex, or all of it, and its stored files go with the next sweep', async () => {
    const says = await kept('layla');
    const both = await kept('layla', ANNEX, 'Annex B.pdf', 'annex');
    const [contract, annex] = ids(both);
    // The contract is never taken out alone.
    expect(await h.api('layla').newProject.forget.mutate({ file: contract! })).toEqual(both);
    // Nobody else takes anything.
    await h.api('maha').newProject.forget.mutate({ file: null });
    expect(await h.api('layla').newProject.kept.query()).toEqual(both);
    expect(await h.api('layla').newProject.forget.mutate({ file: annex! })).toEqual(says);
    expect(await h.api('layla').newProject.forget.mutate({ file: null })).toBeNull();
    const gone = (await h.owner.query<{ file_key: string }>('select file_key from conversation_file_removed')).rows.map((r) => r.file_key);
    expect(gone).toHaveLength(2);
  });
});

describe('a contract that waits', () => {
  it('is said to, for as long as opening it would show it', async () => {
    const waits = async () => (await h.api('layla').newProject.access.query()).contractWaits;
    expect(await waits()).toBe(false);
    await kept('layla');
    expect(await waits()).toBe(true);
    await h.owner.query("update new_project_file set opened_at = now() - interval '14 days' where org_id = $1", [DEMO.org]);
    expect(await waits()).toBe(false);
    expect(await h.api('layla').newProject.kept.query()).toBeNull();
  });
});

describe('starting the project with it', () => {
  it('moves it in as it was read, once, and invites the people with it', async () => {
    const says = await kept('layla');
    const created = await start('layla', 'WGA', ids(says), { people: [...WADI_GHAIM.people] });
    expect(created).toMatchObject({ joined: true, already: false, invited: ['Hana Aziz', 'Reem Khatib'], notInvited: [] });
    // Their links wait on People, and nobody has been told.
    const waiting = await h.api('layla').invitations.list.query({ projectId: created.projectId });
    expect(waiting.map((i) => [i.link.endsWith(`/invite/${i.id}`), i.handedOn])).toEqual([[true, null], [true, null]]);
    expect((await h.owner.query('select id, title, kind, status, language from source_document where project_id = $1', [created.projectId])).rows).toEqual([
      { id: ids(says)[0], title: 'wadi-ghaim-contract', kind: 'contract', status: 'parsed', language: 'en' },
    ]);
    // Nothing of it is parsed again.
    expect(await count("job where kind = 'parse_document' and subject_id = $1", ids(says))).toBe(0);
    expect(await h.api('layla').newProject.kept.query()).toBeNull();
    // The project's own dates are the ones the page showed.
    const { days } = (await h.api('layla').reading.written.query({ projectId: created.projectId }))!;
    expect(days.map((d) => [d.on, d.places.map((p) => [p.clauseRef, p.sentence])])).toEqual(says.days.map((d) => [d.on, d.places.map((p) => [p.clauseRef, p.sentence])]));
  });

  it('has Deputy read it once where Deputy is on, as any contract is read', async () => {
    const says = await kept('layla');
    h.setAi(deputyOn());
    const { projectId } = await start('layla', 'WGD', ids(says));
    expect(await count('extraction_run where project_id = $1', [projectId])).toBe(1);
    await h.built.worker.drain();
    const items = await h.api('layla').reading.items.query({ projectId });
    expect(items.filter((i) => i.kind === 'party').map((i) => [i.fields, i.reviewStatus])).toEqual([
      [{ name: 'Sarab Systems', side: 'supplier' }, 'proposed'],
      [{ name: 'Wadi Ghaim Pharmacies', side: 'client' }, 'proposed'],
    ]);
  });

  it('makes one project and one file of two presses, in one window or two', async () => {
    const says = await kept('layla');
    const both = await Promise.all([start('layla', 'WGT', ids(says)), start('layla', 'WGU', ids(says), { name: 'As the other window has it' })]);
    expect(new Set(both.map((b) => b.projectId)).size).toBe(1);
    expect(both.map((b) => b.already).sort()).toEqual([false, true]);
    // And one that comes later, after an answer that was lost.
    expect(await start('layla', 'WGT', ids(says))).toMatchObject({ projectId: both[0].projectId, already: true, joined: true });
    expect(await count("project where code in ('WGT', 'WGU')")).toBe(1);
    expect(await count('source_document where id = $1', ids(says))).toBe(1);
  });

  it('leaves it where it waits when the project can’t be made', async () => {
    const says = await kept('layla');
    expect(await refusal(start('layla', 'QPP', ids(says)))).toEqual({ code: 'BAD_REQUEST', message: 'codeTaken' });
    const nobody = [{ name: 'Someone', email: null, roleTitle: null, role: 'client_rep' as const }];
    expect(await refusal(start('layla', 'WGF', ids(says), { client: null, people: nobody }))).toEqual({ code: 'BAD_REQUEST', message: 'clientNeeded' });
    expect(await h.api('layla').newProject.kept.query()).toEqual(says);
    expect(await count("project where code = 'WGF'")).toBe(0);
  });

  it('is refused when the files are no longer those that were on the page', async () => {
    const says = await kept('layla');
    await kept('layla', ANNEX, 'Annex B.pdf', 'annex');
    expect(await refusal(start('layla', 'WGC', ids(says)))).toEqual({ code: 'BAD_REQUEST', message: 'filesChanged' });
    expect(await refusal(start('layla', 'WGC', []))).toEqual({ code: 'BAD_REQUEST', message: 'filesChanged' });
    expect(await refusal(start('yousef', 'WGC', ids(says)))).toEqual({ code: 'BAD_REQUEST', message: 'filesChanged' });
  });

  it('for another manager puts the contract into their project, and leaves its reading to them', async () => {
    const says = await kept('maha');
    h.setAi(deputyOn());
    const created = await start('maha', 'WGM', ids(says), { managerId: DEMO.users.layla.id });
    expect(created).toMatchObject({ joined: false, already: false });
    expect(await count('extraction_run where project_id = $1', [created.projectId])).toBe(0);
    expect((await h.api('layla').reading.written.query({ projectId: created.projectId }))!.days).toHaveLength(says.days.length);
  });

  it('names whoever could not be invited, and makes the project all the same', async () => {
    await h.owner.query("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'guest') on conflict do nothing", [DEMO.org, DEMO.users.reem.id]);
    // Reem is a guest here: a member may not bring her onto our own side.
    const people = [
      { name: 'Reem Khatib', email: DEMO.users.reem.email, roleTitle: null, role: 'team' },
      { name: 'Yousef Karim', email: DEMO.users.yousef.email, roleTitle: null, role: 'team' },
    ];
    const created = await start('layla', 'WGN', [], { people });
    expect([created.invited, created.notInvited]).toEqual([['Yousef Karim'], ['Reem Khatib']]);
    expect(await count('person where project_id = $1', [created.projectId])).toBe(3);
  });
});
