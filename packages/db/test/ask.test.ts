/**
 * One search everywhere and Ask's rows (migration 0091; docs/knowledge-and-archive.md sections 11,
 * 17, 18.6 and 19), for every role:
 * - app.search_everywhere finds, for each project a person has a role on, exactly what project memory
 *   finds them there; the organisation's leaders without a role find the project's name and its
 *   documents' titles only; a member with no role, and another organisation, find nothing of it.
 * - ask_question is its asker's alone, an admin and the owner included; members ask, guests never;
 *   a question about a project is asked by someone with a role on it; only the sweep expires it.
 * - What Deputy did keeps an answer_question row, about a project or about no project, read by its
 *   asker (and a project's managers for a project's), and its asker's "Helpful" or "Something is wrong".
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roleUrl } from '../scripts/env';
import { Conn, DEMO, OTHER, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';

let app: Conn;
let owner: pg.Client;

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.end();
});

const OBS = { id: OBSERVER.id };
const EVERYONE = [U.layla, U.hana, U.yousef, U.omar, U.salma, U.rami, U.faris, U.maha, U.noura, U.lina, OBS] as const;

/** Words the demo's contract and records hold. */
const WORDS = ['hosting', 'payment', 'acceptance', 'Bayan', 'portal'];

const key = (r: Record<string, unknown>) => `${r.kind}:${r.id}`;

/**
 * Runs `fn` with the demo project archived, then takes the archive off again: archived as the table's
 * owner, and put back under the archive's own write grant, since an archived project refuses every
 * other write (migration 0083).
 */
async function whileArchived(fn: () => Promise<unknown>): Promise<void> {
  await owner.query("update project set archived_at = now(), archived_on = '2027-03-10', archived_by = $2 where id = $1", [DEMO.project, U.layla.id]);
  try {
    await fn();
  } finally {
    await owner.query('begin');
    await owner.query('insert into archive_write_grant (txid) values (txid_current())');
    await owner.query('update project set archived_at = null, archived_on = null, archived_by = null where id = $1', [DEMO.project]);
    await owner.query('delete from archive_write_grant where txid = txid_current()');
    await owner.query('commit');
  }
}

describe('app.search_everywhere', () => {
  it('finds for each person on the project exactly what project memory finds them there, marked with the project', async () => {
    for (const who of [U.layla, U.hana, U.yousef, U.omar, U.salma, U.rami, OBS]) {
      for (const words of WORDS) {
        await app.as(who.id, DEMO.org, async (q) => {
          const memory = (await q('select kind, id from app.search_memory($1, $2)', [DEMO.project, words])).map(key).sort();
          const everywhere = await q('select project_id, project_name, archived, kind, id from app.search_everywhere($1)', [words]);
          expect([who.id, words, everywhere.map(key).sort()]).toEqual([who.id, words, memory]);
          for (const r of everywhere) expect(r).toMatchObject({ project_id: DEMO.project, project_name: 'Qamar patient portal', archived: false });
          // Scoped to the one project, the same.
          expect((await q('select kind, id from app.search_everywhere($1, $2)', [words, DEMO.project])).map(key).sort()).toEqual(memory);
        });
      }
    }
  });

  it('is not vacuous: the project manager finds passages and records for the words', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const kinds = new Set((await q('select kind from app.search_everywhere($1)', ['payment'])).map((r) => r.kind));
      expect(kinds.has('passage')).toBe(true);
    });
  });

  it('gives the organisation’s leaders without a role the project’s name and its documents’ titles only', async () => {
    for (const who of [U.faris, U.maha, U.noura]) {
      await app.as(who.id, DEMO.org, async (q) => {
        const byName = await q('select kind, title from app.search_everywhere($1) order by kind desc', ['portal']);
        expect([who.id, byName]).toEqual([
          who.id,
          [
            { kind: 'project', title: 'Qamar patient portal' },
            { kind: 'document_title', title: 'Services agreement: Qamar patient portal' },
          ],
        ]);
        for (const words of WORDS) {
          const rows = await q('select kind from app.search_everywhere($1)', [words]);
          for (const r of rows) expect([who.id, words, ['project', 'document_title'].includes(r.kind as string)]).toEqual([who.id, words, true]);
        }
      });
    }
  });

  it('finds nothing of the project for a member with no role on it, or for another organisation', async () => {
    for (const words of WORDS) {
      await app.as(U.lina.id, DEMO.org, async (q) => expect(await q('select id from app.search_everywhere($1)', [words])).toEqual([]));
      await app.as(OTHER.pm.id, OTHER.org, async (q) => {
        const rows = await q('select project_id from app.search_everywhere($1)', [words]);
        for (const r of rows) expect(r.project_id).toBe(OTHER.project);
      });
      // Naming the demo's project from another organisation finds nothing.
      await app.as(OTHER.pm.id, OTHER.org, async (q) => expect(await q('select id from app.search_everywhere($1, $2)', [words, DEMO.project])).toEqual([]));
    }
  });

  it('marks an archived project’s results', async () => {
    await whileArchived(() =>
      app.as(U.layla.id, DEMO.org, async (q) => {
        const rows = await q('select distinct archived from app.search_everywhere($1)', ['payment']);
        expect(rows).toEqual([{ archived: true }]);
      }),
    );
  });
});

