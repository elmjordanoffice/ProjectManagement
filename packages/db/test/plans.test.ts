/**
 * The plan set's access rules (migration 0005): who reads which versions, who drafts and edits,
 * who approves, who sees the second opinion and the kickoff drafts, who marks readiness, and
 * what the audit trail carries.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Conn, DEMO, OTHER, READING, U, prepareTestDatabase, type Query } from './harness';

let app: Conn;

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
}, 60_000);

afterAll(async () => {
  await app?.close();
});

const count = async (q: Query, sql: string, params?: unknown[]) => Number((await q(sql, params))[0]!.n);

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

const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);

const CONTENT = { language: 'en', sections: { purpose: { block: 'text', text: 'A secret purpose', origin: 'deputy', refs: [], why: 'Because', check: null } } };
const SUMMARY = { sections: 12, filled: 1, rows: 0, purposeStated: true };

/** Creates the charter with version 1 as a draft, as the given manager. Returns the ids. */
async function draftCharter(q: Query, userId: string = U.layla.id): Promise<{ doc: string; version: string }> {
  const [doc] = await q("insert into plan_document (id, org_id, project_id, kind, created_by) values (app.uuidv7(), $1, $2, 'charter', $3) returning id", [
    DEMO.org,
    DEMO.project,
    userId,
  ]);
  const [version] = await q(
    'insert into plan_version (id, org_id, project_id, document_id, number, content, summary, created_by) values (app.uuidv7(), $1, $2, $3, 1, $4, $5, $6) returning id',
    [DEMO.org, DEMO.project, doc!.id, CONTENT, SUMMARY, userId],
  );
  await q('update plan_document set current_version_id = $1, version = version + 1 where id = $2', [version!.id, doc!.id]);
  return { doc: doc!.id as string, version: version!.id as string };
}

async function review(q: Query, doc: string, version: string, status = 'succeeded'): Promise<string> {
  const [run] = await q(
    "insert into plan_run (id, org_id, project_id, kind, document_id, plan_version_id, seen_version, language, requested_by) values (app.uuidv7(), $1, $2, 'challenge', $3, $4, 1, 'en', app.user_id()) returning id",
    [DEMO.org, DEMO.project, doc, version],
  );
  if (status !== 'queued') await q('update plan_run set status = $1 where id = $2', [status, run!.id]);
  return run!.id as string;
}

async function point(q: Query, run: string, version: string): Promise<string> {
  const [c] = await q(
    "insert into plan_challenge (id, org_id, project_id, run_id, plan_version_id, origin, section, weakness, why, usually, fix) values (app.uuidv7(), $1, $2, $3, $4, 'deputy', 'purpose', 'Vague purpose', 'Nobody can repeat it', 'Scope drifts', 'Say who benefits') returning id",
    [DEMO.org, DEMO.project, run, version],
  );
  return c!.id as string;
}

const approve = (q: Query, version: string, rowVersion: number, withoutReview = false) =>
  q('select app.approve_plan($1, $2, $3) as version', [version, rowVersion, withoutReview]);

const rowVersion = async (q: Query, version: string) => Number((await q('select version from plan_version where id = $1', [version]))[0]!.version);

