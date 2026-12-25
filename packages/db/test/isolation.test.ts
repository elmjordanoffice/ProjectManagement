import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pg from 'pg';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, OTHER, TENANT_TABLES, TEST_DB, U, orgColumn, prepareTestDatabase, type Query } from './harness';
import { CONVERSATION_TABLES, OTHER_TALK } from './conversation-fixture';
import { OBSERVER, addObserver } from './registers-fixture';

let app: Conn;

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
});

const count = async (q: Query, sql: string, params?: unknown[]) => Number((await q(sql, params))[0]!.n);

async function expectDenied(promise: Promise<unknown>, pattern: RegExp = /permission denied|row-level security/): Promise<void> {
  await expect(promise).rejects.toThrow(pattern);
}

describe('tenant isolation', () => {
  it.each(TENANT_TABLES)('%s: the demo PM sees no rows of another organisation', async (table) => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await count(q, `select count(*) as n from ${table} where ${orgColumn(table)} = $1`, [OTHER.org])).toBe(0);
    });
  });

  it.each(TENANT_TABLES)('%s: the other organisation sees no demo rows', async (table) => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect(await count(q, `select count(*) as n from ${table} where ${orgColumn(table)} = $1`, [DEMO.org])).toBe(0);
    });
  });

  it.each(TENANT_TABLES)('%s: pointing the context at an organisation you do not belong to shows nothing of it', async (table) => {
    await app.as(OTHER.pm.id, DEMO.org, async (q) => {
      expect(await count(q, `select count(*) as n from ${table} where ${orgColumn(table)} = $1`, [DEMO.org])).toBe(0);
    });
  });

  it.each([...TENANT_TABLES, 'app_user'])('%s: without a signed-in person nothing is visible', async (table) => {
    await app.as(null, null, async (q) => {
      expect(await count(q, `select count(*) as n from ${table}`)).toBe(0);
    });
  });

  it('each organisation does see its own rows (the checks above are not vacuous)', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect(await count(q, 'select count(*) as n from project')).toBe(1);
      expect(await count(q, 'select count(*) as n from passage')).toBe(1);
      expect(await count(q, 'select count(*) as n from invitation')).toBe(1);
      expect(await count(q, 'select count(*) as n from person')).toBe(1);
    });
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await count(q, 'select count(*) as n from project')).toBe(1);
      expect(await count(q, 'select count(*) as n from party')).toBe(3);
      expect(await count(q, 'select count(*) as n from person')).toBe(11);
      expect(await count(q, 'select count(*) as n from project_member')).toBe(6);
      expect(await count(q, 'select count(*) as n from membership')).toBe(11);
    });
    for (const [user, org] of [
      [OTHER.pm.id, OTHER.org],
      [U.layla.id, DEMO.org],
    ] as const) {
      await app.as(user, org, async (q) => {
        for (const table of ['extraction_run', 'contract_item', 'finding', 'question', 'extraction_rejection', 'job', 'plan_baseline']) {
          expect([table, await count(q, `select count(*) as n from ${table}`)]).toEqual([table, 1]);
        }
        expect(await count(q, 'select count(*) as n from citation')).toBe(3);
      });
    }
  });

  it('the other organisation’s managers see its own scenario, what it showed when applied and its penalty anchor (so What if’s checks above are not vacuous)', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect(await count(q, 'select count(*) as n from scenario')).toBe(1);
      expect(await count(q, 'select count(*) as n from penalty_anchor')).toBe(1);
      expect(await count(q, 'select count(*) as n from scenario_applied')).toBe(1);
    });
  });

  it('the other organisation sees its own plan set (so the plan-set checks above are not vacuous)', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      for (const [table, n] of [['plan_document', 1], ['plan_version', 1], ['plan_run', 2], ['plan_challenge', 1], ['kickoff_draft', 1], ['readiness_mark', 1]] as const) {
        expect([table, await count(q, `select count(*) as n from ${table}`)]).toEqual([table, n]);
      }
    });
  });

  it('the other organisation sees its own rows of step 3f (so the checks above are not vacuous)', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      for (const [table, n] of [
        ['project_template', 1], ['agile_setup', 1], ['board_column', 3], ['sprint', 1], ['release', 1], ['item_state', 1], ['item_acceptance', 1],
        ['backlog_share', 1], ['standup_answer', 1], ['standup_issue', 1], ['sprint_review', 1], ['review_feedback', 1], ['retrospective', 1], ['retro_note', 1],
        ['jira_import', 1],
      ] as const) {
        expect([table, await count(q, `select count(*) as n from ${table}`)]).toEqual([table, n]);
      }
    });
  });

  it('the other organisation reads its own knowledge of step 3h-b, and neither reads the other\'s lessons or Library', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      for (const [table, n] of [['knowledge_item', 1], ['knowledge_link', 1], ['lesson_offer', 1]] as const) {
        expect([table, await count(q, `select count(*) as n from ${table}`)]).toEqual([table, n]);
      }
      expect((await q("select title from app.org_lessons(null, '{}')")).map((r) => r.title)).toEqual(['Other lesson']);
      expect((await q("select title from app.search_library('way')")).map((r) => r.title)).toEqual(['Other guide']);
      expect(await count(q, "select count(*) as n from app.org_lessons(null, '{}') where project_id = $1", [DEMO.project])).toBe(0);
    });
    for (const user of [U.layla.id, U.faris.id, U.lina.id]) {
      await app.as(user, DEMO.org, async (q) => {
        expect(await count(q, "select count(*) as n from app.org_lessons(null, '{}') where id = $1", [OTHER.lesson])).toBe(0);
        expect(await count(q, "select count(*) as n from app.search_library('way')")).toBe(0);
        expect(await count(q, 'select count(*) as n from app.lesson_offers($1)', [OTHER.project])).toBe(0);
        expect(await q('select app.knowledge_target_project($1, $2) as p', ['source_document', OTHER.doc])).toEqual([{ p: null }]);
      });
    }
    // Pointing the context at the other organisation shows its knowledge to none of ours.
    await app.as(U.layla.id, OTHER.org, async (q) => {
      expect(await count(q, "select count(*) as n from app.org_lessons(null, '{}')")).toBe(0);
    });
  });

  it('the other organisation reads its own rows of step 3h-a (so the archive checks above are not vacuous)', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      for (const table of ['project_archive_event', 'archive_export', 'project_tombstone']) {
        expect([table, await count(q, `select count(*) as n from ${table}`)]).toEqual([table, 1]);
      }
      expect(await q('select * from app.archived_projects()')).toEqual([]);
    });
    // The demo organisation's people find none of them, whatever their role.
    for (const who of ['layla', 'faris', 'maha', 'noura', 'salma'] as const) {
      await app.as(U[who].id, DEMO.org, async (q) => {
        for (const table of ['project_archive_event', 'archive_export', 'project_tombstone']) expect([who, table, await count(q, `select count(*) as n from ${table}`)]).toEqual([who, table, 0]);
        expect([who, await q('select * from app.archive_items($1)', [OTHER.project])]).toEqual([who, []]);
      });
    }
  });

  it('the other organisation’s leaders and managers read its own portfolio figures, and no one of the demo reads them (so the portfolio’s checks above are not vacuous)', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect(await count(q, 'select count(*) as n from portfolio_figures')).toBe(1);
    });
    for (const who of ['faris', 'maha', 'noura', 'layla'] as const) {
      await app.as(U[who].id, DEMO.org, async (q) => {
        expect([who, await count(q, 'select count(*) as n from portfolio_figures where project_id = $1', [OTHER.project])]).toEqual([who, 0]);
        await expectDenied(q("select app.record_portfolio_figures($1, '2027-03-10', '{}'::jsonb, repeat('b', 64), null)", [OTHER.project]), /notAllowed/);
      });
    }
  });

  it('benefits across the organisation (Phase 5’s join): each organisation’s leaders count their own projects’ benefits, never the other’s', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect(await q('select project_id, state, benefits from app.portfolio_benefits()')).toEqual([{ project_id: OTHER.project, state: 'stopped', benefits: 1 }]);
    });
    for (const who of ['faris', 'maha', 'noura', 'layla', 'salma'] as const) {
      await app.as(U[who].id, DEMO.org, async (q) => {
        expect([who, await count(q, 'select count(*) as n from app.portfolio_benefits() where project_id = $1', [OTHER.project])]).toEqual([who, 0]);
      });
    }
    // Pointing the context at the other organisation from outside it counts nothing of it.
    await app.as(U.faris.id, OTHER.org, async (q) => expect(await q('select * from app.portfolio_benefits()')).toEqual([]));
  });

  it('the other organisation’s managers read its own closure pack of Phase 5a, and the demo organisation’s people none of it (so the checks above are not vacuous)', async () => {
    const tables = ['closure_pack', 'closure_pack_item', 'closure_pack_link', 'closure_pack_export'];
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      for (const table of tables) expect([table, await count(q, `select count(*) as n from ${table}`)]).toEqual([table, 1]);
      expect(await count(q, 'select count(*) as n from app.pack_items($1)', [OTHER.closurePack])).toBe(1);
    });
    for (const who of ['layla', 'faris', 'maha', 'noura', 'salma'] as const) {
      await app.as(U[who].id, DEMO.org, async (q) => {
        for (const table of tables) expect([who, table, await count(q, `select count(*) as n from ${table}`)]).toEqual([who, table, 0]);
        expect([who, await count(q, 'select count(*) as n from app.pack_items($1)', [OTHER.closurePack])]).toEqual([who, 0]);
        expect([who, await q('select * from app.pack_item_access($1, $2)', [OTHER.closurePack, OTHER.closurePackItem]), await q('select app.pack_items_hold($1) as changed', [OTHER.closurePack])]).toEqual([who, [], [{ changed: null }]]);
      });
    }
  });

  it('the other organisation reads its own conversation of step 3g-a, and the demo organisation’s people nothing of it, by its rows, its functions or its search (so the checks above are not vacuous)', async () => {
    const rows = async (q: Query) => {
      const found: [string, number][] = [];
      for (const table of [...CONVERSATION_TABLES, 'message_proposal']) found.push([table, await count(q, `select count(*) as n from ${table}`)]);
      return found;
    };
    const reads = async (q: Query) => ({
      rows: await rows(q),
      channel: (await q('select app.reads_channel($1) as r, app.writes_channel($1) as w, app.reads_team_channel($2) as t', [OTHER_TALK.channel, OTHER.project]))[0],
      own: (await q('select project_id from app.channel_reader($1)', [OTHER_TALK.channel])).map((r) => r.project_id),
      named: (await q('select id from app.people_named($1, $2) union all select id from app.tasks_named($1, $3)', [OTHER.project, [OTHER.person], [OTHER.taskA]])).map((r) => r.id),
      readers: (await q('select name from app.channel_readers($1, $2)', [OTHER.project, OTHER_TALK.channel])).map((r) => r.name),
      found: (await q("select message_id, file_id from app.search_messages($1, 'secret')", [OTHER.project])).map((r) => [r.message_id, r.file_id]),
      // By project memory and across all of one's projects, and among the archive's files (migration 0114).
      memory: (await q("select id, label from app.search_memory($1, 'secret') where kind = 'message' order by sub, id", [OTHER.project])).map((r) => [r.id, r.label]),
      everywhere: (await q("select id from app.search_everywhere('secret') where kind = 'message' order by id")).map((r) => r.id),
      archive: (await q("select id from app.archive_items($1) where item_type = 'conversation_file'", [OTHER.project])).map((r) => r.id),
    });
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect(await reads(q)).toEqual({
        rows: [['conversation_channel', 1], ['message', 2], ['message_mention', 1], ['message_ref', 1], ['message_file', 1], ['announcement_read', 1], ['channel_place', 1], ['message_proposal', 1]],
        channel: { r: true, w: true, t: true },
        own: [OTHER.project],
        named: [OTHER.person, OTHER.taskA],
        readers: ['Other PM'],
        found: [[OTHER_TALK.reply, null], [OTHER_TALK.reply, OTHER_TALK.file], [OTHER_TALK.announcement, null]],
        memory: [[OTHER_TALK.announcement, 'Other PM'], [OTHER_TALK.reply, 'Other PM']],
        everywhere: [OTHER_TALK.announcement, OTHER_TALK.reply],
        archive: [OTHER_TALK.file],
      });
    });
    const nothing = { rows: [...CONVERSATION_TABLES, 'message_proposal'].map((t) => [t, 0]), channel: { r: false, w: false, t: false }, own: [], named: [], readers: [], found: [], memory: [], everywhere: [], archive: [] };
    for (const who of ['layla', 'hana', 'yousef', 'omar', 'faris', 'maha', 'noura', 'salma', 'rami'] as const) {
      await app.as(U[who].id, DEMO.org, async (q) => expect([who, await reads(q)]).toEqual([who, nothing]));
      // Nor by pointing the context at the organisation itself.
      await app.as(U[who].id, OTHER.org, async (q) => expect([who, await reads(q)]).toEqual([who, nothing]));
    }
  });

  it('no one writes in the other organisation’s conversation, marks it or changes it: each call answers as for a channel that does not exist', async () => {
    const calls: [string, unknown[]][] = [
      ["select app.post_message($1, null, app.uuidv7(), 'x', null, null, null, null)", [OTHER.project]],
      ["select app.post_message($1, $2, app.uuidv7(), 'x', null, null, null, null)", [OTHER.project, OTHER_TALK.channel]],
      ["select app.add_said($1, app.uuidv7(), 'x', $2, 'phone', '2027-03-08', null, null)", [OTHER.project, OTHER.person]],
      ["select app.announce($1, app.uuidv7(), 'x', null, null, null, null)", [OTHER.project]],
      ["select app.edit_message($1, 'x', null, null)", [OTHER_TALK.reply]],
      ['select app.remove_message($1)', [OTHER_TALK.reply]],
      ['select app.pin_message($1, true)', [OTHER_TALK.reply]],
      ['select app.end_announcement($1)', [OTHER_TALK.announcement]],
      ['select app.got_it($1)', [OTHER_TALK.announcement]],
      ['select app.keep_place($1, 2)', [OTHER_TALK.channel]],
      ["select app.set_channel($1, $2, '{\"deputyReads\": false}')", [OTHER.project, OTHER_TALK.channel]],
      ["select app.add_message_file($1, $2, app.uuidv7(), 'file', $3, repeat('c', 64), 'x.pdf', 1, 'application/pdf')", [OTHER.project, OTHER_TALK.channel, `${OTHER.org}/${'c'.repeat(64)}`]],
      ['select app.drop_message_file($1)', [OTHER_TALK.file]],
      // Turning what it says into records (migration 0113).
      ["select app.propose_record($1, $2, 'task', '{}', app.uuidv7(), false, '')", [OTHER.project, OTHER_TALK.reply]],
      ["select app.save_proposals($1, '[]')", [OTHER_TALK.channel]],
      ['select app.say_right($1)', [OTHER_TALK.proposal]],
      ['select app.not_a_commitment($1)', [OTHER_TALK.proposal]],
      ['select app.dismiss_proposal($1)', [OTHER_TALK.proposal]],
      ["select app.settle_proposal($1, $2, null, 'task', $3, false, app.uuidv7(), false, '')", [OTHER.project, OTHER_TALK.reply, OTHER.taskA]],
      ["select app.settle_proposal($1, null, $2, 'commitment', $3, false, app.uuidv7(), false, '')", [OTHER.project, OTHER_TALK.proposal, OTHER.taskA]],
      ['select app.undo_record($1, $2, 1)', [OTHER.project, OTHER_TALK.proposal]],
      ['select app.drop_quotes($1)', [OTHER_TALK.proposal]],
    ];
    for (const org of [DEMO.org, OTHER.org]) {
      for (const [sql, params] of calls) {
        await app.as(U.layla.id, org, async (q) => expectDenied(q(sql, params), /^(channel|message|file|proposal) not found$/));
      }
    }
  });

  it('people of another organisation are invisible', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await count(q, 'select count(*) as n from app_user where id = $1', [OTHER.pm.id])).toBe(0);
    });
  });

  it('the sign-in tables are out of reach of the app role', async () => {
    for (const table of ['auth."user"', 'auth.session', 'auth.account', 'auth.verification']) {
      await expectDenied(app.as(U.layla.id, DEMO.org, (q) => q(`select * from ${table}`)));
    }
  });
});

