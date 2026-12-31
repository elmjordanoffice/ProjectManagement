/**
 * Knowledge (migration 0088; docs/knowledge-and-archive.md sections 13 to 15, 17 and 19;
 * docs/architecture.md sections 3.15 and 4.1): every role against lessons' new columns, the
 * organisation's copy of a shared lesson, lessons offered and their answers, the Library and its links.
 * A second project of the demo organisation, written here as the Qamar lab results app is played by
 * the server's fixture, holds the lessons other projects are offered.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';

let app: Conn;
let auditor: Conn;

/** A second project of the demo organisation: Hana manages it, Yousef is on its team, Omar its sponsor, Salma Qamar's representative. */
const QLR = {
  project: '01a230b1-0000-7000-8000-000000000001',
  partyUs: '01a230b1-0000-7000-8000-000000000002',
  partyClient: '01a230b1-0000-7000-8000-000000000003',
  hana: '01a230b1-0000-7000-8000-000000000004',
  yousef: '01a230b1-0000-7000-8000-000000000005',
  salma: '01a230b1-0000-7000-8000-000000000006',
  letter: '01a230b1-0000-7000-8000-000000000007',
  passage: '01a230b1-0000-7000-8000-000000000008',
  l1: '01a230b1-0000-7000-8000-000000000011',
  l2: '01a230b1-0000-7000-8000-000000000012',
  l3: '01a230b1-0000-7000-8000-000000000013',
  l4: '01a230b1-0000-7000-8000-000000000014',
  draft: '01a230b1-0000-7000-8000-000000000015',
  guide: '01a230b1-0000-7000-8000-000000000021',
} as const;

const L1_FIELDS = {
  whatHappened: 'Qamar Health Cluster approved the hosting environment seven weeks after our request.',
  learned: "Qamar's review starts only once the hosting form reaches its IT security office.",
  nextTime: "Send the hosting form to Qamar's IT security office in the first week.",
  costOrSaving: { kind: 'cost', amountMinor: 6_400_000, currency: 'SAR', how: 'four weeks of the test environment and the team on standby' },
};

async function insertSecondProject(c: pg.Client): Promise<void> {
  const org = DEMO.org;
  await c.query("insert into project (id, org_id, name, code, phase) values ($1, $2, 'Qamar lab results app', 'QLR', 'executing')", [QLR.project, org]);
  await c.query("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Sarab Systems', 'internal'), ($4, $2, $3, 'Qamar Health Cluster', 'client')", [
    QLR.partyUs, org, QLR.project, QLR.partyClient,
  ]);
  for (const [id, party, name, user, role] of [
    [QLR.hana, QLR.partyUs, 'Hana Aziz', U.hana.id, 'manager'],
    [QLR.yousef, QLR.partyUs, 'Yousef Karim', U.yousef.id, 'team'],
    [QLR.salma, QLR.partyClient, 'Salma Rahman', U.salma.id, 'client_rep'],
  ] as const) {
    await c.query('insert into person (id, org_id, project_id, party_id, name, user_id) values ($1, $2, $3, $4, $5, $6)', [id, org, QLR.project, party, name, user]);
    await c.query('insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, $4, $5)', [org, QLR.project, user, role, party]);
  }
  await c.query("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'sponsor', $4)", [org, QLR.project, U.omar.id, QLR.partyUs]);
  await c.query(
    "insert into source_document (id, org_id, project_id, kind, title, language, status) values ($1, $2, $3, 'other', 'Hosting approval letter', 'en', 'parsed')",
    [QLR.letter, org, QLR.project],
  );
  await c.query(
    "insert into passage (id, org_id, document_id, ordinal, page_start, page_end, text, start_offset, end_offset) values ($1, $2, $3, 1, 1, 1, 'Hosting approved.', 0, 17)",
    [QLR.passage, org, QLR.letter],
  );
  const lessons: [string, number | null, string, object, string, string[], string][] = [
    [QLR.l1, 1, 'Hosting approval took seven weeks, not ten working days.', L1_FIELDS, 'organisation', ['hosting', 'approvals'], 'confirmed'],
    [QLR.l2, 2, 'Arabic test scripts came late.', { whatHappened: 'Two weeks of testing were left for Arabic.', learned: null, nextTime: 'Write both together.' }, 'organisation', ['testing', 'arabic'], 'confirmed'],
    [QLR.l3, 3, 'Training clinic staff in groups of eight worked.', { whatHappened: 'Small groups needed fewer repeat sessions.', learned: null, nextTime: 'Plan training in groups of eight.' }, 'organisation', ['training'], 'confirmed'],
    [QLR.l4, 4, 'We priced the results screen too low.', { whatHappened: 'Internal margin.', learned: null, nextTime: null }, 'project', ['pricing'], 'confirmed'],
    [QLR.draft, null, 'A draft lesson.', { whatHappened: 'Not yet confirmed.', learned: null, nextTime: null }, 'project', [], 'draft'],
  ];
  for (const [id, number, title, fields, scope, tags, state] of lessons) {
    await c.query(
      `insert into register_entry (id, org_id, project_id, kind, number, title, owner_person_id, named_person_ids, status, raised_on, fields, state, origin, confirmed_by, confirmed_at,
         scope, scope_set_by, scope_set_at, tags, created_by)
       values ($1, $2, $3, 'lesson', $4, $5, $6, $7, 'open', '2026-11-23', $8, $9, 'manager', $10, $11, $12, $13, $14, $15, $16)`,
      [
        id, org, QLR.project, number, title, QLR.hana, [QLR.yousef], fields, state,
        state === 'confirmed' ? U.hana.id : null, state === 'confirmed' ? '2026-11-23T10:00:00Z' : null,
        scope, state === 'confirmed' ? U.hana.id : null, state === 'confirmed' ? '2026-11-23T10:00:00Z' : null, tags, U.hana.id,
      ],
    );
  }
  await c.query(
    "insert into knowledge_item (id, org_id, kind, title, body, keeper_id, review_on, created_by, updated_by) values ($1, $2, 'guide', 'Getting a hosting environment approved at Qamar Health Cluster', 'Send the hosting form to IT security in the first week.', $3, '2027-03-01', $3, $3)",
    [QLR.guide, org, U.hana.id],
  );
  await c.query("insert into knowledge_link (id, org_id, item_id, target_type, target_id, target_project_id, created_by) values (app.uuidv7(), $1, $2, 'source_document', $3, $4, $5)", [
    org, QLR.guide, QLR.letter, QLR.project, U.hana.id,
  ]);
}