describe('who reads the plans', () => {
  it('the manager and co-manager read drafts; the team and sponsor read only approved versions', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { version } = await draftCharter(q);
      for (const user of [U.layla, U.hana]) {
        await actAs(q, user.id);
        expect([user.name, await count(q, 'select count(*) as n from plan_version')]).toEqual([user.name, 1]);
      }
      for (const user of [U.yousef, U.omar]) {
        await actAs(q, user.id);
        expect([user.name, await count(q, 'select count(*) as n from plan_document')]).toEqual([user.name, 1]);
        expect([user.name, await count(q, 'select count(*) as n from plan_version')]).toEqual([user.name, 0]);
      }
      await actAs(q, U.layla.id);
      await approve(q, version, await rowVersion(q, version), true);
      for (const user of [U.yousef, U.omar]) {
        await actAs(q, user.id);
        const rows = await q('select status, content from plan_version');
        expect([user.name, rows.map((r) => r.status)]).toEqual([user.name, ['approved']]);
      }
    });
  });

  it('the client, the vendor and the organisation’s leaders without a project role see no plan, draft or approved', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { version } = await draftCharter(q);
      await approve(q, version, await rowVersion(q, version), true);
      for (const user of [U.salma, U.rami, U.faris, U.maha, U.noura]) {
        await actAs(q, user.id);
        for (const table of ['plan_document', 'plan_version', 'plan_run', 'plan_challenge', 'kickoff_draft']) {
          expect([user.name, table, await count(q, `select count(*) as n from ${table}`)]).toEqual([user.name, table, 0]);
        }
      }
    });
  });

  it('the second opinion, Deputy’s runs and the kickoff drafts are for the manager and co-manager only', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { doc, version } = await draftCharter(q);
      const run = await review(q, doc, version);
      await point(q, run, version);
      await q("insert into kickoff_draft (id, org_id, project_id, kind, content, created_by) values (app.uuidv7(), $1, $2, 'client_email', $3, $4)", [
        DEMO.org,
        DEMO.project,
        { language: 'en', subject: 'Kickoff', body: 'Hello', refs: [] },
        U.layla.id,
      ]);
      for (const [user, n] of [
        [U.hana, 1],
        [U.yousef, 0],
        [U.omar, 0],
      ] as const) {
        await actAs(q, user.id);
        for (const table of ['plan_run', 'plan_challenge', 'kickoff_draft']) {
          expect([user.name, table, await count(q, `select count(*) as n from ${table}`)]).toEqual([user.name, table, n]);
        }
      }
    });
  });
});

describe('who drafts and edits', () => {
  it('the co-manager drafts and edits a plan', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { version } = await draftCharter(q, U.hana.id);
      expect(await q("update plan_version set content = $1, version = version + 1 where id = $2 returning version", [{ ...CONTENT, language: 'ar' }, version])).toHaveLength(1);
    });
  });

  it('the team and the sponsor cannot create, edit or point a plan at a version', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { doc, version } = await draftCharter(q);
      for (const user of [U.yousef, U.omar]) {
        await actAs(q, user.id);
        await expect(
          q("insert into plan_document (id, org_id, project_id, kind, created_by) values (app.uuidv7(), $1, $2, 'scope', $3)", [DEMO.org, DEMO.project, user.id]),
        ).rejects.toThrow(/row-level security/);
        await expect(
          q('insert into plan_version (id, org_id, project_id, document_id, number, content, summary, created_by) values (app.uuidv7(), $1, $2, $3, 2, $4, $5, $6)', [
            DEMO.org,
            DEMO.project,
            doc,
            CONTENT,
            SUMMARY,
            user.id,
          ]),
        ).rejects.toThrow(/row-level security/);
        expect(await q("update plan_version set content = '{}' where id = $1 returning id", [version])).toHaveLength(0);
        expect(await q('update plan_document set current_version_id = null where id = $1 returning id', [doc])).toHaveLength(0);
      }
    });
  });

  it('nobody can set the approved version, a version’s status or who approved it directly', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { doc, version } = await draftCharter(q);
      await expect(q('update plan_document set approved_version_id = $1 where id = $2', [version, doc])).rejects.toThrow(/permission denied/);
      await expect(q("update plan_version set status = 'approved' where id = $1", [version])).rejects.toThrow(/permission denied/);
      await expect(q('update plan_version set approved_by = $1 where id = $2', [U.layla.id, version])).rejects.toThrow(/permission denied/);
      await expect(
        q("insert into plan_version (id, org_id, project_id, document_id, number, content, summary, status, created_by, approved_by, approved_at) values (app.uuidv7(), $1, $2, $3, 2, $4, $5, 'approved', $6, $6, now())", [
          DEMO.org,
          DEMO.project,
          doc,
          CONTENT,
          SUMMARY,
          U.layla.id,
        ]),
      ).rejects.toThrow(/row-level security/);
    });
  });

  it('an approved version never changes, even for its manager or the database owner', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { version } = await draftCharter(q);
      await approve(q, version, await rowVersion(q, version), true);
      expect(await q("update plan_version set content = '{}' where id = $1 returning id", [version])).toHaveLength(0);
    });
    const owner = await Conn.open('owner');
    try {
      await owner.as(U.layla.id, DEMO.org, async (raw) => {
        const q = guarded(raw);
        const { version } = await draftCharter(q);
        await approve(q, version, await rowVersion(q, version), true);
        await expect(q("update plan_version set content = '{}' where id = $1", [version])).rejects.toThrow(/an approved version cannot change/);
      });
    } finally {
      await owner.close();
    }
  });

  it('a plan has at most one draft and one approved version at a time', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { doc } = await draftCharter(q);
      await expect(
        q('insert into plan_version (id, org_id, project_id, document_id, number, content, summary, created_by) values (app.uuidv7(), $1, $2, $3, 2, $4, $5, $6)', [
          DEMO.org,
          DEMO.project,
          doc,
          CONTENT,
          SUMMARY,
          U.layla.id,
        ]),
      ).rejects.toThrow(/plan_version_one_draft/);
    });
  });
});

