/**
 * Not heard yet (migration 0104; docs/foresight.md sections 8 and 11; decisions E100 to E103): the
 * catalogue's proof that `app.not_heard` reads only records' dates, never sign-ins, read marks, Ask's
 * questions, What Deputy did or the audit trail; that only the managers read it and its answers; and
 * how an ask reaches an owner on our side, or another party only as a draft the project manager approves.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planId } from '../seed/plan';
import { Conn, DEMO, U, prepareTestDatabase, type Query } from './harness';

let app: Conn;
let owner: Conn;

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
  owner = await Conn.open('owner');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.close();
});

const P = DEMO.project;
const PEOPLE = DEMO.people;
const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);
const pinDay = (q: Query, day: string) => q("select set_config('app.today', $1, true)", [day]);

/** Runs each statement in a savepoint, so one refusal does not abort the rest of the test's transaction. */
const guarded =
  (q: Query): Query =>
  async (text, params) => {
    await q('savepoint attempt');
    try {
      const rows = await q(text, params);
      await q('release savepoint attempt');
      return rows;
    } catch (e) {
      await q('rollback to savepoint attempt');
      throw e;
    }
  };

/** What `app.not_heard` may read: the records of section 8.2's lines, and the answers. */
const READS = new Set([
  'acceptance',
  'change_request',
  'commitment_checkin',
  'decision',
  'due_rule',
  'not_heard_answer',
  'outgoing',
  'party',
  'person',
  'plan_task',
  'project',
  'register_entry',
  'task_assignment',
]);

/** What it must never read (E100): sign-ins, read marks, Ask, What Deputy did, the audit trail, sessions. */
const NEVER = ['last_seen', 'ask_question', 'assistant_action', 'assistant_action_event', 'audit_event', 'session', 'account', 'verification', 'job', 'people_prompt'];

describe('what Not heard yet reads, from the catalogue', () => {
  it('records the tables it reads, and none of them is about people’s activity', async () => {
    const rows = await owner.as(null, null, (q) =>
      q(
        `select distinct c.relname as name, n.nspname as schema
         from pg_depend d join pg_class c on c.oid = d.refobjid join pg_namespace n on n.oid = c.relnamespace
         where d.classid = 'pg_proc'::regclass and d.objid = 'app.not_heard(uuid)'::regprocedure and d.refclassid = 'pg_class'::regclass`,
      ),
    );
    const read = rows.map((r) => r.name as string);
    // A SQL-standard body records its dependencies; were it written as text, this list would be empty.
    expect(read.length).toBeGreaterThan(5);
    for (const table of NEVER) expect([table, read.includes(table)]).toEqual([table, false]);
    expect(read.filter((t) => !READS.has(t))).toEqual([]);
    expect(rows.every((r) => r.schema === 'public')).toBe(true);
  });

  it('calls three functions of ours: the managers’ check and whether an owner is on the project with an account, which read project roles only, and a paper’s number, which reads nothing', async () => {
    const rows = await owner.as(null, null, (q) =>
      q(
        `select distinct p.oid::regprocedure::text as fn, p.prosrc as src, p.provolatile::text as reads
         from pg_depend d join pg_proc p on p.oid = d.refobjid
         where d.classid = 'pg_proc'::regclass and d.objid = 'app.not_heard(uuid)'::regprocedure and d.refclassid = 'pg_proc'::regclass
           and p.pronamespace = 'app'::regnamespace
         order by 1`,
      ),
    );
    // The number is worked out from what the row itself holds (0173): immutable, and no table in its words.
    expect(rows.map((r) => [r.fn, r.reads])).toEqual([
      ['app.has_account(uuid)', 's'],
      ['app.manages_project(uuid)', 's'],
      ['app.paper_number(outgoing_kind,jsonb,integer)', 'i'],
    ]);
    expect(String(rows[2]!.src)).not.toMatch(/\b(from|join)\b/i);
    for (const { src } of rows) for (const table of NEVER) expect(String(src)).not.toMatch(new RegExp(`\\b${table}\\b`));
  });

  it('gives no row about a person: its kinds are records, and no row counts anything by person', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await pinDay(q, '2027-03-10');
      const rows = await q('select kind, facts from app.not_heard($1)', [P]);
      expect(new Set(rows.map((r) => r.kind))).toEqual(new Set(['commitment', 'party', 'reply']));
      for (const r of rows) expect(JSON.stringify(r.facts)).not.toMatch(/"(count|people|person_count|by_person)"/);
      const qamar = rows.find((r) => r.kind === 'party' && (r.facts as { name: string }).name === 'Qamar Health Cluster')!;
      expect((qamar.facts as { lastWord: string }).lastWord).toBe('2027-02-17');
      const review = rows.find((r) => r.kind === 'commitment' && (r.facts as { name: string }).name === 'Client review of the design')!;
      expect((review.facts as { lastCheckin: string }).lastCheckin).toBe('2027-02-17');
    });
  });
});

