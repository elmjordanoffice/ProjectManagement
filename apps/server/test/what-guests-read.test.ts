/**
 * What reaches the browser of a client, a vendor and an observer (docs/prd.md section 3.2): a client or a vendor is
 * told what they wait for and the contract's date, and never that something of ours is late, which of our work stands
 * behind it or whose it is; an observer reads no commitment. Every route that answers for a project is asked as each of
 * them, so a page added later is asked too. The demo is on 10 March 2027, with our two designs and the acceptance that
 * waits for them past their dates.
 */
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createDb, createPool, DEMO, withContext, type Tx } from '@almodeer/db';
import { twoListsOf } from '@almodeer/domain';
import { readXlsx } from '@almodeer/documents';
import { OTHER, prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { partyCommitments, partyHead, withDaysOff } from '../src/commitments/party';
import { loadEnv } from '../src/env';
import { appRouter } from '../src/router';
import { baseEnv, client as clientFor, code, signIn } from './helpers';

const TODAY = '2027-03-10';
const P = DEMO.project;
const WHO = ['layla', 'salma', 'rami', 'faris', 'omar', 'yousef'] as const;
type Who = (typeof WHO)[number];
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);

interface Piece {
  id: string;
  name: string;
  late: boolean;
  /** The parties whose people have it. */
  by: (string | null)[];
  to: string | null;
}
let pieces: Piece[];
const parties = {} as Record<'salma' | 'rami', string>;

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await owner.query('delete from job where org_id = $1', [DEMO.org]);
  for (const who of WHO) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  const list = await api('layla').commitments.list.query({ projectId: P });
  const partyOf = new Map(list.people.map((p) => [p.id, p.partyId]));
  pieces = list.commitments.map((c) => ({ id: c.taskId, name: c.name, late: c.overdue, by: c.owners.map((o) => partyOf.get(o.personId) ?? null), to: c.owedToPartyId }));
  for (const who of ['salma', 'rami'] as const) parties[who] = partyOf.get(DEMO.people[who])!;
}, 90_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

/** What every route that takes a project answers this person, by the route's name; one that refuses them has none. */
async function everythingFor(who: Who): Promise<Map<string, unknown>> {
  const routes = Object.entries((appRouter as unknown as { _def: { procedures: Record<string, { _def: { type: string } }> } })._def.procedures).filter(([, r]) => r._def.type === 'query');
  expect(routes.length).toBeGreaterThan(100);
  const told = new Map<string, unknown>();
  const ask = async (name: string, input: Record<string, unknown>, as = name) => {
    const [router, route] = name.split('.') as [string, string];
    try {
      told.set(as, await (api(who) as unknown as Record<string, Record<string, { query: (input: unknown) => Promise<unknown> }>>)[router]![route]!.query(input));
    } catch (e) {
      expect([as, code(e)]).not.toEqual([as, 'INTERNAL_SERVER_ERROR']);
    }
  };
  for (const [name] of routes) await ask(name, { projectId: P });
  for (const space of ['today', 'plan', 'run'] as const) await ask('since.list', { projectId: P, space }, `since.list ${space}`);
  // The words of our two late designs and of who has them.
  for (const query of ['design', 'prototype', 'Yousef', 'Dana']) {
    await ask('search.find', { projectId: P, query, browse: [] }, `search.find ${query}`);
    // The documents shared with them say "Go-live" and "Project kick-off" themselves.
    const found = told.get(`search.find ${query}`) as { hits: { kind: string }[] };
    told.set(`search.find ${query}`, found.hits.filter((h) => h.kind !== 'passage' && h.kind !== 'document'));
  }
  // So do their covers on the shelf. The cover of any other document stays, and is looked through.
  const shelf = told.get('shelf.covers') as { covers: Record<string, unknown> } | undefined;
  if (shelf) {
    const party = who === 'salma' || who === 'rami' ? parties[who] : DEMO.partyClient;
    const shared = (await owner.query<{ id: string }>('select id from source_document where project_id = $1 and $2::uuid = any (shared_with_parties)', [P, party])).rows.map((r) => r.id);
    told.set('shelf.covers', { ...shelf, covers: Object.fromEntries(Object.entries(shelf.covers).filter(([id]) => !shared.some((s) => id.includes(s)))) });
  }
  return told;
}

/** Where a value says that one of `ours` is late: by a mark, by how many days, or as what holds something up. */
function saysLate(value: unknown, ours: ReadonlySet<string>, at = ''): string[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => saysLate(v, ours, `${at}[${i}]`));
  if (value === null || typeof value !== 'object') return [];
  const o = value as Record<string, unknown>;
  const it = [o.taskId, o.id].some((id) => typeof id === 'string' && ours.has(id));
  const late = o.overdue === true || o.late === true || [o.lateBy, o.daysLate, o.daysAfter].some((n) => typeof n === 'number' && n > 0);
  return [...(it && late ? [`${at}: ${JSON.stringify(o).slice(0, 160)}`] : []), ...Object.entries(o).flatMap(([k, v]) => saysLate(v, ours, `${at}.${k}`))];
}

