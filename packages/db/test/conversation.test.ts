/**
 * The project conversation at the database (migrations 0112 and 0114; docs/conversation.md sections 4, 5,
 * 7 to 10 and 13; docs/architecture.md section 4.1), by direct SQL as the app role, for every role:
 *
 * - who reads the team channel: the managers and the team members of our organisation, and no one else, a
 *   guest given any of their roles included;
 * - every write is a function that decides who may, with nothing granted beside it;
 * - "Got it" and one's place are their own person's alone, hold no time, and change nothing anyone else
 *   can read;
 * - writing and reading leave no trace anyone outside the channel can find: everything each of them may
 *   read is the same after a conversation as before it, but for the two audit rows the design allows;
 * - project memory finds its messages, and the archive's index holds its files, for its readers alone; a
 *   file kept in the archive says nowhere there that it came from a conversation;
 * - no function outside the step names any of its tables, but for the four that join it to those.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONVERSATION_LIMITS, CONVERSATION_RECORD_REFUSALS, CONVERSATION_REFUSALS, MESSAGE_RECORDS, ORG_ROLES, PROJECT_ROLES, RECORD_MARK, readsTeamChannel, talkEvent, uuidv7 } from '@almodeer/domain';
import { roleUrl } from '../scripts/env';
import { planId } from '../seed/plan';
import { CONVERSATION_TABLES, GUESTS, OTHER_TALK, addGuests } from './conversation-fixture';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { FIXTURE, OBSERVER, addObserver, insertRegisterFixture } from './registers-fixture';

let app: Conn;
let owner: Conn;

const P = DEMO.project;
const ORG = DEMO.org;
const PEOPLE = DEMO.people;
const DAY = '2027-03-08';

beforeAll(async () => {
  await prepareTestDatabase();
  const c = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await c.connect();
  try {
    await insertRegisterFixture(c);
    await addObserver(c);
    await addGuests(c);
  } finally {
    await c.end();
  }
  app = await Conn.open('app');
  owner = await Conn.open('owner');
}, 120_000);

afterAll(async () => {
  await app?.close();
  await owner?.close();
});

const READERS = [U.layla, U.hana, U.yousef];
/** Everyone who does not read it: the sponsor, both representatives, an observer, the organisation's leaders, a member not on the project, and a guest in each role of our side. */
const OTHERS: { id: string; name: string }[] = [U.omar, U.salma, U.rami, OBSERVER, U.faris, U.maha, U.noura, U.lina, U.reem, GUESTS.team, GUESTS.coManager, GUESTS.manager];

const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);
const pin = (q: Query, day: string) => q("select set_config('app.today', $1, true)", [day]);
const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);

/** Runs a statement and gives its refusal, or null when it went through; the transaction carries on either way. */
async function refusal(q: Query, text: string, params: unknown[] = []): Promise<string | null> {
  await q('savepoint attempt');
  try {
    await q(text, params);
    await q('release savepoint attempt');
    return null;
  } catch (e) {
    await q('rollback to savepoint attempt');
    return (e as Error).message;
  }
}

interface Draft {
  id?: string;
  channel?: string | null;
  replyTo?: string | null;
  files?: string[];
  mentions?: string[];
  records?: { type: string; id: string }[];
}

const postParams = (words: string | null, d: Draft = {}) => [P, d.channel ?? null, d.id ?? uuidv7(), words, d.replyTo ?? null, d.files ?? null, d.mentions ?? null, d.records ? JSON.stringify(d.records) : null];
const POST = 'select * from app.post_message($1, $2, $3, $4, $5, $6::uuid[], $7::uuid[], $8)';

async function post(q: Query, words: string | null, d: Draft = {}): Promise<{ id: string; channel: string; number: number }> {
  const params = postParams(words, d);
  const [row] = await q(POST, params);
  return { id: params[2] as string, channel: row!.channel_id as string, number: row!.number as number };
}

async function announce(q: Query, words: string, until: string | null = null, id = uuidv7()): Promise<string> {
  await q('select * from app.announce($1, $2, $3, $4, null, null, null)', [P, id, words, until]);
  return id;
}

const FILE = 'select app.add_message_file($1, null, $2, $3, $4, $5, $6, $7, $8) as channel';
const fileParams = (c: string, name = 'interfaces.pdf', kind = 'file', type = 'application/pdf') => {
  const id = uuidv7();
  return { id, params: [P, id, kind, `${ORG}/${c.repeat(64)}`, c.repeat(64), name, 1200, type] };
};
async function addFile(q: Query, c: string, name?: string, kind?: string, type?: string): Promise<string> {
  const { id, params } = fileParams(c, name, kind, type);
  await q(FILE, params);
  return id;
}

/** Runs as Layla Haddad on Monday 8 March 2027, and rolls back. */
const inChannel = <T>(fn: (q: Query) => Promise<T>) =>
  app.as(U.layla.id, ORG, async (q) => {
    await pin(q, DAY);
    return fn(q);
  });

/** Every table and view the app role may read, by the columns it may read. */
async function readable(): Promise<{ table: string; columns: string }[]> {
  return owner.as(null, null, async (q) =>
    (
      await q(
        `select c.relname as table, string_agg(quote_ident(a.attname), ', ' order by a.attnum) as columns
         from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
         where n.nspname = 'public' and c.relkind in ('r', 'v') and has_column_privilege('almodeer_app', c.oid, a.attnum, 'SELECT')
         group by c.relname order by c.relname`,
      )
    ).map((r) => ({ table: r.table as string, columns: r.columns as string })),
  );
}

/** Everything the person acting can read: every row of every table, and what the product's reading functions give them. */
async function everything(q: Query, tables: { table: string; columns: string }[], functions = true): Promise<Record<string, unknown[]>> {
  const read: Record<string, unknown[]> = {};
  for (const { table, columns } of tables) read[table] = (await q(`select row_to_json(x)::text as r from (select ${columns} from ${table}) x order by 1`)).map((r) => r.r);
  if (!functions) return read;
  for (const [name, sql, params] of [
    ['changes_since', 'select * from app.changes_since($1, null)', [P]],
    ['project_changes', 'select app.project_changes($1) as r', [P]],
    ['status_evidence', 'select * from app.status_evidence($1, $2)', [P, DAY]],
    ['project_status', 'select * from app.project_status($1)', [P]],
    ['readiness_evidence', 'select app.readiness_evidence($1) as r', [P]],
    ['not_heard', 'select * from app.not_heard($1)', [P]],
    ['archive_items', 'select * from app.archive_items($1)', [P]],
    ['search_everywhere', "select * from app.search_everywhere('interface list')", []],
    ['search_messages', "select * from app.search_messages($1, 'interface list')", [P]],
    ['channel_readers', 'select * from app.channel_readers($1, null)', [P]],
    ['portfolio_benefits', 'select * from app.portfolio_benefits()', []],
  ] as [string, string, unknown[]][])
    read[`app.${name}`] = (await q(sql, params)).map((r) => JSON.stringify(r)).sort();
  return read;
}