describe('the organisation’s knowledge in search across all projects', () => {
  const LESSON = '01a230b2-0000-7000-8000-000000000001';
  const GUIDE = '01a230b2-0000-7000-8000-000000000002';
  beforeAll(async () => {
    await owner.query(
      `insert into register_entry (id, org_id, project_id, kind, number, title, owner_person_id, named_person_ids, status, raised_on, fields, state, origin,
         confirmed_by, confirmed_at, scope, scope_set_by, scope_set_at, tags, created_by)
       values ($1, $2, $3, 'lesson', 90, 'Escalation of hosting approvals took a steering meeting.', $4, $5, 'open', '2027-02-01',
         '{"whatHappened": "The hosting approval waited for the steering meeting.", "learned": null, "nextTime": "Ask for the approval in writing."}',
         'confirmed', 'manager', $6, now(), 'organisation', $6, now(), '{hosting}', $6)`,
      [LESSON, DEMO.org, DEMO.project, DEMO.people.layla, [DEMO.people.yousef], U.layla.id],
    );
    await owner.query(
      "insert into knowledge_item (id, org_id, kind, title, body, keeper_id, review_on, created_by, updated_by) values ($1, $2, 'guide', 'Hosting approvals at a client', 'Send the hosting form to the client’s security office first.', $3, '2027-06-01', $3, $3)",
      [GUIDE, DEMO.org, U.hana.id],
    );
  });

  it('gives members and the organisation’s leaders the organisation’s copy of a lesson from a project they are not on, and the Library', async () => {
    for (const who of [U.lina, U.faris, U.maha, U.noura]) {
      await app.as(who.id, DEMO.org, async (q) => {
        const rows = await q("select kind, id, project_id, title, body from app.search_everywhere($1) where kind in ('org_lesson', 'library') order by kind", ['hosting']);
        expect([who.id, rows.map((r) => [r.kind, r.id])]).toEqual([who.id, [['library', GUIDE], ['org_lesson', LESSON]]]);
        // The organisation's copy holds the lesson's words, never its owner or the people named in it.
        expect(String(rows.find((r) => r.kind === 'org_lesson')!.body)).toBe('The hosting approval waited for the steering meeting.\nAsk for the approval in writing.');
      });
    }
  });

  it('gives those on the lesson’s project the lesson through the project’s memory, never twice', async () => {
    for (const who of [U.layla, U.hana]) {
      await app.as(who.id, DEMO.org, async (q) => {
        const rows = await q('select kind from app.search_everywhere($1) where id = $2', ['hosting', LESSON]);
        expect([who.id, rows]).toEqual([who.id, [{ kind: 'entry' }]]);
      });
    }
  });

  it('gives a guest neither, and keeps "This project" to the project’s memory', async () => {
    for (const who of [U.salma, U.rami]) {
      await app.as(who.id, DEMO.org, async (q) =>
        expect([who.id, await q("select id from app.search_everywhere($1) where kind in ('org_lesson', 'library')", ['hosting'])]).toEqual([who.id, []]),
      );
    }
    await app.as(U.layla.id, DEMO.org, async (q) => expect(await q("select id from app.search_everywhere($1, $2) where kind in ('org_lesson', 'library')", ['hosting', DEMO.project])).toEqual([]));
    await app.as(OTHER.pm.id, OTHER.org, async (q) => expect(await q("select id from app.search_everywhere($1) where id in ($2, $3)", ['hosting', LESSON, GUIDE])).toEqual([]));
  });
});