/** The counts in a value of what waits for, or stands before, a piece of work: how many, whichever they are. */
function countsOfWork(value: unknown, at = ''): string[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => countsOfWork(v, `${at}[${i}]`));
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([k, v]) => [...(['needs', 'downstream', 'holds', 'more', 'behind'].includes(k) && typeof v === 'number' && v > 0 ? [`${at}.${k}`] : []), ...countsOfWork(v, `${at}.${k}`)]);
}

async function spreadsheet(who: Who): Promise<string[][]> {
  const { url } = await api(who).transfer.commitmentsExportLink.mutate({ projectId: P, language: 'en' });
  const res = await built.app.fetch(new Request(new URL(url, baseEnv.APP_ORIGIN), { headers: { cookie: cookies[who] } }));
  expect(res.status).toBe(200);
  const read = readXlsx(new Uint8Array(await res.arrayBuffer()));
  if (!read.ok) throw new Error(read.reason);
  return read.sheets[0]!.rows.map((r) => r.map((c) => JSON.stringify(c.value ?? '')));
}

describe('a client and a vendor', () => {
  it.each(['salma', 'rami'] as const)('%s is never told that something of ours is late, nor which of our work theirs waits for', async (who) => {
    const theirs = (p: Piece) => p.by.includes(parties[who]);
    const ours = pieces.filter((p) => !theirs(p));
    const unnamed = ours.filter((p) => p.to !== parties[who]).map((p) => p.name);
    /** Which of our own names stand in a text, once the names they may read are out of it: "User acceptance testing" is inside "User acceptance testing complete". */
    const namesIn = (value: unknown) => {
      const text = pieces.filter((p) => !unnamed.includes(p.name)).reduce((left, p) => left.replaceAll(p.name, ''), JSON.stringify(value));
      return unnamed.filter((name) => text.includes(name));
    };
    // The demo has both: late work of ours that is owed to nobody, and for the client a late milestone that is owed to them.
    expect(ours.filter((p) => p.late && unnamed.includes(p.name)).map((p) => p.name)).toEqual(expect.arrayContaining(['Write the solution design document', 'UX design and clickable prototype']));

    const told = await everythingFor(who);
    expect([...told.keys()]).toEqual(expect.arrayContaining(['commitments.party', 'commitments.between', 'today.project', 'matters.list', 'since.list today', 'search.find design']));
    expect([...told].flatMap(([route, answer]) => namesIn(answer).map((name) => `${route}: ${name}`))).toEqual([]);
    const ids = new Set(ours.map((p) => p.id));
    expect([...told].flatMap(([route, answer]) => saysLate(answer, ids, route))).toEqual([]);

    const sheet = await spreadsheet(who);
    expect(namesIn(sheet)).toEqual([]);
    for (const row of sheet.filter((r) => ours.some((p) => r[0] === JSON.stringify(p.name)))) expect(row).not.toContain('"Late"');
  });

  it.each(['salma', 'rami'] as const)('%s is sent neither the id nor any count of a task but those they owe or are owed', async (who) => {
    const { commitments, links } = await api(who).commitments.party.query({ projectId: P });
    const theirs = new Set(commitments.map((c) => c.taskId));
    const tasks = (await owner.query<{ id: string; name: string }>('select id, name from plan_task where project_id = $1', [P])).rows;
    const rest = tasks.filter((t) => !theirs.has(t.id));
    expect(rest.length).toBeGreaterThan(20);
    const told = await everythingFor(who);
    expect([...told].flatMap(([route, answer]) => rest.filter((t) => JSON.stringify(answer).includes(t.id)).map((t) => `${route}: ${t.name}`))).toEqual([]);
    // One count of our work is theirs to know: how many pieces of it come before theirs (docs/ui/pages/roles.md section 3), on their commitments and on Today. How many wait behind anything isn't.
    expect([...told].flatMap(([route, answer]) => countsOfWork(answer, route)).filter((at) => !/^(commitments\.(party\.commitments|between\.youOwe)|today\.project\.guest\.owes)\[\d+\]\.needs$/.test(at))).toEqual([]);
    // How many documents and people the project has is said of those they can open.
    const [{ documentCount, peopleCount }, documents, people] = (['projects.get', 'projects.documents', 'projects.people'] as const).map((route) => told.get(route)) as [{ documentCount: number; peopleCount: number }, unknown[], { parties: { people: unknown[] }[] }];
    expect({ documentCount, peopleCount }).toEqual({ documentCount: documents.length, peopleCount: people.parties.flatMap((p) => p.people).length });
    // What holds a piece up, and what stands before and after it, is in the same answer.
    for (const c of commitments) if (c.relation === 'owes') expect(c.heldUpBy.filter((h) => !theirs.has(h.taskId))).toEqual([]);
    expect(links.filter((l) => !theirs.has(l.predecessorId) || !theirs.has(l.successorId))).toEqual([]);
  });

  it('are told what they wait for, how much of it is ours and the contract’s date', async () => {
    const { commitments } = await api('salma').commitments.party.query({ projectId: P });
    const accepted = commitments.find((c) => c.name === 'Solution design accepted')!;
    expect(accepted).toMatchObject({ relation: 'owed', due: '2027-03-07', agreed: false, kept: false, needsYou: true });
    const review = commitments.find((c) => c.name === 'Client review of the design')!;
    expect(review).toMatchObject({ relation: 'owes', due: '2027-02-28', overdue: false, waitsToStart: true, needs: 2, heldUpBy: [] });
    const vendor = await api('rami').commitments.party.query({ projectId: P });
    expect(vendor.commitments).toEqual([expect.objectContaining({ name: 'Production environment ready', relation: 'owes', needs: 1 })]);
  });

  it('read a report that gives our dates and never says that something of ours is late', async () => {
    const layla = api('layla').reports;
    const { id } = await layla.create.mutate({ projectId: P, language: 'both', kind: 'client_progress', audience: 'client', milestoneTaskId: null });
    const page = await layla.get.query({ projectId: P, id, locale: 'en' });
    const lines = (at: 0 | 1, key: string) => page.laid![at]!.blocks.find((b) => b.key === key)!.lines.map((x) => x.text);
    // Owed to them and past its date: it is in the report by its date, in both lists, and said not to be done yet, by no number of days.
    for (const key of ['milestones', 'we_owe']) expect(lines(0, key)).toContain('Solution design accepted: due 7 March 2027 (Annex B, M2). Not done yet.');
    expect([0, 1].flatMap((at) => ['milestones', 'we_owe'].flatMap((key) => lines(at as 0 | 1, key))).filter((x) => /\blate\b|متأخر/i.test(x))).toEqual([]);
    // Nor by a mark in what is stored, or in the drawing of the milestones.
    const { content } = (await owner.query<{ content: { blocks: { key: string }[] } }>('select content from outgoing where id = $1', [id])).rows[0]!;
    expect(JSON.stringify(content.blocks.filter((b) => b.key === 'milestones' || b.key === 'we_owe'))).not.toMatch(/"late"(?!:false)/);
    // The manager still reads beside the draft when it is now expected.
    expect(page.notes!.blocks.find((n) => n.block === 'milestones')!.notes[0]!.text).toBe('Solution design accepted is due 7 March 2027 and now comes 4 April 2027 if the rest goes to plan.');
    await layla.cancel.mutate({ id, version: page.version! });
  });

  it('hear of a change to their own work, and of none to ours', async () => {
    await api('salma').since.list.query({ projectId: P, space: 'today' });
    await owner.query("update last_seen set seen_at = now() - interval '1 day' where project_id = $1", [P]);
    const plan = await api('layla').plan.get.query({ projectId: P });
    for (const name of ['UX design and clickable prototype', 'Anonymised test data from the client']) {
      const t = plan.tasks.find((x) => x.name === name)!;
      await api('layla').plan.updateTask.mutate({ taskId: t.id, version: t.version, deadline: '2027-05-02', deadlineSource: 'Clause 4.2' });
    }
    const { lines } = await api('salma').since.list.query({ projectId: P, space: 'today' });
    expect(lines.filter((l) => l.kind === 'task_changed').map((l) => l.task)).toEqual(['Anonymised test data from the client']);
  });

  describe('a date the contract sets on a day off', () => {
    // Annex B, B.5 gives 15 May, a Saturday: the Schedule holds the working day before it. The client's own piece is given the same clause here.
    const SATURDAY = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const THEIRS = { salma: 'Anonymised test data from the client', rami: 'Production environment ready' } as const;
    const idOf = (who: keyof typeof THEIRS) => pieces.find((p) => p.name === THEIRS[who])!.id;
    const pieceOf = async (who: keyof typeof THEIRS) => (await api(who).commitments.between.query({ projectId: P })).youOwe.find((p) => p.taskId === idOf(who))!;
    let before: { id: string; deadline: string | null; deadline_source: string | null }[];
    let shared: { id: string; shared_with_parties: string[] }[];

    beforeAll(async () => {
      before = (await owner.query('select id, deadline::text, deadline_source from plan_task where id = any($1)', [[idOf('salma'), idOf('rami')]])).rows;
      shared = (await owner.query('select id, shared_with_parties from source_document where project_id = $1', [P])).rows;
      await owner.query("update plan_task set deadline = '2027-05-13', deadline_source = 'Annex B, B.5' where id = $1", [idOf('salma')]);
    });
    afterEach(async () => {
      for (const d of shared) await owner.query('update source_document set shared_with_parties = $2 where id = $1', [d.id, d.shared_with_parties]);
    });
    afterAll(async () => {
      for (const t of before) await owner.query('update plan_task set deadline = $2, deadline_source = $3 where id = $1', [t.id, t.deadline, t.deadline_source]);
    });

    it.each(['salma', 'rami'] as const)('is the contract’s own day to %s, who can read the clause, on every page that says it', async (who) => {
      expect(await pieceOf(who)).toMatchObject({ due: '2027-05-13', otherDue: null, off: SATURDAY });
      const { commitments } = await api(who).commitments.party.query({ projectId: P });
      expect(commitments.find((c) => c.taskId === idOf(who))).toMatchObject({ due: '2027-05-13', off: SATURDAY });
      expect(commitments.filter((c) => 'off' in c).map((c) => c.name)).toEqual([THEIRS[who]]);
      // The day is all that is told of it: neither where it was entered from nor anything of the clause.
      expect(Object.keys((await pieceOf(who)).off!).sort()).toEqual(['by', 'holiday', 'on']);
    });

    it.each(['salma', 'rami'] as const)('is the working day alone to %s once the annex isn’t shared with their side, and says nothing of a clause', async (who) => {
      await owner.query('update source_document set shared_with_parties = array_remove(shared_with_parties, $2) where project_id = $1', [P, parties[who]]);
      const without = await pieceOf(who);
      expect(without.due).toBe('2027-05-13');
      // It is the same, field for field, as when the date names no clause at all.
      const source = (await owner.query<{ deadline_source: string | null }>('select deadline_source from plan_task where id = $1', [idOf(who)])).rows[0]!.deadline_source;
      try {
        await owner.query('update plan_task set deadline_source = null where id = $1', [idOf(who)]);
        const plain = await pieceOf(who);
        expect(Object.keys(without)).toEqual(Object.keys(plain));
        expect({ ...without, version: 0 }).toEqual({ ...plain, version: 0 });
      } finally {
        await owner.query('update plan_task set deadline_source = $2 where id = $1', [idOf(who), source]);
      }
      const told = JSON.stringify([without, (await api(who).commitments.party.query({ projectId: P })).commitments]);
      expect(told).not.toMatch(/2027-05-15|"off"|holiday|B\.5|Annex|source/i);
    });

    /** Their row of the spreadsheet: the day, and what stands beside it of where that day comes from. */
    const cellsOf = async (who: Who, name: string) => {
      const [head, ...rows] = await spreadsheet(who);
      const row = rows.find((r) => r.includes(JSON.stringify(name)))!;
      return ['Due', 'Due date from'].map((column) => JSON.parse(row[head!.indexOf(JSON.stringify(column))]!) as unknown);
    };
    const foundOf = async (who: Who, name: string) => (await api(who).search.find.query({ projectId: P, query: name, browse: [] })).hits.find((h) => h.kind === 'commitment' && h.name === name);

    it.each(['salma', 'rami'] as const)('is the contract’s own day in the spreadsheet and the search of %s too, and the working day alone, without a word of a contract, once the annex isn’t shared', async (who) => {
      const name = THEIRS[who];
      expect(await cellsOf(who, name)).toEqual([{ date: '2027-05-13' }, 'Due 15 May 2027 (a Saturday, so by 13 May)']);
      expect(await foundOf(who, name)).toMatchObject({ due: '2027-05-13', off: SATURDAY });
      await owner.query('update source_document set shared_with_parties = array_remove(shared_with_parties, $2) where project_id = $1', [P, parties[who]]);
      expect(await cellsOf(who, name)).toEqual([{ date: '2027-05-13' }, '']);
      const without = await foundOf(who, name);
      expect(without).toMatchObject({ due: '2027-05-13', agreed: false });
      expect(Object.keys(without!)).not.toContain('off');
    });

    it('is the contract’s own day in the team’s spreadsheet and search, and the working day alone to one of the team who can’t read the clause', async () => {
      const name = THEIRS.rami;
      const annexes = (await owner.query<{ id: string; shared_with_roles: string[] }>("select id, shared_with_roles::text[] from source_document where project_id = $1 and kind = 'annex'", [P])).rows;
      try {
        for (const [roles, off] of [[['team'], true], [[], false]] as const) {
          await owner.query("update source_document set shared_with_roles = $2::project_role[] where project_id = $1 and kind = 'annex'", [P, roles]);
          for (const who of ['layla', 'yousef'] as const) {
            const reads = off || who === 'layla';
            expect([who, off, await cellsOf(who, name)]).toEqual([who, off, [{ date: '2027-05-13' }, reads ? 'Due 15 May 2027 (a Saturday, so by 13 May)' : 'the date in the contract']]);
            // By its owner's name, since by its own it is found as a task.
            const hit = (await api(who).search.find.query({ projectId: P, query: 'Rami', browse: [] })).hits.find((h) => h.kind === 'commitment' && h.name === name);
            expect([who, off, hit && 'off' in hit ? hit.off : null]).toEqual([who, off, reads ? SATURDAY : null]);
          }
        }
      } finally {
        for (const d of annexes) await owner.query('update source_document set shared_with_roles = $2::project_role[] where id = $1', [d.id, d.shared_with_roles]);
      }
    });

    it('is the working day alone where the clause named isn’t in the contract, or can’t be read', async () => {
      await owner.query("update plan_task set deadline_source = 'Annex B, B.99' where id = $1", [idOf('rami')]);
      try {
        const piece = await pieceOf('rami');
        expect([piece.due, 'off' in piece]).toEqual(['2027-05-13', false]);
      } finally {
        await owner.query("update plan_task set deadline_source = 'Annex B, B.5' where id = $1", [idOf('rami')]);
      }
      // The reading of the days off fails: the pieces come as they are, and nothing is refused.
      const reader = readerOf(DEMO.users.rami.id, DEMO.org);
      const read = await rowsOf(reader);
      const failing = { ...reader, db: { transaction: () => Promise.reject(new Error('no connection')) } as unknown as typeof reader.db };
      expect(await withDaysOff(failing, P, read)).toEqual(read.rows);
      expect((await withDaysOff(reader, P, read)).filter((r) => 'off' in r)).toHaveLength(1);
    });

    it('is told to nobody of another organisation or project', async () => {
      const read = await rowsOf(readerOf(DEMO.users.rami.id, DEMO.org));
      const other = readerOf(OTHER.pm.id, OTHER.org);
      expect(await withDaysOff(other, P, read)).toEqual(read.rows);
      expect(await withDaysOff(other, OTHER.project, read)).toEqual(read.rows);
      // The clause named by a task of one project is looked for in no other.
      expect(await withDaysOff(readerOf(DEMO.users.rami.id, DEMO.org), OTHER.project, read)).toEqual(read.rows);
      const cookie = await signIn(built.app, OTHER.pm.email);
      for (const org of [OTHER.org, DEMO.org]) expect(await clientFor(built.app, cookie, org).commitments.between.query({ projectId: P }).then(() => null, code)).not.toBeNull();
      expect(await api('rami').commitments.between.query({ projectId: OTHER.project }).then(() => null, code)).not.toBeNull();
    });

    /** Go-live asked for by the same clause, while `read` looks. */
    async function liveOnSaturday<T>(source: string | null, read: () => Promise<T>, held = SATURDAY.by): Promise<T> {
      const live = (await owner.query<{ id: string; deadline: string; deadline_source: string | null; finishes_on: string }>("select t.id, t.deadline::text, t.deadline_source, p.finishes_on::text from plan_task t join project p on p.id = t.project_id where p.id = $1 and t.deadline = p.finishes_on", [P])).rows[0]!;
      const ask = async (day: string, from: string | null) => {
        await owner.query('update plan_task set deadline = $2, deadline_source = $3 where id = $1', [live.id, day, from]);
        await owner.query('update project set finishes_on = $2 where id = $1', [P, day]);
      };
      await ask(held, source);
      try {
        return await read();
      } finally {
        await ask(live.finishes_on, live.deadline_source);
      }
    }
    const finishOf = async (who: Who) => (await api(who).status.finishes.query()).find((f) => f.projectId === P)!;

    it('is go-live’s own day too, to whoever reads the forecast and the clause, wherever the finish is said', async () => {
      await liveOnSaturday('Annex B, B.5', async () => {
        for (const who of ['layla', 'omar', 'yousef'] as const) {
          expect(await finishOf(who), who).toMatchObject({ contract: SATURDAY.by, finish: { contract: { date: SATURDAY.by, source: 'Annex B, B.5', off: SATURDAY } } });
          const { forecast, reasons, building, first } = (await api(who).status.read.query({ projectId: P }))!;
          expect(forecast, who).toMatchObject({ contract: { off: SATURDAY }, chances: { off: SATURDAY } });
          const likely = [...reasons, ...building, ...first.flatMap((one) => one.reasons)].filter((r) => r.key === 'likely_after_contract');
          expect(likely.map((r) => r.off), who).toEqual(likely.map(() => SATURDAY));
          if (who === 'layla') expect(likely.length).toBeGreaterThan(0);
        }
        // How far it lands from the contract's date is counted from that date, which is what the sentence names.
        const { against } = (await api('layla').status.read.query({ projectId: P }))!.forecast!;
        expect(against!.days).toBe(Math.round((Date.parse((await finishOf('layla')).finish!.atPace!.on) - Date.parse(SATURDAY.on)) / 86_400_000));
      });
    });

    it('is go-live’s own day to a client or a vendor too while they can read the clause, and its working day alone to whoever can’t', async () => {
      await liveOnSaturday('Annex B, B.5', async () => {
        for (const who of ['salma', 'rami'] as const) {
          expect(await finishOf(who), who).toMatchObject({ contract: SATURDAY.by, finish: null, inContract: true, off: SATURDAY });
          expect((await api(who).projects.get.query({ projectId: P })).off, who).toEqual(SATURDAY);
          await owner.query('update source_document set shared_with_parties = array_remove(shared_with_parties, $2) where project_id = $1', [P, parties[who]]);
          const told = [await finishOf(who), await api(who).projects.get.query({ projectId: P })];
          expect(told[0], who).toMatchObject({ contract: SATURDAY.by, finish: null, inContract: false });
          expect(JSON.stringify(told), who).not.toMatch(/2027-05-15|"off"|B\.5|source/);
        }
        const roles = (await owner.query<{ id: string; shared_with_roles: string }>("select id, shared_with_roles::text from source_document where project_id = $1 and kind in ('contract', 'annex')", [P])).rows;
        await owner.query("update source_document set shared_with_roles = '{}' where id = any($1)", [roles.map((d) => d.id)]);
        try {
          for (const who of ['omar', 'yousef'] as const) expect((await finishOf(who)).finish!.contract, who).toEqual({ date: SATURDAY.by, source: 'Annex B, B.5' });
        } finally {
          for (const d of roles) await owner.query('update source_document set shared_with_roles = $2::project_role[] where id = $1', [d.id, d.shared_with_roles]);
        }
      });
      expect(await liveOnSaturday(null, async () => (await finishOf('layla')).finish!.contract)).toEqual({ date: SATURDAY.by, source: null });
    });

    it('is said with its working day to everybody who is told that it is the contract’s, where the project holds the day off itself', async () => {
      await liveOnSaturday('Annex B, B.5', async () => {
        for (const who of WHO) {
          const told = await finishOf(who);
          expect([who, told.contract, told.inContract, told.off, (await api(who).projects.get.query({ projectId: P })).off]).toEqual([who, SATURDAY.on, true, SATURDAY, SATURDAY]);
          if (told.finish) expect(told.finish.contract!.off, who).toEqual(SATURDAY);
        }
        expect((await api('faris').portfolio.list.query()).rows.find((r) => r.id === P)).toMatchObject({ contract: SATURDAY.on, off: SATURDAY });
        expect((await api('omar').status.read.query({ projectId: P }))!.rule.key).toMatchObject({ due: SATURDAY.on, off: SATURDAY });
        // Once the annex isn't shared with them the day stands alone.
        await owner.query('update source_document set shared_with_parties = array_remove(shared_with_parties, $2) where project_id = $1', [P, parties.rami]);
        const told = [await finishOf('rami'), await api('rami').projects.get.query({ projectId: P })];
        expect(told[0]).toMatchObject({ contract: SATURDAY.on, inContract: false });
        expect(JSON.stringify(told)).not.toMatch(/2027-05-13|"off"|B\.5|source/);
      }, SATURDAY.on);
      // A date that no clause gives is that date, to everybody.
      await liveOnSaturday(null, async () => {
        for (const who of WHO) expect([who, 'off' in (await finishOf(who)), 'off' in (await api(who).projects.get.query({ projectId: P }))]).toEqual([who, false, false]);
      }, SATURDAY.on);
    });

    it('stands on Project health beside every date that rests on it, and changes nothing that is counted there', async () => {
      const health = async () => {
        const { rings, forecast } = await api('layla').status.health.query({ projectId: P });
        const checks = rings.flatMap((r) => r.checks);
        return { forecast, states: checks.map((c) => [c.key, c.state, c.count]), of: checks.flatMap((c) => c.items.flatMap((i) => (i.date === SATURDAY.by || i.off ? [[c.key, i.name, i.date, i.off ?? null]] : []))) };
      };
      await liveOnSaturday('Annex B, B.5', async () => {
        const said = await health();
        expect(said.forecast.contract).toEqual({ date: SATURDAY.by, source: 'Annex B, B.5', off: SATURDAY });
        expect(said.of).toEqual(expect.arrayContaining([['finish_after_contract', 'Go-live', SATURDAY.by, SATURDAY], ['dates_expected_missed', 'Go-live', SATURDAY.by, SATURDAY]]));
        expect(said.of.every(([, , , off]) => off)).toBe(true);
        // With a clause that isn't in the contract the same dates count alike. How far the finish lands is then counted from the day the plan keeps, two days before.
        await owner.query("update plan_task set deadline_source = 'Annex B, B.99' where project_id = $1 and deadline = $2", [P, SATURDAY.by]);
        const plain = await health();
        expect(plain.states).toEqual(said.states);
        expect(plain.of.map(([, , , off]) => off)).toEqual(said.of.map(() => null));
        expect([plain.forecast.contract, plain.forecast.against]).toEqual([{ date: SATURDAY.by, source: 'Annex B, B.99' }, { ...said.forecast.against!, days: said.forecast.against!.days! + 2 }]);
      });
      for (const id of [idOf('salma'), idOf('rami')]) await owner.query("update plan_task set deadline_source = 'Annex B, B.5' where id = $1", [id]);
    });

    const readerOf = (userId: string, orgId: string) => {
      const db = createDb(pools.app);
      return { db, orgId, run: <T,>(fn: (tx: Tx) => Promise<T>) => withContext(db, { userId, orgId }, fn) };
    };
    const rowsOf = (reader: ReturnType<typeof readerOf>) => reader.run(async (tx) => ({ rows: (await partyCommitments(tx, P, TODAY)).rows, calendar: (await partyHead(tx, P)).calendar }));
  });
});