describe('who reads the team channel', () => {
  it('the project manager, the co-manager and the team member read every table of it; everyone else reads no row, by direct SQL, a guest given any role of ours included', async () => {
    await inChannel(async (q) => {
      const file = await addFile(q, '1');
      const first = await post(q, `Section 5 is half written. ${RECORD_MARK}`, { mentions: [PEOPLE.yousef], records: [{ type: 'plan_task', id: planId('sdd') }], files: [file] });
      const reply = await post(q, 'Thanks.', { replyTo: first.id });
      const seen = async () => {
        const rows: Record<string, number> = {};
        for (const t of ['conversation_channel', 'message', 'message_mention', 'message_ref', 'message_file']) rows[t] = await count(q, `select count(*) as n from ${t}`);
        return rows;
      };
      for (const who of READERS) {
        await actAs(q, who.id);
        expect([who.name, await seen()]).toEqual([who.name, { conversation_channel: 1, message: 2, message_mention: 1, message_ref: 1, message_file: 1 }]);
        // Each learns their own standing there, and no one else's.
        expect(await q('select * from app.channel_reader($1)', [first.channel])).toEqual(
          await q(
            `select p.id as project_id, app.org_role() as org_role, app.project_role(p.id) as project_role, (select pe.id from person pe where pe.project_id = p.id and pe.user_id = app.user_id()) as person_id,
                    app.project_archived(p.id) as archived, p.time_zone from project p where p.id = $1`,
            [P],
          ),
        );
        expect((await q('select app.reads_team_channel($1) as t, app.reads_channel($2) as r, app.writes_channel($2) as w', [P, first.channel]))[0]).toEqual({ t: true, r: true, w: true });
      }
      for (const who of OTHERS) {
        await actAs(q, who.id);
        expect([who.name, await seen()]).toEqual([who.name, { conversation_channel: 0, message: 0, message_mention: 0, message_ref: 0, message_file: 0 }]);
        expect([who.name, (await q('select app.reads_team_channel($1) as t, app.reads_channel($2) as r, app.writes_channel($2) as w', [P, first.channel]))[0]]).toEqual([who.name, { t: false, r: false, w: false }]);
        // Asked for by its id, too, and by every function that reads.
        expect(await q('select id from message where id = any ($1::uuid[])', [[first.id, reply.id]])).toEqual([]);
        expect(await q('select * from app.my_channel_ids()')).toEqual([]);
        expect(await q('select * from app.channel_reader($1)', [first.channel])).toEqual([]);
        expect(await q('select * from app.tasks_named($1, $2)', [P, [planId('sdd')]])).toEqual([]);
        expect(await q('select * from app.people_named($1, $2)', [P, [PEOPLE.layla]])).toEqual([]);
        expect(await q('select * from app.channel_readers($1, null)', [P])).toEqual([]);
        expect(await q('select * from app.channel_readers($1, $2)', [P, first.channel])).toEqual([]);
        expect(await q("select * from app.search_messages($1, 'section')", [P])).toEqual([]);
      }
    });
  });

  it('for every role of the organisation with every role on the project: the rule, the policies’ own form of it, the names at the channel’s top and the rule the screens use give one answer', async () => {
    await owner.as(U.yousef.id, ORG, async (q) => {
      const channel = (await q("insert into conversation_channel (id, org_id, project_id, kind, deputy_reads, last_number) values (app.uuidv7(), $1, $2, 'team', true, 0) returning id", [ORG, P]))[0]!.id;
      /** What app.reads_channel says of the channel, and whether app.my_channel_ids gives it. */
      const both = async () => (await q('select app.reads_channel($1) as one, $1 in (select app.my_channel_ids()) as listed', [channel]))[0]!;
      for (const orgRole of ORG_ROLES) {
        await q('update membership set role = $2 where org_id = $1 and user_id = $3', [ORG, orgRole, U.yousef.id]);
        for (const projectRole of PROJECT_ROLES) {
          await q('update project_member set role = $2 where project_id = $1 and user_id = $3', [P, projectRole, U.yousef.id]);
          const expected = readsTeamChannel({ orgRole, projectRole });
          const reads = (await q('select app.reads_team_channel($1) as r', [P]))[0]!.r;
          await actAs(q, U.layla.id);
          const named = (await q('select user_id from app.channel_readers($1, null)', [P])).some((r) => r.user_id === U.yousef.id);
          await actAs(q, U.yousef.id);
          expect([orgRole, projectRole, reads, named]).toEqual([orgRole, projectRole, expected, expected]);
          expect([orgRole, projectRole, await both()]).toEqual([orgRole, projectRole, { one: expected, listed: expected }]);
        }
      }
      // With their access to the project ended, off the project, and out of the organisation.
      await q("update membership set role = 'owner' where org_id = $1 and user_id = $2", [ORG, U.yousef.id]);
      await q("update project_member set role = 'team' where project_id = $1 and user_id = $2", [P, U.yousef.id]);
      expect(await both()).toEqual({ one: true, listed: true });
      await q('update project_member set access_ended_at = now() where project_id = $1 and user_id = $2', [P, U.yousef.id]);
      expect(await both()).toEqual({ one: false, listed: false });
      await q('delete from project_member where project_id = $1 and user_id = $2', [P, U.yousef.id]);
      expect((await q('select app.reads_team_channel($1) as r', [P]))[0]!.r).toBe(false);
      expect(await both()).toEqual({ one: false, listed: false });
      await q("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'team', $4)", [ORG, P, U.yousef.id, DEMO.partyUs]);
      expect(await both()).toEqual({ one: true, listed: true });
      await q('delete from membership where org_id = $1 and user_id = $2', [ORG, U.yousef.id]);
      expect(await both()).toEqual({ one: false, listed: false });
    });
  });

  it('the people and the rows of the plan a message names are given as its readers read them in their own tables, for that project alone', async () => {
    await inChannel(async (q) => {
      await post(q, 'Hello');
      const all = `array(select t.id from plan_task t where t.project_id = $1)`;
      for (const who of READERS) {
        await actAs(q, who.id);
        const named = await q(`select id, name, status, duration, due::text, sprints, owners from app.tasks_named($1, ${all}) order by id`, [P]);
        expect(named.length).toBeGreaterThan(30);
        expect(named).toEqual(
          await q(
            `select t.id, t.name, t.status, t.duration, false as sprints,
                    coalesce(t.deadline::text, (select b.tasks -> t.id::text ->> 'finish' from plan_baseline b where b.project_id = t.project_id order by b.saved_at desc limit 1)) as due,
                    array(select pe.name from task_assignment a join person pe on pe.id = a.person_id where a.task_id = t.id order by a.created_at, a.id) as owners
             from plan_task t where t.project_id = $1 order by t.id`,
            [P],
          ),
        );
        const people = await q('select * from app.people_named($1, array(select pe.id from person pe where pe.project_id = $1)) order by id', [P]);
        expect(people.length).toBeGreaterThan(5);
        expect(people).toEqual(await q('select id, name from person where project_id = $1 order by id', [P]));
        // A row of one project asked for under another is not found.
        expect(await q('select id from app.people_named($1, $2)', [P, [OTHER.person]])).toEqual([]);
        expect(await q('select id from app.people_named($1, $2)', [OTHER.project, [OTHER.person, PEOPLE.layla]])).toEqual([]);
        expect(await q('select id from app.tasks_named($1, $2)', [P, [OTHER.taskA]])).toEqual([]);
        expect(await q('select id from app.tasks_named($1, $2)', [OTHER.project, [OTHER.taskA, planId('sdd')]])).toEqual([]);
      }
    });
  });

  it('its top line names who can read it, and nothing about who has', async () => {
    await inChannel(async (q) => {
      expect(await q('select * from app.channel_readers($1, null)', [P])).toEqual([
        { person_id: PEOPLE.layla, user_id: U.layla.id, name: 'Layla Haddad' },
        { person_id: PEOPLE.hana, user_id: U.hana.id, name: 'Hana Aziz' },
        { person_id: PEOPLE.yousef, user_id: U.yousef.id, name: 'Yousef Karim' },
      ]);
    });
  });

  it('someone taken off the project, or out of the organisation, reads nothing at once; what they wrote stays under their name', async () => {
    await inChannel(async (q) => {
      await actAs(q, U.yousef.id);
      const { id } = await post(q, 'I will send the interface list by Thursday.');
      await q('select app.keep_place($1, 1)', [(await q('select id from conversation_channel'))[0]!.id]);
      await actAs(q, U.faris.id);
      await q('select app.remove_member($1)', [U.yousef.id]);
      await actAs(q, U.yousef.id);
      expect(await count(q, 'select count(*) as n from message')).toBe(0);
      expect(await refusal(q, POST, postParams('Still here?'))).toBe('channel not found');
      expect(await refusal(q, 'select app.remove_message($1)', [id])).toBe('message not found');
      await actAs(q, U.layla.id);
      expect(await q('select m.words, pe.name from message m join person pe on pe.id = m.author_person_id where m.id = $1', [id])).toEqual([
        { words: 'I will send the interface list by Thursday.', name: 'Yousef Karim' },
      ]);
    });
  });

  it('a project that never uses it holds nothing: the channel’s row comes with its first message, and names nobody as who opened it', async () => {
    await inChannel(async (q) => {
      expect(await count(q, 'select count(*) as n from conversation_channel')).toBe(0);
      await post(q, 'Hello');
      expect(await q('select kind, party_id, who_writes, deputy_reads, teams_url, state, opened_by, opened_at, last_number from conversation_channel')).toEqual([
        { kind: 'team', party_id: null, who_writes: null, deputy_reads: true, teams_url: null, state: 'open', opened_by: null, opened_at: null, last_number: 1 },
      ]);
    });
  });
});

describe('every write is a function that decides who may', () => {
  it('the app role holds no insert, update or delete on any table of the conversation, and no system column of a channel or a message', async () => {
    await owner.as(null, null, async (q) => {
      for (const table of [...CONVERSATION_TABLES, 'conversation_file_removed']) {
        const [r] = await q(
          `select has_table_privilege('almodeer_app', $1::regclass, 'INSERT, UPDATE, DELETE, TRUNCATE') as writes, has_any_column_privilege('almodeer_app', $1::regclass, 'INSERT, UPDATE') as columns,
             (select relrowsecurity from pg_class where oid = $1::regclass) as rls, (select count(*)::int from pg_policy where polrelid = $1::regclass and polcmd <> 'r') as others`,
          [table],
        );
        expect([table, r]).toEqual([table, { writes: false, columns: false, rls: true, others: 0 }]);
      }
      expect((await q("select has_any_column_privilege('almodeer_app', 'conversation_file_removed', 'SELECT') as r"))[0]!.r).toBe(false);
    });
    await inChannel(async (q) => {
      const { id } = await post(q, 'Hello');
      for (const [sql, params] of [
        ["update message set words = 'x' where id = $1", [id]],
        ['delete from message where id = $1', [id]],
        ['update conversation_channel set deputy_reads = false', []],
        ['insert into announcement_read (org_id, project_id, channel_id, message_id, user_id) select org_id, project_id, channel_id, id, $1 from message', [U.hana.id]],
        ['insert into channel_place (org_id, project_id, channel_id, user_id, last_number) select org_id, project_id, channel_id, $1, 1 from message', [U.hana.id]],
        // Who has locked a row shows in these, and pressing "Got it" locks the announcement's.
        ['select xmax from message', []],
        ['select xmin, ctid from message', []],
        ['select xmax from conversation_channel', []],
        ['select file_key from conversation_file_removed', []],
      ] as [string, unknown[]][])
        expect([sql, await refusal(q, sql, params)]).toEqual([sql, expect.stringMatching(/permission denied/)]);
    });
  });

  it('everyone who does not read the channel is refused every write as for a channel that is not there; no write of theirs leaves a row', async () => {
    await inChannel(async (q) => {
      const file = await addFile(q, '2');
      const { id, channel } = await post(q, 'Hello');
      const announcement = await announce(q, 'Please send no draft to the client.');
      const { params } = fileParams('3');
      const writes: [string, unknown[]][] = [
        [POST, postParams('x')],
        [POST, postParams('x', { channel })],
        ["select app.add_said($1, app.uuidv7(), 'x', $2, 'phone', '2027-03-08', null, null)", [P, PEOPLE.sami]],
        ["select app.announce($1, app.uuidv7(), 'x', null, null, null, null)", [P]],
        ["select app.edit_message($1, 'x', null, null)", [id]],
        ['select app.remove_message($1)', [id]],
        ['select app.pin_message($1, true)', [id]],
        ['select app.end_announcement($1)', [announcement]],
        ['select app.got_it($1)', [announcement]],
        ['select app.keep_place($1, 1)', [channel]],
        [`select app.set_channel($1, null, '{"deputyReads": false}')`, [P]],
        [`select app.set_channel($1, $2, '{"deputyReads": false}')`, [P, channel]],
        [FILE, params],
        ['select app.drop_message_file($1)', [file]],
      ];
      for (const who of OTHERS) {
        await actAs(q, who.id);
        for (const [sql, p] of writes) expect([who.name, sql, await refusal(q, sql, p)]).toEqual([who.name, sql, expect.stringMatching(/^(channel|message|file) not found$/)]);
        // Drawing a thumbnail changes no photo of anyone else's.
        expect((await q('select app.set_message_thumbnail($1, $2) as r', [file, 'not/a-key']))[0]!.r).toBe(false);
        expect(await refusal(q, 'select * from app.sweep_conversation(now())')).toMatch(/only the worker/);
        expect([who.name, await count(q, 'select (select count(*) from announcement_read) + (select count(*) from channel_place) as n')]).toEqual([who.name, 0]);
      }
      await actAs(q, U.layla.id);
      expect(await q('select words from message order by number')).toEqual([{ words: 'Hello' }, { words: 'Please send no draft to the client.' }]);
    });
  });

  it('a kind of channel, a party and a message’s place change for no role, the tables’ owner included; a party’s channel waits for step 3g-b', async () => {
    await owner.as(U.layla.id, ORG, async (q) => {
      await pin(q, DAY);
      const { id, channel } = await post(q, 'Hello');
      const file = await addFile(q, '4');
      const second = await post(q, null, { files: [file] });
      for (const [sql, params, refused] of [
        ["update conversation_channel set kind = 'party', party_id = $2, who_writes = 'managers' where id = $1", [channel, DEMO.partyClient], /keeps its kind/],
        ['update conversation_channel set party_id = $2 where id = $1', [channel, DEMO.partyClient], /keeps its kind/],
        [
          "insert into conversation_channel (id, org_id, project_id, kind, party_id, who_writes, deputy_reads, opened_by, opened_at) values (app.uuidv7(), $1, $2, 'party', $3, 'managers', false, $4, now())",
          [ORG, P, DEMO.partyClient, U.layla.id],
          /conversation_channel_kind_3ga/,
        ],
        ["insert into conversation_channel (id, org_id, project_id, kind, deputy_reads) values (app.uuidv7(), $1, $2, 'team', true)", [ORG, P], /conversation_channel_team_idx/],
        ['update message set number = 99 where id = $1', [id], /keeps its channel/],
        ['update message set author_id = $2 where id = $1', [id, U.hana.id], /keeps its channel/],
        ["update message set origin = 'teams' where id = $1", [id], /keeps its channel/],
        ['update message_file set message_id = $2 where id = $1', [file, id], /keeps its channel/],
        ['update message_file set channel_id = app.uuidv7() where id = $1', [file], /keeps its channel/],
        ["insert into message (id, org_id, project_id, channel_id, number, author_id, words, origin, on_day) values (app.uuidv7(), $1, $2, $3, 9, $4, 'x', 'teams', '2027-03-08')", [ORG, P, channel, U.layla.id], /message_/],
      ] as [string, unknown[], RegExp][])
        expect([sql, await refusal(q, sql, params)]).toEqual([sql, expect.stringMatching(refused)]);
      expect(second.number).toBe(2);
    });
  });
});