const ask = (q: Query, by: string, project: string | null, question = 'How long does Qamar have to approve hosting?') =>
  q(
    `insert into ask_question (id, org_id, project_id, asked_by, scope, question, language)
     values (app.uuidv7(), $1, $2, $3, $4, $5, 'en') returning id`,
    [DEMO.org, project, by, project ? 'project' : 'all', question],
  );

describe('ask_question', () => {
  it('is asked by members, about a project only by someone with a role on it, and never by a guest', async () => {
    for (const who of [U.layla, U.hana, U.yousef, U.omar, OBS]) {
      await app.as(who.id, DEMO.org, async (q) => {
        expect(await ask(q, who.id, DEMO.project)).toHaveLength(1);
        expect(await ask(q, who.id, null)).toHaveLength(1);
      });
    }
    // Leaders and members without a role ask over all their projects and the organisation's knowledge, not about this one.
    for (const who of [U.faris, U.maha, U.noura, U.lina]) {
      await app.as(who.id, DEMO.org, async (q) => expect(await ask(q, who.id, null)).toHaveLength(1));
      await app.as(who.id, DEMO.org, async (q) => expect(ask(q, who.id, DEMO.project)).rejects.toThrow(/row-level security/));
    }
    for (const who of [U.salma, U.rami]) {
      await app.as(who.id, DEMO.org, async (q) => expect(ask(q, who.id, DEMO.project)).rejects.toThrow(/row-level security/));
      await app.as(who.id, DEMO.org, async (q) => expect(ask(q, who.id, null)).rejects.toThrow(/row-level security/));
    }
    // As someone else, never.
    await app.as(U.hana.id, DEMO.org, async (q) => expect(ask(q, U.layla.id, DEMO.project)).rejects.toThrow(/row-level security/));
  });

  it('is read, answered and removed by its asker alone, an admin and the owner included', async () => {
    const id = await app.commitAs(U.hana.id, DEMO.org, async (q) => (await ask(q, U.hana.id, null))[0]!.id as string);
    await app.as(U.hana.id, DEMO.org, async (q) => expect(await q('select question from ask_question where id = $1', [id])).toEqual([{ question: 'How long does Qamar have to approve hosting?' }]));
    for (const who of EVERYONE.filter((w) => w.id !== U.hana.id)) {
      await app.as(who.id, DEMO.org, async (q) => {
        expect([who.id, await q('select id from ask_question where id = $1', [id])]).toEqual([who.id, []]);
        expect([who.id, await q("update ask_question set state = 'refused', answer = '{}' where id = $1 returning id", [id])]).toEqual([who.id, []]);
        expect([who.id, await q('delete from ask_question where id = $1 returning id', [id])]).toEqual([who.id, []]);
      });
    }
    await app.as(OTHER.pm.id, OTHER.org, async (q) => expect(await q('select id from ask_question')).toEqual([{ id: OTHER.askQuestion }]));
    // Answered once: the answer then stays as written, and the words asked never change.
    await app.commitAs(U.hana.id, DEMO.org, async (q) =>
      expect(await q(`update ask_question set state = 'not_found', answer = '{"outcome": "not_found"}' where id = $1 returning state`, [id])).toEqual([{ state: 'not_found' }]),
    );
    await app.as(U.hana.id, DEMO.org, async (q) => {
      expect(await q(`update ask_question set state = 'answered', answer = '{"outcome": "answer"}' where id = $1 returning id`, [id])).toEqual([]);
      expect(await q('delete from ask_question where id = $1 returning id', [id])).toEqual([{ id }]);
    });
    await app.as(U.hana.id, DEMO.org, async (q) => expect(q('update ask_question set question = $2 where id = $1', [id, 'Changed'])).rejects.toThrow(/permission denied/));
  });

  it('holds one question of at most 500 characters, its project matching its scope', async () => {
    await app.as(U.hana.id, DEMO.org, async (q) => expect(ask(q, U.hana.id, null, '   ')).rejects.toThrow(/check/));
    await app.as(U.hana.id, DEMO.org, async (q) => expect(ask(q, U.hana.id, null, 'x'.repeat(501))).rejects.toThrow(/check/));
    await app.as(U.hana.id, DEMO.org, async (q) =>
      expect(
        q("insert into ask_question (id, org_id, project_id, asked_by, scope, question, language) values (app.uuidv7(), $1, null, $2, 'project', 'Q?', 'en')", [DEMO.org, U.hana.id]),
      ).rejects.toThrow(/check/),
    );
  });

  it('keeps seven days from when it was asked, whatever the insert says', async () => {
    await app.as(U.hana.id, DEMO.org, async (q) => {
      const [row] = await q(
        `insert into ask_question (id, org_id, project_id, asked_by, scope, question, language, created_at, expires_at)
         values (app.uuidv7(), $1, null, $2, 'all', 'Kept long?', 'en', now() - interval '1 year', now() + interval '10 years')
         returning created_at = now() as asked_now, expires_at - created_at as kept`,
        [DEMO.org, U.hana.id],
      );
      expect(row).toEqual({ asked_now: true, kept: { days: 7 } });
    });
    // Not even the table's owner keeps a question longer.
    await owner.query('begin');
    try {
      const { rows } = await owner.query("insert into ask_question (id, org_id, project_id, asked_by, scope, question, language) values (app.uuidv7(), $1, null, $2, 'all', 'Q?', 'en') returning id", [DEMO.org, U.hana.id]);
      await expect(owner.query("update ask_question set expires_at = created_at + interval '30 days' where id = $1", [rows[0].id])).rejects.toThrow(/check/);
    } finally {
      await owner.query('rollback');
    }
  });

  it('is deleted by the sweep once seven days have passed, and only by the sweep', async () => {
    const id = await app.commitAs(U.hana.id, DEMO.org, async (q) => (await ask(q, U.hana.id, DEMO.project))[0]!.id as string);
    await app.as(U.hana.id, DEMO.org, async (q) => expect(q("select app.expire_questions(now() + interval '8 days')")).rejects.toThrow(/only the sweep/));
    await app.commitAs(null, null, async (q) => expect(await q("select app.expire_questions(now() + interval '6 days') as n")).toEqual([{ n: 0 }]));
    await app.as(U.hana.id, DEMO.org, async (q) => expect(await q('select id from ask_question where id = $1', [id])).toEqual([{ id }]));
    const gone = await app.commitAs(null, null, async (q) => Number((await q("select app.expire_questions(now() + interval '7 days') as n"))[0]!.n));
    expect(gone).toBeGreaterThanOrEqual(1);
    await app.as(U.hana.id, DEMO.org, async (q) => expect(await q('select id from ask_question where id = $1', [id])).toEqual([]));
  });
});

