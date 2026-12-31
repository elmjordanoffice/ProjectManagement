/**
 * The contract a person chooses before its project exists (migration 0211, docs/delivery-and-agile.md section 4.2): it is theirs
 * alone in the organisation they chose it in, it goes when it should with its stored file, and it moves into the project in the
 * change that makes the project, once however often that is pressed.
 */
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';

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

const ORG = DEMO.org;
const keyOf = (c: string, org: string = ORG) => `${org}/${c.repeat(64)}`;
const WORDS = 'The zebra clause: the Works start on 1 April 2027.';
const PASSAGES = [
  { ordinal: 0, pageStart: 1, pageEnd: 1, clauseRef: null, heading: 'Terms', text: 'Terms', start: 0, end: 5 },
  { ordinal: 1, pageStart: 1, pageEnd: 2, clauseRef: '2.1', heading: null, text: WORDS, start: 6, end: 6 + WORDS.length },
];

/** Keeps a file as whoever `q` acts for. `c` is the character its hash is made of. */
async function keep(q: Query, c: string, kind = 'contract', org: string = ORG): Promise<string> {
  const rows = await q(
    `insert into new_project_file (id, org_id, person, kind, title, file_name, file_size, file_key, sha256, language, page_count, text, page_starts, passages)
     values (app.uuidv7(), $1, app.user_id(), $2, $3, $4, 1200, $5, $6, 'en', 2, $7, '{0,40}', $8) returning id`,
    [org, kind, `Zebra ${c}`, `zebra-${c}.pdf`, keyOf(c, org), c.repeat(64), `Terms\n${WORDS}`, JSON.stringify(PASSAGES)],
  );
  return rows[0]!.id as string;
}
const kept = async (q: Query) => (await q('select id from new_project_file order by id')).map((r) => r.id as string);
const hold = (q: Query, files: string[]) => q('select app.hold_new_project_files($1) as project', [files]).then((r) => r[0]!.project as string | null);
const make = (q: Query, code: string, manager: string | null = null) =>
  q("select app.create_project('Zebra project', $1, 'Zebra Client', null, null, null, null, 'blank', $2) as id", [code, manager]).then((r) => r[0]!.id as string);
const move = (q: Query, project: string) => q('select app.move_new_project_files($1) as n', [project]).then((r) => Number(r[0]!.n));

/** Every kept file, whoever has it, and the keys that were let go. */
const all = (org: string = ORG) => owner.as(null, null, async (q) => (await q('select id from new_project_file where org_id = $1', [org])).map((r) => r.id as string));
const letGo = () => owner.as(null, null, async (q) => (await q('select file_key from conversation_file_removed order by 1')).map((r) => r.file_key as string));
const sweep = () => app.commitAs(null, null, async (q) => (await q("select file_key from app.sweep_conversation(now() + interval '1 minute')")).map((r) => r.file_key as string));
const age = (id: string, days: string) => owner.commitAs(null, null, (q) => q(`update new_project_file set opened_at = now() - interval '${days}' where id = $1`, [id]));

beforeEach(async () => {
  await owner.commitAs(null, null, async (q) => {
    await q('delete from new_project_file where org_id = $1', [ORG]);
    await q('delete from conversation_file_removed');
  });
});