describe('writes are limited to what the product allows', () => {
  it('cannot create organisations, projects, parties, people, documents or memberships directly', async () => {
    const attempts = [
      `insert into organisation (id, name, kind) values (app.uuidv7(), 'X', 'company')`,
      `insert into project (id, org_id, name, code) values (app.uuidv7(), '${DEMO.org}', 'X', 'XX')`,
      `insert into party (id, org_id, project_id, name, kind) values (app.uuidv7(), '${DEMO.org}', '${DEMO.project}', 'X', 'client')`,
      `insert into person (id, org_id, project_id, party_id, name) values (app.uuidv7(), '${DEMO.org}', '${DEMO.project}', '${DEMO.partyUs}', 'X')`,
      `insert into membership (id, org_id, user_id, role) values (app.uuidv7(), '${DEMO.org}', '${OTHER.pm.id}', 'admin')`,
      `insert into source_document (id, org_id, project_id, kind, title, language) values (app.uuidv7(), '${DEMO.org}', '${DEMO.project}', 'other', 'X', 'en')`,
      `insert into passage (id, org_id, document_id, ordinal, page_start, page_end, text, start_offset, end_offset) values (app.uuidv7(), '${DEMO.org}', '${DEMO.docContract}', 99, 1, 1, 'X', 0, 1)`,
    ];
    for (const sql of attempts) await expectDenied(app.as(U.faris.id, DEMO.org, (q) => q(sql)));
  });

  it('cannot change or delete rows it can read', async () => {
    const attempts = [
      `update membership set role = 'owner' where user_id = '${U.layla.id}'`,
      `delete from membership where user_id = '${U.yousef.id}'`,
      `update project set name = 'Renamed' where id = '${DEMO.project}'`,
      `delete from passage where document_id = '${DEMO.docContract}'`,
      `update app_user set email = 'x@y.example' where id = '${U.layla.id}'`,
    ];
    for (const sql of attempts) await expectDenied(app.as(U.faris.id, DEMO.org, (q) => q(sql)));
  });

  it('the audit trail is append-only and written only by the database', async () => {
    for (const sql of [
      `insert into audit_event (id, org_id, action) values (app.uuidv7(), '${DEMO.org}', 'fake')`,
      `update audit_event set action = 'changed'`,
      `delete from audit_event`,
    ]) {
      await expectDenied(app.as(U.faris.id, DEMO.org, (q) => q(sql)));
    }
  });

  it('a person can change their own language, appearance, vibration and single-key shortcuts, and no one else\'s', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const own = await q(`update app_user set locale = 'ar', appearance = 'dark', vibration = false, one_key_shortcuts = false where id = $1 returning id`, [U.layla.id]);
      expect(own).toHaveLength(1);
      const other = await q(`update app_user set locale = 'ar' where id = $1 returning id`, [U.hana.id]);
      expect(other).toHaveLength(0);
    });
  });
});