beforeAll(async () => {
  await prepareTestDatabase();
  const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  try {
    await addObserver(owner);
    await insertSecondProject(owner);
  } finally {
    await owner.end();
  }
  app = await Conn.open('app');
  auditor = await Conn.open('owner');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await auditor?.close();
});

const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);

/** Runs a statement in a savepoint and gives back the error code it failed with, or null. */
async function refusal(q: Query, text: string, params?: unknown[]): Promise<string | null> {
  await q('savepoint attempt');
  try {
    await q(text, params);
    await q('release savepoint attempt');
    return null;
  } catch (e) {
    await q('rollback to savepoint attempt');
    return (e as { code?: string }).code ?? 'error';
  }
}

const MEMBERS = [U.faris, U.noura, U.layla, U.hana, U.yousef, U.omar, U.maha, U.lina] as const;
const GUESTS = [U.salma, U.rami, U.reem] as const;
const ORG_COPY_COLUMNS = [
  'id', 'project_id', 'project_name', 'project_code', 'clients', 'approach', 'approach_chosen', 'cadence', 'title', 'what_happened', 'learned', 'next_time',
  'cost_or_saving', 'tags', 'recorded_on', 'stage', 'rank',
];

describe('the organisation’s lessons (app.org_lessons, section 13.2)', () => {
  it.each(MEMBERS.map((u) => [u.name, u.id]))('%s reads the three shared lessons and neither the one kept to its project nor the draft', async (_name, id) => {
    await app.as(id, DEMO.org, async (q) => {
      const rows = await q("select * from app.org_lessons(null, '{}')");
      expect(rows.map((r) => r.title).sort()).toEqual(['Arabic test scripts came late.', 'Hosting approval took seven weeks, not ten working days.', 'Training clinic staff in groups of eight worked.']);
      expect(Object.keys(rows[0]!).sort()).toEqual([...ORG_COPY_COLUMNS].sort());
    });
  });

  it('carries no owner, no person named and no source: the same words, the cost, the tags and the project', async () => {
    await app.as(U.lina.id, DEMO.org, async (q) => {
      const [l1] = await q('select * from app.org_lessons(null, $1)', [JSON.stringify({ lesson: QLR.l1 })]);
      expect(l1).toMatchObject({
        project_name: 'Qamar lab results app',
        project_code: 'QLR',
        clients: ['Qamar Health Cluster'],
        what_happened: L1_FIELDS.whatHappened,
        next_time: L1_FIELDS.nextTime,
        cost_or_saving: L1_FIELDS.costOrSaving,
        tags: ['hosting', 'approvals'],
        stage: 'executing',
      });
      expect(JSON.stringify(l1)).not.toContain(QLR.hana);
      expect(JSON.stringify(l1)).not.toContain(QLR.yousef);
      expect(JSON.stringify(l1)).not.toContain('Hana');
    });
  });

  it.each(GUESTS.map((u) => [u.name, u.id]))('%s, a guest, reads nothing of it', async (_name, id) => {
    await app.as(id, DEMO.org, async (q) => {
      expect(await count(q, "select count(*) as n from app.org_lessons(null, '{}')")).toBe(0);
      expect(await count(q, "select count(*) as n from app.org_lessons('hosting', '{}')")).toBe(0);
    });
  });

  it('finds lessons by their words and tags, and narrows by tag, client and project', async () => {
    await app.as(U.lina.id, DEMO.org, async (q) => {
      expect((await q("select title from app.org_lessons('hosting', '{}')")).map((r) => r.title)).toEqual(['Hosting approval took seven weeks, not ten working days.']);
      expect((await q("select title from app.org_lessons('arabic', '{}')")).map((r) => r.title)).toEqual(['Arabic test scripts came late.']);
      expect(await count(q, 'select count(*) as n from app.org_lessons(null, $1)', [JSON.stringify({ tag: 'training' })])).toBe(1);
      expect(await count(q, 'select count(*) as n from app.org_lessons(null, $1)', [JSON.stringify({ client: 'qamar health cluster' })])).toBe(3);
      expect(await count(q, 'select count(*) as n from app.org_lessons(null, $1)', [JSON.stringify({ notProject: QLR.project })])).toBe(0);
      // Its cost's words are not what it is found by.
      expect(await count(q, "select count(*) as n from app.org_lessons('standby', '{}')")).toBe(0);
    });
  });
});