describe('posting', () => {
  it('numbers each message in its channel, keeps its line breaks, and the day of the project', async () => {
    await inChannel(async (q) => {
      const first = await post(q, '  Section 5 is half written.\r\nI will send the interface list by Thursday. \n');
      await actAs(q, U.hana.id);
      await pin(q, '2027-03-09');
      const second = await post(q, 'Thanks.', { replyTo: first.id });
      expect([first.number, second.number, first.channel === second.channel]).toEqual([1, 2, true]);
      expect(await q('select number, words, reply_to, author_id, author_person_id, origin, on_day::text, edited_at, removed_at from message order by number')).toEqual([
        { number: 1, words: 'Section 5 is half written.\nI will send the interface list by Thursday.', reply_to: null, author_id: U.layla.id, author_person_id: PEOPLE.layla, origin: 'app', on_day: DAY, edited_at: null, removed_at: null },
        { number: 2, words: 'Thanks.', reply_to: first.id, author_id: U.hana.id, author_person_id: PEOPLE.hana, origin: 'app', on_day: '2027-03-09', edited_at: null, removed_at: null },
      ]);
    });
  });

  it('keeps a message sent twice once, and refuses its id to anyone else', async () => {
    await inChannel(async (q) => {
      const id = uuidv7();
      const first = await post(q, 'Sent once.', { id });
      const again = await post(q, 'Sent once.', { id });
      expect([again.number, again.channel]).toEqual([first.number, first.channel]);
      expect(await count(q, 'select count(*) as n from message')).toBe(1);
      expect((await q('select last_number from conversation_channel'))[0]!.last_number).toBe(1);
      await actAs(q, U.hana.id);
      expect(await refusal(q, POST, postParams('Mine now', { id }))).toBe('messageTaken');
      // Sent again after it was removed, it stays removed.
      await actAs(q, U.layla.id);
      await q('select app.remove_message($1)', [id]);
      await post(q, 'Sent once.', { id });
      expect(await q('select words, removed_how from message')).toEqual([{ words: null, removed_how: 'writer' }]);
    });
  });

  it('an id a message has anywhere else is not found, as everything of a channel one does not read: nothing says that it is taken', async () => {
    await inChannel(async (q) => {
      const posting = postParams('Mine now', { id: OTHER_TALK.reply });
      expect(await refusal(q, POST, posting)).toBe('message not found');
      expect(await refusal(q, 'select * from app.announce($1, $2, $3, null, null, null, null)', [P, OTHER_TALK.reply, 'Mine now'])).toBe('message not found');
      expect(await count(q, 'select count(*) as n from message')).toBe(0);
    });
  });

  it('refuses in names an empty message, 4,001 characters, an eleventh file, a file of someone else’s, and one sent before', async () => {
    await inChannel(async (q) => {
      for (const empty of [null, '', '  \n\t ']) expect(await refusal(q, POST, postParams(empty))).toBe('messageEmpty');
      expect(await refusal(q, POST, postParams('x'.repeat(CONVERSATION_LIMITS.words + 1)))).toBe('messageTooLong');
      expect(await refusal(q, POST, postParams('𝄞'.repeat(CONVERSATION_LIMITS.words)))).toBeNull();
      const files: string[] = [];
      for (let i = 0; i <= CONVERSATION_LIMITS.files; i++) files.push(await addFile(q, String.fromCharCode(97 + (i % 6)), `f${i}.pdf`));
      expect(await refusal(q, POST, postParams('Eleven', { files }))).toBe('tooManyFiles');
      const [spare, ...ten] = files;
      const { id } = await post(q, null, { files: ten });
      expect((await q('select file_name from message_file where message_id = $1 order by place', [id])).map((r) => r.file_name)).toEqual(ten.map((_, i) => `f${i + 1}.pdf`));
      expect(await refusal(q, POST, postParams('Again', { files: [ten[0]!] }))).toBe('unknownFile');
      expect(await refusal(q, POST, postParams('Twice', { files: [spare!, spare!] }))).toBe('unknownFile');
      await actAs(q, U.hana.id);
      expect(await refusal(q, POST, postParams('Not mine', { files: [spare!] }))).toBe('unknownFile');
      // A file over 20 MB, one of another organisation's storage, and a photo that is not a picture are not kept at all.
      const big = fileParams('b');
      expect(await refusal(q, FILE, [...big.params.slice(0, 6), CONVERSATION_LIMITS.fileBytes + 1, 'application/pdf'])).toMatch(/file_size/);
      expect(await refusal(q, FILE, [...big.params.slice(0, 3), `01a2309f-0000-7000-8000-000000000001/${'b'.repeat(64)}`, ...big.params.slice(4)])).toMatch(/check constraint/);
      expect(await refusal(q, FILE, fileParams('b', 'x.svg', 'photo', 'image/svg+xml').params)).toMatch(/check constraint/);
    });
  });

  it('a reply answers one message of its channel, never a reply and never one that was removed', async () => {
    await inChannel(async (q) => {
      const first = await post(q, 'First');
      const reply = await post(q, 'Reply', { replyTo: first.id });
      expect(await refusal(q, POST, postParams('Deeper', { replyTo: reply.id }))).toBe('replyToReply');
      expect(await refusal(q, POST, postParams('To nothing', { replyTo: uuidv7() }))).toBe('message not found');
      await q('select app.remove_message($1)', [first.id]);
      expect(await refusal(q, POST, postParams('Late', { replyTo: first.id }))).toBe('messageRemoved');
      expect(await q('select reply_to, words from message where id = $1', [reply.id])).toEqual([{ reply_to: first.id, words: 'Reply' }]);
    });
  });

  it('a file waits for its message, seen by its uploader alone, who can take it back', async () => {
    await inChannel(async (q) => {
      await actAs(q, U.yousef.id);
      const kept = await addFile(q, 'c', 'kept.pdf');
      const dropped = await addFile(q, 'd', 'dropped.pdf');
      const mine = async () => (await q('select file_name from message_file order by file_name')).map((r) => r.file_name);
      expect(await mine()).toEqual(['dropped.pdf', 'kept.pdf']);
      for (const who of [U.layla, U.hana]) {
        await actAs(q, who.id);
        expect([who.name, await mine()]).toEqual([who.name, []]);
        expect(await refusal(q, 'select app.drop_message_file($1)', [dropped])).toBe('file not found');
      }
      await actAs(q, U.yousef.id);
      await q('select app.drop_message_file($1)', [dropped]);
      await post(q, 'The interfaces', { files: [kept] });
      expect(await refusal(q, 'select app.drop_message_file($1)', [kept])).toBe('file not found');
      await actAs(q, U.layla.id);
      expect(await mine()).toEqual(['kept.pdf']);
    });
  });

  it('at once from two people, or twice from one, makes one channel, one order and one message', async () => {
    const open = async (user: string) => {
      const c = new pg.Client({ connectionString: roleUrl('app', TEST_DB) });
      await c.connect();
      await c.query('begin');
      await c.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true), set_config('app.today', $3, true)", [user, ORG, DAY]);
      return c;
    };
    const [a, b] = [await open(U.layla.id), await open(U.yousef.id)];
    const id = uuidv7();
    try {
      const first = (await a.query(POST, postParams('From Layla', { id }))).rows[0];
      const waiting = b.query(POST, postParams('From Yousef'));
      await a.query('commit');
      const second = (await waiting).rows[0];
      await b.query('commit');
      expect([first.number, second.number, first.channel_id === second.channel_id]).toEqual([1, 2, true]);
      // The same message sent on two connections at once.
      const [c, d] = [await open(U.layla.id), await open(U.layla.id)];
      const twice = uuidv7();
      try {
        const one = (await c.query(POST, postParams('Once', { id: twice }))).rows[0];
        const two = d.query(POST, postParams('Once', { id: twice }));
        await c.query('commit');
        expect((await two).rows[0].number).toBe(one.number);
        await d.query('commit');
      } finally {
        await c.end();
        await d.end();
      }
      await owner.as(null, null, async (q) => {
        expect(await count(q, 'select count(*) as n from conversation_channel where project_id = $1', [P])).toBe(1);
        expect((await q('select number, words from message where project_id = $1 order by number', [P])).map((r) => r.words)).toEqual(['From Layla', 'From Yousef', 'Once']);
      });
    } finally {
      await a.end();
      await b.end();
      await owner.commitAs(null, null, (q) => q('delete from conversation_channel where project_id = $1', [P]));
    }
  });
});