describe('who sees what inside the organisation', () => {
  const docs = (q: Query) => q('select id from source_document order by title').then((r) => r.map((x) => x.id));
  const passages = (q: Query, doc: string) => count(q, 'select count(*) as n from passage where document_id = $1', [doc]);

  it('the PM and co-manager see every document and passage', async () => {
    for (const user of [U.layla, U.hana]) {
      await app.as(user.id, DEMO.org, async (q) => {
        expect(await docs(q)).toHaveLength(2);
        expect(await passages(q, DEMO.docContract)).toBeGreaterThan(30);
        expect(await count(q, 'select count(*) as n from document_text')).toBe(2);
      });
    }
  });

  it('team and sponsor see documents shared with their role', async () => {
    for (const user of [U.yousef, U.omar]) {
      await app.as(user.id, DEMO.org, async (q) => {
        expect(await docs(q)).toHaveLength(2);
        expect(await passages(q, DEMO.docAnnex)).toBe(5);
      });
    }
  });

  it('the portfolio lead and admins see that documents exist but not their text', async () => {
    for (const user of [U.noura, U.maha, U.faris]) {
      await app.as(user.id, DEMO.org, async (q) => {
        expect(await docs(q)).toHaveLength(2);
        expect(await count(q, 'select count(*) as n from passage')).toBe(0);
        expect(await count(q, 'select count(*) as n from document_text')).toBe(0);
      });
    }
  });

  it('the client representative sees the documents shared with the client, and only our side and the client', async () => {
    await app.as(U.salma.id, DEMO.org, async (q) => {
      expect(await docs(q)).toEqual([DEMO.docAnnex, DEMO.docContract]);
      const parties = (await q('select id from party')).map((r) => r.id);
      expect(parties.sort()).toEqual([DEMO.partyUs, DEMO.partyClient].sort());
      expect(await count(q, 'select count(*) as n from person where party_id = $1', [DEMO.partyVendor])).toBe(0);
      expect(await count(q, 'select count(*) as n from project_member where user_id = $1', [U.rami.id])).toBe(0);
      expect(await count(q, 'select count(*) as n from app_user where id = $1', [U.rami.id])).toBe(0);
    });
  });

  it('the vendor representative sees only the annex, and never the client\'s people', async () => {
    await app.as(U.rami.id, DEMO.org, async (q) => {
      expect(await docs(q)).toEqual([DEMO.docAnnex]);
      expect(await passages(q, DEMO.docContract)).toBe(0);
      expect(await count(q, 'select count(*) as n from party where id = $1', [DEMO.partyClient])).toBe(0);
      expect(await count(q, 'select count(*) as n from person where party_id = $1', [DEMO.partyClient])).toBe(0);
      expect(await count(q, 'select count(*) as n from app_user where id = $1', [U.salma.id])).toBe(0);
    });
  });

  it('guests do not see the organisation\'s member list, only their own membership', async () => {
    await app.as(U.salma.id, DEMO.org, async (q) => {
      const rows = await q('select user_id from membership');
      expect(rows.map((r) => r.user_id)).toEqual([U.salma.id]);
    });
  });

  it('a client representative who is also an organisation member still sees only our side and the client on that project', async () => {
    const owner = await Conn.open('owner');
    try {
      await owner.commitAs(null, null, (q) => q("update membership set role = 'member' where org_id = $1 and user_id = $2", [DEMO.org, U.salma.id]));
      await app.as(U.salma.id, DEMO.org, async (q) => {
        const parties = (await q('select id from party')).map((r) => r.id);
        expect(parties.sort()).toEqual([DEMO.partyUs, DEMO.partyClient].sort());
        expect(await count(q, 'select count(*) as n from person where party_id = $1', [DEMO.partyVendor])).toBe(0);
        expect(await count(q, 'select count(*) as n from project_member where user_id = $1', [U.rami.id])).toBe(0);
        // Documents follow what is shared with the client, as for any client representative.
        expect(await docs(q)).toEqual([DEMO.docAnnex, DEMO.docContract]);
      });
    } finally {
      await owner.commitAs(null, null, (q) => q("update membership set role = 'guest' where org_id = $1 and user_id = $2", [DEMO.org, U.salma.id]));
      await owner.close();
    }
  });

  it('a member without a project role does not see the project or anything in it', async () => {
    const owner = await Conn.open('owner');
    const plain = '01a230a0-0000-7000-8000-00000000cccc';
    try {
      await owner.commitAs(null, null, async (q) => {
        await q('insert into app_user (id, email, name) values ($1, $2, $3) on conflict do nothing', [plain, 'plain@sarab.example', 'Plain Member']);
        await q("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'member') on conflict do nothing", [DEMO.org, plain]);
      });
      await app.as(plain, DEMO.org, async (q) => {
        for (const table of ['project', 'party', 'person', 'project_member', 'source_document', 'passage', 'invitation', 'audit_event']) {
          expect(await count(q, `select count(*) as n from ${table}`)).toBe(0);
        }
        expect(await count(q, 'select count(*) as n from organisation')).toBe(1);
      });
    } finally {
      await owner.close();
    }
  });
});

