/**
 * Phase 1a access rules: uploads, readings, facts, findings, questions, citations and jobs.
 * What is read from the documents quotes them, so only the project's manager and co-manager see it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Conn, DEMO, OTHER, READING, U, prepareTestDatabase, type Query } from './harness';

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

const count = async (q: Query, sql: string, params?: unknown[]) => Number((await q(sql, params))[0]!.n);
const READ_TABLES = ['extraction_run', 'contract_item', 'finding', 'question', 'citation', 'extraction_rejection'] as const;

/** Within the same transaction, act as another person: the audit trail is readable by organisation owners and admins. */
const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);

async function expectDenied(promise: Promise<unknown>, pattern: RegExp = /permission denied|row-level security/): Promise<void> {
  await expect(promise).rejects.toThrow(pattern);
}

describe('who sees what was read', () => {
  it('the PM and co-manager see the reading', async () => {
    for (const user of [U.layla, U.hana]) {
      await app.as(user.id, DEMO.org, async (q) => {
        for (const table of READ_TABLES) expect([table, await count(q, `select count(*) as n from ${table}`)]).not.toEqual([table, 0]);
      });
    }
  });

  it('team, sponsor, organisation owner, admin, portfolio lead and guests see none of it', async () => {
    for (const user of [U.yousef, U.omar, U.faris, U.maha, U.noura, U.salma, U.rami]) {
      await app.as(user.id, DEMO.org, async (q) => {
        for (const table of READ_TABLES) expect([user.name, table, await count(q, `select count(*) as n from ${table}`)]).toEqual([user.name, table, 0]);
      });
    }
  });

  it('a job is visible only to the person who asked for it', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => expect(await count(q, 'select count(*) as n from job')).toBe(1));
    await app.as(U.hana.id, DEMO.org, async (q) => expect(await count(q, 'select count(*) as n from job')).toBe(0));
  });
});

describe('uploads', () => {
  const upload = (uploadedBy: string, project: string = DEMO.project, org: string = DEMO.org) =>
    `insert into source_document (id, org_id, project_id, kind, title, language, uploaded_by, file_name, file_size)
     values (app.uuidv7(), '${org}', '${project}', 'contract', 'New contract', 'en', '${uploadedBy}', 'new.pdf', 1000) returning id`;

  it('the PM uploads a document in their own name, and the audit trail records it', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const [doc] = await q(upload(U.layla.id));
      await actAs(q, U.faris.id);
      const audit = await q('select action, actor_user_id from audit_event where subject_id = $1', [doc!.id]);
      expect(audit).toEqual([{ action: 'source_document.upload', actor_user_id: U.layla.id }]);
    });
  });

  it('nobody uploads in another person\'s name, and only the PM and co-manager upload', async () => {
    await expectDenied(app.as(U.layla.id, DEMO.org, (q) => q(upload(U.hana.id))));
    for (const user of [U.yousef, U.omar, U.faris, U.maha, U.salma]) await expectDenied(app.as(user.id, DEMO.org, (q) => q(upload(user.id))));
    await expectDenied(app.as(U.layla.id, DEMO.org, (q) => q(upload(U.layla.id, OTHER.project, OTHER.org))));
  });

  it('the parser, acting for the PM, stores text and passages and records the outcome', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const [doc] = await q(upload(U.layla.id));
      await q("insert into document_text (document_id, org_id, text, page_starts) values ($1, $2, 'Clause one.', '{0}')", [doc!.id, DEMO.org]);
      await q("insert into passage (id, org_id, document_id, ordinal, page_start, page_end, text, start_offset, end_offset) values (app.uuidv7(), $1, $2, 1, 1, 1, 'Clause one.', 0, 11)", [
        DEMO.org,
        doc!.id,
      ]);
      const done = await q("update source_document set status = 'parsed', page_count = 1, parsed_at = now() where id = $1 returning id", [doc!.id]);
      expect(done).toHaveLength(1);
    });
  });

  it('a team member cannot store passages, and nobody can change who uploaded a document or its file', async () => {
    await expectDenied(
      app.as(U.yousef.id, DEMO.org, (q) =>
        q("insert into passage (id, org_id, document_id, ordinal, page_start, page_end, text, start_offset, end_offset) values (app.uuidv7(), $1, $2, 999, 1, 1, 'X', 0, 1)", [
          DEMO.org,
          DEMO.docAnnex,
        ]),
      ),
    );
    await expectDenied(app.as(U.layla.id, DEMO.org, (q) => q('update source_document set uploaded_by = $1 where id = $2', [U.hana.id, DEMO.docContract])));
    await expectDenied(app.as(U.layla.id, DEMO.org, (q) => q("update source_document set file_key = 'x' where id = $1", [DEMO.docContract])));
  });

  it('the refusal reason must be one of the known codes', async () => {
    await expect(
      app.as(U.layla.id, DEMO.org, (q) => q("update source_document set status = 'refused', refusal_reason = 'the file has secret text in it' where id = $1", [DEMO.docContract])),
    ).rejects.toThrow(/source_document_refusal_reason/);
  });
});