describe('approving', () => {
  it('the co-manager cannot approve; the project manager can', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { version } = await draftCharter(q, U.hana.id);
      await expect(approve(q, version, await rowVersion(q, version), true)).rejects.toThrow(/only the project manager approves/);
      await actAs(q, U.layla.id);
      const [row] = await approve(q, version, await rowVersion(q, version), true);
      expect(Number(row!.version)).toBeGreaterThan(1);
      const [v] = await q('select status, approved_by from plan_version where id = $1', [version]);
      expect(v).toEqual({ status: 'approved', approved_by: U.layla.id });
    });
  });

  it('without a second opinion, approving needs the manager’s confirmation', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { version } = await draftCharter(q);
      await expect(approve(q, version, await rowVersion(q, version))).rejects.toThrow(/review_missing/);
      await approve(q, version, await rowVersion(q, version), true);
    });
  });

  it('is refused while a point of the latest second opinion is open or the review is still running', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { doc, version } = await draftCharter(q);
      const running = await review(q, doc, version, 'running');
      await expect(approve(q, version, await rowVersion(q, version))).rejects.toThrow(/review_running/);
      await q("update plan_run set status = 'succeeded' where id = $1", [running]);
      const c = await point(q, running, version);
      await expect(approve(q, version, await rowVersion(q, version), true)).rejects.toThrow(/review_open/);
      await expect(q("update plan_challenge set response = 'dismissed', responded_by = $1, responded_at = now() where id = $2", [U.layla.id, c])).rejects.toThrow(/check constraint/);
      await q("update plan_challenge set response = 'dismissed', reason = 'The client wrote it in the tender', responded_by = $1, responded_at = now() where id = $2", [U.layla.id, c]);
      await approve(q, version, await rowVersion(q, version));
    });
  });

  it('only the latest second opinion counts, and a stale row version is refused', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { doc, version } = await draftCharter(q);
      const first = await review(q, doc, version);
      await point(q, first, version);
      await review(q, doc, version);
      await expect(approve(q, version, (await rowVersion(q, version)) - 1)).rejects.toThrow(/version_conflict/);
      await approve(q, version, await rowVersion(q, version));
    });
  });

  it('approving a new version replaces the one before it', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { doc, version: v1 } = await draftCharter(q);
      await approve(q, v1, await rowVersion(q, v1), true);
      const [v2] = await q(
        'insert into plan_version (id, org_id, project_id, document_id, number, content, summary, created_by) values (app.uuidv7(), $1, $2, $3, 2, $4, $5, $6) returning id',
        [DEMO.org, DEMO.project, doc, CONTENT, SUMMARY, U.layla.id],
      );
      await approve(q, v2!.id as string, await rowVersion(q, v2!.id as string), true);
      const rows = await q('select number, status from plan_version where document_id = $1 order by number', [doc]);
      expect(rows).toEqual([
        { number: 1, status: 'superseded' },
        { number: 2, status: 'approved' },
      ]);
      const [d] = await q('select approved_version_id, current_version_id from plan_document where id = $1', [doc]);
      expect(d).toEqual({ approved_version_id: v2!.id, current_version_id: v2!.id });
    });
  });

  it('a version from another organisation is not found', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await expect(approve(q, OTHER.planVersion, 1, true)).rejects.toThrow(/plan not found/);
    });
  });

  it('an edit saved while the project manager approves is refused as a conflict, not approved unseen', async () => {
    const coManager = await Conn.open('app');
    const owner = await Conn.open('owner');
    const { doc, version } = await app.commitAs(U.layla.id, DEMO.org, (q) => draftCharter(q));
    try {
      const seen = await app.as(U.layla.id, DEMO.org, (q) => rowVersion(q, version));
      let approval: Promise<unknown> | undefined;
      await coManager.commitAs(U.hana.id, DEMO.org, async (q) => {
        const edited = await q("update plan_version set content = jsonb_set(content, '{sections,purpose,text}', to_jsonb($3::text)), version = version + 1 where id = $1 and version = $2 returning id", [
          version,
          seen,
          'An edit nobody reviewed',
        ]);
        expect(edited).toHaveLength(1);
        // The project manager approves the version both of them read, before the co-manager's edit is committed.
        approval = app.as(U.layla.id, DEMO.org, (q2) => approve(q2, version, seen, true));
        approval.catch(() => undefined);
        // Give the approval time to reach the version while the edit still holds it.
        await new Promise((resolve) => setTimeout(resolve, 300));
      });
      await expect(approval).rejects.toThrow(/version_conflict/);
    } finally {
      // Leave the demo as the other tests expect it: no charter, and nothing about it in the audit trail.
      await owner.commitAs(null, null, async (q) => {
        await q('delete from audit_event where subject_id = $1', [version]);
        await q('delete from plan_document where id = $1', [doc]);
      });
      await coManager.close();
      await owner.close();
    }
  });
});