const record = (q: Query, by: string, project: string | null) =>
  q(
    `insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, status, error, proposal)
     values (app.uuidv7(), $1, $2, 'answer_question', $3, $4, $5, 'failed', 'not_configured', '{"scope": "all", "outcome": "not_found", "sources": []}') returning id, authority`,
    [DEMO.org, project, project ? 'project' : 'organisation', project ?? DEMO.org, by],
  );

describe('What Deputy did for a question', () => {
  it('keeps a row about no project for "All my projects", read by its asker alone, with their feedback', async () => {
    const id = await app.commitAs(U.lina.id, DEMO.org, async (q) => {
      const [row] = await record(q, U.lina.id, null);
      expect(row!.authority).toBe('suggest');
      return row!.id as string;
    });
    for (const who of EVERYONE.filter((w) => w.id !== U.lina.id)) {
      await app.as(who.id, DEMO.org, async (q) => expect([who.id, await q('select id from assistant_action where id = $1', [id])]).toEqual([who.id, []]));
    }
    await app.as(U.lina.id, DEMO.org, async (q) => {
      expect(await q('select id from assistant_action where id = $1', [id])).toEqual([{ id }]);
      const [event] = await q("insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id) values (app.uuidv7(), $1, null, $2, 'helpful', $3) returning event", [
        DEMO.org, id, U.lina.id,
      ]);
      expect(event).toEqual({ event: 'helpful' });
    });
    await app.as(U.faris.id, DEMO.org, async (q) =>
      expect(q("insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id) values (app.uuidv7(), $1, null, $2, 'wrong', $3)", [DEMO.org, id, U.faris.id])).rejects.toThrow(
        /row-level security|foreign key/,
      ),
    );
  });

  it('keeps a project’s row, written by anyone on it but a guest, read by its asker alone, the project’s managers included (docs/prd.md section 2.2)', async () => {
    const id = await app.commitAs(OBSERVER.id, DEMO.org, async (q) => (await record(q, OBSERVER.id, DEMO.project))[0]!.id as string);
    await app.as(OBS.id, DEMO.org, async (q) => expect(await q('select id from assistant_action where id = $1', [id])).toEqual([{ id }]));
    // Every other role, the project manager and the co-manager included, reads nothing of it, not even that it exists.
    for (const who of [U.layla, U.hana, U.yousef, U.omar, U.salma, U.rami, U.faris, U.maha, U.noura, U.lina]) {
      await app.as(who.id, DEMO.org, async (q) => {
        expect([who.id, await q('select id from assistant_action where id = $1', [id])]).toEqual([who.id, []]);
        expect([who.id, await q("select count(*)::int as n from assistant_action where task = 'answer_question' and requested_by = $1", [OBSERVER.id])]).toEqual([who.id, [{ n: 0 }]]);
      });
    }
    // A manager's own question stays theirs, and they mark nothing on someone else's.
    const own = await app.commitAs(U.hana.id, DEMO.org, async (q) => (await record(q, U.hana.id, DEMO.project))[0]!.id as string);
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect(await q('select id from assistant_action where id = $1', [own])).toEqual([]);
      await expect(q("insert into assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id) values (app.uuidv7(), $1, $2, $3, 'wrong', $4)", [DEMO.org, DEMO.project, id, U.layla.id])).rejects.toThrow(/row-level security/);
    });
    await app.as(U.hana.id, DEMO.org, async (q) => expect(await q('select id from assistant_action where id = $1', [own])).toEqual([{ id: own }]));
    for (const who of [U.salma, U.rami]) {
      await app.as(who.id, DEMO.org, async (q) => expect(record(q, who.id, DEMO.project)).rejects.toThrow(/row-level security/));
    }
    await app.as(U.lina.id, DEMO.org, async (q) => expect(record(q, U.lina.id, DEMO.project)).rejects.toThrow(/row-level security/));
  });

  it('is about no project only for "All my projects", and about the organisation itself', async () => {
    await app.as(U.hana.id, DEMO.org, async (q) =>
      expect(
        q(
          `insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, status, error)
           values (app.uuidv7(), $1, null, 'custom_report_query', 'organisation', $1, $2, 'failed', 'not_configured')`,
          [DEMO.org, U.hana.id],
        ),
      ).rejects.toThrow(/check|row-level security/),
    );
    await app.as(U.hana.id, DEMO.org, async (q) =>
      expect(
        q(
          `insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, status, error)
           values (app.uuidv7(), $1, null, 'answer_question', 'organisation', $3, $2, 'failed', 'not_configured')`,
          [DEMO.org, U.hana.id, DEMO.project],
        ),
      ).rejects.toThrow(/check/),
    );
  });
});