describe('writing readings and reviews', () => {
  it('only the PM and co-manager can start a reading, and only in their own name', async () => {
    const start = (user: string) =>
      `insert into extraction_run (id, org_id, project_id, document_ids, language, requested_by) values (app.uuidv7(), '${DEMO.org}', '${DEMO.project}', '{${DEMO.docContract}}', 'en', '${user}')`;
    await app.as(U.hana.id, DEMO.org, (q) => q(start(U.hana.id)));
    await expectDenied(app.as(U.hana.id, DEMO.org, (q) => q(start(U.layla.id))));
    for (const user of [U.yousef, U.faris, U.salma]) await expectDenied(app.as(user.id, DEMO.org, (q) => q(start(user.id))));
  });

  it('nobody but the PM and co-manager can add or change facts, findings or questions', async () => {
    const attempts = [
      `insert into contract_item (id, org_id, project_id, kind, fields, origin) values (app.uuidv7(), '${DEMO.org}', '${DEMO.project}', 'scope', '{}', 'manual')`,
      `insert into finding (id, org_id, project_id, run_id, kind, severity, title, explanation) values (app.uuidv7(), '${DEMO.org}', '${DEMO.project}', '${READING.run}', 'gap', 'low', 'T', 'E')`,
      `update contract_item set review_status = 'confirmed', reviewed_at = now() where id = '${READING.item}' returning id`,
      `update finding set status = 'dismissed', resolved_at = now() where id = '${READING.finding}' returning id`,
    ];
    for (const user of [U.yousef, U.maha, U.salma]) {
      for (const sql of attempts) {
        const result = app.as(user.id, DEMO.org, (q) => q(sql));
        // An update a policy hides touches no rows; an insert is refused outright.
        if (sql.startsWith('update')) expect(await result).toEqual([]);
        else await expectDenied(result);
      }
    }
  });

  it('the PM cannot write into another organisation\'s project', async () => {
    await expectDenied(
      app.as(U.layla.id, DEMO.org, (q) =>
        q(`insert into contract_item (id, org_id, project_id, kind, fields, origin) values (app.uuidv7(), '${OTHER.org}', '${OTHER.project}', 'scope', '{}', 'manual')`),
      ),
    );
  });

  it('confirming, correcting, rejecting and reopening a fact are audited', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const set = (sql: string) => q(`update contract_item set ${sql}, reviewed_by = $1, version = version + 1 where id = $2 returning version`, [U.layla.id, READING.item]);
      await set("review_status = 'confirmed', reviewed_at = now()");
      await set(
        "review_status = 'corrected', extracted_fields = fields, fields = jsonb_set(fields, '{description}', '\"Report progress monthly\"'), reviewed_at = now()",
      );
      await set("review_status = 'rejected', extracted_fields = null, rejection_reason = 'duplicate', reviewed_at = now()");
      await set("review_status = 'proposed', rejection_reason = null, reviewed_at = null");
      await actAs(q, U.faris.id);
      const audit = await q('select action, details from audit_event where subject_id = $1 order by at, cmin::text::bigint', [READING.item]);
      expect(audit.map((a) => a.action)).toEqual(['contract_item.confirm', 'contract_item.correct', 'contract_item.reject', 'contract_item.reopen']);
      expect(audit[0]!.details).toEqual({ kind: 'obligation', previous: 'proposed' });
    });
  });

  it('decisions carried into a reading that has not finished are not audited again', async () => {
    const run = '01a2309f-0000-7000-8000-0000000000a6';
    const item = '01a2309f-0000-7000-8000-0000000000a7';
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q("insert into extraction_run (id, org_id, project_id, document_ids, language, status, step, requested_by) values ($1, $2, $3, $4, 'en', 'running', 'questions', $5)", [
        run,
        DEMO.org,
        DEMO.project,
        [DEMO.docContract],
        U.layla.id,
      ]);
      await q(
        "insert into contract_item (id, org_id, project_id, run_id, kind, fields, origin) values ($1, $2, $3, $4, 'obligation', '{\"description\": \"Report progress\"}', 'extracted')",
        [item, DEMO.org, DEMO.project, run],
      );
      await q("select set_config('app.carrying', 'on', true)");
      await q("update contract_item set review_status = 'confirmed', reviewed_by = $1, reviewed_at = now() - interval '1 day' where id = $2", [U.layla.id, item]);
      await q("select set_config('app.carrying', '', true)");
      await q("update extraction_run set status = 'succeeded', step = 'done', finished_at = now() where id = $1", [run]);
      // Once the reading has finished, a decision on its fact is the PM's, and is audited.
      await q("update contract_item set review_status = 'proposed', reviewed_by = null, reviewed_at = null where id = $1", [item]);
      await actAs(q, U.faris.id);
      expect((await q('select action from audit_event where subject_id = $1', [item])).map((a) => a.action)).toEqual(['contract_item.reopen']);
    });
  });

  it('a person’s decision on a fact is audited while the rest of its reading still runs', async () => {
    const run = '01a2309f-0000-7000-8000-0000000000a8';
    const item = '01a2309f-0000-7000-8000-0000000000a9';
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q("insert into extraction_run (id, org_id, project_id, document_ids, language, status, step, requested_by) values ($1, $2, $3, $4, 'en', 'running', 'questions', $5)", [run, DEMO.org, DEMO.project, [DEMO.docContract], U.layla.id]);
      await q("insert into contract_item (id, org_id, project_id, run_id, kind, fields, origin) values ($1, $2, $3, $4, 'obligation', '{\"description\": \"Report progress\"}', 'extracted')", [item, DEMO.org, DEMO.project, run]);
      await q("update contract_item set review_status = 'confirmed', reviewed_by = $1, reviewed_at = now() where id = $2", [U.layla.id, item]);
      await actAs(q, U.faris.id);
      expect((await q('select action from audit_event where subject_id = $1', [item])).map((a) => a.action)).toEqual(['contract_item.confirm']);
    });
  });

  it('the database keeps review states consistent', async () => {
    const bad = [
      "review_status = 'rejected', reviewed_at = now()",
      "review_status = 'corrected', reviewed_at = now()",
      "review_status = 'confirmed'",
    ];
    for (const sql of bad) {
      await expect(app.as(U.layla.id, DEMO.org, (q) => q(`update contract_item set ${sql} where id = $1`, [READING.item]))).rejects.toThrow(/check constraint/);
    }
  });

  it('the kind, project and origin of a fact cannot be changed', async () => {
    for (const sql of ["kind = 'scope'", `project_id = '${OTHER.project}'`, "origin = 'manual'"]) {
      await expectDenied(app.as(U.layla.id, DEMO.org, (q) => q(`update contract_item set ${sql} where id = $1`, [READING.item])));
    }
  });

  it('facts, findings and questions cannot be deleted by the app', async () => {
    for (const table of ['contract_item', 'finding', 'question', 'citation', 'extraction_run']) {
      await expectDenied(app.as(U.layla.id, DEMO.org, (q) => q(`delete from ${table}`)));
    }
  });

  it('dismissing a finding and answering a question are audited', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      await q("update finding set status = 'dismissed', resolved_by = $1, resolved_at = now() where id = $2", [U.layla.id, READING.finding]);
      const [answer] = await q(
        "insert into source_document (id, org_id, project_id, kind, title, language, uploaded_by, status) values (app.uuidv7(), $1, $2, 'answer', 'Answer', 'en', $3, 'parsed') returning id",
        [DEMO.org, DEMO.project, U.layla.id],
      );
      await q("update question set status = 'answered', answer = 'Monthly', answer_document_id = $1, answered_by = $2, answered_at = now() where id = $3", [
        answer!.id,
        U.layla.id,
        READING.question,
      ]);
      await actAs(q, U.faris.id);
      const audit = await q('select action from audit_event where subject_id in ($1, $2, $3) order by at, cmin::text::bigint', [READING.finding, READING.question, answer!.id]);
      // The answer document is recorded through the question, not as an upload.
      expect(audit.map((a) => a.action)).toEqual(['finding.dismiss', 'question.answer']);
    });
  });
});

