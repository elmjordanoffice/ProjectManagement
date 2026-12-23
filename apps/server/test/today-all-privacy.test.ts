/**
 * One Today's privacy (docs/one-today.md section 7, T5; gate items 13 to 16 and 24; decisions E32 and
 * E137), on the demo on Wednesday 10 March 2027: each project's lines are composed under the person's
 * own role there and only for projects where they hold one; private reviews and people prompts stay
 * their holder's; nothing in any response is keyed by a person or joins one person's records on two
 * projects; a sponsor reads no one's check-in; a guest reads their own side only; and every request
 * acts in one organisation.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { heldProjects, type TodayDigest } from '@almodeer/domain';
import { OTHER } from '../../../packages/db/test/harness';
import { buildSchedule, insertShells, JABAL_SAHR, EMPTY_PROJECT, type Call } from '../../e2e/fixtures/second-project';
import { client, code, message, signIn } from './helpers';
import { heldBy, PEOPLE, playedToday, type Person, type PlayedToday } from './today-all-setup';

let p: PlayedToday;

/** Every `today.*` response a person's All my projects reads, and their digests by project code. */
const seen = new Map<Person, { digests: TodayDigest[]; responses: unknown[] }>();

async function read(who: Person) {
  const api = p.api(who);
  const held = await heldBy(p, who);
  const prepared = await api.today.prepare.mutate({ projectIds: held.map((h) => h.id), language: 'en' });
  const digests = await Promise.all(held.map((h) => api.today.project.query({ projectId: h.id })));
  const archived = await api.today.archivedDue.query();
  return { digests, responses: [prepared, ...digests, archived] };
}

beforeAll(async () => {
  p = await playedToday();
  for (const who of PEOPLE) seen.set(who, await read(who));
}, 900_000);

afterAll(async () => {
  await p?.close();
});

const json = (x: unknown) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? String(v) : v));

/** Every key an object holds, at any depth. */
const keysOf = (x: unknown): string[] => (x && typeof x === 'object' ? Object.entries(x as Record<string, unknown>).flatMap(([k, v]) => [k, ...keysOf(v)]) : []);

const digest = (who: Person, code: string) => seen.get(who)!.digests.find((d) => d.project.code === code)!;

describe('private reviews stay the holder’s (gate item 13)', () => {
  it('no response read as anyone else holds a private review of Layla’s, and none of Hana’s reaches Layla', async () => {
    const reviews = async (who: 'layla' | 'hana') => (await p.owner.query<{ id: string }>('select id from private_review where owner_user_id = $1', [DEMO.users[who].id])).rows.map((r) => r.id);
    const layla = await reviews('layla');
    const hana = await reviews('hana');
    expect([layla.length > 0, hana.length > 0]).toEqual([true, true]);
    for (const who of ['hana', 'yousef', 'omar', 'faris', 'maha', 'noura'] as const) {
      const text = json(seen.get(who)!.responses);
      expect([who, layla.filter((id) => text.includes(id))]).toEqual([who, []]);
    }
    const laylas = json(seen.get('layla')!.responses);
    expect(hana.filter((id) => laylas.includes(id))).toEqual([]);
    // Each holder's own, inside their own project's digest only.
    expect(digest('layla', 'QPP').reviews.map((r) => r.id).sort()).toEqual([...layla].sort());
    expect(digest('layla', 'WGR').reviews).toEqual([]);
    expect(digest('hana', 'QPP').reviews).toEqual([]);
  });
});