describe('editing and removing', () => {
  it('keeps the project’s day of the last edit, which is another day than the one it was said on', async () => {
    await inChannel(async (q) => {
      const { id } = await post(q, 'I will look at it.');
      expect(await q('select on_day::text, edited_on::text from message')).toEqual([{ on_day: DAY, edited_on: null }]);
      await q("select set_config('app.today', '2027-03-10', true)");
      await q('select app.edit_message($1, $2, null, null)', [id, 'I will send it tomorrow.']);
      expect(await q('select on_day::text, edited_on::text from message')).toEqual([{ on_day: DAY, edited_on: '2027-03-10' }]);
    });
  });

  it('only the person who wrote a message changes it, the project manager included among those who cannot; its earlier words are not kept', async () => {
    await inChannel(async (q) => {
      await actAs(q, U.yousef.id);
      const { id } = await post(q, 'By Wednesday.', { mentions: [PEOPLE.layla] });
      for (const who of [U.layla, U.hana]) {
        await actAs(q, who.id);
        expect([who.name, await refusal(q, "select app.edit_message($1, 'x', null, null)", [id])]).toEqual([who.name, 'only the person who wrote a message changes it']);
      }
      await actAs(q, U.yousef.id);
      // Saved as it stands, it was not edited.
      await q("select app.edit_message($1, 'By Wednesday.', $2::uuid[], null)", [id, [PEOPLE.layla]]);
      expect((await q('select edited_at from message where id = $1', [id]))[0]!.edited_at).toBeNull();
      expect(await refusal(q, "select app.edit_message($1, '  ', null, null)", [id])).toBe('messageEmpty');
      await q("select app.edit_message($1, 'By Thursday.', $2::uuid[], null)", [id, [PEOPLE.hana]]);
      const [row] = await q('select words, edited_at is not null as edited, number from message where id = $1', [id]);
      expect(row).toEqual({ words: 'By Thursday.', edited: true, number: 1 });
      expect((await q('select person_id from message_mention')).map((r) => r.person_id)).toEqual([PEOPLE.hana]);
      const everywhere = await owner.as(null, null, (o) => o("select count(*)::int as n from message where words like '%Wednesday%'"));
      expect(everywhere[0]!.n).toBe(0);
    });
  });

  it('removing one’s own takes its words, whom and what it names, its files and its place in search at once, and leaves "Message removed" in its place', async () => {
    await inChannel(async (q) => {
      await actAs(q, U.yousef.id);
      const file = await addFile(q, 'e', 'workshop-notes.pdf');
      const { id } = await post(q, `Cleaning the workshop notes took a day. ${RECORD_MARK}`, { files: [file], mentions: [PEOPLE.hana], records: [{ type: 'plan_task', id: planId('sdd') }] });
      await q('select app.pin_message($1, true)', [id]);
      const found = async (words: string) => (await q('select message_id, file_id from app.search_messages($1, $2)', [P, words])).map((r) => [r.message_id, r.file_id]);
      expect(await found('workshop')).toEqual([[id, null], [id, file]]);
      expect((await q('select app.remove_message($1) as how', [id]))[0]!.how).toBe('writer');
      const [row] = await q('select author_id, number, on_day::text, words, removed_how, removed_at is not null as removed, pinned from message where id = $1', [id]);
      expect(row).toEqual({ author_id: U.yousef.id, number: 1, on_day: DAY, words: null, removed_how: 'writer', removed: true, pinned: false });
      expect(await found('workshop')).toEqual([]);
      for (const table of ['message_mention', 'message_ref', 'message_file']) expect([table, await count(q, `select count(*) as n from ${table}`)]).toEqual([table, 0]);
      // It takes no change after that, not even its owner's, and is not removed twice.
      for (const sql of ["select app.edit_message($1, 'Back', null, null)", 'select app.pin_message($1, true)', 'select app.remove_message($1)']) expect(await refusal(q, sql, [id])).toBe('messageRemoved');
    });
    await owner.as(U.layla.id, ORG, async (q) => {
      const { id } = await post(q, 'Hello');
      await q('select app.remove_message($1)', [id]);
      expect(await refusal(q, "update message set words = 'Back', removed_at = null, removed_how = null where id = $1", [id])).toBe('a removed message stays removed');
    });
  });

  it('the project manager removes any message, the co-manager and the team only their own, and the person quoted what was said in their name', async () => {
    await inChannel(async (q) => {
      await actAs(q, U.hana.id);
      const hanas = await post(q, 'From Hana');
      const quoted = uuidv7();
      await q("select * from app.add_said($1, $2, 'Yousef will finish on Sunday.', $3, 'in_person', '2027-03-07', null, null)", [P, quoted, PEOPLE.yousef]);
      await actAs(q, U.yousef.id);
      expect(await refusal(q, 'select app.remove_message($1)', [hanas.id])).toMatch(/only the person who wrote or said it/);
      expect((await q('select app.remove_message($1) as how', [quoted]))[0]!.how).toBe('quoted');
      const yousefs = await post(q, 'From Yousef');
      await actAs(q, U.hana.id);
      expect(await refusal(q, 'select app.remove_message($1)', [yousefs.id])).toMatch(/only the person who wrote or said it/);
      await actAs(q, U.layla.id);
      expect((await q('select app.remove_message($1) as how', [hanas.id]))[0]!.how).toBe('manager');
      const laylas = await post(q, 'From Layla');
      expect((await q('select app.remove_message($1) as how', [laylas.id]))[0]!.how).toBe('writer');
      expect((await q('select removed_how from message order by number')).map((r) => r.removed_how)).toEqual(['manager', 'quoted', null, 'writer']);
    });
  });

  it('a removed message’s stored files wait for the worker, which takes only those no row uses any more', async () => {
    const shared = `${ORG}/${'7'.repeat(64)}`;
    try {
      await app.commitAs(U.yousef.id, ORG, async (q) => {
        await pin(q, DAY);
        const photo = await addFile(q, '6', 'whiteboard.png', 'photo', 'image/png');
        const kept = await addFile(q, '7', 'kept-elsewhere.pdf');
        expect((await q('select app.set_message_thumbnail($1, $2) as r', [photo, `${ORG}/${'8'.repeat(64)}`]))[0]!.r).toBe(true);
        const { id } = await post(q, null, { files: [photo, kept] });
        await q('select app.remove_message($1)', [id]);
        // Drawn again after the photo went: the drawing goes the same way.
        expect((await q('select app.set_message_thumbnail($1, $2) as r', [photo, `${ORG}/${'9'.repeat(64)}`]))[0]!.r).toBe(false);
        // Another message holds the same bytes as one of them.
        await post(q, null, { files: [await addFile(q, '7', 'the-same.pdf')] });
      });
      // Left alone while they went after the moment the worker names, then handed over once.
      const sweep = async (before: string) => app.commitAs(null, null, async (q) => (await q(`select file_key from app.sweep_conversation(${before}) order by 1`)).map((r) => r.file_key));
      expect(await sweep("now() - interval '15 minutes'")).toEqual([]);
      expect(await sweep("now() + interval '1 minute'")).toEqual(['6', '8', '9'].map((c) => `${ORG}/${c.repeat(64)}`));
      expect(await sweep("now() + interval '1 minute'")).toEqual([]);
      await owner.as(null, null, async (q) => expect(await count(q, 'select count(*) as n from message_file where file_key = $1', [shared])).toBe(1));
      // Handed back, one the worker found stored again, or one an upload stored and no row took, waits its turn anew; one a row uses is never taken.
      const waiting = () => owner.as(null, null, async (q) => (await q('select file_key from conversation_file_removed order by 1')).map((r) => r.file_key));
      const key = (c: string) => `${ORG}/${c.repeat(64)}`;
      await app.commitAs(null, null, (q) => q('select app.let_file_go($1)', [key('8')]));
      await app.commitAs(U.yousef.id, ORG, (q) => q('select app.let_file_go($1), app.let_file_go($2)', [key('a'), shared]));
      // Nobody lets go a file of an organisation they are not in, and nothing says so.
      for (const [who, org, k] of [[U.yousef.id, ORG, `${OTHER.org}/${'a'.repeat(64)}`], [OTHER.pm.id, ORG, key('b')]] as const) await app.commitAs(who, org, (q) => q('select app.let_file_go($1)', [k]));
      expect(await waiting()).toEqual([shared, key('8'), key('a')].sort());
      expect(await sweep("now() - interval '15 minutes'")).toEqual([]);
      expect(await sweep("now() + interval '1 minute'")).toEqual([key('8'), key('a')]);
      expect(await waiting()).toEqual([]);
      // A file never sent goes after a day.
      await app.commitAs(U.yousef.id, ORG, (q) => addFile(q, 'f', 'never-sent.pdf'));
      await sweep('now()');
      await owner.as(null, null, async (q) => expect(await count(q, "select count(*) as n from message_file where file_name = 'never-sent.pdf'")).toBe(1));
      await owner.commitAs(null, null, (q) => q("update message_file set uploaded_at = now() - interval '25 hours' where file_name = 'never-sent.pdf'"));
      expect(await sweep("now() + interval '1 minute'")).toEqual([`${ORG}/${'f'.repeat(64)}`]);
      await owner.as(null, null, async (q) => expect(await count(q, "select count(*) as n from message_file where file_name = 'never-sent.pdf'")).toBe(0));
    } finally {
      await owner.commitAs(null, null, (q) => q('delete from conversation_channel where project_id = $1', [P]));
    }
  });
});

describe('what was said elsewhere', () => {
  it('is added with who said it, where and the day, as the adder’s row; for anyone of the project, whatever their side, with an account or none', async () => {
    await inChannel(async (q) => {
      await actAs(q, U.hana.id);
      const id = uuidv7();
      const add = 'select * from app.add_said($1, $2, $3, $4, $5, $6, null, null)';
      await q(add, [P, id, 'If the test environments are not open by the end of the month, we cannot test.', PEOPLE.sami, 'teams', DAY]);
      expect(await q('select author_id, origin, said_by_person_id, said_where, said_on::text from message where id = $1', [id])).toEqual([
        { author_id: U.hana.id, origin: 'added', said_by_person_id: PEOPLE.sami, said_where: 'teams', said_on: DAY },
      ]);
      expect(await refusal(q, add, [P, uuidv7(), 'Could the portal show the stock?', PEOPLE.khalid, 'phone', '2027-02-20'])).toBeNull();
      const other = '01a2309f-0000-7000-8000-00000000000d';
      for (const [why, params] of [
        ['a day after today', ['x', PEOPLE.sami, 'teams', '2027-03-09']],
        ['someone of another project', ['x', other, 'teams', DAY]],
        ['no one', ['x', null, 'teams', DAY]],
        ['nowhere', ['x', PEOPLE.sami, null, DAY]],
        ['somewhere not on the list', ['x', PEOPLE.sami, 'slack', DAY]],
        ['no words', ['  ', PEOPLE.sami, 'teams', DAY]],
      ] as [string, unknown[]][])
        expect([why, await refusal(q, add, [P, uuidv7(), ...params])]).toEqual([why, why === 'no words' ? 'messageEmpty' : 'badSaid']);
    });
  });
});

describe('announcements, and "Got it"', () => {
  it('are the project manager’s: seven days ahead by default, fourteen at most, three at once, and ended by them', async () => {
    await inChannel(async (q) => {
      for (const who of [U.hana, U.yousef]) {
        await actAs(q, who.id);
        expect([who.name, await refusal(q, "select app.announce($1, app.uuidv7(), 'x', null, null, null, null)", [P])]).toEqual([who.name, 'only the project manager announces']);
      }
      await actAs(q, U.layla.id);
      const id = await announce(q, 'The design review has not started.');
      expect((await q('select announced_until::text, announcement_ended from message where id = $1', [id]))[0]).toEqual({ announced_until: '2027-03-15', announcement_ended: false });
      for (const until of ['2027-03-07', '2027-03-23']) expect(await refusal(q, "select app.announce($1, app.uuidv7(), 'x', $2, null, null, null)", [P, until])).toBe('badLastDay');
      // Sent twice, it is one announcement and one line in the audit trail.
      await announce(q, 'The design review has not started.', null, id);
      await announce(q, 'Second', '2027-03-22');
      const third = await announce(q, 'Third', DAY);
      expect(await refusal(q, "select app.announce($1, app.uuidv7(), 'Fourth', null, null, null, null)", [P])).toBe('tooManyAnnouncements');
      for (const who of [U.hana, U.yousef]) {
        await actAs(q, who.id);
        expect(await refusal(q, 'select app.end_announcement($1)', [id])).toBe('only the project manager ends an announcement');
      }
      await actAs(q, U.layla.id);
      await q('select app.end_announcement($1)', [id]);
      expect(await refusal(q, "select app.announce($1, app.uuidv7(), 'Fourth', null, null, null, null)", [P])).toBeNull();
      // The third stood until the day it was made; a day later there is room again.
      expect(await refusal(q, "select app.announce($1, app.uuidv7(), 'Fifth', null, null, null, null)", [P])).toBe('tooManyAnnouncements');
      await pin(q, '2027-03-09');
      expect(await refusal(q, "select app.announce($1, app.uuidv7(), 'Fifth', null, null, null, null)", [P])).toBeNull();
      expect(await refusal(q, 'select app.end_announcement($1)', [(await post(q, 'Hello')).id])).toBe('notAnAnnouncement');
      expect((await q('select words, announcement_ended from message where id = $1', [third]))[0]).toEqual({ words: 'Third', announcement_ended: false });
    });
  });

  it('keep, for "Got it", the announcement and the person, and for a place the channel, the person and a number: no time, in any column', async () => {
    await owner.as(null, null, async (q) => {
      const columns = async (table: string) =>
        (await q('select column_name, data_type from information_schema.columns where table_schema = $1 and table_name = $2 order by ordinal_position', ['public', table])).map((r) => [r.column_name, r.data_type]);
      expect(await columns('announcement_read')).toEqual([['org_id', 'uuid'], ['project_id', 'uuid'], ['channel_id', 'uuid'], ['message_id', 'uuid'], ['user_id', 'uuid']]);
      expect(await columns('channel_place')).toEqual([['org_id', 'uuid'], ['project_id', 'uuid'], ['channel_id', 'uuid'], ['user_id', 'uuid'], ['last_number', 'integer']]);
      // Nor does a trigger watch either table, but the ones that keep its foreign keys.
      expect(await q("select tgname from pg_trigger where tgrelid in ('announcement_read'::regclass, 'channel_place'::regclass) and not tgisinternal")).toEqual([]);
    });
  });

  it('each person reads their own "Got it" and place alone: not the project manager who announced it, not an owner, an admin or anyone else', async () => {
    await inChannel(async (q) => {
      const id = await announce(q, 'Please send no draft to the client.');
      const channel = (await q('select id from conversation_channel'))[0]!.id as string;
      await actAs(q, U.yousef.id);
      expect(await q('select app.got_it($1) as r', [id])).toEqual([{ r: '' }]);
      expect(await q('select app.keep_place($1, 1) as r', [channel])).toEqual([{ r: '' }]);
      const marks = async () => [
        (await q('select message_id, user_id from announcement_read')).map((r) => [r.message_id, r.user_id]),
        (await q('select user_id, last_number from channel_place')).map((r) => [r.user_id, r.last_number]),
      ];
      expect(await marks()).toEqual([[[id, U.yousef.id]], [[U.yousef.id, 1]]]);
      for (const who of [U.layla, U.hana, ...OTHERS]) {
        await actAs(q, who.id);
        expect([who.name, await marks()]).toEqual([who.name, [[], []]]);
        // Nor by naming the row, the person or a count.
        expect(await count(q, 'select count(*) as n from announcement_read where message_id = $1 and user_id = $2', [id, U.yousef.id])).toBe(0);
      }
      // A place never moves back, never past the last message, and pressing "Got it" again changes nothing.
      await actAs(q, U.yousef.id);
      await post(q, 'Second');
      for (const [to, at] of [[2, 2], [1, 2], [99, 2], [-5, 2], [null, 2]]) {
        await q('select app.keep_place($1, $2)', [channel, to]);
        expect([to, (await marks())[1]]).toEqual([to, [[U.yousef.id, at]]]);
      }
      await q('select app.got_it($1)', [id]);
      expect((await marks())[0]).toEqual([[id, U.yousef.id]]);
    });
  });

  it('"Got it" and a place change nothing anyone else can read, the project manager who announced it included: every table and every reading function, read whole before and after', async () => {
    const tables = await readable();
    await inChannel(async (q) => {
      const id = await announce(q, 'Please send no draft to the client.');
      const channel = (await post(q, 'I will send the interface list by Thursday.')).channel;
      const read = async () => {
        const all: Record<string, unknown> = {};
        for (const who of [U.layla, U.hana, U.omar, U.salma, U.faris, U.maha, U.noura, OBSERVER]) {
          await actAs(q, who.id);
          all[who.name] = await everything(q, tables);
        }
        return all;
      };
      const before = await read();
      await actAs(q, U.yousef.id);
      await q('select app.got_it($1)', [id]);
      await q('select app.keep_place($1, 2)', [channel]);
      expect(await read()).toEqual(before);
      // The checks above are not vacuous: Yousef's own reading did change.
      await actAs(q, U.yousef.id);
      expect([await count(q, 'select count(*) as n from announcement_read'), await count(q, 'select count(*) as n from channel_place')]).toEqual([1, 1]);
    });
  }, 60_000);

  it('goes when the announcement ends, is removed or its last day passes, for everyone; and is not kept for one that no longer stands', async () => {
    const all = () => owner.as(null, null, (q) => q('select message_id from announcement_read where project_id = $1', [P]));
    try {
      const [ended, removed, past, standing] = await app.commitAs(U.layla.id, ORG, async (q) => {
        await pin(q, DAY);
        const ids = [await announce(q, 'Ended'), await announce(q, 'Removed'), await announce(q, 'Past', '2027-03-09')];
        await q('select app.end_announcement($1)', [ids[0]]);
        await q('select app.got_it($1)', [ids[0]]);
        return [...ids, await announce(q, 'Standing', '2027-03-12')];
      });
      expect(await all()).toEqual([]);
      for (const who of READERS)
        await app.commitAs(who.id, ORG, async (q) => {
          await pin(q, DAY);
          for (const id of [removed, past, standing]) await q('select app.got_it($1)', [id]);
        });
      expect((await all()).length).toBe(9);
      await app.commitAs(U.layla.id, ORG, async (q) => {
        await pin(q, DAY);
        await q('select app.remove_message($1)', [removed]);
      });
      expect((await all()).length).toBe(6);
      const sweep = (day: string) =>
        app.commitAs(null, null, async (q) => {
          await pin(q, day);
          await q('select * from app.sweep_conversation(now())');
        });
      // On its last day it stands; the day after, the worker's sweep takes its marks.
      await sweep('2027-03-09');
      expect((await all()).length).toBe(6);
      await sweep('2027-03-10');
      expect(new Set((await all()).map((r) => r.message_id))).toEqual(new Set([standing]));
      await app.commitAs(U.layla.id, ORG, async (q) => {
        await pin(q, '2027-03-10');
        await q('select app.end_announcement($1)', [standing]);
      });
      expect(await all()).toEqual([]);
      expect(ended).toBeTruthy();
    } finally {
      await owner.commitAs(null, null, (q) => q('delete from conversation_channel where project_id = $1', [P]));
    }
  });
});