describe('the day of go-live, at the head of the frame', () => {
  // Clause 4.4 of the contract gives 31 August. The contract is shared with the client, and the vendor has an annex of it alone.
  const frameOf = async (who: Who) => (await api(who).status.finishes.query()).find((f) => f.projectId === P)!;
  let contracts: { id: string; shared_with_parties: string[] }[];
  let live: { id: string; deadline_source: string | null };

  beforeAll(async () => {
    contracts = (await owner.query("select id, shared_with_parties from source_document where project_id = $1 and kind = 'contract'", [P])).rows;
    live = (await owner.query("select id, deadline_source from plan_task where project_id = $1 and deadline = '2027-08-31' and duration = 0", [P])).rows[0]!;
  });
  afterEach(async () => {
    for (const d of contracts) await owner.query('update source_document set shared_with_parties = $2 where id = $1', [d.id, d.shared_with_parties]);
    await owner.query('update plan_task set deadline_source = $2 where id = $1', [live.id, live.deadline_source]);
  });

  it('is the contract’s to whoever can read its clause, and only the day to a vendor who can’t', async () => {
    for (const who of ['layla', 'yousef', 'omar', 'faris', 'salma'] as const) expect([who, await frameOf(who)]).toMatchObject([who, { contract: '2027-08-31', inContract: true }]);
    const vendor = await frameOf('rami');
    expect([vendor.contract, vendor.inContract]).toEqual(['2027-08-31', false]);
    // It is the same, field for field, as when nobody wrote down where the day came from.
    await owner.query('update plan_task set deadline_source = null where id = $1', [live.id]);
    expect(await frameOf('rami')).toEqual(vendor);
    expect(JSON.stringify(vendor)).not.toMatch(/4\.4|clause|annex/i);
  });

  it('follows whom the contract is shared with, and which clause the day was entered with', async () => {
    const share = (who: 'salma' | 'rami', how: 'array_append' | 'array_remove') => owner.query(`update source_document set shared_with_parties = ${how}(shared_with_parties, $2) where project_id = $1 and kind = 'contract'`, [P, parties[who]]);
    await share('rami', 'array_append');
    await share('salma', 'array_remove');
    expect([(await frameOf('rami')).inContract, (await frameOf('salma')).inContract]).toEqual([true, false]);
    for (const source of ['Clause 99.9', null]) {
      await owner.query('update plan_task set deadline_source = $2 where id = $1', [live.id, source]);
      expect([source, (await frameOf('rami')).inContract]).toEqual([source, false]);
    }
  });
});