describe('a contract that has no project yet', () => {
  it('is reached by nobody but the person who chose it: no owner, no administrator, no portfolio lead, no other member', async () => {
    const id = await app.commitAs(U.yousef.id, ORG, (q) => keep(q, 'a'));
    expect(await app.as(U.yousef.id, ORG, kept)).toEqual([id]);
    for (const who of [U.faris, U.maha, U.noura, U.layla, U.salma]) {
      await app.as(who.id, ORG, async (q) => {
        expect([who.name, await kept(q)]).toEqual([who.name, []]);
        expect(await q('delete from new_project_file where id = $1 returning id', [id])).toEqual([]);
      });
      // Nor under the person's name.
      await expect(
        app.as(who.id, ORG, (q) =>
          q(
            `insert into new_project_file (id, org_id, person, kind, title, file_name, file_size, file_key, sha256, language, page_count, text, page_starts, passages)
             values (app.uuidv7(), $1, $2, 'contract', 'Theirs', 'theirs.pdf', 1, $3, $4, 'en', 1, 'x', '{0}', '[]')`,
            [ORG, U.lina.id, keyOf('b'), 'b'.repeat(64)],
          ),
        ),
      ).rejects.toThrow(/row-level security/);
    }
    expect(await all()).toEqual([id]);
  });

  it('stands in no search, no list of documents and no line of the audit trail, not even for its person', async () => {
    await app.commitAs(U.layla.id, ORG, (q) => keep(q, 'a'));
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await q("select id from app.search_everywhere('zebra', null)")).toEqual([]);
      expect(await q("select id from source_document where title ilike '%zebra%'")).toEqual([]);
      expect(await q("select id from passage where text ilike '%zebra%'")).toEqual([]);
    });
    expect(await owner.as(null, null, (q) => q("select action from audit_event where details::text ilike '%zebra%' or subject_type = 'new_project_file'"))).toEqual([]);
  });

  it('stays in the organisation it was chosen in, also for a person who belongs to two', async () => {
    await owner.commitAs(null, null, (q) => q("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'member')", [OTHER.org, U.yousef.id]));
    try {
      const here = await app.commitAs(U.yousef.id, ORG, (q) => keep(q, 'a'));
      expect(await app.as(U.yousef.id, OTHER.org, kept)).toEqual([]);
      const there = await app.commitAs(U.yousef.id, OTHER.org, (q) => keep(q, 'a', 'contract', OTHER.org));
      expect(await app.as(U.yousef.id, ORG, kept)).toEqual([here]);
      expect(await app.as(U.yousef.id, OTHER.org, kept)).toEqual([there]);
      // A project of one organisation takes nothing of the other's, and leaving one leaves the other's alone.
      await expect(app.as(U.yousef.id, OTHER.org, (q) => hold(q, [here]))).rejects.toThrow('filesChanged');
      await owner.commitAs(null, null, (q) => q('delete from membership where org_id = $1 and user_id = $2', [OTHER.org, U.yousef.id]));
      expect(await all()).toEqual([here]);
      expect(await all(OTHER.org)).not.toContain(there);
    } finally {
      await owner.commitAs(null, null, (q) => q('delete from membership where org_id = $1 and user_id = $2', [OTHER.org, U.yousef.id]));
    }
  });

  it('is one contract and at most nine annexes, and an annex needs its contract', async () => {
    await app.as(U.yousef.id, ORG, async (q) => {
      await q('savepoint alone');
      await expect(keep(q, 'b', 'annex')).rejects.toThrow('filesChanged');
      await q('rollback to savepoint alone');
      await keep(q, 'a');
      await q('savepoint second');
      await expect(keep(q, 'c')).rejects.toThrow(/new_project_file_contract_idx/);
      await q('rollback to savepoint second');
      for (const c of '123456789') await keep(q, c, 'annex');
      await expect(keep(q, 'd', 'annex')).rejects.toThrow('filesChanged');
    });
  });

  it('is nobody’s who may not start a project here', async () => {
    await expect(app.as(U.salma.id, ORG, (q) => keep(q, 'a'))).rejects.toThrow('notAllowed');
  });
});