describe('writing leaves no trace', () => {
  /** A morning's conversation: forty messages by one person, replies, edits, files, pins, a removal and reading, and nothing the audit trail names. */
  async function converse(q: Query): Promise<void> {
    await actAs(q, U.yousef.id);
    const ids: string[] = [];
    for (let i = 0; i < 40; i++) ids.push((await post(q, `Message ${i}: I will send the interface list by Thursday.`)).id);
    await q("select app.edit_message($1, 'Edited', null, null)", [ids[0]]);
    await q('select app.pin_message($1, true)', [ids[1]]);
    await q('select app.pin_message($1, false)', [ids[1]]);
    const sent = await addFile(q, 'a', 'interface list.pdf');
    await q('select app.drop_message_file($1)', [await addFile(q, 'b')]);
    await post(q, `The list ${RECORD_MARK}`, { replyTo: ids[2]!, files: [sent], mentions: [PEOPLE.layla], records: [{ type: 'plan_task', id: planId('sdd') }] });
    await q('select app.remove_message($1)', [ids[3]]);
    await actAs(q, U.hana.id);
    await post(q, 'Thanks.', { replyTo: ids[2]! });
    const said = uuidv7();
    await q("select * from app.add_said($1, $2, 'On Sunday.', $3, 'in_person', '2027-03-07', null, null)", [P, said, PEOPLE.yousef]);
    for (const who of READERS) {
      await actAs(q, who.id);
      await q('select app.keep_place(id, last_number) from conversation_channel where project_id = $1', [P]);
    }
    await actAs(q, U.yousef.id);
    await q('select app.remove_message($1)', [said]);
    await actAs(q, U.layla.id);
    await q('select app.remove_message($1)', [(await post(q, 'Mine, and taken back.')).id]);
    await q(`select app.set_channel($1, null, '{"deputyReads": false, "teamsUrl": "https://teams.microsoft.com/l/channel/1"}')`, [P]);
  }

  it('for everyone outside the channel: every row of every table and every reading function gives each of them exactly what it did before a conversation', async () => {
    const tables = await readable();
    await inChannel(async (q) => {
      const read = async () => {
        const all: Record<string, unknown> = {};
        for (const who of [U.omar, U.salma, U.rami, OBSERVER, U.faris, U.maha, U.noura, U.lina, GUESTS.team, GUESTS.coManager]) {
          await actAs(q, who.id);
          all[who.name] = await everything(q, tables);
        }
        return all;
      };
      const before = await read();
      await converse(q);
      expect(await read()).toEqual(before);
    });
  }, 120_000);

  it('for those inside it, outside the conversation itself: the project’s records, changes, status and evidence are as they were', async () => {
    const tables = (await readable()).filter((t) => !(CONVERSATION_TABLES as readonly string[]).includes(t.table));
    await inChannel(async (q) => {
      const read = async () => {
        const all: Record<string, Record<string, unknown[]>> = {};
        for (const who of READERS) {
          await actAs(q, who.id);
          const read = (all[who.name] = await everything(q, tables));
          delete read['app.search_messages'];
          // Of project memory and the archive's index, everything but the conversation's own rows, which "search and the archive" below reads.
          for (const [name, own] of [['app.search_everywhere', '"kind":"message"'], ['app.archive_items', '"item_type":"conversation_file"']] as const)
            read[name] = read[name]!.filter((row) => !(row as string).includes(own));
        }
        return all;
      };
      const before = await read();
      await converse(q);
      expect(await read()).toEqual(before);
    });
  }, 120_000);

  it('in the audit trail: nothing for posting, replying, editing, pinning, attaching, reading or removing one’s own; ids alone for an announcement and a message the project manager removed', async () => {
    await owner.as(U.layla.id, ORG, async (q) => {
      await pin(q, DAY);
      const audit = () => q('select action, subject_type, subject_id, actor_user_id, project_id, details from audit_event order by at, cmin::text::bigint');
      const before = (await audit()).length;
      await converse(q);
      expect((await audit()).length).toBe(before);
      await actAs(q, U.hana.id);
      const hanas = await post(q, 'A confidential figure: 4,800,000');
      await actAs(q, U.layla.id);
      const id = await announce(q, 'Please send no draft to the client.');
      await actAs(q, U.yousef.id);
      await q('select app.got_it($1)', [id]);
      await actAs(q, U.layla.id);
      await q('select app.remove_message($1)', [hanas.id]);
      await q('select app.end_announcement($1)', [id]);
      const common = { subject_type: 'message', actor_user_id: U.layla.id, project_id: P, details: { channel: hanas.channel } };
      expect((await audit()).slice(before)).toEqual([
        { action: 'conversation.announce', subject_id: id, ...common },
        { action: 'conversation.remove', subject_id: hanas.id, ...common },
      ]);
    });
  });

  it('in live updates: ids alone, for what the channel’s readers can now see; never for "Got it", a place, or a file waiting to be sent', async () => {
    const listener = new pg.Client({ connectionString: roleUrl('app', TEST_DB) });
    await listener.connect();
    const heard: string[] = [];
    listener.on('notification', (n) => heard.push(`${n.channel} ${n.payload}`));
    await listener.query('listen almodeer_talk');
    await listener.query('listen almodeer_plan');
    await listener.query('listen almodeer_presence');
    /** What is heard of one committed step. Notifications come before the answer to a query sent after them. */
    const hears = async (who: string, step: (q: Query) => Promise<unknown>): Promise<string[]> => {
      heard.length = 0;
      await app.commitAs(who, ORG, async (q) => {
        await pin(q, DAY);
        await step(q);
      });
      await listener.query('select 1');
      return [...heard];
    };
    try {
      // The first file waiting makes the channel, and no one is told that someone is about to write.
      let file = '';
      expect(await hears(U.yousef.id, async (q) => (file = await addFile(q, 'a', 'whiteboard.png', 'photo', 'image/png')))).toEqual([]);
      expect(await hears(U.yousef.id, (q) => q('select app.set_message_thumbnail($1, $2)', [file, `${ORG}/${'b'.repeat(64)}`]))).toEqual([]);
      const channel = (await owner.as(null, null, (q) => q('select id from conversation_channel where project_id = $1', [P])))[0]!.id as string;
      const once = [`almodeer_talk {"org" : "${ORG}", "project" : "${P}", "channel" : "${channel}"}`];
      let sent = '';
      expect(await hears(U.yousef.id, async (q) => (sent = (await post(q, 'The whiteboard', { files: [file] })).id))).toEqual(once);
      expect(talkEvent(once[0]!.slice('almodeer_talk '.length))).toEqual({ org: ORG, project: P, channel });
      expect(await hears(U.yousef.id, (q) => q("select app.edit_message($1, 'The whiteboard from this morning', null, null)", [sent]))).toEqual(once);
      let announcement = '';
      expect(await hears(U.layla.id, async (q) => (announcement = await announce(q, 'Please send no draft to the client.')))).toEqual(once);
      for (const who of READERS) {
        expect([who.name, await hears(who.id, (q) => q('select app.got_it($1)', [announcement]))]).toEqual([who.name, []]);
        expect([who.name, await hears(who.id, (q) => q('select app.keep_place($1, 2)', [channel]))]).toEqual([who.name, []]);
      }
      expect(await hears(U.yousef.id, async (q) => q('select app.drop_message_file($1)', [await addFile(q, 'c')]))).toEqual([]);
      expect(await hears(U.layla.id, (q) => q(`select app.set_channel($1, null, '{"deputyReads": false}')`, [P]))).toEqual(once);
      expect(await hears(U.yousef.id, (q) => q('select app.remove_message($1)', [sent]))).toEqual(once);
    } finally {
      await listener.end();
      await owner.commitAs(null, null, async (q) => {
        await q('delete from conversation_channel where project_id = $1', [P]);
        await q("delete from audit_event where org_id = $1 and action like 'conversation.%'", [ORG]);
      });
    }
  });

  it('in the catalogue: no function, view or trigger outside the step’s own reads or writes any of its tables, and each person’s marks are named only where they are kept and cleared', async () => {
    await owner.as(null, null, async (q) => {
      const named = async (tables: readonly string[]) =>
        (
          await q(
            `select p.proname as name from pg_proc p where p.pronamespace = 'app'::regnamespace and p.prokind = 'f'
               and pg_get_functiondef(p.oid) ~ ('\\m(from|join|into|update|using|only|table|setof)\\s+(only\\s+)?(public\\.)?(' || $1 || ')\\M|\\mpublic\\.(' || $1 || ')\\M') order by 1`,
            [tables.join('|')],
          )
        ).map((r) => r.name as string);
      const STEP = [
        'add_message_file', 'add_said', 'announce', 'channel_reader', 'channel_readers', 'channel_to_write', 'drop_message_file', 'edit_message', 'end_announcement', 'got_it',
        'keep_message_fixed', 'keep_place', 'let_file_go', 'message_to_change', 'my_channel_ids', 'people_named', 'pin_message', 'post_message', 'reads_channel', 'remove_message', 'save_message', 'search_messages',
        'set_channel', 'set_message_marks', 'set_message_thumbnail', 'sweep_conversation', 'writes_channel',
        // What a message becomes (migration 0113). A link's end is read under the reader's own rules, a message's like any other's.
        'card_on', 'conversation_runs', 'dismiss_proposal', 'drop_quotes', 'empty_proposals', 'follow_messages', 'log_conversation_run', 'mark_stands', 'message_link_gone', 'message_proposals_follow', 'message_records', 'messages_to_read_again', 'my_words_proposal',
        'not_a_commitment', 'notify_proposal', 'proposal_to_change', 'propose_record', 'read_again', 'reads_link_end', 'save_proposals', 'say_right', 'settle_proposal', 'trashed_links_gone', 'undo_record', 'words_mark',
        // What joins the conversation to the rest (migration 0114): project memory and the archive's index, each read as the caller; keeping one of
        // its files in the archive; and deleting a project.
        'search_memory', 'archive_items', 'add_archive_file', 'delete_project',
        // The files of a removed comment go the way a message's do: their keys are written down for the sweep, and nothing is read (migration 0185).
        'let_removed_files_go',
        // A report's replaced file goes the way a removed comment's does: its key is written down for the sweep, and nothing is read (migration 0210).
        'keep_linked_file', 'keep_report_file', 'let_report_file_go',
        // And so does that of a request or a closure pack (migration 0216), and a report's made for whoever it was given to (migration 0223).
        'keep_paper', 'keep_given_file',
        // So do those of a project that was never started (migration 0211).
        'let_new_project_file_go',
      ].sort();
      expect((await named([...CONVERSATION_TABLES, 'conversation_file_removed', 'message_proposal'])).sort()).toEqual(STEP);
      expect(await named(['announcement_read'])).toEqual(['end_announcement', 'got_it', 'remove_message', 'sweep_conversation']);
      expect(await named(['channel_place'])).toEqual(['keep_place']);
      // None of those four gives anything back about it: they return nothing, how a message was removed, or files to remove.
      expect(
        await q("select proname as name, pg_get_function_result(oid) as result from pg_proc where pronamespace = 'app'::regnamespace and proname in ('end_announcement', 'got_it', 'keep_place', 'remove_message', 'sweep_conversation') order by 1"),
      ).toEqual([
        { name: 'end_announcement', result: 'void' },
        { name: 'got_it', result: 'void' },
        { name: 'keep_place', result: 'void' },
        { name: 'remove_message', result: 'text' },
        { name: 'sweep_conversation', result: 'TABLE(file_key text)' },
      ]);
      // No view reads them, and no function whose body the catalogue records does.
      expect(
        await q(
          `select distinct coalesce(p.proname, v.relname) as name
           from pg_depend d join pg_class t on t.oid = d.refobjid and t.relnamespace = 'public'::regnamespace and t.relname = any ($1)
           left join pg_proc p on d.classid = 'pg_proc'::regclass and p.oid = d.objid
           left join pg_rewrite w on d.classid = 'pg_rewrite'::regclass and w.oid = d.objid left join pg_class v on v.oid = w.ev_class
           where coalesce(p.proname, v.relname) is not null and d.deptype = 'n'`,
          [[...CONVERSATION_TABLES]],
        ),
      ).toEqual([]);
      // The steps the writing functions share are out of the app role's reach.
      for (const inner of ['announcement_stands', 'channel_to_write', 'message_to_change', 'message_words', 'save_message', 'set_message_marks', 'may_mention_record', 'notify_talk', 'keep_channel_fixed', 'keep_message_fixed', 'keep_message_file_fixed',
        'sentences', 'sentence_keys', 'message_key', 'message_speaker', 'message_quote', 'empty_proposals', 'proposal_to_change', 'my_words_proposal', 'message_proposals_follow', 'message_link_gone', 'trashed_links_gone', 'notify_proposal', 'mark_stands',
        'follow_messages', 'read_again', 'words_of'])
        expect([inner, (await q("select has_function_privilege('almodeer_app', oid, 'EXECUTE') as r from pg_proc where pronamespace = 'app'::regnamespace and proname = $1", [inner]))]).toEqual([inner, [{ r: false }]]);
    });
  });

  it('no function takes a person to look for, or gives a count: the search finds by words alone', async () => {
    await owner.as(null, null, async (q) => {
      expect(await q("select pg_get_function_arguments(oid) as takes, pg_get_function_result(oid) as gives from pg_proc where proname = 'search_messages'")).toEqual([
        { takes: 'p_project uuid, p_words text', gives: 'TABLE(message_id uuid, channel_id uuid, file_id uuid, rank real)' },
      ]);
    });
  });
});