describe('who reads it', () => {
  it('the project manager and the co-manager read the facts; no one else reads a row', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect((await q('select count(*)::int as n from app.not_heard($1)', [P]))[0]!.n).toBeGreaterThan(0);
      await actAs(q, U.hana.id);
      expect((await q('select count(*)::int as n from app.not_heard($1)', [P]))[0]!.n).toBeGreaterThan(0);
      for (const who of [U.yousef, U.omar, U.salma, U.rami, U.faris, U.maha, U.noura]) {
        await actAs(q, who.id);
        expect([who.name, (await q('select count(*)::int as n from app.not_heard($1)', [P]))[0]!.n]).toEqual([who.name, 0]);
      }
    });
  });

  it('answers are the managers’: no one else reads or adds one, and no one changes or removes one', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await pinDay(q, '2027-03-10');
      const key = `commitment:${planId('review')}`;
      const [{ id }] = (await q("select app.answer_not_heard($1, $2, 'heard', 'Salma called on Monday.', null) as id", [P, key])) as [{ id: string }];
      const row = (await q('select answer, note, answered_on::text, quiet_until::text, answered_by from not_heard_answer where id = $1', [id]))[0]!;
      // Ten working days on a Sunday-to-Thursday week from Wednesday 10 March 2027.
      expect(row).toEqual({ answer: 'heard', note: 'Salma called on Monday.', answered_on: '2027-03-10', quiet_until: '2027-03-24', answered_by: U.layla.id });
      await expect(q('update not_heard_answer set note = $1 where id = $2', ['Changed', id])).rejects.toThrow(/permission denied/);
      await expect(q('delete from not_heard_answer where id = $1', [id])).rejects.toThrow(/permission denied/);
      await actAs(q, U.hana.id);
      expect((await q('select count(*)::int as n from not_heard_answer'))[0]!.n).toBe(1);
      for (const who of [U.yousef, U.omar, U.salma, U.rami, U.faris, U.maha, U.noura]) {
        await actAs(q, who.id);
        expect([who.name, (await q('select count(*)::int as n from not_heard_answer'))[0]!.n]).toEqual([who.name, 0]);
        await expect(q("select app.answer_not_heard($1, $2, 'heard', 'A note.', null)", [P, key])).rejects.toThrow(/notAllowed|row-level security/);
        await expect(
          q("insert into not_heard_answer (id, org_id, project_id, line_key, answer, note, answered_on, quiet_until, answered_by) values (app.uuidv7(), $1, $2, $3, 'heard', 'x', '2027-03-10', '2027-03-24', $4)", [
            DEMO.org,
            P,
            key,
            who.id,
          ]),
        ).rejects.toThrow(/row-level security/);
      }
    });
  });

  it('"We heard" needs how or a note, and "Not needed" the record’s date', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const key = `commitment:${planId('review')}`;
      await expect(q("select app.answer_not_heard($1, $2, 'heard', '  ', null)", [P, key])).rejects.toThrow(/noteRequired/);
      await expect(q("select app.answer_not_heard($1, $2, 'not_needed', 'The client is away.', null)", [P, key])).rejects.toThrow(/invalid/);
      await q("select app.answer_not_heard($1, $2, 'not_needed', 'The review moved to April.', '2027-03-21')", [P, key]);
      expect(await q('select answer, record_on::text, quiet_until from not_heard_answer')).toEqual([{ answer: 'not_needed', record_on: '2027-03-21', quiet_until: null }]);
      await q("select app.answer_not_heard($1, $2, 'not_needed', null, '2027-03-21')", [P, key]);
      await expect(q("select app.answer_not_heard($1, $2, 'heard', null, null, 'pigeon')", [P, key])).rejects.toThrow(/how_check/);
      await q("select app.answer_not_heard($1, $2, 'heard', null, null, 'phone')", [P, key]);
      expect(await q("select how, note from not_heard_answer where answer = 'heard'")).toEqual([{ how: 'phone', note: null }]);
    });
  });

  it('"We heard" keeps the day the word came: no later than today, no earlier than the matter began, and today where nobody gave one', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await pinDay(q, '2027-03-24');
      const key = `commitment:${planId('sdd')}`;
      const heard = (on: string | null, of = key) => q("select app.answer_not_heard($1, $2, 'heard', null, null, 'phone', $3::date) as id", [P, of, on]);
      await heard('2027-03-09');
      await heard(null);
      // As a server of the version before calls it.
      await q("select app.answer_not_heard($1, $2, 'heard', null, null, 'phone')", [P, key]);
      expect(await q("select heard_on::text, answered_on::text, quiet_until::text from not_heard_answer where line_key = $1 order by heard_on", [key])).toEqual([
        { heard_on: '2027-03-09', answered_on: '2027-03-24', quiet_until: '2027-04-07' },
        { heard_on: '2027-03-24', answered_on: '2027-03-24', quiet_until: '2027-04-07' },
        { heard_on: '2027-03-24', answered_on: '2027-03-24', quiet_until: '2027-04-07' },
      ]);
      const facts = (await q("select facts from app.not_heard($1) where kind = 'answer'", [P])).map((r) => r.facts as { how: string; heardOn: string });
      expect(facts.map((f) => [f.how, f.heardOn]).sort()).toEqual([['phone', '2027-03-09'], ['phone', '2027-03-24'], ['phone', '2027-03-24']]);
      await expect(heard('2027-03-25')).rejects.toThrow(/dateInFuture/);
      await expect(heard('2020-01-01')).rejects.toThrow(/beforeItBegan/);
      await expect(q("select app.answer_not_heard($1, $2, 'not_needed', null, '2027-03-21', null, '2027-03-09')", [P, key])).rejects.toThrow(/invalid/);
    });
  });

  it('is taken back by whoever gave it, on its own day, while it is the last on its line', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await pinDay(q, '2027-03-24');
      const key = `commitment:${planId('sdd')}`;
      const heard = async () => (await q("select app.answer_not_heard($1, $2, 'heard', null, null, 'meeting') as id", [P, key]))[0]!.id as string;
      const back = (...ids: string[]) => q('select app.take_back_not_heard($1::uuid[]) as id', [ids]);
      const first = await heard();
      for (const who of [U.yousef, U.salma, U.noura]) {
        await actAs(q, who.id);
        await expect(back(first)).rejects.toThrow(/not found/);
      }
      await actAs(q, U.hana.id);
      await expect(back(first)).rejects.toThrow(/only its author/);
      await actAs(q, U.layla.id);
      await pinDay(q, '2027-03-25');
      await expect(back(first)).rejects.toThrow(/on its own day/);
      await pinDay(q, '2027-03-24');
      await back(first);
      expect((await q('select count(*)::int as n from not_heard_answer'))[0]!.n).toBe(0);
      await expect(back(first)).rejects.toThrow(/not found/);

      // An ask goes the same way until its owner has checked in.
      const asked = (await q('select app.ask_for_word($1, $2, $3::uuid[], null, null, null, null) as id', [P, key, [PEOPLE.yousef]]))[0]!.id as string;
      await actAs(q, U.yousef.id);
      await q("select * from app.check_in($1, $2, 'likely', 70::smallint, null, null, '2027-03-24'::date)", [planId('sdd'), PEOPLE.yousef]);
      await actAs(q, U.layla.id);
      await expect(back(asked)).rejects.toThrow(/nothing stands on it/);
      // Of several, the one that was answered stays and the others go.
      const second = await heard();
      expect(await back(asked, second)).toEqual([{ id: second }]);
      expect(await q('select id from not_heard_answer')).toEqual([{ id: asked }]);
      // The organisation's audit log keeps who took back what, since the row that said it is gone.
      await actAs(q, U.maha.id);
      expect(await q("select actor_user_id, subject_id, details from audit_event where action = 'not_heard.take_back' order by at, cmin::text::bigint")).toEqual(
        [first, second].map((id) => ({ actor_user_id: U.layla.id, subject_id: id, details: { line: key, answer: 'heard' } })),
      );
    });
  });

  it('is passed over where it is already gone, and the others of the press still go', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await pinDay(q, '2027-03-24');
      const line = (task: string) => `commitment:${planId(task)}`;
      const heard = async (task: string) => (await q("select app.answer_not_heard($1, $2, 'heard', null, null, 'meeting') as id", [P, line(task)]))[0]!.id as string;
      const back = (...ids: string[]) => q('select app.take_back_not_heard($1::uuid[]) as id', [ids]);
      const one = await heard('sdd');
      const other = await heard('ux');
      expect(await back(one)).toEqual([{ id: one }]);
      expect(await back(one, other)).toEqual([{ id: other }]);
      expect(await q('select id from not_heard_answer')).toEqual([]);
      // With all of them gone there is nothing to take back.
      await expect(back(one, other)).rejects.toThrow(/answer not found/);
      // One that is there and can't go back says so, whatever is gone beside it, and somebody else's is still refused.
      const [early, late] = [await heard('sdd'), await heard('sdd')].sort() as [string, string];
      await expect(back(one, early)).rejects.toThrow(/nothing stands on it/);
      await actAs(q, U.hana.id);
      await expect(back(one, late)).rejects.toThrow(/only its author/);
      await actAs(q, U.maha.id);
      expect(await q("select subject_id, details from audit_event where action = 'not_heard.take_back' order by at, cmin::text::bigint")).toEqual([
        { subject_id: one, details: { line: line('sdd'), answer: 'heard' } },
        { subject_id: other, details: { line: line('ux'), answer: 'heard' } },
      ]);
    });
  });
});