describe('citations', () => {
  const cite = (q: Query, passage: string, quote: string) =>
    q(
      `insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset)
       values (app.uuidv7(), $1, $2, 'contract_item', $3, $4, $5, 0, $6)`,
      [DEMO.org, DEMO.project, READING.item, passage, quote, quote.length],
    );

  it('a quote that is in its passage word for word is stored', async () => {
    await app.as(U.layla.id, DEMO.org, (q) => cite(q, READING.passage, READING.quote.slice(5, 25)));
  });

  it('a quote that is not in its passage is refused by the database', async () => {
    await expect(app.as(U.layla.id, DEMO.org, (q) => cite(q, READING.passage, 'words the contract never says'))).rejects.toThrow(/citation quote not in passage/);
  });

  it('a passage from another organisation cannot be cited', async () => {
    await expect(app.as(U.layla.id, DEMO.org, (q) => cite(q, OTHER.passage, 'Secret clause.'))).rejects.toThrow(/citation passage not in project|foreign key/);
  });

  it('citations go with the fact they support', async () => {
    await owner.as(null, null, async (q) => {
      await q('delete from contract_item where id = $1', [READING.item]);
      expect(await count(q, "select count(*) as n from citation where subject_type = 'contract_item' and subject_id = $1", [READING.item])).toBe(0);
    });
  });
});