describe('search and the archive', () => {
  const found = async (q: Query, words: string) =>
    (await q("select kind, id, ref_id, title, body, label, state, sub from app.search_memory($1, $2) where kind = 'message'", [P, words])).map((r) => r);
  const everywhere = async (q: Query, words: string) => (await q("select project_id, id from app.search_everywhere($1) where kind = 'message'", [words])).map((r) => [r.project_id, r.id]);
  const inIndex = async (q: Query) => (await q("select id from app.archive_items($1) where item_type = 'conversation_file' order by created_at, id", [P])).map((r) => r.id as string);
  const KEEP = 'select app.add_archive_file($1, $2::jsonb) as id';
  const kept = (c: string, extra: Record<string, unknown> = {}) =>
    JSON.stringify({
      fileKey: `${ORG}/${c.repeat(64)}`, sha256: c.repeat(64), fileName: 'interface-list.pdf', size: 1200, contentType: 'application/pdf', textState: 'text',
      kind: 'deliverable', title: 'Interface list', lifecycle: 'draft', tags: [], roles: [], parties: [], ...extra,
    });

  it('project memory finds a message by its words and by a file’s name for the channel’s readers, with who said it and the day, and nobody else learns there is anything to find', async () => {
    await inChannel(async (q) => {
      await actAs(q, U.yousef.id);
      const words = await post(q, `I will send the interface list ${RECORD_MARK} by Thursday.`, { records: [{ type: 'plan_task', id: planId('sdd') }] });
      const file = await addFile(q, 'a', 'interface-list.pdf');
      const both = await post(q, 'The interface list as it stands', { files: [file] });
      const alone = await post(q, null, { files: [await addFile(q, 'b', 'interface-list-v2.pdf')] });
      await actAs(q, U.hana.id);
      const said = uuidv7();
      await q("select * from app.add_said($1, $2, 'The interface list is what holds us up.', $3, 'phone', '2027-03-07', null, null)", [P, said, PEOPLE.khalid]);
      const waiting = await addFile(q, 'c', 'interface-list-draft.pdf');
      for (const who of READERS) {
        await actAs(q, who.id);
        const rows = await found(q, 'interface list');
        expect([who.name, new Map(rows.map((r) => [r.id, r]))]).toEqual([
          who.name,
          new Map<string, unknown>([
            // The record it names is "…": its title is read under the record's own rules, on the message itself.
            [words.id, { kind: 'message', id: words.id, ref_id: words.channel, title: '', body: 'I will send the interface list … by Thursday.', label: 'Yousef Karim', state: null, sub: DAY }],
            [both.id, { kind: 'message', id: both.id, ref_id: words.channel, title: '', body: 'The interface list as it stands', label: 'Yousef Karim', state: null, sub: DAY }],
            [alone.id, { kind: 'message', id: alone.id, ref_id: words.channel, title: 'interface-list-v2.pdf', body: null, label: 'Yousef Karim', state: null, sub: DAY }],
            [said, { kind: 'message', id: said, ref_id: words.channel, title: '', body: 'The interface list is what holds us up.', label: 'Khalid Mansour', state: null, sub: DAY }],
          ]),
        ]);
        expect((await everywhere(q, 'interface list')).sort()).toEqual([words.id, both.id, alone.id, said].map((id) => [P, id]).sort());
        // By words alone: a person's name finds the messages that say it, and nobody has said this one's.
        expect([who.name, await found(q, 'Yousef Karim')]).toEqual([who.name, []]);
      }
      expect(waiting).toBeTruthy();
      for (const who of OTHERS) {
        await actAs(q, who.id);
        expect([who.name, await found(q, 'interface list'), await everywhere(q, 'interface list')]).toEqual([who.name, [], []]);
      }
      // Removed, a message is found by nothing.
      await actAs(q, U.yousef.id);
      await q('select app.remove_message($1)', [alone.id]);
      expect((await found(q, 'interface list')).map((r) => r.id).sort()).toEqual([words.id, both.id, said].sort());
    });
  });

  it('the archive’s index holds the files of messages sent, for the channel’s readers alone, and does not say who sent them', async () => {
    await inChannel(async (q) => {
      await actAs(q, U.yousef.id);
      const photo = await addFile(q, 'a', 'whiteboard.png', 'photo', 'image/png');
      const waiting = await addFile(q, 'b', 'not sent.pdf');
      expect(await inIndex(q)).toEqual([]);
      const { id } = await post(q, null, { files: [photo] });
      for (const who of READERS) {
        await actAs(q, who.id);
        expect([who.name, await inIndex(q)]).toEqual([who.name, [photo]]);
      }
      for (const who of OTHERS) {
        await actAs(q, who.id);
        expect([who.name, await inIndex(q)]).toEqual([who.name, []]);
      }
      await actAs(q, U.hana.id);
      const [{ row }] = (await q("select row_to_json(i) as row from app.archive_items($1) i where i.item_type = 'conversation_file'", [P])) as [{ row: unknown }];
      expect(row).toMatchObject({
        id: photo, title: 'whiteboard.png', sub_kind: 'photo', lifecycle: 'in_conversation', dated_on: DAY, added_on: DAY, added_by_name: null, access: 'content', text_state: 'none',
        content_type: 'image/png', size_bytes: 1200, linked_id: id, has_thumbnail: false, tags: [], description: null, file_name: 'whiteboard.png', task_id: null,
      });
      expect(waiting).toBeTruthy();
      await actAs(q, U.yousef.id);
      await q('select app.remove_message($1)', [id]);
      expect(await inIndex(q)).toEqual([]);
    });
  });

  it('a manager who reads the channel keeps a file of it in the archive once, and nothing the archive’s other readers get says where it came from', async () => {
    await inChannel(async (q) => {
      await actAs(q, U.yousef.id);
      const file = await addFile(q, 'a', 'interface-list.pdf');
      expect(await refusal(q, KEEP, [P, kept('a', { fromMessageFile: file })])).toMatch(/only the managers/);
      await actAs(q, U.hana.id);
      // Not sent yet, it is its sender's alone.
      expect(await refusal(q, KEEP, [P, kept('a', { fromMessageFile: file })])).toBe('not found');
      await actAs(q, U.yousef.id);
      const { id } = await post(q, 'The list', { files: [file] });
      // A guest given a manager's role adds files to the archive, and is told there is no such file here.
      for (const who of [GUESTS.manager, GUESTS.coManager]) {
        await actAs(q, who.id);
        expect([who.name, await refusal(q, KEEP, [P, kept('a', { fromMessageFile: file })])]).toEqual([who.name, 'not found']);
        expect([who.name, await refusal(q, KEEP, [P, kept('a', { fromMessageFile: uuidv7() })])]).toEqual([who.name, 'not found']);
      }
      await actAs(q, U.hana.id);
      const copy = (await q(KEEP, [P, kept('a', { fromMessageFile: file, roles: ['sponsor'] })]))[0]!.id as string;
      expect(await q('select kept_as from message_file where id = $1', [file])).toEqual([{ kept_as: copy }]);
      // Whoever finds the archive's file finds it once; a team member it is not shared with still finds the conversation's.
      for (const who of [U.layla, U.hana]) {
        await actAs(q, who.id);
        expect([who.name, await inIndex(q)]).toEqual([who.name, []]);
      }
      await actAs(q, U.yousef.id);
      expect(await inIndex(q)).toEqual([file]);
      // The sponsor reads the archive's file whole, and no value of it is the conversation's.
      const ids = [file, id, ...(await q('select id from conversation_channel where project_id = $1', [P])).map((r) => r.id as string)];
      await actAs(q, U.omar.id);
      const [shared] = await q('select row_to_json(d)::text as row from source_document d where d.id = $1', [copy]);
      expect(shared!.row).toContain('Interface list');
      expect(ids.filter((x) => (shared!.row as string).includes(x))).toEqual([]);
      await actAs(q, U.faris.id);
      const [audit] = await q("select details::text as d from audit_event where action = 'archive.file_add' and subject_id = $1", [copy]);
      expect(JSON.parse(audit!.d as string)).toEqual({ kind: 'deliverable', lifecycle: 'draft' });
      // The message goes; the archive's copy stays.
      await actAs(q, U.yousef.id);
      await q('select app.remove_message($1)', [id]);
      await actAs(q, U.hana.id);
      expect(await count(q, 'select count(*) as n from source_document where id = $1', [copy])).toBe(1);
      expect(await inIndex(q)).toEqual([]);
    });
  });

  it('a kept file that leaves the archive is the conversation’s again, and a file of another project’s conversation cannot be kept here', async () => {
    let file = '';
    let copy = '';
    try {
      await app.commitAs(U.layla.id, ORG, async (q) => {
        await pin(q, DAY);
        file = await addFile(q, 'a', 'interface-list.pdf');
        await post(q, 'The list', { files: [file] });
        copy = (await q(KEEP, [P, kept('a', { fromMessageFile: file })]))[0]!.id as string;
        // The app writes the link in no other way.
        expect(await refusal(q, 'update message_file set kept_as = null where id = $1', [file])).toMatch(/permission denied/);
      });
      // Layla made a manager of another project of ours keeps none of this one's files there.
      await owner.as(null, null, async (q) => {
        await q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, ORG]);
        const [other, party] = [uuidv7(), uuidv7()];
        await q("insert into project (id, org_id, name, code) values ($1, $2, 'Second project', 'SEC')", [other, ORG]);
        await q("insert into party (id, org_id, project_id, kind, name) values ($1, $2, $3, 'internal', 'Our company')", [party, ORG, other]);
        await q("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'co_manager', $4)", [ORG, other, U.layla.id, party]);
        expect((await q('select app.manages_project($1) as r', [other]))[0]!.r).toBe(true);
        expect(await refusal(q, KEEP, [other, kept('a', { fromMessageFile: file })])).toBe('not found');
      });
      await owner.commitAs(null, null, async (q) => {
        await q('delete from source_document where id = $1', [copy]);
        expect(await q('select kept_as from message_file where id = $1', [file])).toEqual([{ kept_as: null }]);
      });
      await app.as(U.hana.id, ORG, async (q) => expect(await inIndex(q)).toEqual([file]));
    } finally {
      await owner.commitAs(null, null, async (q) => {
        await q('delete from source_document where id = $1', [copy || uuidv7()]);
        await q('delete from conversation_channel where project_id = $1', [P]);
      });
    }
  });
});