describe('answering the second opinion', () => {
  it('an answer is kept as the person who gave it, and adjusting needs a reason', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { doc, version } = await draftCharter(q, U.hana.id);
      const c = await point(q, await review(q, doc, version), version);
      await expect(q("update plan_challenge set response = 'adjusted', responded_by = $1, responded_at = now() where id = $2", [U.hana.id, c])).rejects.toThrow(/check constraint/);
      await expect(q("update plan_challenge set response = 'accepted', responded_by = $1, responded_at = now() where id = $2", [U.layla.id, c])).rejects.toThrow(/row-level security/);
      await q("update plan_challenge set response = 'accepted', responded_by = $1, responded_at = now() where id = $2", [U.hana.id, c]);
    });
  });

  it('the team cannot answer', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { doc, version } = await draftCharter(q);
      const c = await point(q, await review(q, doc, version), version);
      await actAs(q, U.yousef.id);
      expect(await q("update plan_challenge set response = 'accepted', responded_by = $1, responded_at = now() where id = $2 returning id", [U.yousef.id, c])).toHaveLength(0);
    });
  });
});

describe('kickoff drafts', () => {
  it('a sent email no longer changes, and only the client email can be marked sent', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const [email] = await q("insert into kickoff_draft (id, org_id, project_id, kind, content, created_by) values (app.uuidv7(), $1, $2, 'client_email', $3, $4) returning id", [
        DEMO.org,
        DEMO.project,
        { language: 'en', subject: 'Kickoff', body: 'Hello', refs: [] },
        U.layla.id,
      ]);
      const [outline] = await q("insert into kickoff_draft (id, org_id, project_id, kind, content, created_by) values (app.uuidv7(), $1, $2, 'kickoff_outline', $3, $4) returning id", [
        DEMO.org,
        DEMO.project,
        { language: 'en', slides: [] },
        U.layla.id,
      ]);
      await expect(q('update kickoff_draft set sent_by = $1, sent_at = now() where id = $2', [U.layla.id, outline!.id])).rejects.toThrow(/check constraint/);
      await q('update kickoff_draft set sent_by = $1, sent_at = now() where id = $2', [U.layla.id, email!.id]);
      await expect(q("update kickoff_draft set content = '{}' where id = $1", [email!.id])).rejects.toThrow(/a sent email cannot change/);
    });
  });
});