describe('whoever reads the plan', () => {
  it.each(['omar', 'yousef'] as const)('%s finds every piece that the list of commitments names, in the list or, where nobody has it, in the plan', async (who) => {
    const dana = (await owner.query<{ id: string; person_id: string; org_id: string }>("select a.* from task_assignment a join plan_task t on t.id = a.task_id where t.project_id = $1 and t.name = 'UX design and clickable prototype'", [P])).rows;
    const cols = Object.keys(dana[0]!);
    try {
      // Late work that nobody has any more holds the client's review up all the same, and is no commitment.
      await owner.query('delete from task_assignment where id = any($1)', [dana.map((a) => a.id)]);
      const list = await api(who).commitments.list.query({ projectId: P });
      const plan = await api(who).plan.get.query({ projectId: P });
      const inPlan = new Set(plan.tasks.map((t) => t.id));
      const inList = new Set(list.commitments.map((c) => c.taskId));
      const review = list.commitments.find((c) => c.name === 'Client review of the design')!;
      expect(review.heldUpBy.map((h) => [h.name, inList.has(h.taskId)]).sort()).toEqual([['UX design and clickable prototype', false], ['Write the solution design document', true]]);
      for (const c of list.commitments) {
        expect([...c.waitsOn, ...c.waitedOnBy, ...(c.blockedBy ? [c.blockedBy] : [])].filter((id) => !inList.has(id))).toEqual([]);
        expect([...c.heldUpBy, ...c.waitsFor, ...c.nextSteps].filter((x) => !inPlan.has(x.taskId))).toEqual([]);
      }
      expect([...list.chains.flatMap((c) => c.steps), ...(list.mine ? [...list.mine.mine, ...list.mine.iWaitOn] : [])].filter((id) => !inList.has(id))).toEqual([]);
      // Both lists are read from it, and what nobody has is in neither.
      const { waitsFor, waitedOn } = twoListsOf(list.commitments, plan.links, new Map(), DEMO.people.salma, TODAY);
      expect([...waitsFor, ...waitedOn].map((r) => r.taskId)).toEqual(expect.arrayContaining([review.heldUpBy.find((h) => inList.has(h.taskId))!.taskId]));
      expect([...waitsFor, ...waitedOn].flatMap((r) => [r.taskId, ...r.told, ...r.behind]).filter((id) => !inList.has(id))).toEqual([]);
    } finally {
      for (const a of dana) await owner.query(`insert into task_assignment (${cols.join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')})`, Object.values(a));
    }
  });
});