describe('invitations', () => {
  const insertInvite = (q: Query, inviter: string, fields: Record<string, string | null>) =>
    q(
      `insert into invitation (id, org_id, email, org_role, project_id, project_role, party_id, invited_by, expires_at)
       values (app.uuidv7(), $1, $2, $3, $4, $5, $6, $7, now() + interval '14 days') returning id`,
      [DEMO.org, fields.email, fields.orgRole, fields.projectId ?? null, fields.projectRole ?? null, fields.partyId ?? null, inviter],
    );

  it('the PM can invite a client representative on behalf of the client', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const rows = await insertInvite(q, U.layla.id, {
        email: 'newclient@qamar-health.example', orgRole: 'guest', projectId: DEMO.project, projectRole: 'client_rep', partyId: DEMO.partyClient,
      });
      expect(rows).toHaveLength(1);
    });
  });

  it('the PM cannot hand out organisation roles above member', async () => {
    await expectDenied(app.as(U.layla.id, DEMO.org, (q) =>
      insertInvite(q, U.layla.id, { email: 'a@sarab.example', orgRole: 'admin', projectId: DEMO.project, projectRole: 'team' })));
  });

  it('a co-manager cannot appoint a project manager; a team member cannot invite at all', async () => {
    await expectDenied(app.as(U.hana.id, DEMO.org, (q) =>
      insertInvite(q, U.hana.id, { email: 'b@sarab.example', orgRole: 'member', projectId: DEMO.project, projectRole: 'manager' })));
    await expectDenied(app.as(U.yousef.id, DEMO.org, (q) =>
      insertInvite(q, U.yousef.id, { email: 'c@sarab.example', orgRole: 'member', projectId: DEMO.project, projectRole: 'team' })));
  });

  it('nobody can invite in another person\'s name or into another organisation', async () => {
    await expectDenied(app.as(U.layla.id, DEMO.org, (q) =>
      insertInvite(q, U.faris.id, { email: 'd@sarab.example', orgRole: 'member', projectId: DEMO.project, projectRole: 'team' })));
    await expectDenied(app.as(U.layla.id, DEMO.org, (q) =>
      q(`insert into invitation (id, org_id, email, org_role, invited_by, expires_at) values (app.uuidv7(), $1, 'e@x.example', 'member', $2, now() + interval '1 day')`, [OTHER.org, U.layla.id])));
  });

  it('the database refuses a guest client role without a party', async () => {
    await expect(app.as(U.layla.id, DEMO.org, (q) =>
      insertInvite(q, U.layla.id, { email: 'f@x.example', orgRole: 'guest', projectId: DEMO.project, projectRole: 'client_rep' }))).rejects.toThrow(/check constraint/);
  });

  it('the database refuses any guest without a party, an outside observer too', async () => {
    await expect(app.as(U.layla.id, DEMO.org, (q) =>
      insertInvite(q, U.layla.id, { email: 'g@x.example', orgRole: 'guest', projectId: DEMO.project, projectRole: 'observer' }))).rejects.toThrow(/invitation_guest_party/);
  });

  it('an invited person accepts, joins with the right roles, and the audit trail records it', async () => {
    const owner = await Conn.open('owner');
    const newcomer = '01a230a0-0000-7000-8000-00000000aaaa';
    try {
      await owner.commitAs(null, null, async (q) => {
        await q('insert into app_user (id, email, name, email_verified) values ($1, $2, $3, true) on conflict do nothing', [newcomer, 'newvendor@bayan-hosting.example', 'Newcomer']);
      });
      const invitationId = await app.commitAs(U.layla.id, DEMO.org, async (q) => {
        const rows = await insertInvite(q, U.layla.id, {
          email: 'newvendor@bayan-hosting.example', orgRole: 'guest', projectId: DEMO.project, projectRole: 'vendor_rep', partyId: DEMO.partyVendor,
        });
        return rows[0]!.id as string;
      });

      // Someone else cannot see or accept it.
      await app.as(U.yousef.id, null, async (q) => {
        expect(await q('select * from app.my_pending_invitations()')).toHaveLength(0);
      });
      await expect(app.as(U.yousef.id, null, (q) => q('select app.accept_invitation($1)', [invitationId]))).rejects.toThrow(/invitation not found/);

      await app.commitAs(newcomer, null, async (q) => {
        const pending = await q('select * from app.my_pending_invitations()');
        expect(pending).toHaveLength(1);
        expect(pending[0]!.project_name).toBe('Qamar patient portal');
        const [{ accept_invitation: org }] = (await q('select app.accept_invitation($1)', [invitationId])) as [{ accept_invitation: string }];
        expect(org).toBe(DEMO.org);
      });

      await app.as(newcomer, DEMO.org, async (q) => {
        expect((await q('select role from membership where user_id = $1', [newcomer]))[0]!.role).toBe('guest');
        const pm = await q('select role, party_id from project_member where user_id = $1', [newcomer]);
        expect(pm[0]).toMatchObject({ role: 'vendor_rep', party_id: DEMO.partyVendor });
        // As a vendor guest, the newcomer sees only the annex.
        expect((await q('select id from source_document')).map((r) => r.id)).toEqual([DEMO.docAnnex]);
      });

      await expect(app.as(newcomer, null, (q) => q('select app.accept_invitation($1)', [invitationId]))).rejects.toThrow(/no longer valid/);

      await app.as(U.faris.id, DEMO.org, async (q) => {
        const actions = (await q('select action from audit_event where subject_id = $1 or details->>\'user_id\' = $2 order by at, cmin::text::bigint', [invitationId, newcomer])).map((r) => r.action);
        expect(actions).toEqual(expect.arrayContaining(['invitation.insert', 'membership.insert', 'project_member.insert', 'invitation.accept']));
      });
      await app.as(U.layla.id, DEMO.org, async (q) => {
        expect(await count(q, 'select count(*) as n from audit_event')).toBe(0);
      });
    } finally {
      await owner.close();
    }
  });

  it('a revoked invitation cannot be accepted', async () => {
    const owner = await Conn.open('owner');
    const person = '01a230a0-0000-7000-8000-00000000bbbb';
    try {
      await owner.commitAs(null, null, (q) => q('insert into app_user (id, email, name, email_verified) values ($1, $2, $3, true) on conflict do nothing', [person, 'revoked@sarab.example', 'Revoked']));
      const id = await app.commitAs(U.layla.id, DEMO.org, async (q) => {
        const rows = await insertInvite(q, U.layla.id, { email: 'revoked@sarab.example', orgRole: 'member', projectId: DEMO.project, projectRole: 'team' });
        const invitation = rows[0]!.id as string;
        await q('update invitation set revoked_at = now() where id = $1', [invitation]);
        return invitation;
      });
      await expect(app.as(person, null, (q) => q('select app.accept_invitation($1)', [id]))).rejects.toThrow(/no longer valid/);
    } finally {
      await owner.close();
    }
  });

  it('an invitation is neither shown nor accepted until the sign-in has confirmed the address it was sent to', async () => {
    const auth = await Conn.open('auth');
    const person = '01a230a0-0000-7000-8000-00000000ffff';
    const email = 'unconfirmed@qamar-health.example';
    try {
      // A sign-in whose provider did not confirm the address, as an unverified Microsoft email claim would be.
      await auth.commitAs(null, null, (q) => q('select app.register_app_user($1, $2, $3, false)', [person, email, 'Unconfirmed']));
      const id = await app.commitAs(U.layla.id, DEMO.org, async (q) => {
        const rows = await insertInvite(q, U.layla.id, { email, orgRole: 'guest', projectId: DEMO.project, projectRole: 'client_rep', partyId: DEMO.partyClient });
        return rows[0]!.id as string;
      });
      await app.as(person, null, async (q) => {
        expect(await q('select * from app.my_pending_invitations()')).toHaveLength(0);
      });
      await expect(app.as(person, null, (q) => q('select app.accept_invitation($1)', [id]))).rejects.toThrow(/invitation not found/);

      // Once a provider confirms the address, the same invitation can be accepted.
      await auth.commitAs(null, null, (q) => q('select app.register_app_user($1, $2, $3, true)', [person, email, 'Unconfirmed']));
      await app.as(person, null, async (q) => {
        expect((await q('select id from app.my_pending_invitations()')).map((r) => r.id)).toEqual([id]);
        const [{ org }] = (await q('select app.accept_invitation($1) as org', [id])) as [{ org: string }];
        expect(org).toBe(DEMO.org);
      });
    } finally {
      // The acceptance above was rolled back; the invitation and the person were committed.
      const owner = await Conn.open('owner');
      await owner.commitAs(null, null, async (q) => {
        await q('delete from invitation where email = $1', [email]);
        await q('delete from app_user where id = $1', [person]);
      });
      await owner.close();
      await auth.close();
    }
  });

  it('accepting an invitation never turns a client representative into a member of the organisation', async () => {
    const owner = await Conn.open('owner');
    const project = '01a230a0-0000-7000-8000-0000000000b1';
    const party = '01a230a0-0000-7000-8000-0000000000b2';
    try {
      // The manager of another project in the organisation invites the client representative's
      // address as an internal team member.
      const id = await owner.commitAs(null, null, async (q) => {
        await q("insert into project (id, org_id, name, code) values ($1, $2, 'Second project', 'SEC')", [project, DEMO.org]);
        await q("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Sarab Systems', 'internal')", [party, DEMO.org, project]);
        await q("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'manager', $4)", [DEMO.org, project, U.hana.id, party]);
        const rows = await q(
          `insert into invitation (id, org_id, email, org_role, project_id, project_role, party_id, invited_by, expires_at)
           values (app.uuidv7(), $1, $2, 'member', $3, 'team', $4, $5, now() + interval '14 days') returning id`,
          [DEMO.org, U.salma.email, project, party, U.hana.id],
        );
        return rows[0]!.id as string;
      });
      await expect(app.as(U.salma.id, null, (q) => q('select app.accept_invitation($1)', [id]))).rejects.toThrow(/stays a guest/);
      await app.as(U.salma.id, DEMO.org, async (q) => {
        expect((await q('select role from membership where user_id = $1', [U.salma.id]))[0]!.role).toBe('guest');
        expect(await count(q, 'select count(*) as n from party where id = $1', [DEMO.partyVendor])).toBe(0);
      });
    } finally {
      await owner.commitAs(null, null, (q) => q('delete from project where id = $1', [project]));
      await owner.close();
    }
  });
  it('a client or vendor representative is invited as a guest, whatever the inviter asks for', async () => {
    await expect(
      app.as(U.layla.id, DEMO.org, (q) =>
        insertInvite(q, U.layla.id, { email: 'member.rep@qamar-health.example', orgRole: 'member', projectId: DEMO.project, projectRole: 'client_rep', partyId: DEMO.partyClient }),
      ),
    ).rejects.toThrow(/violates check constraint/);
  });

  it('only an owner or administrator raises an organisation role through an invitation', async () => {
    const auth = await Conn.open('auth');
    const owner = await Conn.open('owner');
    const person = '01a230a0-0000-7000-8000-00000000fffe';
    const email = 'outside.auditor@example.test';
    const project = '01a230a0-0000-7000-8000-0000000000b3';
    const party = '01a230a0-0000-7000-8000-0000000000b4';
    const client = '01a230a0-0000-7000-8000-0000000000b5';
    try {
      // An outside auditor, a guest of the organisation, observes the demo project. Hana manages a
      // second project, and Maha is an administrator.
      await auth.commitAs(null, null, (q) => q('select app.register_app_user($1, $2, $3, true)', [person, email, 'Outside Auditor']));
      const [byManager, byAdmin] = await owner.commitAs(null, null, async (q) => {
        await q("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'guest')", [DEMO.org, person]);
        await q("insert into project (id, org_id, name, code) values ($1, $2, 'Second project', 'SEC')", [project, DEMO.org]);
        await q("insert into party (id, org_id, project_id, name, kind) values ($1, $3, $4, 'Sarab Systems', 'internal'), ($2, $3, $4, 'Qamar', 'client')", [party, client, DEMO.org, project]);
        await q("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'manager', $4)", [DEMO.org, project, U.hana.id, party]);
        const invite = async (inviter: string, from: string) =>
          (
            await q(
              `insert into invitation (id, org_id, email, org_role, project_id, project_role, party_id, invited_by, expires_at)
               values (app.uuidv7(), $1, $2, 'member', $3, 'team', $4, $5, now() + interval '14 days') returning id`,
              [DEMO.org, email, project, from, inviter],
            )
          )[0]!.id as string;
        return [await invite(U.hana.id, client), await invite(U.maha.id, party)];
      });
      const roleAfter = (id: string) =>
        app.as(person, null, async (q) => {
          await q('select app.accept_invitation($1)', [id]);
          return (await q('select role from membership where org_id = $1 and user_id = $2', [DEMO.org, person]))[0]!.role as string;
        });
      // The project manager's invitation adds the auditor to the project and leaves them a guest.
      expect(await roleAfter(byManager)).toBe('guest');
      // So it can't name our own side, which is for our own people (migration 0193).
      await owner.commitAs(null, null, (q) => q('update invitation set party_id = $1 where id = $2', [party, byManager]));
      await expect(roleAfter(byManager)).rejects.toThrow(/a guest needs the party they come from/);
      // The administrator's raises them to member.
      expect(await roleAfter(byAdmin)).toBe('member');
      // Without a party named, the auditor is still a guest after the manager's, so they aren't put on our side for
      // want of one. After the administrator's they are a member, whose default is our side.
      await owner.commitAs(null, null, (q) => q('update invitation set party_id = null where id = any($1)', [[byManager, byAdmin]]));
      await expect(roleAfter(byManager)).rejects.toThrow(/a guest needs the party they come from/);
      expect(await roleAfter(byAdmin)).toBe('member');
    } finally {
      await owner.commitAs(null, null, async (q) => {
        await q('delete from project where id = $1', [project]);
        await q('delete from invitation where email = $1', [email]);
        await q('delete from membership where user_id = $1', [person]);
        await q('delete from app_user where id = $1', [person]);
      });
      await owner.close();
      await auth.close();
    }
  });
});