describe('readiness', () => {
  it('the manager and co-manager mark items; the team and sponsor cannot', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q("insert into readiness_mark (id, org_id, project_id, key, status, note, marked_by) values (app.uuidv7(), $1, $2, 'handover', 'not_applicable', 'No handover in this contract', $3)", [
        DEMO.org,
        DEMO.project,
        U.hana.id,
      ]);
      for (const user of [U.yousef, U.omar]) {
        await actAs(q, user.id);
        await expect(
          q("insert into readiness_mark (id, org_id, project_id, key, status, note, marked_by) values (app.uuidv7(), $1, $2, 'lessons', 'ready', 'Done', $3)", [DEMO.org, DEMO.project, user.id]),
        ).rejects.toThrow(/row-level security/);
        expect(await q('delete from readiness_mark returning id')).toHaveLength(0);
      }
    });
  });

  it('our side of the project sees the marks and the evidence; the client and vendor do not', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await q("insert into readiness_mark (id, org_id, project_id, key, status, note, marked_by) values (app.uuidv7(), $1, $2, 'handover', 'not_applicable', 'No handover', $3)", [
        DEMO.org,
        DEMO.project,
        U.layla.id,
      ]);
      for (const user of [U.layla, U.hana, U.yousef, U.omar, U.faris, U.maha, U.noura]) {
        await actAs(q, user.id);
        expect([user.name, await count(q, 'select count(*) as n from readiness_mark')]).toEqual([user.name, 1]);
        const [e] = await q('select app.readiness_evidence($1) as e', [DEMO.project]);
        expect([user.name, e!.e === null]).toEqual([user.name, false]);
      }
      for (const user of [U.salma, U.rami]) {
        await actAs(q, user.id);
        expect([user.name, await count(q, 'select count(*) as n from readiness_mark')]).toEqual([user.name, 0]);
        const [e] = await q('select app.readiness_evidence($1) as e', [DEMO.project]);
        expect([user.name, e!.e]).toEqual([user.name, null]);
      }
      await actAs(q, U.layla.id);
      const [other] = await q('select app.readiness_evidence($1) as e', [OTHER.project]);
      expect(other!.e).toBeNull();
    });
  });

  it('the evidence holds counts and approved summaries only', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      // On the demo's own day none of its open decisions is late yet.
      const before = (await q("select app.readiness_evidence($1, '2027-03-10') as e", [DEMO.project]))[0]!.e as Record<string, unknown>;
      expect(before).toEqual({
        reading: { finished: true, proposed: 1, confirmed: 0 },
        findings: { open: 1, total: 1 },
        questions: { open: 1, total: 1 },
        sponsorNamed: true,
        clientEmailSent: false,
        approved: {},
        acceptances: { recorded: 0, waiting: 0 },
        payments: { due: 0, sent: 0 },
        // From step 3b, counts read from the live registers (none started on the demo), the seeded decision decided.
        registers: {
          partiesWithoutStakeholder: 3,
          deliverables: 0,
          deliverablesWithoutOneAccountable: 0,
          risks: 0,
          openRisksWithoutOwnerOrResponse: 0,
          openRisksWithoutReviewDate: 0,
          openRisksPastReview: 0,
          partiesNotReached: 2,
          decisionsDecided: 1,
          decisionsOpenPastDate: 0,
          changes: 0,
          changesSent: 0,
          requestsOpenPastDate: 0,
          requestsOpenWithoutDate: 0,
        },
        // From Phase 5a: the parties owed a milestone, those a pack was ever prepared for, and the closure packs they accepted or signed.
        handover: { owed: 1, prepared: 0, answered: [] },
      });
      await q("update contract_item set review_status = 'confirmed', reviewed_by = $1, reviewed_at = now() where id = $2", [U.layla.id, READING.item]);
      const { version } = await draftCharter(q);
      await approve(q, version, await rowVersion(q, version), true);
      await q("insert into kickoff_draft (id, org_id, project_id, kind, content, created_by, sent_by, sent_at) values (app.uuidv7(), $1, $2, 'client_email', '{}', $3, null, null)", [
        DEMO.org,
        DEMO.project,
        U.layla.id,
      ]);
      await q("update kickoff_draft set sent_by = $1, sent_at = now() where kind = 'client_email'", [U.layla.id]);
      await actAs(q, U.noura.id);
      const after = (await q('select app.readiness_evidence($1) as e', [DEMO.project]))[0]!.e as Record<string, unknown>;
      expect(after).toMatchObject({ reading: { finished: true, proposed: 0, confirmed: 1 }, clientEmailSent: true, approved: { charter: SUMMARY } });
      expect(JSON.stringify(after)).not.toContain('secret');
    });
  });
});