describe('a fact added by hand (migration 0199)', () => {
  const add = async (q: Query, addedBy: string | null = null) =>
    (
      await q(
        `insert into contract_item (id, org_id, project_id, kind, fields, origin, review_status, reviewed_by, reviewed_at, added_by)
         values (app.uuidv7(), $1, $2, 'deliverable', '{"title": "Search guide"}', 'manual', 'confirmed', app.user_id(), now(), $3) returning id, added_by`,
        [DEMO.org, DEMO.project, addedBy],
      )
    )[0]! as { id: string; added_by: string | null };
  const cite = async (q: Query, item: string, quote: string) =>
    (
      await q(
        `insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset)
         values (app.uuidv7(), $1, $2, 'contract_item', $3, $4, $5, 0, $6) returning id`,
        [DEMO.org, DEMO.project, item, READING.passage, quote, quote.length],
      )
    )[0]!.id as string;
  const quotes = async (q: Query, item: string) => (await q("select id from citation where subject_type = 'contract_item' and subject_id = $1", [item])).map((c) => c.id);

  it('is in the name of whoever adds it, whoever they say, and stays so', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect((await add(q, U.hana.id)).added_by).toBe(U.layla.id);
      expect((await add(q)).added_by).toBe(U.layla.id);
      const read = await q("insert into contract_item (id, org_id, project_id, run_id, kind, fields, origin, added_by) values (app.uuidv7(), $1, $2, $3, 'scope', '{}', 'extracted', $4) returning added_by", [DEMO.org, DEMO.project, READING.run, U.layla.id]);
      expect(read[0]!.added_by).toBeNull();
    });
    await expectDenied(app.as(U.layla.id, DEMO.org, async (q) => q('update contract_item set added_by = $1 where id = $2', [U.hana.id, (await add(q)).id])));
  });

  it('keeps its changes while it is taken back, and what was read goes back to what was read', async () => {
    const changed = `fields = '{"title": "Guide"}', extracted_fields = '{"title": "Search guide"}', review_status = 'rejected', rejection_reason = 'not_relevant'`;
    await app.as(U.layla.id, DEMO.org, async (q) => q(`update contract_item set ${changed} where id = $1`, [(await add(q)).id]));
    await expect(app.as(U.layla.id, DEMO.org, (q) => q(`update contract_item set ${changed}, reviewed_by = $1, reviewed_at = now() where id = $2`, [U.layla.id, READING.item]))).rejects.toThrow(/contract_item_was_check/);
  });

  it('is said again only by a fact of its own project that was read, which keeps what it took the place of', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const { id } = await add(q);
      expect(await q(`update contract_item set same_as = $1, stood = '{"fields": {}}' where id = $2 returning id`, [id, READING.item])).toHaveLength(1);
    });
    const refused = async (sql: string, params: (id: string) => unknown[], why: RegExp) => expect(app.as(U.layla.id, DEMO.org, async (q) => q(sql, params((await add(q)).id)))).rejects.toThrow(why);
    await refused('update contract_item set same_as = $1 where id = $2', (id) => [READING.item, id], /contract_item_same_as_check/);
    await refused(`update contract_item set stood = '{}' where id = $1`, () => [READING.item], /contract_item_stood_with_same_as/);
    await expect(
      owner.as(null, null, async (q) => {
        const other = (await q("insert into contract_item (id, org_id, project_id, kind, fields, origin) values (app.uuidv7(), $1, $2, 'scope', '{}', 'manual') returning id", [OTHER.org, OTHER.project]))[0]!.id;
        await q('update contract_item set same_as = $1 where id = $2', [other, READING.item]);
        await q('set constraints all immediate');
      }),
    ).rejects.toThrow(/contract_item_same_as_fkey/);
  });

  it('gives up its quotes to a manager alone, all but those that are kept, and what was read gives up none', async () => {
    await app.as(U.hana.id, DEMO.org, async (q) => {
      const { id } = await add(q);
      const [first, second] = [await cite(q, id, READING.quote.slice(0, 20)), await cite(q, id, READING.quote.slice(5, 30))];
      expect(await count(q, 'select app.take_off_quotes($1, $2) as n', [id, [second]])).toBe(1);
      expect(await quotes(q, id)).toEqual([second]);
      expect(first).not.toBe(second);
      expect(await count(q, 'select app.take_off_quotes($1) as n', [id])).toBe(1);
      expect(await quotes(q, id)).toEqual([]);
    });
    await expect(app.as(U.layla.id, DEMO.org, (q) => q('select app.take_off_quotes($1)', [READING.item]))).rejects.toThrow(/only a manager changes the clause of a fact added by hand/);
    for (const [user, org, why] of [[U.yousef.id, DEMO.org, /only a manager/], [U.salma.id, DEMO.org, /only a manager/], [OTHER.pm.id, OTHER.org, /fact not found/]] as const) {
      await expect(
        owner.as(null, null, async (q) => {
          await q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, DEMO.org]);
          const { id } = await add(q);
          await q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [user, org]);
          await q('select app.take_off_quotes($1)', [id]);
        }),
      ).rejects.toThrow(why);
    }
  });

  it('is cited by nothing while it has no quote, and by its quote once it has one', async () => {
    // Only the guards of the database ask this, as its owner.
    await owner.as(null, null, async (q) => {
      await q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, DEMO.org]);
      const { id } = await add(q);
      const cites = async (ids: string[], fact = id) => (await q('select app.cites_fact($1::jsonb, $2, $3) as is', [JSON.stringify(ids), DEMO.project, fact]))[0]!.is;
      expect(await cites([])).toBe(true);
      const quote = await cite(q, id, READING.quote.slice(0, 20));
      expect([await cites([]), await cites([quote])]).toEqual([false, true]);
      // What was read is never cited by an empty list.
      expect(await cites([], READING.item)).toBe(false);
    });
  });
});