describe('function privileges', () => {
  it('the sign-in role cannot call the app\'s functions, and the app role cannot register users', async () => {
    const auth = await Conn.open('auth');
    try {
      await expectDenied(auth.as(U.layla.id, DEMO.org, (q) => q('select app.accept_invitation($1)', [OTHER.invitation])));
      await expectDenied(auth.as(null, null, (q) => q('select * from project')));
    } finally {
      await auth.close();
    }
    await expectDenied(app.as(U.layla.id, DEMO.org, (q) => q("select app.register_app_user(app.uuidv7(), 'x@y.example', 'X', true)")));
  });
});

describe('the owner without a project role and an observer (step 3b)', () => {
  beforeAll(async () => {
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    try {
      await addObserver(owner);
    } finally {
      await owner.end();
    }
  });

  it('read the project’s row, its parties, people and members, and no task, check-in, plan version, register entry, budget line or decision', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      // Something of each to miss: a confirmed risk and an approved plan version.
      await q(
        `insert into register_entry (id, org_id, project_id, kind, title, owner_person_id, status, raised_on, fields, state, origin, created_by)
         values (app.uuidv7(), $1, $2, 'risk', 'Testers are not trained in time.', $3, 'open', '2027-03-10', '{}', 'confirmed', 'manager', $4)`,
        [DEMO.org, DEMO.project, DEMO.people.yousef, U.layla.id],
      );
      const [doc] = await q("insert into plan_document (id, org_id, project_id, kind, created_by) values (app.uuidv7(), $1, $2, 'charter', $3) returning id", [DEMO.org, DEMO.project, U.layla.id]);
      const [v] = await q("insert into plan_version (id, org_id, project_id, document_id, number, content, summary, created_by) values (app.uuidv7(), $1, $2, $3, 1, '{}', '{}', $4) returning id", [
        DEMO.org, DEMO.project, doc!.id, U.layla.id,
      ]);
      await q('select app.approve_plan($1, 1, true)', [v!.id]);
      const seen = async () => {
        const n: Record<string, number> = {};
        for (const table of ['project', 'party', 'person', 'project_member', 'plan_task', 'commitment_checkin', 'plan_version', 'register_entry', 'budget_line', 'cost_entry', 'decision']) {
          n[table] = await count(q, `select count(*) as n from ${table}`);
        }
        return n;
      };
      const manager = await seen();
      // The seed's decided decision and, from step 3c, its two questions to the sponsor.
      expect(manager).toMatchObject({ project: 1, plan_version: 1, register_entry: 1, budget_line: 7, cost_entry: 3, decision: 3 });
      expect(manager.plan_task).toBeGreaterThan(30);
      expect(manager.commitment_checkin).toBeGreaterThan(0);
      for (const user of [U.faris.id, OBSERVER.id]) {
        await q("select set_config('app.user_id', $1, true)", [user]);
        expect([user, await seen()]).toEqual([
          user,
          {
            // The eleven people of the seed, and the observer, who came by an invitation.
            project: 1, party: 3, person: 12, project_member: manager.project_member,
            plan_task: 0, commitment_checkin: 0, plan_version: 0, register_entry: 0, budget_line: 0, cost_entry: 0, decision: 0,
          },
        ]);
      }
    });
  });
});