describe('moving stage', () => {
  it('the project manager moves the project; nobody else can', async () => {
    await app.as(U.hana.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const v = Number((await q('select version from project where id = $1', [DEMO.project]))[0]!.version);
      for (const user of [U.hana, U.yousef, U.omar, U.faris, U.noura]) {
        await actAs(q, user.id);
        await expect(q("select app.set_stage($1, 'planning', $2)", [DEMO.project, v])).rejects.toThrow(/only the project manager moves the project/);
      }
      await actAs(q, U.salma.id);
      await expect(q("select app.set_stage($1, 'planning', $2)", [DEMO.project, v])).rejects.toThrow(/only the project manager|project not found/);
      await actAs(q, U.layla.id);
      await expect(q("select app.set_stage($1, 'planning', $2)", [DEMO.project, v - 1])).rejects.toThrow(/version_conflict/);
      const [row] = await q("select app.set_stage($1, 'planning', $2) as version", [DEMO.project, v]);
      expect(Number(row!.version)).toBe(v + 1);
      expect((await q('select phase from project where id = $1', [DEMO.project]))[0]!.phase).toBe('planning');
    });
  });
});

describe('the day a stage was left (migration 0207)', () => {
  /** A move as the trail has had it since before it kept the day. */
  const before = (from: string, to: string, at: string) => [DEMO.org, DEMO.project, U.layla.id, { from, to }, at];
  const moved = async (all: unknown[][]) => {
    const owner = await Conn.open('owner');
    try {
      await owner.commitAs(null, null, async (q) => {
        await q("delete from audit_event where project_id = $1 and action = 'project.stage'", [DEMO.project]);
        for (const one of all) await q("insert into audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details, at) values (app.uuidv7(), $1, $2, $3, 'project.stage', 'project', $2, $4, $5)", one);
      });
    } finally {
      await owner.close();
    }
  };
  const left = async (q: Query) => (await q('select stage, left_on::text as day from app.stages_left($1)', [DEMO.project])).map((r) => [r.stage, r.day]);
  const go = async (q: Query, to: string, today: string) => {
    await q("select set_config('app.today', $1, true)", [today]);
    const v = Number((await q('select version from project where id = $1', [DEMO.project]))[0]!.version);
    await q('select app.set_stage($1, $2, $3)', [DEMO.project, to, v]);
  };

  it('is the last day the project moved on from it, and only of the stages behind the one it is in', async () => {
    // Late in the evening in London it was the next day in Riyadh. Planning was left, gone back to, and left again.
    await moved([before('initiating', 'planning', '2026-10-01T22:30:00Z'), before('planning', 'executing', '2026-10-20T09:00:00Z'), before('executing', 'planning', '2026-10-25T09:00:00Z'), before('planning', 'executing', '2026-11-02T09:00:00Z')]);
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      // It stands in Starting up, whatever it was moved on from before.
      expect(await left(q)).toEqual([]);
      const real = String((await q("select (now() at time zone 'Asia/Riyadh')::date::text as d"))[0]!.d);
      await go(q, 'closing', real);
      // Delivering was gone back from and then skipped, so no day is told of it; the move to Closing left Starting up again.
      expect(await left(q)).toEqual([
        ['initiating', real],
        ['planning', '2026-11-02'],
      ]);
    });
  });

  it('is the project’s day, also for a move from before the trail kept it', async () => {
    await moved([before('initiating', 'planning', '2026-10-01T22:30:00Z')]);
    const owner = await Conn.open('owner');
    try {
      await owner.commitAs(null, null, (q) => q("update project set phase = 'planning' where id = $1", [DEMO.project]));
      await app.as(U.layla.id, DEMO.org, async (q) => expect(await left(q)).toEqual([['initiating', '2026-10-02']]));
    } finally {
      await owner.commitAs(null, null, (q) => q("update project set phase = 'initiating' where id = $1", [DEMO.project]));
      await owner.close();
    }
  });

  it('is told, without who moved it, to whoever reads the checks, and to nobody else', async () => {
    await moved([]);
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      await go(q, 'planning', '2027-03-12');
      const rows = await q('select * from app.stages_left($1)', [DEMO.project]);
      expect(rows.map((row) => Object.keys(row))).toEqual([['stage', 'left_on']]);
      for (const who of [U.layla, U.hana, U.yousef, U.omar, U.faris]) {
        await actAs(q, who.id);
        expect(await left(q), who.name).toEqual([['initiating', '2027-03-12']]);
      }
      await actAs(q, U.salma.id);
      expect(await left(q), 'the client’s representative').toEqual([]);
    });
    await app.as(OTHER.pm.id, OTHER.org, async (q) => expect(await left(q), 'another organisation').toEqual([]));
  });
});