describe('who may learn from a lesson (app.set_lesson_scope)', () => {
  it('the project’s managers say it, at the version they read, and it is kept in the history', async () => {
    await app.as(U.hana.id, DEMO.org, async (q) => {
      const [{ version }] = (await q('select version from register_entry where id = $1', [QLR.l4])) as [{ version: number }];
      const [{ v }] = (await q("select app.set_lesson_scope($1, $2, 'organisation') as v", [QLR.l4, version])) as [{ v: number }];
      expect(v).toBe(version + 1);
      expect(await q('select scope, scope_set_by from register_entry where id = $1', [QLR.l4])).toEqual([{ scope: 'organisation', scope_set_by: U.hana.id }]);
      // A version read before is refused as changed elsewhere.
      expect(await q("select app.set_lesson_scope($1, $2, 'project') as v", [QLR.l4, version])).toEqual([{ v: null }]);
    });
    await app.commitAs(U.hana.id, DEMO.org, async (q) => {
      const [{ version }] = (await q('select version from register_entry where id = $1', [QLR.l3])) as [{ version: number }];
      await q("select app.set_lesson_scope($1, $2, 'organisation')", [QLR.l3, version]);
    });
    // The history holds the act and the scope, as an owner or admin reads the audit trail.
    await auditor.as(null, null, async (q) => {
      expect(await count(q, "select count(*) as n from audit_event where subject_id = $1 and action = 'register_entry.scope' and details->>'scope' = 'organisation' and actor_user_id = $2", [QLR.l3, U.hana.id])).toBe(1);
    });
  });

  it.each([U.yousef, U.omar, U.layla, U.lina, U.faris, U.maha, U.salma].map((u) => [u.name, u.id]))('%s is refused', async (_name, id) => {
    await app.as(id, DEMO.org, async (q) => {
      expect(await refusal(q, "select app.set_lesson_scope($1, 1, 'organisation')", [QLR.l4])).toBe('42501');
    });
  });

  it('is never written directly, even by a manager, and a draft is kept to its project', async () => {
    await app.as(U.hana.id, DEMO.org, async (q) => {
      expect(await refusal(q, "update register_entry set scope = 'organisation' where id = $1", [QLR.l4])).toBe('42501');
      const id = '01a230b1-0000-7000-8000-0000000000f1';
      await q(
        `insert into register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, state, origin, scope, created_by)
         values ($1, $2, $3, 'lesson', 'A drafted lesson', 'open', '2027-03-10', '{"whatHappened": "x", "learned": null, "nextTime": null}', 'draft', 'manager', 'organisation', $4)`,
        [id, DEMO.org, QLR.project, U.hana.id],
      );
      expect(await q('select scope, scope_set_at, confirmed_stage from register_entry where id = $1', [id])).toEqual([{ scope: 'project', scope_set_at: null, confirmed_stage: null }]);
      await q("update register_entry set state = 'confirmed' where id = $1", [id]);
      expect(await q('select scope, confirmed_stage from register_entry where id = $1', [id])).toEqual([{ scope: 'project', confirmed_stage: 'executing' }]);
    });
  });
});