describe('people prompts stay in their project, and nothing is by person (gate item 14; decision E137)', () => {
  it('a prompt is a count on its own project’s row: no prompt, name or reason leaves it', async () => {
    const prompts = (await p.owner.query<{ id: string; person_id: string; project_id: string }>('select id, person_id, project_id from people_prompt where status = $1', ['open'])).rows;
    expect(prompts.length).toBeGreaterThan(0);
    for (const who of PEOPLE) {
      const text = json(seen.get(who)!.responses);
      expect([who, prompts.filter((x) => text.includes(x.id))]).toEqual([who, []]);
      expect([who, [...new Set(keysOf(seen.get(who)!.responses))].filter((k) => /prompt|signal/i.test(k))]).toEqual([who, []]);
    }
    // Layla's count on each project's row is that project's own, and Hana, a co-manager there, has none.
    for (const code of ['QPP', 'WGR']) {
      const id = digest('layla', code).project.id;
      const own = (await p.api('layla').people.prompts.query({ projectId: id })).prompts.length;
      expect([code, digest('layla', code).counts!.people]).toEqual([code, own]);
      expect([code, digest('hana', code).counts!.people]).toEqual([code, 0]);
    }
  });

  it('no response, read as anyone, holds another person’s id, a user’s id or a key that is a person', async () => {
    const persons = (await p.owner.query<{ id: string; user_id: string | null; project_id: string }>('select id, user_id, project_id from person where org_id = $1', [DEMO.org])).rows;
    const users = (await p.owner.query<{ id: string }>('select id from app_user')).rows.map((r) => r.id);
    for (const who of PEOPLE) {
      const mine = new Set(persons.filter((x) => x.user_id === DEMO.users[who].id).map((x) => x.id));
      const { digests, responses } = seen.get(who)!;
      const text = json(responses);
      // The only person a digest names by id is the reader, on that project, for a check-in from a line.
      expect([who, persons.filter((x) => text.includes(x.id) && !mine.has(x.id)).map((x) => x.id)]).toEqual([who, []]);
      for (const d of digests) if (d.personId) expect(persons.find((x) => x.id === d.personId)).toMatchObject({ user_id: DEMO.users[who].id, project_id: d.project.id });
      expect([who, users.filter((id) => text.includes(id))]).toEqual([who, []]);
      // Nothing is counted, grouped or ordered under a person: no key of any object is a person or a user.
      const keys = new Set(keysOf(responses));
      expect([who, [...persons.map((x) => x.id), ...users].filter((id) => keys.has(id))]).toEqual([who, []]);
    }
  });

  it('a commitment says how many wait on it, never who', () => {
    const own = digest('layla', 'QPP').own[0]!;
    expect(typeof own.waiting).toBe('number');
    for (const who of PEOPLE) {
      const keys = new Set(keysOf(seen.get(who)!.digests.map((d) => [d.own, d.atRisk, d.guest])));
      expect([who, ['waitingOn', 'waitedOnBy', 'waitsOn', 'personId', 'people'].filter((k) => keys.has(k))]).toEqual([who, []]);
    }
  });
});

/** Words a check-in leaves: the owner's confidence, its date and note, the date they expect, and the marks they give. */
const CHECK_IN_KEYS = ['confidence', 'confidenceOn', 'checkedOn', 'checkedToday', 'expectedOn', 'stale', 'note', 'owners', 'reasons', 'heldUpBy'];