describe('One Today’s reads, one organisation at a time (docs/one-today.md section 7; gate item 24)', () => {
  // The reads `today.project`, `today.archivedDue` and `today.prepare` make of their own (apps/server/src/today/digest.ts and
  // apps/server/src/routers/today.ts): the project's row with the role held on it, and the person's own "Since you last looked" row.
  const held = (q: Query, projectId: string) =>
    q('select p.id, app.project_role(p.id)::text as role from project p where p.id = $1 and p.org_id = app.org_id()', [projectId]);
  const archived = (q: Query) => q('select p.id from project p where p.org_id = app.org_id() and p.archived_at is not null');
  const lastSeen = (q: Query, projectId: string) => q("select l.seen_at from last_seen l where l.user_id = app.user_id() and l.project_id = $1 and l.space = 'today'", [projectId]);

  it('give each organisation its own project and role, and nothing of the other, from either side', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await held(q, DEMO.project)).toEqual([{ id: DEMO.project, role: 'manager' }]);
      expect(await held(q, OTHER.project)).toEqual([]);
      expect((await archived(q)).filter((r) => r.id === OTHER.project)).toEqual([]);
    });
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      expect(await held(q, OTHER.project)).toEqual([{ id: OTHER.project, role: 'manager' }]);
      expect(await held(q, DEMO.project)).toEqual([]);
    });
    // Pointing the context at an organisation one does not belong to reads nothing of it.
    await app.as(OTHER.pm.id, DEMO.org, async (q) => expect(await held(q, DEMO.project)).toEqual([]));
  });

  it('read the person’s own “Since you last looked” row only, never another organisation’s', async () => {
    await app.as(OTHER.pm.id, OTHER.org, async (q) => {
      await q("select * from app.visit_seen($1, 'today')", [OTHER.project]);
      expect(await lastSeen(q, OTHER.project)).toHaveLength(1);
      await q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, DEMO.org]);
      expect(await lastSeen(q, OTHER.project)).toEqual([]);
      expect(await count(q, 'select count(*) as n from last_seen where project_id = $1', [OTHER.project])).toBe(0);
      await q("select set_config('app.org_id', $1, true)", [OTHER.org]);
      expect(await count(q, 'select count(*) as n from last_seen where project_id = $1', [OTHER.project])).toBe(0);
    });
  });

  it('a person who belongs to both organisations reads, in each, only that organisation’s project and role', async () => {
    const owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    const person = '01a2309f-0000-7000-8000-0000000000f2';
    try {
      await owner.query("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'member')", [OTHER.org, U.layla.id]);
      await owner.query("insert into person (id, org_id, project_id, party_id, name, user_id) values ($1, $2, $3, $4, 'Layla Haddad', $5)", [person, OTHER.org, OTHER.project, OTHER.party, U.layla.id]);
      await owner.query("insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) values (app.uuidv7(), $1, $2, $3, 'team', $4, $5)", [OTHER.org, OTHER.project, U.layla.id, OTHER.party, person]);
      await app.as(U.layla.id, OTHER.org, async (q) => {
        expect(await held(q, OTHER.project)).toEqual([{ id: OTHER.project, role: 'team' }]);
        expect(await held(q, DEMO.project)).toEqual([]);
      });
      await app.as(U.layla.id, DEMO.org, async (q) => {
        expect(await held(q, DEMO.project)).toEqual([{ id: DEMO.project, role: 'manager' }]);
        expect(await held(q, OTHER.project)).toEqual([]);
      });
    } finally {
      await owner.query('delete from project_member where user_id = $1 and project_id = $2', [U.layla.id, OTHER.project]);
      await owner.query('delete from person where id = $1', [person]);
      await owner.query('delete from membership where user_id = $1 and org_id = $2', [U.layla.id, OTHER.org]);
      await owner.end();
    }
  });
});