describe('mentions, pins and search', () => {
  it('a message names people who read the channel with an account: not the sponsor, the client, someone with no account or a guest', async () => {
    await inChannel(async (q) => {
      const { id } = await post(q, '@Hana Aziz and @Yousef Karim', { mentions: [PEOPLE.hana, PEOPLE.yousef, PEOPLE.hana] });
      expect((await q('select person_id from message_mention where message_id = $1', [id])).map((r) => r.person_id).sort()).toEqual([PEOPLE.hana, PEOPLE.yousef].sort());
      const guest = (await owner.as(null, null, (o) => o('select id from person where user_id = $1', [GUESTS.team.id])))[0]!.id as string;
      for (const person of [PEOPLE.omar, PEOPLE.salma, PEOPLE.dana, guest, uuidv7()]) expect(await refusal(q, POST, postParams('@Someone', { mentions: [person] }))).toBe('notAReader');
    });
  });

  it('a mention may be of exactly the records its writer reads, record by record: the rules of each table and the rule for mentions agree for every record of the project', async () => {
    const tables = { plan_task: 'plan_task', decision: 'decision', register_entry: 'register_entry', source_document: 'source_document', outgoing: 'outgoing' } as const;
    expect(Object.keys(tables)).toEqual([...MESSAGE_RECORDS]);
    const checked: Record<string, [number, number]> = {};
    // Letters of the project: a sent one shared with the team, a sent one that is not, and a draft; and a file the managers keep to themselves.
    await owner.commitAs(null, null, async (q) => {
      await q(
        `insert into source_document (id, org_id, project_id, kind, title, language, status, file_key, sha256, file_name, purpose, file_kind, lifecycle)
         values (app.uuidv7(), $1, $2, 'other', 'Managers’ file', 'en', 'stored', $3, repeat('5', 64), 'f.pdf', 'archive', 'other', 'received')`,
        [ORG, P, `${ORG}/${'5'.repeat(64)}`],
      );
      for (const [n, sent, roles] of [[1, true, '{team}'], [2, true, '{sponsor}'], [3, false, '{team}']] as const) {
        const [{ id }] = (await q(
          `insert into outgoing (id, org_id, project_id, kind, sequence, title, language, to_party_id, content, content_hash, created_by, shared_with_roles)
           values (app.uuidv7(), $1, $2, 'word_request', $3, 'Letter', 'en', $4, '{"kind": "word_request"}', repeat('0', 64), $5, $6) returning id`,
          [ORG, P, 90 + n, DEMO.partyClient, U.layla.id, roles],
        )) as [{ id: string }];
        if (sent) await q("update outgoing set status = 'sent', sent_on = '2027-03-01', sent_at = now(), sent_by = $2 where id = $1", [id, U.layla.id]);
      }
    });
    const ids: Record<string, string[]> = {};
    await owner.as(null, null, async (q) => {
      for (const [type, table] of Object.entries(tables)) ids[type] = (await q(`select id from ${table} where project_id = $1`, [P])).map((r) => r.id as string);
    });
    for (const who of READERS) {
      const reads: Record<string, Set<string>> = {};
      await app.as(who.id, ORG, async (q) => {
        for (const [type, table] of Object.entries(tables))
          reads[type] = new Set(
            (
              await q(
                type === 'outgoing'
                  ? "select id from outgoing where project_id = $1 and status = 'sent' union select id from app.shared_outgoing($1)"
                  : type === 'source_document'
                    ? "select id from source_document where project_id = $1 and app.document_access(id) = 'content'"
                    : `select id from ${table} where project_id = $1`,
                [P],
              )
            ).map((r) => r.id as string),
          );
      });
      await owner.as(who.id, ORG, async (q) => {
        for (const type of MESSAGE_RECORDS) {
          const may = new Set((await q('select x as id from unnest($3::uuid[]) x where app.may_mention_record($1, $2, x)', [P, type, ids[type]])).map((r) => r.id as string));
          expect([who.name, type, [...may].sort()]).toEqual([who.name, type, [...reads[type]!].sort()]);
          checked[`${who.name} ${type}`] = [may.size, ids[type]!.length];
        }
      });
    }
    // Not vacuous: the team member reads some of every kind but the plan's tasks, and not all of them.
    for (const type of ['decision', 'register_entry', 'source_document', 'outgoing']) {
      const [may, all] = checked[`Yousef Karim ${type}`]!;
      expect([type, may > 0, may < all]).toEqual([type, true, true]);
    }
  });

  it('each record has its mark in the words, in order; one the writer cannot read, of another project or gone, is refused the same way; one named before stays when the words change', async () => {
    await inChannel(async (q) => {
      const task = { type: 'plan_task', id: planId('sdd') };
      const risk = { type: 'register_entry', id: FIXTURE.risk('annex') };
      const { id } = await post(q, `See ${RECORD_MARK} and ${RECORD_MARK}`, { records: [task, risk] });
      const refs = async () => (await q('select place, record_type as type, record_id as id from message_ref where message_id = $1 order by place', [id])).map((r) => [r.place, r.type, r.id]);
      expect(await refs()).toEqual([[0, task.type, task.id], [1, risk.type, risk.id]]);
      await q('select app.edit_message($1, $2, null, $3)', [id, `Only ${RECORD_MARK}`, JSON.stringify([risk])]);
      expect(await refs()).toEqual([[0, risk.type, risk.id]]);
      // The same words around another record are a change too; the same record again is not.
      const edited = async () => (await q('select edited_at from message where id = $1', [other.id]))[0]!.edited_at as Date | null;
      const other = await post(q, `See ${RECORD_MARK}`, { records: [task] });
      await q('select app.edit_message($1, $2, null, $3)', [other.id, `See ${RECORD_MARK}`, JSON.stringify([task])]);
      expect(await edited()).toBeNull();
      await q('select app.edit_message($1, $2, null, $3)', [other.id, `See ${RECORD_MARK}`, JSON.stringify([risk])]);
      expect(await edited()).not.toBeNull();
      for (const [words, records] of [['No mark', [task]], [`A mark ${RECORD_MARK}`, []], [RECORD_MARK.repeat(21), Array(21).fill(task)], [RECORD_MARK, [{ type: 'plan_task', id: 'x' }]]] as [string, { type: string; id: string }[]][])
        expect([words, await refusal(q, POST, postParams(words, { records }))]).toEqual([words, 'badReferences']);
      for (const wrong of [{ type: 'plan_task', id: uuidv7() }, { type: 'plan_task', id: '01a2309f-0000-7000-8000-00000000000e' }, { type: 'people_prompt', id: planId('sdd') }])
        expect(await refusal(q, POST, postParams(RECORD_MARK, { records: [wrong] }))).toBe('recordNotReadable');
      // Yousef does not own the risk and is not named in it.
      await actAs(q, U.yousef.id);
      expect(await refusal(q, POST, postParams(RECORD_MARK, { records: [risk] }))).toBe('recordNotReadable');
      // Named while Yousef was on it, it stays in their message once they are not.
      const own = { type: 'register_entry', id: FIXTURE.risk('hosting') };
      const yousefs = await post(q, RECORD_MARK, { records: [own] });
      expect(await refusal(q, 'select app.edit_message($1, $2, null, $3)', [yousefs.id, `Now ${RECORD_MARK}`, JSON.stringify([own])])).toBeNull();
      expect(await refusal(q, 'select app.edit_message($1, $2, null, $3)', [yousefs.id, `Now ${RECORD_MARK}`, JSON.stringify([risk])])).toBe('recordNotReadable');
    });
  });

  it('anyone who writes pins and unpins, ten at most, and the row does not say who', async () => {
    await inChannel(async (q) => {
      const ids: string[] = [];
      for (let i = 0; i <= CONVERSATION_LIMITS.pins; i++) ids.push((await post(q, `Message ${i}`)).id);
      const [eleventh, ...ten] = ids;
      await actAs(q, U.yousef.id);
      for (const id of ten) await q('select app.pin_message($1, true)', [id]);
      expect(await refusal(q, 'select app.pin_message($1, true)', [eleventh])).toBe('tooManyPins');
      // Pinned again it is one pin; unpinned, there is room.
      expect(await refusal(q, 'select app.pin_message($1, true)', [ten[0]])).toBeNull();
      await actAs(q, U.hana.id);
      await q('select app.pin_message($1, false)', [ten[0]]);
      await q('select app.pin_message($1, true)', [eleventh]);
      expect(await count(q, 'select count(*) as n from message where pinned')).toBe(10);
    });
  });

  it('a message is found by its words and a file by its name, in English and in Arabic typed with another alef, newest first; by its readers alone', async () => {
    await inChannel(async (q) => {
      const first = await post(q, 'I will send the interface list by Thursday.');
      const arabic = await post(q, 'أرسل قائمة الواجهات يوم الخميس.');
      const file = await addFile(q, 'a', 'interface_list-v2.pdf');
      const third = await post(q, null, { files: [file] });
      const waiting = await addFile(q, 'b', 'interface-draft.pdf');
      const found = async (words: string) => (await q('select message_id, file_id from app.search_messages($1, $2)', [P, words])).map((r) => [r.message_id, r.file_id]);
      for (const who of READERS) {
        await actAs(q, who.id);
        expect([who.name, await found('interface list')]).toEqual([who.name, [[third.id, file], [first.id, null]]]);
        expect(await found('ارسل قائمه')).toEqual([[arabic.id, null]]);
        // A name typed is a word like any other, and finds only messages that hold it.
        expect(await found('Layla')).toEqual([]);
        expect(await found('')).toEqual([]);
      }
      expect(waiting).toBeTruthy();
      expect(await q('select * from app.search_messages($1, $2)', [DEMO.docContract, 'interface'])).toEqual([]);
    });
  });
});