describe('a contract that has no project yet goes, with its stored file,', () => {
  const lets = async (does: () => Promise<unknown>) => {
    await app.commitAs(U.yousef.id, ORG, (q) => keep(q, 'a'));
    await does();
    expect(await all()).toEqual([]);
    expect(await letGo()).toEqual([keyOf('a')]);
    expect(await sweep()).toEqual([keyOf('a')]);
    expect(await letGo()).toEqual([]);
  };

  it('when its person starts over', () => lets(() => app.commitAs(U.yousef.id, ORG, (q) => q('delete from new_project_file'))));

  it('when they leave the organisation', async () => {
    const [row] = await owner.as(null, null, (q) => q('select * from membership where org_id = $1 and user_id = $2', [ORG, U.lina.id]));
    await app.commitAs(U.lina.id, ORG, (q) => keep(q, 'a'));
    await app.commitAs(U.faris.id, ORG, (q) => q('select app.remove_member($1)', [U.lina.id]));
    try {
      expect(await all()).toEqual([]);
      expect(await sweep()).toEqual([keyOf('a')]);
    } finally {
      await owner.commitAs(null, null, (q) => q('insert into membership (id, org_id, user_id, role) values ($1, $2, $3, $4)', [row!.id, ORG, U.lina.id, row!.role]));
    }
  });

  it('when they become a guest', async () => {
    try {
      await lets(() => owner.commitAs(null, null, (q) => q("update membership set role = 'guest' where org_id = $1 and user_id = $2", [ORG, U.yousef.id])));
    } finally {
      await owner.commitAs(null, null, (q) => q("update membership set role = 'member' where org_id = $1 and user_id = $2", [ORG, U.yousef.id]));
    }
  });

  it('when the organisation lets only those on its list start projects, or takes them off it, and stays for whoever still may', async () => {
    const rule = (to: string) => owner.commitAs(null, null, (q) => q('update organisation set project_creation = $2 where id = $1', [ORG, to]));
    const listed = (may: boolean) => owner.commitAs(null, null, (q) => q('update membership set may_create_projects = $3 where org_id = $1 and user_id = $2', [ORG, U.lina.id, may]));
    const [{ project_creation: before }] = (await owner.as(null, null, (q) => q('select project_creation from organisation where id = $1', [ORG]))) as [{ project_creation: string }];
    try {
      await rule('members');
      await listed(true);
      const theirs = await app.commitAs(U.lina.id, ORG, (q) => keep(q, 'b'));
      const admins = await app.commitAs(U.maha.id, ORG, (q) => keep(q, 'c'));
      await app.commitAs(U.yousef.id, ORG, (q) => keep(q, 'a'));
      await rule('listed');
      expect((await all()).sort()).toEqual([theirs, admins].sort());
      await listed(false);
      expect(await all()).toEqual([admins]);
      expect(await sweep()).toEqual(expect.arrayContaining([keyOf('a'), keyOf('b')]));
    } finally {
      await listed(false);
      await rule(before);
    }
  });

  it('also when it was on its way in as the right to start projects went, whichever of the two was first', async () => {
    const [second, admin] = [await Conn.open('app'), await Conn.open('owner')];
    /** Whether `q` waits for somebody else's change. */
    const waits = (done: { yet: boolean }) =>
      expect.poll(async () => done.yet || (await owner.as(null, null, (q) => q('select 1 from pg_locks where not granted'))).length > 0).toBe(true);
    const takes = {
      role: (q: Query, back = false) => q('update membership set role = $3 where org_id = $1 and user_id = $2', [ORG, U.yousef.id, back ? 'member' : 'guest']),
      rule: (q: Query, back = false) => q('update organisation set project_creation = $2 where id = $1', [ORG, back ? 'members' : 'listed']),
    };
    await owner.commitAs(null, null, (q) => takes.rule(q, true));
    try {
      for (const take of Object.values(takes)) {
        // The file first: what takes the right away waits until it is there, and takes it too.
        const done = { yet: false };
        let taking: Promise<unknown> = Promise.resolve();
        await second.commitAs(U.yousef.id, ORG, async (q) => {
          await keep(q, 'a');
          taking = admin.commitAs(null, null, (own) => take(own)).then(() => (done.yet = true));
          await waits(done);
        });
        await taking;
        expect(await all()).toEqual([]);
        await owner.commitAs(null, null, (q) => take(q, true));

        // The right first: a file that waited for that isn't taken in.
        const came = { yet: false };
        let coming: Promise<unknown> = Promise.resolve();
        await admin.commitAs(null, null, async (own) => {
          await take(own);
          coming = second.commitAs(U.yousef.id, ORG, (q) => keep(q, 'b')).then(() => 'kept', (error: Error) => error.message).then((how) => ((came.yet = true), how));
          await waits(came);
        });
        expect(await coming).toBe('notAllowed');
        expect(await all()).toEqual([]);
        await owner.commitAs(null, null, (q) => take(q, true));
      }
    } finally {
      await owner.commitAs(null, null, (q) => takes.role(q, true));
      await second.close();
      await admin.close();
    }
  });

  it('14 days after they last opened it, and opening it starts the days anew', async () => {
    const id = await app.commitAs(U.yousef.id, ORG, (q) => keep(q, 'a'));
    await age(id, '13 days 23 hours');
    expect(await sweep()).toEqual([]);
    await app.commitAs(U.yousef.id, ORG, (q) => q('select app.open_new_project_files()'));
    await owner.as(null, null, async (q) => expect(await q("select id from new_project_file where org_id = $1 and opened_at > now() - interval '1 minute'", [ORG])).toEqual([{ id }]));
    await age(id, '14 days');
    expect(await sweep()).toEqual([keyOf('a')]);
    expect(await all()).toEqual([]);
  });

  it('at once for its person when the days are over, whether or not the sweep has been', async () => {
    const id = await app.commitAs(U.yousef.id, ORG, (q) => keep(q, 'a'));
    await age(id, '14 days');
    await app.commitAs(U.yousef.id, ORG, (q) => q('select app.open_new_project_files()'));
    expect(await app.as(U.yousef.id, ORG, kept)).toEqual([]);
    expect(await sweep()).toEqual([keyOf('a')]);
  });

  it('but not the stored file, while another person keeps the same one', async () => {
    await app.commitAs(U.yousef.id, ORG, (q) => keep(q, 'a'));
    await app.commitAs(U.maha.id, ORG, (q) => keep(q, 'a'));
    await app.commitAs(U.yousef.id, ORG, (q) => q('delete from new_project_file'));
    expect(await sweep()).toEqual([]);
    await app.commitAs(U.maha.id, ORG, (q) => q('delete from new_project_file'));
    expect(await sweep()).toEqual([keyOf('a')]);
  });
});