describe('the audit trail', () => {
  it('records drafts, edits, approvals, answers, sent emails, marks and stage moves, without their words', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      const { doc, version } = await draftCharter(q);
      await q('update plan_version set content = $1, version = version + 1 where id = $2', [{ ...CONTENT, language: 'ar' }, version]);
      const run = await review(q, doc, version);
      const c = await point(q, run, version);
      await q("update plan_challenge set response = 'dismissed', reason = 'A secret reason', responded_by = $1, responded_at = now() where id = $2", [U.layla.id, c]);
      await approve(q, version, await rowVersion(q, version));
      const [email] = await q("insert into kickoff_draft (id, org_id, project_id, kind, content, created_by) values (app.uuidv7(), $1, $2, 'client_email', $3, $4) returning id", [
        DEMO.org,
        DEMO.project,
        { language: 'en', subject: 'A secret subject', body: 'A secret body', refs: [] },
        U.layla.id,
      ]);
      await q('update kickoff_draft set sent_by = $1, sent_at = now() where id = $2', [U.layla.id, email!.id]);
      await q("insert into readiness_mark (id, org_id, project_id, key, status, note, marked_by) values (app.uuidv7(), $1, $2, 'lessons', 'ready', 'A secret note', $3)", [
        DEMO.org,
        DEMO.project,
        U.layla.id,
      ]);
      const v = Number((await q('select version from project where id = $1', [DEMO.project]))[0]!.version);
      await q("select app.set_stage($1, 'planning', $2)", [DEMO.project, v]);
      // The organisation's owner reads the audit trail.
      await actAs(q, U.faris.id);
      // All in one transaction, so at one time: what was written first is told by its command, since two ids of one millisecond stand either way.
      const rows = await q("select action, details from audit_event where org_id = $1 and action ~ '^(plan|kickoff|readiness|project\\.stage)' order by at, cmin::text::bigint", [DEMO.org]);
      expect(rows.map((r) => r.action)).toEqual([
        'plan.draft',
        'plan.edit',
        'plan_run.challenge',
        'plan_challenge.dismiss',
        'plan.approve',
        'kickoff_draft.draft',
        'kickoff_draft.sent',
        'readiness.mark',
        'project.stage',
      ]);
      expect(JSON.stringify(rows)).not.toMatch(/secret/i);
    });
  });
});

describe('the job queue', () => {
  it('accepts the plan-set jobs', async () => {
    await app.as(U.layla.id, DEMO.org, async (raw) => {
      const q = guarded(raw);
      for (const kind of ['draft_plan', 'challenge_plan', 'draft_kickoff']) {
        await q('insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), $1, $2, app.uuidv7(), $3)', [DEMO.org, kind, U.layla.id]);
      }
      await expect(q("insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), $1, 'send_email', app.uuidv7(), $2)", [DEMO.org, U.layla.id])).rejects.toThrow(
        /job_kind_check/,
      );
    });
  });
});