describe('files in the archive in search across all projects (migration 0095; gate item 9)', () => {
  const words = (extra: Record<string, unknown>) =>
    JSON.stringify({
      fileKey: `${DEMO.org}/${'c'.repeat(64)}`,
      sha256: 'c'.repeat(64),
      fileName: 'handover.pdf',
      size: 10,
      contentType: 'application/pdf',
      textState: 'scan',
      kind: 'approval',
      title: 'Handover note',
      description: 'The clinic manager countersigned the handover.',
      lifecycle: 'signed',
      tags: ['الموافقات', 'warranty'],
      roles: ['team'],
      parties: [],
      ...extra,
    });
  let file = '';
  beforeAll(async () => {
    file = await app.commitAs(U.hana.id, DEMO.org, async (q) => ((await q('select app.add_archive_file($1, $2::jsonb) as id', [DEMO.project, words({})])) as [{ id: string }])[0].id);
  });

  const found = (q: Query, typed: string) => q("select project_id, archived, kind, id, title, body, state, sub from app.search_everywhere($1) where kind = 'archive_file'", [typed]);

  it('finds a file by its title, description, tags folded and kind for those who read it, marked with its project', async () => {
    for (const who of [U.layla, U.hana, U.yousef]) {
      for (const typed of ['handover', 'countersigned', 'موافقات', 'warranty', 'approval']) {
        await app.as(who.id, DEMO.org, async (q) =>
          expect([who.id, typed, await found(q, typed)]).toEqual([
            who.id,
            typed,
            [{ project_id: DEMO.project, archived: false, kind: 'archive_file', id: file, title: 'Handover note', body: 'The clinic manager countersigned the handover.', state: 'signed', sub: 'approval' }],
          ]),
        );
      }
    }
  });

  it('finds nothing of it for those it is not shared with; the organisation’s leaders without a role find its title only', async () => {
    for (const who of [U.omar, U.salma, U.rami, U.lina, OBS]) {
      await app.as(who.id, DEMO.org, async (q) => expect([who.id, await found(q, 'countersigned')]).toEqual([who.id, []]));
    }
    for (const who of [U.faris, U.maha, U.noura]) {
      await app.as(who.id, DEMO.org, async (q) => {
        expect([who.id, await found(q, 'handover')]).toEqual([who.id, []]);
        expect([who.id, await q("select kind, title, body from app.search_everywhere($1) where id = $2", ['handover', file])]).toEqual([
          who.id,
          [{ kind: 'document_title', title: 'Handover note', body: null }],
        ]);
        expect([who.id, await q('select id from app.search_everywhere($1) where id = $2', ['countersigned', file])]).toEqual([who.id, []]);
      });
    }
  });

  it('finds the current version only, and marks an archived project’s files', async () => {
    const v2 = await app.commitAs(U.hana.id, DEMO.org, async (q) =>
      ((await q('select app.add_archive_file($1, $2::jsonb) as id', [DEMO.project, words({ supersedes: file, sha256: 'd'.repeat(64), fileKey: `${DEMO.org}/${'d'.repeat(64)}` })])) as [{ id: string }])[0].id,
    );
    await app.as(U.yousef.id, DEMO.org, async (q) => expect((await found(q, 'countersigned')).map((r) => r.id)).toEqual([v2]));
    await whileArchived(() => app.as(U.yousef.id, DEMO.org, async (q) => expect(await found(q, 'countersigned')).toMatchObject([{ id: v2, archived: true }])));
  });
});