describe('a cost or saving is never drafted (section 13.1)', () => {
  it('a row of origin deputy cannot hold one, and one that breaks its shape is refused', async () => {
    await app.as(U.hana.id, DEMO.org, async (q) => {
      const fields = (cost: unknown) => JSON.stringify({ whatHappened: 'x', learned: null, nextTime: null, costOrSaving: cost });
      const insert = (origin: string, cost: unknown) =>
        refusal(
          q,
          `insert into register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, state, origin, why, created_by)
           values (app.uuidv7(), $1, $2, 'lesson', 'Drafted', 'open', '2027-03-10', $3, 'draft', $4, $5, $6)`,
          [DEMO.org, QLR.project, fields(cost), origin, origin === 'deputy' ? 'Because.' : null, U.hana.id],
        );
      expect(await insert('deputy', { kind: 'cost', amountMinor: 5_000_000, currency: 'SAR', how: null })).toBe('23514');
      expect(await insert('deputy', null)).toBeNull();
      expect(await insert('manager', { kind: 'cost', amountMinor: -1, currency: 'SAR', how: null })).toBe('23514');
      expect(await insert('manager', { kind: 'cost', amountMinor: 100, currency: 'SAR', how: null, extra: 1 })).toBe('23514');
      expect(await insert('manager', { kind: 'saving', amountMinor: 1_800_000, currency: 'SAR', how: 'six trainer days not needed' })).toBeNull();
    });
  });

  it('only a lesson holds one, and tags are kept folded, each once, at most ten', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const risk = (fields: string, tags: string[]) =>
        refusal(
          q,
          `insert into register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, state, origin, tags, created_by)
           values (app.uuidv7(), $1, $2, 'risk', 'A risk', 'open', '2027-03-10', $3, 'confirmed', 'manager', $4, $5)`,
          [DEMO.org, DEMO.project, fields, tags, U.layla.id],
        );
      expect(await risk('{"costOrSaving": {"kind": "cost", "amountMinor": 1, "currency": "SAR", "how": null}}', [])).toBe('23514');
      expect(await risk('{}', ['Hosting'])).toBe('23514');
      expect(await risk('{}', ['hosting', 'hosting'])).toBe('23514');
      expect(await risk('{}', Array.from({ length: 11 }, (_, i) => `t${i}`))).toBe('23514');
      expect(await risk('{}', ['hosting', 'approvals'])).toBeNull();
    });
  });
});