describe('the channel’s settings', () => {
  it('are the project manager’s: Deputy’s switch and a Teams link, nothing else', async () => {
    await inChannel(async (q) => {
      const set = (changes: unknown) => [`select app.set_channel($1, null, $2) as id`, [P, JSON.stringify(changes)]] as [string, unknown[]];
      for (const who of [U.hana, U.yousef]) {
        await actAs(q, who.id);
        expect([who.name, await refusal(q, ...set({ deputyReads: false }))]).toEqual([who.name, 'only the project manager changes a channel']);
      }
      await actAs(q, U.layla.id);
      // Before anyone has written, too.
      const [{ id }] = (await q(...set({ teamsUrl: ' https://teams.microsoft.com/l/channel/19%3aabc ' }))) as [{ id: string }];
      const row = async () => (await q('select id, deputy_reads, teams_url from conversation_channel'))[0];
      expect(await row()).toEqual({ id, deputy_reads: true, teams_url: 'https://teams.microsoft.com/l/channel/19%3aabc' });
      await q(...set({ deputyReads: false }));
      expect(await row()).toEqual({ id, deputy_reads: false, teams_url: 'https://teams.microsoft.com/l/channel/19%3aabc' });
      await q(...set({ teamsUrl: null }));
      expect(await row()).toEqual({ id, deputy_reads: false, teams_url: null });
      for (const url of ['http://teams.microsoft.com/l', 'https://teams.microsoft.com.example.com/l', 'https://teams.microsoft.com@example.com/', 'https://example.com/', 'javascript:alert(1)', 'https://teams.live.com/a b'])
        expect([url, await refusal(q, ...set({ teamsUrl: url }))]).toEqual([url, 'badTeamsLink']);
      for (const wrong of [{ kind: 'party' }, { deputyReads: 'no' }, { teamsUrl: 7 }, ['deputyReads']]) expect([wrong, await refusal(q, ...set(wrong))]).toEqual([wrong, 'badChange']);
      expect(await refusal(q, 'select app.set_channel($1, null, null)', [P])).toBe('badChange');
    });
  });
});

describe('the refusals', () => {
  it('that the database raises by name are the ones the shared rules list, each said in words by the screens', async () => {
    await owner.as(null, null, async (q) => {
      // Keeping a file in the archive and deleting a project refuse by the archive's own names, which its own words say.
      const source = (
        await q("select string_agg(p.prosrc, ' ') as s from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname not in ('add_archive_file', 'delete_project') and (p.prosrc ~ '(conversation_channel|public\\.message\\M|message_file|app\\.message_|app\\.channel_to_write)' or p.proname in ('message_words', 'set_message_marks'))")
      )[0]!.s as string;
      const raised = new Set([...source.matchAll(/raise exception '([a-z]+[A-Z][A-Za-z]*)' using errcode = '22023'/g)].map((m) => m[1]!));
      raised.delete('projectArchived');
      // Those of turning a message into a record too, but for the four the server says before the database is asked.
      expect([...raised].sort()).toEqual(
        [...CONVERSATION_REFUSALS.filter((r) => r !== 'tooManyAtOnce'), ...CONVERSATION_RECORD_REFUSALS.filter((r) => !['dueNeeded', 'reasonNeeded', 'notFromClient'].includes(r))].sort(),
      );
    });
  });
});

describe('an archived project, and a deleted one', () => {
  it('is read-only for every role and still read by its readers; one’s own "Got it" and place still save', async () => {
    await owner.commitAs(null, null, (q) => q("update project set phase = 'closing' where id = $1", [P]));
    let ids = { announcement: '', message: '', file: '', channel: '' };
    await app.commitAs(U.layla.id, ORG, async (q) => {
      await pin(q, DAY);
      const file = await addFile(q, 'a');
      const announcement = await announce(q, 'We close on Thursday.');
      const m = await post(q, 'The last word');
      ids = { announcement, message: m.id, file, channel: m.channel };
      await q("select app.archive_project($1, 'Closed for the test.', '{}'::jsonb)", [P]);
    });
    try {
      const writes: [string, unknown[]][] = [
        [POST, postParams('One more')],
        ["select app.add_said($1, app.uuidv7(), 'x', $2, 'phone', '2027-03-08', null, null)", [P, PEOPLE.sami]],
        ["select app.edit_message($1, 'x', null, null)", [ids.message]],
        ['select app.remove_message($1)', [ids.message]],
        ['select app.pin_message($1, true)', [ids.message]],
        [FILE, fileParams('b').params],
      ];
      for (const who of READERS)
        await app.as(who.id, ORG, async (q) => {
          await pin(q, DAY);
          for (const [sql, params] of writes) expect([who.name, sql, await refusal(q, sql, params)]).toEqual([who.name, sql, 'projectArchived']);
          expect([who.name, await count(q, 'select count(*) as n from message')]).toEqual([who.name, 2]);
          expect(await q('select app.reads_channel($1) as r, app.writes_channel($1) as w', [ids.channel])).toEqual([{ r: true, w: false }]);
          await q('select app.got_it($1)', [ids.announcement]);
          await q('select app.keep_place($1, 2)', [ids.channel]);
          expect([await count(q, 'select count(*) as n from announcement_read'), await count(q, 'select count(*) as n from channel_place')]).toEqual([1, 1]);
        });
      await app.as(U.layla.id, ORG, async (q) => {
        expect(await refusal(q, "select app.announce($1, app.uuidv7(), 'x', null, null, null, null)", [P])).toBe('projectArchived');
        expect(await refusal(q, 'select app.end_announcement($1)', [ids.announcement])).toBe('projectArchived');
        expect(await refusal(q, `select app.set_channel($1, null, '{"deputyReads": false}')`, [P])).toBe('projectArchived');
        expect(await refusal(q, 'select app.drop_message_file($1)', [ids.file])).toBe('projectArchived');
      });
      // The table owner's own writes too, but to the two tables of a person's own marks, which say why.
      await owner.as(null, null, async (q) => {
        for (const table of ['conversation_channel', 'message', 'message_file'])
          expect([table, await refusal(q, `update ${table} set project_id = project_id where project_id = $1`, [P])]).toEqual([table, 'projectArchived']);
        expect((await q("select table_name, reason from archive_guard_exemption where table_name in ('announcement_read', 'channel_place') order by 1")).map((r) => r.table_name)).toEqual(['announcement_read', 'channel_place']);
      });
      // The worker's sweep leaves an archived project's rows alone.
      await owner.commitAs(null, null, async (q) => {
        await q('select app.open_archive_writes()');
        await q("update message_file set uploaded_at = now() - interval '3 days' where id = $1", [ids.file]);
        await q('select app.close_archive_writes()');
      });
      await app.commitAs(null, null, (q) => q('select * from app.sweep_conversation(now())'));
      await owner.as(null, null, async (q) => expect(await count(q, 'select count(*) as n from message_file where id = $1', [ids.file])).toBe(1));
    } finally {
      await app.commitAs(U.layla.id, ORG, (q) => q("select app.restore_project($1, 'Back for the test.', '{}'::uuid[], null)", [P]));
    }
  });

  it('deleted, takes every row of the conversation with it, each person’s marks included, and hands back its files', async () => {
    await app.commitAs(U.layla.id, ORG, async (q) => {
      await pin(q, DAY);
      const photo = await addFile(q, 'd', 'whiteboard.png', 'photo', 'image/png');
      await q('select app.set_message_thumbnail($1, $2)', [photo, `${ORG}/${'e'.repeat(64)}`]);
      const id = await announce(q, 'We close on Thursday.');
      await post(q, `Files ${RECORD_MARK}`, { files: [photo], mentions: [PEOPLE.hana], records: [{ type: 'plan_task', id: planId('sdd') }] });
      await q('select app.got_it($1)', [id]);
      await q('select app.keep_place(id, 1) from conversation_channel');
      await q("select app.archive_project($1, 'Closed for the test.', '{}'::jsonb)", [P]);
    });
    await app.commitAs(U.faris.id, ORG, (q) => q("select set_config('app.today', '2034-03-11', true), app.request_project_deletion($1, 'Past its keeping period.')", [P]));
    const [before] = await owner.as(null, null, (q) =>
      q(
        `select (select count(*)::int from message_file where project_id = $1) as talk,
           (select count(*)::int from source_document where project_id = $1) + (select count(*)::int from task_attachment where project_id = $1) as others`,
        [P],
      ),
    );
    const keys = await app.commitAs(null, null, async (q) => (await q("select file_key from app.delete_project($1, '2034-04-10')", [P])).map((r) => r.file_key));
    expect(keys).toEqual(expect.arrayContaining(['d', 'e'].map((c) => `${ORG}/${c.repeat(64)}`)));
    await owner.as(null, null, async (q) => {
      for (const table of CONVERSATION_TABLES) expect([table, await count(q, `select count(*) as n from ${table} where project_id = $1`, [P])]).toEqual([table, 0]);
      // What stays says how many files went, the conversation’s counted with the rest.
      expect(await q('select files from project_tombstone where project_id = $1', [P])).toEqual([{ files: (before!.others as number) + (before!.talk as number) }]);
      expect(before!.talk).toBeGreaterThan(0);
    });
  });
});