describe('the sponsor reads no one’s check-in (gate item 15; decision E32)', () => {
  it('no today.* or sponsor.projects response read as Omar holds a check-in, confidence, at-risk mark, prompt or review', async () => {
    const list = await p.api('omar').sponsor.projects.query();
    const responses = [...seen.get('omar')!.responses, list];
    expect([...new Set(keysOf(responses))].filter((k) => CHECK_IN_KEYS.includes(k))).toEqual([]);
    const text = json(responses);
    for (const word of ['will_miss', 'stuck_today', 'held_up']) expect([word, text.includes(word)]).toEqual([word, false]);
    for (const d of seen.get('omar')!.digests) {
      expect([d.project.code, d.role, d.own, d.atRisk, d.counts, d.reviews, d.warning, d.notHeard, d.offers, d.moments]).toEqual([d.project.code, 'sponsor', [], [], null, [], null, null, null, null]);
    }
  });

  it('as sponsor of Jabal Sahr clinics booking, Yousef reads its questions only, though he reads check-ins on QPP', async () => {
    await insertShells((text, params) => p.owner.query(text, params as unknown[]));
    await p.owner.query('delete from project where id = $1', [EMPTY_PROJECT.project]);
    // Yousef becomes the sponsor in Omar's place, for this test alone.
    await p.owner.query('update person set user_id = $1, name = $2, email = $3 where id = $4', [DEMO.users.yousef.id, DEMO.users.yousef.name, DEMO.users.yousef.email, JABAL_SAHR.personOmar]);
    await p.owner.query("update project_member set user_id = $1 where project_id = $2 and role = 'sponsor'", [DEMO.users.yousef.id, JABAL_SAHR.project]);
    const layla = p.api('layla');
    const call: Call = async <T,>(procedure: string, input: unknown, kind: 'query' | 'mutation') => {
      const [router, route] = procedure.split('.') as [string, string];
      const target = (layla as unknown as Record<string, Record<string, { query: (i: unknown) => Promise<T>; mutate: (i: unknown) => Promise<T> }>>)[router]![route]!;
      return kind === 'query' ? target.query(input) : target.mutate(input);
    };
    await buildSchedule(call);
    const list = await layla.commitments.list.query({ projectId: JABAL_SAHR.project });
    const load = list.commitments.find((c) => c.name === 'Load the clinic list')!;
    await layla.commitments.checkIn.mutate({ projectId: JABAL_SAHR.project, taskId: load.taskId, personId: JABAL_SAHR.personLayla, confidence: 'at_risk', note: 'The clinic list arrives late.' });
    const asked = await layla.decisions.create.mutate({
      projectId: JABAL_SAHR.project,
      question: 'Open booking to two clinics first.',
      context: null,
      decideBy: '2027-03-18',
      taskId: null,
      involved: [],
      options: [],
      ask: { personId: JABAL_SAHR.personOmar, asks: 'approve' },
    });
    const page = await layla.decisions.get.query({ projectId: JABAL_SAHR.project, id: asked.id });
    await layla.decisions.addressSponsor.mutate({ id: asked.id, version: page.decision.version, personId: JABAL_SAHR.personOmar, asks: 'approve', decideBy: '2027-03-18', ask: true });

    const yousef = p.api('yousef');
    const jsb = await yousef.today.project.query({ projectId: JABAL_SAHR.project });
    expect([jsb.role, jsb.asks.map((a) => [a.asks, a.question, a.decideBy])]).toEqual(['sponsor', [['approve', 'Open booking to two clinics first.', '2027-03-18']]]);
    expect([jsb.own, jsb.atRisk, jsb.counts, jsb.moments, jsb.wordAsks, jsb.notHeard]).toEqual([[], [], null, null, [], null]);
    expect([...new Set(keysOf(jsb))].filter((k) => CHECK_IN_KEYS.includes(k))).toEqual([]);
    expect(json(jsb)).not.toContain('The clinic list arrives late.');
    // On QPP, where he is on the team, he reads his own commitments with their reasons and check-ins.
    const qpp = await yousef.today.project.query({ projectId: digest('yousef', 'QPP').project.id });
    expect(qpp.own.length).toBeGreaterThan(0);
    expect(heldProjects(await yousef.projects.list.query()).sponsorOnly).toBe(false);
  });
});