describe('lessons offered (app.lesson_offers, app.answer_lesson_offer, app.lesson_to_risk; section 14)', () => {
  it('the project’s managers are given the other projects’ shared lessons, and no one else is', async () => {
    for (const u of [U.layla, U.hana]) {
      await app.as(u.id, DEMO.org, async (q) => {
        expect((await q('select title from app.lesson_offers($1) order by title', [DEMO.project])).map((r) => r.title)).toEqual([
          'Arabic test scripts came late.',
          'Hosting approval took seven weeks, not ten working days.',
          'Training clinic staff in groups of eight worked.',
        ]);
      });
    }
    for (const u of [U.yousef, U.omar, U.lina, U.faris, U.maha, U.noura, U.salma, OBSERVER]) {
      await app.as(u.id, DEMO.org, async (q) => expect([u.name, await count(q, 'select count(*) as n from app.lesson_offers($1)', [DEMO.project])]).toEqual([u.name, 0]));
    }
    // A project is never offered its own lessons.
    await app.as(U.hana.id, DEMO.org, async (q) => expect(await count(q, 'select count(*) as n from app.lesson_offers($1)', [QLR.project])).toBe(0));
  });

  it('an answer is taken back by its author, on the project’s day it was given, unless it made a risk', async () => {
    const why = JSON.stringify([{ kind: 'client', client: 'Qamar Health Cluster' }]);
    const back = (q: Query, lesson: string) => refusal(q, 'select app.take_back_lesson_answer($1, $2)', [DEMO.project, lesson]);
    const pin = (q: Query, day: string) => q("select set_config('app.today', $1, true)", [day]);
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await pin(q, '2027-03-10');
      await q("select app.answer_lesson_offer($1, $2, 'useful', 2, $3, '2027-03-10')", [DEMO.project, QLR.l2, why]);
      await q("select app.lesson_to_risk($1, $2, 2, $3, '2027-03-10')", [DEMO.project, QLR.l3, why]);
      expect(await back(q, QLR.l3)).toBe('22023');
      expect(await back(q, QLR.l4)).toBe('P0002');
      await pin(q, '2027-03-11');
      expect(await back(q, QLR.l2)).toBe('22023');
      await pin(q, '2027-03-10');
      expect(await back(q, QLR.l2)).toBeNull();
      expect(await q('select answer from app.lesson_offers($1) where id = $2', [DEMO.project, QLR.l2])).toEqual([{ answer: null }]);
      // Who took it back is in the organisation's audit log, since the row that said who answered is gone; what was refused is not.
      await q("select set_config('app.user_id', $1, true)", [U.maha.id]);
      expect(await q("select actor_user_id as who, project_id as project, details from audit_event where action = 'lesson_offer.take_back'")).toEqual([
        { who: U.layla.id, project: DEMO.project, details: { lesson: QLR.l2, answer: 'useful' } },
      ]);
    });
  });

  it('an answer is kept once, read by the managers alone, and never written directly', async () => {
    const why = JSON.stringify([{ kind: 'client', client: 'Qamar Health Cluster' }]);
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q("select app.answer_lesson_offer($1, $2, 'not_relevant', 2, $3, '2027-03-10')", [DEMO.project, QLR.l2, why]);
      expect(await refusal(q, "select app.answer_lesson_offer($1, $2, 'useful', 2, $3, '2027-03-10')", [DEMO.project, QLR.l2, why])).toBe('23505');
      expect(await refusal(q, "select app.answer_lesson_offer($1, $2, 'made_risk', 2, $3, '2027-03-10')", [DEMO.project, QLR.l3, why])).toBe('22023');
      expect(await refusal(q, "select app.answer_lesson_offer($1, $2, 'useful', 2, $3, '2027-03-10')", [DEMO.project, QLR.l4, why])).toBe('23514');
      expect(await refusal(q, "select app.answer_lesson_offer($1, $2, 'useful', 1, $3, '2027-03-10')", [DEMO.project, QLR.l3, why])).toBe('23514');
      expect(await q('select answer from app.lesson_offers($1) where id = $2', [DEMO.project, QLR.l2])).toEqual([{ answer: 'not_relevant' }]);
      expect(await refusal(q, "update lesson_offer set answer = 'useful'")).toBe('42501');
      expect(await refusal(q, "insert into lesson_offer (id, org_id, project_id, lesson_id, score, why, offered_on, answer, answered_by) values (app.uuidv7(), $1, $2, $3, 2, $4, '2027-03-10', 'useful', $5)", [
        DEMO.org, DEMO.project, QLR.l3, why, U.layla.id,
      ])).toBe('42501');
      const rows = await q('select count(*) as n from lesson_offer');
      expect(Number(rows[0]!.n)).toBe(1);
    });
    for (const u of [U.yousef, U.omar, U.faris, U.salma, OBSERVER]) {
      await app.as(u.id, DEMO.org, async (q) => {
        expect(await refusal(q, "select app.answer_lesson_offer($1, $2, 'useful', 2, $3, '2027-03-10')", [DEMO.project, QLR.l3, why])).toBe('42501');
      });
    }
  });

  it('"Make it a risk" makes a draft risk of what may happen here: never the other project’s past, in the lesson’s words or as an early sign', async () => {
    const why = JSON.stringify([{ kind: 'client', client: 'Qamar Health Cluster' }, { kind: 'term', term: 'hosting', record: { kind: 'risk', title: 'Hosting' } }]);
    const L1_TITLE = 'Hosting approval took seven weeks, not ten working days.';
    const L2_TITLE = 'Arabic test scripts came late.';
    const read = async (q: Query, id: string) => (await q('select kind, title, state, origin, created_by, fields, project_id from register_entry where id = $1', [id]))[0];
    const make = async (q: Query, lesson: string, ...words: (string | null)[]) => {
      const more = words.map((_, i) => `, $${i + 4}`).join('');
      return ((await q(`select app.lesson_to_risk($1, $2, 3, $3, '2027-03-10'${more}) as risk`, [DEMO.project, lesson, why, ...words])) as [{ risk: string }])[0].risk;
    };
    const empty = { likelihood: null, impact: null, cause: null, effect: null, earlySign: null };
    await app.as(U.layla.id, DEMO.org, async (q) => {
      // The lesson's own title is what happened in the other project, however it is typed again.
      for (const past of [L1_TITLE, ` ${L1_TITLE.toUpperCase().slice(0, -1)} `]) {
        expect(await refusal(q, "select app.lesson_to_risk($1, $2, 3, $3, '2027-03-10', $4)", [DEMO.project, QLR.l1, why, past])).toBe('22023');
      }
      // In the manager's words, with the lesson's advice as what is done about it.
      const worded = await make(q, QLR.l1, 'Hosting approval may take weeks longer than clause 4.1 gives');
      expect(await read(q, worded)).toEqual({
        kind: 'risk', title: 'Hosting approval may take weeks longer than clause 4.1 gives', state: 'draft', origin: 'entry', created_by: U.layla.id, project_id: DEMO.project,
        fields: { ...empty, response: L1_FIELDS.nextTime },
      });
      expect(await q('select answer, risk_id from lesson_offer where lesson_id = $1', [QLR.l1])).toEqual([{ answer: 'made_risk', risk_id: worded }]);
      // A server of the version before gives no words: the title holds for whatever a lesson says.
      expect(await read(q, await make(q, QLR.l2))).toMatchObject({ title: `It could happen here too: ${L2_TITLE}`, fields: { ...empty, response: 'Write both together.' } });
      // A response that was cleared stays empty.
      expect(await read(q, await make(q, QLR.l3, 'Large training groups may need sessions again', ''))).toMatchObject({ fields: { ...empty, response: null } });
      expect(await count(q, 'select count(*) as n from app.lesson_offers($1) where answer is null', [DEMO.project])).toBe(0);
    });
    // Nobody but its managers makes one, with words or without.
    for (const u of [U.yousef, U.omar, U.faris, U.salma, OBSERVER]) {
      await app.as(u.id, DEMO.org, async (q) => {
        for (const more of ['', ", 'It may take weeks'"]) expect([u.name, await refusal(q, `select app.lesson_to_risk($1, $2, 3, $3, '2027-03-10'${more})`, [DEMO.project, QLR.l1, why])]).toEqual([u.name, '42501']);
      });
    }
  });

  it('a risk made of an Arabic lesson with no words of the manager’s says in Arabic that it may happen here', async () => {
    const why = JSON.stringify([{ kind: 'client', client: 'Qamar Health Cluster' }]);
    await auditor.as(U.layla.id, DEMO.org, async (q) => {
      await q("update register_entry set title = 'تأخرت الموافقة على الاستضافة سبعة أسابيع' where id = $1", [QLR.l1]);
      const [{ risk }] = (await q("select app.lesson_to_risk($1, $2, 2, $3, '2027-03-10') as risk", [DEMO.project, QLR.l1, why])) as [{ risk: string }];
      expect(await q('select title from register_entry where id = $1', [risk])).toEqual([{ title: 'قد يتكرر هنا: تأخرت الموافقة على الاستضافة سبعة أسابيع' }]);
    });
  });
});