describe('asking for word', () => {
  it('on our side, a note reaches the owners asked, beside their commitment, until they check in', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await pinDay(q, '2027-03-24');
      const key = `commitment:${planId('sdd')}`;
      await q('select app.ask_for_word($1, $2, $3::uuid[], null, null, null, null)', [P, key, [PEOPLE.yousef]]);
      // Asked again while the ask stands: refused.
      await expect(q('select app.ask_for_word($1, $2, $3::uuid[], null, null, null, null)', [P, key, [PEOPLE.yousef]])).rejects.toThrow(/alreadyAsked/);
      // A note reaches only an owner on our side with an account.
      await expect(q('select app.ask_for_word($1, $2, $3::uuid[], null, null, null, null)', [P, `commitment:${planId('review')}`, [PEOPLE.salma]])).rejects.toThrow(/notOurSide/);
      expect(await q('select task_id, asked_by, asked_on::text from app.my_word_requests($1)', [P])).toEqual([]);
      await actAs(q, U.yousef.id);
      expect(await q('select task_id, asked_by, asked_on::text from app.my_word_requests($1)', [P])).toEqual([
        { task_id: planId('sdd'), asked_by: 'Layla Haddad', asked_on: '2027-03-24' },
      ]);
      // Not the managers' answers themselves: the owner reads their own note only.
      expect((await q('select count(*)::int as n from not_heard_answer'))[0]!.n).toBe(0);
      await actAs(q, U.hana.id);
      expect(await q('select * from app.my_word_requests($1)', [P])).toEqual([]);
      await actAs(q, U.yousef.id);
      await q("select * from app.check_in($1, $2, 'likely', 70::smallint, null, null, '2027-03-24'::date)", [planId('sdd'), PEOPLE.yousef]);
      expect(await q('select * from app.my_word_requests($1)', [P])).toEqual([]);
    });
  });

  it('to another party, a draft message that reaches no one until the project manager approves it and marks it sent', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await pinDay(q, '2027-03-24');
      const key = `party:${DEMO.partyClient}`;
      const content = { party: { id: DEMO.partyClient, name: 'Qamar Health Cluster' }, records: [{ kind: 'commitment', id: planId('review'), name: 'Client review of the design', on: '2027-03-21' }] };
      const [{ id }] = (await q("select app.ask_for_word($1, $2, null, $3, 'Request for word: Qamar Health Cluster', 'en', $4) as id", [P, key, DEMO.partyClient, content])) as [{ id: string }];
      const doc = (await q('select o.kind::text as kind, o.status::text as status, o.to_party_id, o.content from not_heard_answer n join outgoing o on o.id = n.outgoing_id where n.id = $1', [id]))[0]!;
      expect(doc).toEqual({ kind: 'word_request', status: 'draft', to_party_id: DEMO.partyClient, content });
      // The client's representative reads nothing of it while it is a draft.
      await actAs(q, U.salma.id);
      expect(await q('select id from app.shared_outgoing($1)', [P])).toEqual([]);
      // Only the project manager approves; then they mark it sent, and the client reads it.
      await actAs(q, U.hana.id);
      const [{ outgoing }] = (await q('select outgoing_id as outgoing from not_heard_answer where id = $1', [id])) as [{ outgoing: string }];
      await expect(q('select app.approve_outgoing($1, 1)', [outgoing])).rejects.toThrow(/only the project manager approves/);
      await actAs(q, U.layla.id);
      const v = (await q('select app.approve_outgoing($1, 1) as v', [outgoing]))[0]!.v as number;
      await q("select app.mark_outgoing_sent($1, $2, '2027-03-24', '{}'::project_role[], null, null)", [outgoing, v]);
      await actAs(q, U.salma.id);
      expect((await q('select id from app.shared_outgoing($1)', [P])).map((r) => r.id)).toEqual([outgoing]);
      // Not to a party of our own side, and never with an outcome of its own.
      await actAs(q, U.layla.id);
      await expect(q("select app.ask_for_word($1, $2, null, $3, 'x', 'en', '{}')", [P, `party:${DEMO.partyUs}`, DEMO.partyUs])).rejects.toThrow(/notAParty/);
    });
  });
});