describe('an observer', () => {
  /** Faris, who has no role on the project, looks on: as one of our own members, or as a guest who comes from the client. */
  async function looksOn<T>(orgRole: 'member' | 'guest', read: () => Promise<T>): Promise<T> {
    const before = (await owner.query<{ role: string }>('select role from membership where org_id = $1 and user_id = $2', [DEMO.org, DEMO.users.faris.id])).rows[0]!.role;
    try {
      await owner.query('update membership set role = $3 where org_id = $1 and user_id = $2', [DEMO.org, DEMO.users.faris.id, orgRole]);
      await owner.query("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'observer', $4)", [DEMO.org, P, DEMO.users.faris.id, DEMO.partyClient]);
      return await read();
    } finally {
      await owner.query('delete from project_member where project_id = $1 and user_id = $2', [P, DEMO.users.faris.id]);
      await owner.query('update membership set role = $3 where org_id = $1 and user_id = $2', [DEMO.org, DEMO.users.faris.id, before]);
    }
  }

  it.each(['member', 'guest'] as const)('who is a %s of the organisation reads no commitment', async (orgRole) => {
    await looksOn(orgRole, async () => {
      const told = await everythingFor('faris');
      expect([...told.keys()]).toEqual(expect.arrayContaining(['commitments.party', 'commitments.between', 'projects.get']));
      const named = [...told].flatMap(([route, answer]) => pieces.filter((p) => JSON.stringify(answer).includes(p.name)).map((p) => ({ route, name: p.name })));
      // The status is read by our own observer in the sponsor's words, which name the milestone a date rests on; a guest reads none.
      const status = ['status.read', 'status.finishes', 'today.project'];
      expect(named.filter((n) => orgRole === 'guest' || !status.includes(n.route))).toEqual([]);
      expect(told.get('commitments.party')).toMatchObject({ commitments: [], links: [] });
      expect(told.get('commitments.between')).toMatchObject({ youOwe: [], youAreOwed: [], terms: [] });
    });
  });

  it('who comes from the client reads the reports given to it, and is named to the managers before one is', async () => {
    const manager = api('layla');
    const { id: report } = await manager.reports.create.mutate({ projectId: P, kind: 'client_progress', language: 'en', milestoneTaskId: null });
    const { version: first } = await manager.reportDelivery.sendOptions.query({ id: report });
    const { version: written } = await manager.reports.editWords.mutate({ id: report, version: first, language: 'en', summary: 'The design review is with the client.', points: [] });
    const { version } = await manager.reports.approve.mutate({ id: report, version: written, includeOnPurpose: true });
    const options = () => manager.reportDelivery.sendOptions.query({ id: report });
    const named = async () => (await options()).readers;
    const reads = (who: Who) => api(who).reports.get.query({ projectId: P, id: report, locale: 'en' }).then(() => true, () => false);
    expect(await named()).toEqual([{ name: DEMO.users.salma.name, observes: false }]);
    expect(await reads('salma')).toBe(false);
    await manager.reportDelivery.markSent.mutate({ id: report, version, sentOn: TODAY, share: [], recipients: [(await options()).recipients.find((r) => r.name === DEMO.users.salma.name)!.pick] });
    await looksOn('guest', async () => {
      expect([await reads('salma'), await reads('faris')]).toEqual([true, true]);
      expect(await named()).toEqual([{ name: DEMO.users.salma.name, observes: false }, { name: DEMO.users.faris.name, observes: true }]);
    });
    // One of our own who only looks on is not of the client, whatever party they stand under: they read what is shared with observers.
    await looksOn('member', async () => {
      expect(await named()).toEqual([{ name: DEMO.users.salma.name, observes: false }]);
      expect(await reads('faris')).toBe(false);
    });
  });
});