describe('a guest sees their own side only (gate item 16)', () => {
  it('Salma’s lines are her guest home’s, on QPP and QLR: no status, likely date, readiness, register entry or our side’s work', async () => {
    for (const d of seen.get('salma')!.digests) {
      expect([d.project.code, d.status, d.counts, d.warning, d.own, d.atRisk, d.notHeard, d.offers, d.comingUp, d.briefs, d.reviews, d.asks]).toEqual([d.project.code, null, null, null, [], [], null, null, [], [], [], []]);
      const party = await p.api('salma').commitments.party.query({ projectId: d.project.id });
      expect(d.guest!.owes.every((c) => party.commitments.some((x) => x.taskId === c.taskId && x.relation === 'owes'))).toBe(true);
    }
    const keys = new Set(keysOf(seen.get('salma')!.responses));
    expect(['likely', 'finish', 'restToPlan', 'atPace', 'shown', 'readiness', 'forecast', 'contract'].filter((k) => keys.has(k))).toEqual([]);
    const entries = (await p.owner.query<{ title: string }>('select title from register_entry where org_id = $1', [DEMO.org])).rows.map((r) => r.title);
    const text = json(seen.get('salma')!.responses);
    expect(entries.filter((t) => text.includes(JSON.stringify(t)))).toEqual([]);
    // Our side's own work, which only those who read the plan see, is not among her lines: only what lies between her side and ours.
    for (const d of seen.get('salma')!.digests) {
      const between = new Set((await p.api('salma').commitments.party.query({ projectId: d.project.id })).commitments.map((c) => c.taskId));
      const ours = (await p.api('hana').commitments.list.query({ projectId: d.project.id })).commitments.filter((c) => !between.has(c.taskId)).map((c) => c.name);
      expect([d.project.code, ours.filter((n) => json(d).includes(JSON.stringify(n)))]).toEqual([d.project.code, []]);
    }
  });

  it('a project the person holds no role on is refused, whatever else they read of it', async () => {
    const ids = { qpp: p.ids.qpp, wgr: p.ids.wgr, qlr: p.ids.qlr };
    const refused = async (who: Person, projectId: string) => {
      const e = await p.api(who).today.project.query({ projectId }).catch((x: unknown) => x);
      return [code(e), message(e)];
    };
    expect(await refused('salma', ids.wgr)).toEqual(['FORBIDDEN', 'notOnProject']);
    expect(await refused('rami', ids.qlr)).toEqual(['FORBIDDEN', 'notOnProject']);
    for (const who of ['faris', 'maha', 'noura'] as const) for (const id of Object.values(ids)) expect([who, await refused(who, id)]).toEqual([who, ['FORBIDDEN', 'notOnProject']]);
    // Another organisation's project, from this one, is no project of theirs either.
    expect(await refused('layla', OTHER.project)).toEqual(['FORBIDDEN', 'notOnProject']);
  });
});

describe('one organisation at a time (gate item 24; decision E132)', () => {
  it('a person who belongs to both organisations sees, in each, only that organisation’s projects', async () => {
    const person = '01a2309f-0000-7000-8000-0000000000f1';
    await p.owner.query("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'member')", [OTHER.org, DEMO.users.layla.id]);
    await p.owner.query("insert into person (id, org_id, project_id, party_id, name, user_id) values ($1, $2, $3, $4, 'Layla Haddad', $5)", [person, OTHER.org, OTHER.project, OTHER.party, DEMO.users.layla.id]);
    await p.owner.query("insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) values (app.uuidv7(), $1, $2, $3, 'team', $4, $5)", [
      OTHER.org,
      OTHER.project,
      DEMO.users.layla.id,
      OTHER.party,
      person,
    ]);
    const cookie = await signIn(p.built.app, DEMO.users.layla.email);
    const other = client(p.built.app, cookie, OTHER.org);
    const demo = client(p.built.app, cookie, DEMO.org);

    const there = await other.today.project.query({ projectId: OTHER.project });
    expect([there.project.id, there.role]).toEqual([OTHER.project, 'team']);
    expect(heldProjects(await other.projects.list.query()).held.map((x) => x.id)).toEqual([OTHER.project]);
    expect(await other.today.archivedDue.query()).toEqual([]);
    for (const id of [p.ids.qpp, p.ids.wgr]) {
      const e = await other.today.project.query({ projectId: id }).catch((x: unknown) => x);
      expect([code(e), message(e)]).toEqual(['FORBIDDEN', 'notOnProject']);
    }
    // Preparing the demo's projects from the other organisation touches nothing of them.
    const before = (await p.owner.query('select count(*)::int as n from people_prompt')).rows[0].n;
    expect(await other.today.prepare.mutate({ projectIds: [p.ids.qpp, p.ids.wgr], language: 'en' })).toEqual({ recorded: [] });
    expect((await p.owner.query('select count(*)::int as n from people_prompt')).rows[0].n).toBe(before);

    // From the demo organisation, the other's project is refused and nothing of it is read.
    const e = await demo.today.project.query({ projectId: OTHER.project }).catch((x: unknown) => x);
    expect([code(e), message(e)]).toEqual(['FORBIDDEN', 'notOnProject']);
    const own = await Promise.all(heldProjects(await demo.projects.list.query()).held.map((h) => demo.today.project.query({ projectId: h.id })));
    const text = json([own, await demo.today.archivedDue.query(), await demo.today.prepare.mutate({ projectIds: [OTHER.project], language: 'en' })]);
    expect([OTHER.org, OTHER.project, OTHER.party, person].filter((id) => text.includes(id))).toEqual([]);
  });
});