describe('the Library (knowledge_item, section 15)', () => {
  it.each(MEMBERS.map((u) => [u.name, u.id]))('%s reads it and adds an item kept by themselves', async (_name, id) => {
    await app.as(id, DEMO.org, async (q) => {
      expect(await count(q, 'select count(*) as n from knowledge_item')).toBe(1);
      await q("insert into knowledge_item (id, org_id, kind, title, body, fields, keeper_id, created_by, updated_by) values (app.uuidv7(), $1, 'term', 'Go-live', 'The day the app reaches patients.', $2, $3, $3, $3)", [
        DEMO.org, JSON.stringify({ english: 'Go-live', arabic: 'الإطلاق' }), id,
      ]);
      expect(await refusal(q, "insert into knowledge_item (id, org_id, kind, title, body, keeper_id, created_by, updated_by) values (app.uuidv7(), $1, 'guide', 'Mine', 'Kept by someone else.', $2, $3, $3)", [
        DEMO.org, U.hana.id === id ? U.layla.id : U.hana.id, id,
      ])).toBe('42501');
    });
  });

  it.each(GUESTS.map((u) => [u.name, u.id]))('%s, a guest, reads and adds nothing', async (_name, id) => {
    await app.as(id, DEMO.org, async (q) => {
      expect(await count(q, 'select count(*) as n from knowledge_item')).toBe(0);
      expect(await count(q, 'select count(*) as n from knowledge_link')).toBe(0);
      expect(await count(q, "select count(*) as n from app.search_library('hosting')")).toBe(0);
      // A guest is never a keeper, so the item is refused before its rules are read.
      expect(await refusal(q, "insert into knowledge_item (id, org_id, kind, title, body, keeper_id, created_by, updated_by) values (app.uuidv7(), $1, 'guide', 'G', 'B', $2, $2, $2)", [DEMO.org, id])).toBe('23514');
      expect(await q("update knowledge_item set status = 'retired', updated_by = app.user_id() returning id")).toEqual([]);
    });
  });

  it('the keeper, owners and admins change and retire it; other members, a portfolio lead included, change nothing', async () => {
    for (const u of [U.hana, U.faris, U.maha]) {
      await app.as(u.id, DEMO.org, async (q) => {
        expect(await q("update knowledge_item set status = 'retired', updated_by = app.user_id() where id = $1 returning status", [QLR.guide])).toEqual([{ status: 'retired' }]);
      });
    }
    for (const u of [U.lina, U.noura, U.layla, U.yousef, U.omar]) {
      await app.as(u.id, DEMO.org, async (q) => {
        expect(await q("update knowledge_item set status = 'retired', updated_by = app.user_id() where id = $1 returning status", [QLR.guide])).toEqual([]);
      });
    }
  });

  it('is asked about only through its function, and a guest asks nothing', async () => {
    await app.as(U.lina.id, DEMO.org, async (q) => {
      expect(await refusal(q, 'update knowledge_item set check_asked_by = app.user_id(), check_asked_at = now() where id = $1', [QLR.guide])).toBe('42501');
      expect(
        await refusal(q, "insert into knowledge_item (id, org_id, kind, title, body, keeper_id, created_by, updated_by, check_asked_by, check_asked_at) values (app.uuidv7(), $1, 'guide', 'G', 'B', $2, $2, $2, $3, now())", [
          DEMO.org, U.lina.id, U.hana.id,
        ]),
      ).toBe('42501');
      await q('select app.ask_keeper($1, true)', [QLR.guide]);
      expect(await q('select check_asked_by from knowledge_item where id = $1', [QLR.guide])).toEqual([{ check_asked_by: U.lina.id }]);
    });
    for (const u of GUESTS) await app.as(u.id, DEMO.org, async (q) => expect([u.name, await refusal(q, 'select app.ask_keeper($1, true)', [QLR.guide])]).toEqual([u.name, 'P0002']));
  });

  it('is handed on only to a member of the organisation, and keeps its kind and author', async () => {
    await app.as(U.hana.id, DEMO.org, async (q) => {
      expect(await refusal(q, 'update knowledge_item set keeper_id = $2, updated_by = app.user_id() where id = $1', [QLR.guide, U.salma.id])).toBe('23514');
      expect(await refusal(q, "update knowledge_item set kind = 'term', updated_by = app.user_id() where id = $1", [QLR.guide])).toBe('42501');
      const [{ version }] = (await q('update knowledge_item set keeper_id = $2, updated_by = app.user_id() where id = $1 returning version', [QLR.guide, U.lina.id])) as [{ version: number }];
      expect(version).toBe(2);
    });
  });

  it('is still changed, retired and handed on by an owner or admin once its keeper has left, and nobody is asked about it until then', async () => {
    await app.as(U.lina.id, DEMO.org, async (q) => {
      const be = (u: { id: string }) => q("select set_config('app.user_id', $1, true)", [u.id]);
      const left = async () => {
        await q('savepoint attempt');
        const why = await q('select app.ask_keeper($1, true)', [QLR.guide]).then(() => null, (e: Error) => e.message);
        await q('rollback to savepoint attempt');
        return why;
      };
      await q('select app.ask_keeper($1, true)', [QLR.guide]);
      await be(U.maha);
      await q('select app.remove_member($1)', [U.hana.id]);
      // Right as it stands, changed and out of the Library: each is written, and none of it hands the item on.
      for (const change of ["review_on = '2028-03-10', last_checked_on = '2027-03-10'", "body = 'Ask for the environment in the first month.'", "status = 'retired'"]) {
        await q('savepoint attempt');
        expect([change, await q(`update knowledge_item set ${change}, updated_by = app.user_id() where id = $1 returning keeper_id, version, check_asked_by`, [QLR.guide])]).toEqual([
          change, [{ keeper_id: U.hana.id, version: 2, check_asked_by: null }],
        ]);
        await q('rollback to savepoint attempt');
      }
      // The ask from while she was here can be taken back, but nobody asks her any more.
      await be(U.lina);
      await q('select app.ask_keeper($1, false)', [QLR.guide]);
      expect(await left()).toBe('keeperLeft');
      await be(U.maha);
      expect(await left()).toBe('keeperLeft');
      expect(await refusal(q, "insert into knowledge_item (id, org_id, kind, title, body, keeper_id, created_by, updated_by) values (app.uuidv7(), $1, 'guide', 'G', 'B', $2, $3, $3)", [DEMO.org, U.hana.id, U.maha.id])).not.toBeNull();
      await q('update knowledge_item set keeper_id = $2, updated_by = app.user_id() where id = $1', [QLR.guide, U.yousef.id]);
      expect(await refusal(q, 'update knowledge_item set keeper_id = $2, updated_by = app.user_id() where id = $1', [QLR.guide, U.hana.id])).toBe('23514');
      expect(await left()).toBeNull();
    });
  });

  it('hands on the ask that stood when its keeper left', async () => {
    await app.as(U.lina.id, DEMO.org, async (q) => {
      await q('select app.ask_keeper($1, true)', [QLR.guide]);
      await q("select set_config('app.user_id', $1, true)", [U.maha.id]);
      await q('select app.remove_member($1)', [U.hana.id]);
      await q('update knowledge_item set keeper_id = $2, updated_by = app.user_id() where id = $1', [QLR.guide, U.yousef.id]);
      expect(await q('select keeper_id, check_asked_by from knowledge_item where id = $1', [QLR.guide])).toEqual([{ keeper_id: U.yousef.id, check_asked_by: U.lina.id }]);
    });
  });

  it('checks each kind’s fields and body', async () => {
    await app.as(U.lina.id, DEMO.org, async (q) => {
      const add = (kind: string, body: string, fields: object) =>
        refusal(q, 'insert into knowledge_item (id, org_id, kind, title, body, fields, keeper_id, created_by, updated_by) values (app.uuidv7(), $1, $2, $3, $4, $5, $6, $6, $6)', [
          DEMO.org, kind, 'Title', body, JSON.stringify(fields), U.lina.id,
        ]);
      expect(await add('contact', 'An opinion of them.', { organisation: 'Qamar', askAbout: 'Hosting' })).toBe('23514');
      expect(await add('contact', '', { organisation: 'Qamar', askAbout: 'Hosting', rating: 'slow' })).toBe('23514');
      expect(await add('contact', '', { organisation: 'Qamar', askAbout: 'Hosting', email: 'k@qamar-health.example' })).toBeNull();
      expect(await add('term', 'x'.repeat(501), { english: 'A', arabic: 'ب' })).toBe('23514');
      expect(await add('guide', 'x'.repeat(8001), {})).toBe('23514');
      expect(await add('client_question', 'No.', {})).toBe('23514');
      expect(await add('template_file', 'A form.', { fileKey: 'k', fileName: 'f.docx', contentType: 'x', sizeBytes: 10, sha256: 'a'.repeat(64) })).toBeNull();
    });
  });

  it('is found by its words for every member and by no guest', async () => {
    await app.as(U.lina.id, DEMO.org, async (q) => {
      expect((await q("select title from app.search_library('hosting')")).map((r) => r.title)).toEqual(['Getting a hosting environment approved at Qamar Health Cluster']);
    });
    await app.as(U.salma.id, DEMO.org, async (q) => expect(await count(q, "select count(*) as n from app.search_library('hosting')")).toBe(0));
  });
});