describe('the job queue', () => {
  it('a job is claimed by one worker at a time, retried after a delay, and finished', async () => {
    await owner.as(null, null, async (q) => {
      await q("update job set status = 'done'");
      await q("insert into job (id, org_id, kind, subject_id, requested_by) values ('01a2309f-0000-7000-8000-0000000000b1', $1, 'parse_document', $2, $3)", [
        DEMO.org,
        DEMO.docContract,
        U.layla.id,
      ]);
    });
    // The claim functions run as the app role; the queue is committed so separate calls see it.
    await owner.commitAs(null, null, (q) =>
      q("insert into job (id, org_id, kind, subject_id, requested_by) values ('01a2309f-0000-7000-8000-0000000000b2', $1, 'parse_document', $2, $3)", [
        DEMO.org,
        DEMO.docContract,
        U.layla.id,
      ]),
    );
    try {
      const claimed = await app.commitAs(null, null, (q) => q('select * from app.claim_job(60)'));
      expect(claimed.map((j) => [j.id, j.kind, j.requested_by, j.attempts])).toEqual([['01a2309f-0000-7000-8000-0000000000b2', 'parse_document', U.layla.id, 1]]);
      expect(await app.commitAs(null, null, (q) => q('select * from app.claim_job(60)'))).toEqual([]);

      await app.commitAs(null, null, (q) => q("select app.finish_job($1, 1, 'retry', 'ai.unavailable', 0)", ['01a2309f-0000-7000-8000-0000000000b2']));
      const again = await app.commitAs(null, null, (q) => q('select * from app.claim_job(60)'));
      expect(again.map((j) => j.attempts)).toEqual([2]);

      await app.commitAs(null, null, (q) => q("select app.finish_job($1, 2, 'done', null, null)", ['01a2309f-0000-7000-8000-0000000000b2']));
      expect(await app.commitAs(null, null, (q) => q('select * from app.claim_job(60)'))).toEqual([]);
    } finally {
      await owner.commitAs(null, null, (q) => q("delete from job where id = '01a2309f-0000-7000-8000-0000000000b2'"));
    }
  });

  it('a job whose worker stopped is claimed again when its lease runs out', async () => {
    const id = '01a2309f-0000-7000-8000-0000000000b3';
    await owner.commitAs(null, null, (q) =>
      q("insert into job (id, org_id, kind, subject_id, requested_by, status, attempts, locked_until) values ($1, $2, 'parse_document', $3, $4, 'running', 1, now() - interval '1 second')", [
        id,
        DEMO.org,
        DEMO.docContract,
        U.layla.id,
      ]),
    );
    try {
      const claimed = await app.commitAs(null, null, (q) => q('select * from app.claim_job(60)'));
      expect(claimed.map((j) => [j.id, j.attempts])).toEqual([[id, 2]]);
    } finally {
      await owner.commitAs(null, null, (q) => q('delete from job where id = $1', [id]));
    }
  });

  it('a running job keeps its lease while its worker renews it, and only that worker can end it', async () => {
    const id = '01a2309f-0000-7000-8000-0000000000b4';
    await owner.commitAs(null, null, (q) =>
      q("insert into job (id, org_id, kind, subject_id, requested_by, status, attempts, locked_until) values ($1, $2, 'parse_document', $3, $4, 'running', 1, now() - interval '1 second')", [
        id,
        DEMO.org,
        DEMO.docContract,
        U.layla.id,
      ]),
    );
    const job = () => owner.as(null, null, async (q) => (await q('select status, attempts, locked_until > now() as held from job where id = $1', [id]))[0]);
    try {
      // The first worker stalled past its lease, and a second worker took the job.
      expect((await app.commitAs(null, null, (q) => q('select * from app.claim_job(60)'))).map((j) => j.attempts)).toEqual([2]);
      // The first worker can neither keep nor end it; the second keeps it as long as it renews.
      expect(await app.commitAs(null, null, (q) => q('select app.renew_job($1, 1, 600) as held', [id]))).toEqual([{ held: false }]);
      expect(await app.commitAs(null, null, (q) => q("select app.finish_job($1, 1, 'done', null, null) as ended", [id]))).toEqual([{ ended: false }]);
      expect(await job()).toEqual({ status: 'running', attempts: 2, held: true });
      await owner.commitAs(null, null, (q) => q("update job set locked_until = now() + interval '1 second' where id = $1", [id]));
      expect(await app.commitAs(null, null, (q) => q('select app.renew_job($1, 2, 600) as held', [id]))).toEqual([{ held: true }]);
      expect(await owner.as(null, null, async (q) => (await q("select locked_until > now() + interval '5 minutes' as renewed from job where id = $1", [id]))[0])).toEqual({ renewed: true });
      expect(await app.commitAs(null, null, (q) => q('select * from app.claim_job(60)'))).toEqual([]);
      expect(await app.commitAs(null, null, (q) => q("select app.finish_job($1, 2, 'done', null, null) as ended", [id]))).toEqual([{ ended: true }]);
      expect(await job()).toMatchObject({ status: 'done', attempts: 2 });
    } finally {
      await owner.commitAs(null, null, (q) => q('delete from job where id = $1', [id]));
    }
  });

  it('a run for a report’s words that ended without them is written down once, whoever asked for it, and only for the worker that holds it', async () => {
    const id = '01a2309f-0000-7000-8000-0000000000b5';
    const refused = async (q: Query, sql: string, params: unknown[]) => {
      await q('savepoint attempt');
      const why = await q(sql, params).then(() => null, (e: Error) => e.message);
      await q('rollback to savepoint attempt');
      return why;
    };
    const write = 'select app.log_unwritten_words($1, $2, $3)';
    const row = JSON.stringify({ error: 'not_manager', model: null, promptVersion: 'a-prompt', inputKey: null, usage: null });
    const key = 'a'.repeat(64);
    await owner.as(null, null, async (q) => {
      const [report] = await q(
        "insert into outgoing (id, org_id, project_id, kind, title, language, content, created_by) values (app.uuidv7(), $1, $2, 'report', 'A report', 'en', '{\"kind\": \"report\"}', $3) returning id, project_id",
        [DEMO.org, DEMO.project, U.layla.id],
      );
      // Yousef is no manager: he can't read a draft, and could write no row about one.
      await q("insert into job (id, org_id, kind, subject_id, requested_by, status, attempts, payload) values ($1, $2, 'draft_report', $3, $4, 'running', 2, $5)", [id, DEMO.org, report!.id, U.yousef.id, JSON.stringify({ words: { en: key } })]);
      expect(await refused(q, write, [id, 1, row])).toBe('job not found');
      // Nobody writes one for themselves, a manager neither: only the worker acts for nobody.
      await actAs(q, U.layla.id);
      expect(await refused(q, write, [id, 2, row])).toBe('job not found');
      await actAs(q, '');
      await q(write, [id, 2, row]);
      await q(write, [id, 2, row]);
      const written = 'select project_id, task, subject_type, subject_id, requested_by, status, error, kept, input_tokens, proposal from assistant_action where job_id = $1';
      expect(await q(written, [id])).toEqual([
        { project_id: report!.project_id, task: 'draft_report', subject_type: 'outgoing', subject_id: report!.id, requested_by: U.yousef.id, status: 'failed', error: 'not_manager', kept: 0, input_tokens: 0, proposal: { en: { asked: key } } },
      ]);
      // Neither for a job that has ended, nor for another kind.
      await q("update job set status = 'done' where id = $1", [id]);
      expect(await refused(q, write, [id, 2, row])).toBe('job not found');
      await q("update job set status = 'running', kind = 'read_documents' where id = $1", [id]);
      expect(await refused(q, write, [id, 2, row])).toBe('job not found');
    });
  });

  it('a person can queue work only in their own name, and the sign-in role cannot touch the queue', async () => {
    const queue = (user: string) => `insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), '${DEMO.org}', 'parse_document', '${DEMO.docContract}', '${user}')`;
    await app.as(U.layla.id, DEMO.org, (q) => q(queue(U.layla.id)));
    await expectDenied(app.as(U.layla.id, DEMO.org, (q) => q(queue(U.hana.id))));
    await expectDenied(
      app.as(U.layla.id, DEMO.org, (q) =>
        q(`insert into job (id, org_id, kind, subject_id, requested_by, status) values (app.uuidv7(), '${DEMO.org}', 'parse_document', '${DEMO.docContract}', '${U.layla.id}', 'done')`),
      ),
    );
    const auth = await Conn.open('auth');
    try {
      await expectDenied(auth.as(null, null, (q) => q('select * from app.claim_job(60)')));
    } finally {
      await auth.close();
    }
  });
});