describe('starting the project', () => {
  it('moves the files in with their text and passages, under the ids they had, the contract first', async () => {
    // Each is chosen by itself, so they have an order.
    const chosen = (file: string, kind?: 'annex') => app.commitAs(U.yousef.id, ORG, (q) => keep(q, file, kind));
    const contract = await chosen('a');
    const annexes = [await chosen('b', 'annex'), await chosen('c', 'annex')];
    await app.as(U.yousef.id, ORG, async (q) => {
      expect(await hold(q, [...annexes, contract])).toBeNull();
      const project = await make(q, 'ZEB');
      expect(await move(q, project)).toBe(3);
      expect(await q('select id, kind, title, status, page_count, uploaded_by, file_key from source_document where project_id = $1 order by created_at', [project])).toEqual([
        { id: contract, kind: 'contract', title: 'Zebra a', status: 'parsed', page_count: 2, uploaded_by: U.yousef.id, file_key: keyOf('a') },
        ...annexes.map((id, i) => ({ id, kind: 'annex', title: `Zebra ${'bc'[i]}`, status: 'parsed', page_count: 2, uploaded_by: U.yousef.id, file_key: keyOf('bc'[i]!) })),
      ]);
      expect(await q('select ordinal, page_start, page_end, clause_ref, heading, text, start_offset, end_offset from passage where document_id = $1 order by ordinal', [contract])).toEqual(
        PASSAGES.map((p) => ({ ordinal: p.ordinal, page_start: p.pageStart, page_end: p.pageEnd, clause_ref: p.clauseRef, heading: p.heading, text: p.text, start_offset: p.start, end_offset: p.end })),
      );
      expect(await q('select text, page_starts from document_text where document_id = $1', [contract])).toEqual([{ text: `Terms\n${WORDS}`, page_starts: [0, 40] }]);
      expect(await kept(q)).toEqual([]);
    });
  });

  it('keeps the stored files, which the project holds from then on, and writes them into the audit trail as any other', async () => {
    const id = await app.commitAs(U.yousef.id, ORG, (q) => keep(q, 'd'));
    const project = await app.commitAs(U.yousef.id, ORG, async (q) => {
      await hold(q, [id]);
      const made = await make(q, 'ZED');
      await move(q, made);
      return made;
    });
    expect(await sweep()).toEqual([]);
    expect(await app.as(U.maha.id, ORG, (q) => q('select action, actor_user_id as who from audit_event where subject_id = $1', [id]))).toEqual([{ action: 'source_document.upload', who: U.yousef.id }]);
    await owner.commitAs(null, null, (q) => q('delete from project where id = $1', [project]));
  });

  it('for another manager gives the project its contract, which its starter then reads no more', async () => {
    await app.as(U.maha.id, ORG, async (q) => {
      const id = await keep(q, 'a');
      await hold(q, [id]);
      expect(await move(q, await make(q, 'ZEB', U.layla.id))).toBe(1);
      expect(await kept(q)).toEqual([]);
      expect(await q('select text from passage where document_id = $1', [id])).toEqual([]);
      await q("select set_config('app.user_id', $1, true)", [U.layla.id]);
      expect(await q('select kind from source_document where id = $1', [id])).toEqual([{ kind: 'contract' }]);
    });
  });

  it('leaves the files where they were when it fails', async () => {
    const id = await app.commitAs(U.yousef.id, ORG, (q) => keep(q, 'a'));
    await expect(
      app.commitAs(U.yousef.id, ORG, async (q) => {
        await hold(q, [id]);
        await move(q, await make(q, 'ZEB'));
        await q("select app.add_person(app.uuidv7(), app.uuidv7(), 'Nobody', null, null)");
      }),
    ).rejects.toThrow();
    expect(await app.as(U.yousef.id, ORG, kept)).toEqual([id]);
    expect(await owner.as(null, null, (q) => q("select id from project where code = 'ZEB'"))).toEqual([]);
    expect(await sweep()).toEqual([]);
  });

  it('twice at the same moment makes one project: the second waits, and is told the project of the first', async () => {
    const id = await app.commitAs(U.yousef.id, ORG, (q) => keep(q, 'e'));
    const window = async () => {
      const client = new pg.Client({ connectionString: roleUrl('app', TEST_DB) });
      await client.connect();
      await client.query('begin');
      await client.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.yousef.id, ORG]);
      const q: Query = async (text, params) => (await client.query(text, params as unknown[])).rows;
      return { q, end: () => client.end() };
    };
    const [first, second] = [await window(), await window()];
    try {
      expect(await hold(first.q, [id])).toBeNull();
      const waits = hold(second.q, [id]);
      const project = await make(first.q, 'ZEE');
      await move(first.q, project);
      expect(await Promise.race([waits, new Promise((r) => setTimeout(() => r('waiting'), 150))])).toBe('waiting');
      await first.q('commit');
      expect(await waits).toBe(project);
      await second.q('commit');
      expect(await owner.as(null, null, (q) => q('select count(*)::int as n from source_document where file_key = $1', [keyOf('e')]))).toEqual([{ n: 1 }]);
      await owner.commitAs(null, null, (q) => q('delete from project where id = $1', [project]));
    } finally {
      await first.end();
      await second.end();
    }
  });

  it('is refused with other files than those that are kept: one that was added since, or taken out', async () => {
    await app.as(U.yousef.id, ORG, async (q) => {
      const contract = await keep(q, 'a');
      const annex = await keep(q, 'b', 'annex');
      for (const files of [[], [contract], [contract, annex, OTHER.doc]]) {
        await q('savepoint attempt');
        await expect(hold(q, files)).rejects.toThrow('filesChanged');
        await q('rollback to savepoint attempt');
      }
    });
  });

  it('is the only way in: no project made before takes them, and nobody else’s', async () => {
    const id = await app.commitAs(U.layla.id, ORG, (q) => keep(q, 'a'));
    await expect(app.as(U.layla.id, ORG, (q) => move(q, DEMO.project))).rejects.toThrow('with its making');
    // The project of somebody else, made in the same transaction, as a function of the app would have to.
    await app.as(U.yousef.id, ORG, async (q) => {
      const theirs = await make(q, 'ZEB');
      await q("select set_config('app.user_id', $1, true)", [U.layla.id]);
      await expect(move(q, theirs)).rejects.toThrow('with its making');
    });
    expect(await app.as(U.layla.id, ORG, kept)).toEqual([id]);
  });
});