describe('the Library’s links (knowledge_link, section 15)', () => {
  it('every member reads that a link exists; only those who read its target read the target', async () => {
    const reads = async (id: string) =>
      app.as(id, DEMO.org, async (q) => {
        const [link] = await q('select target_type, target_id, app.reads_knowledge_target(target_type, target_id) as reads from knowledge_link where item_id = $1', [QLR.guide]);
        return link;
      });
    expect(await reads(U.hana.id)).toEqual({ target_type: 'source_document', target_id: QLR.letter, reads: true });
    expect(await reads(U.lina.id)).toEqual({ target_type: 'source_document', target_id: QLR.letter, reads: false });
    expect(await reads(U.layla.id)).toEqual({ target_type: 'source_document', target_id: QLR.letter, reads: false });
    // The owner without a role on the project sees that the letter exists, not its text, so the link does not open for them either.
    expect(await reads(U.faris.id)).toEqual({ target_type: 'source_document', target_id: QLR.letter, reads: false });
  });

  it('is added only by someone who changes the item and reads its target', async () => {
    const add = (q: Query, item: string, type: string, target: string) =>
      refusal(q, 'insert into knowledge_link (id, org_id, item_id, target_type, target_id, target_project_id, created_by) values (app.uuidv7(), $1, $2, $3, $4, $5, app.user_id())', [
        DEMO.org, item, type, target, QLR.project,
      ]);
    await app.as(U.hana.id, DEMO.org, async (q) => {
      expect(await add(q, QLR.guide, 'passage', QLR.passage)).toBeNull();
      expect(await add(q, QLR.guide, 'register_entry', QLR.l4)).toBeNull();
      expect(await add(q, QLR.guide, 'register_entry', '01a230b1-0000-7000-8000-0000000000ff')).toBe('23514');
    });
    await app.as(U.lina.id, DEMO.org, async (q) => {
      // Lina neither keeps the guide nor reads the letter.
      expect(await add(q, QLR.guide, 'passage', QLR.passage)).toBe('42501');
      const [{ id }] = (await q(
        "insert into knowledge_item (id, org_id, kind, title, body, keeper_id, created_by, updated_by) values (app.uuidv7(), $1, 'guide', 'Lina''s guide', 'Body.', $2, $2, $2) returning id",
        [DEMO.org, U.lina.id],
      )) as [{ id: string }];
      expect(await add(q, id, 'source_document', QLR.letter)).toBe('42501');
      expect(await add(q, id, 'register_entry', QLR.l1)).toBe('42501');
    });
    await app.as(U.yousef.id, DEMO.org, async (q) => {
      // Yousef reads L1 on QLR, where he is named, but does not keep the guide.
      expect(await add(q, QLR.guide, 'register_entry', QLR.l1)).toBe('42501');
    });
  });
});
