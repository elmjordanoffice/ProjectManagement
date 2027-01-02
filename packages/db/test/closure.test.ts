/**
 * The closure pack at the database (docs/closure-and-portfolio.md sections 4, 8 and 10; migration 0108): who
 * reads and writes a pack, its items, its links and its package, for every role; what a pack may hold, read
 * from the records themselves; the approval binding every item's identity and every flagged item included on
 * purpose; export, links and "Mark as sent" refused once an item changed; the share refusals; the party's
 * answer and the project manager's; one live pack per party; the link, which outlives archiving and opens
 * nothing else; and the read-only guard on an archived project.
 *
 * On the demo's Qamar patient portal, with two files added to its archive for the test: one shared with Qamar
 * Health Cluster, which a pack proposes, and one the client never had, which is flagged.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Conn, DEMO, OTHER, U, prepareTestDatabase, type Query } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';

let owner: Conn;
let app: Conn;
const P = DEMO.project;
const ORG = DEMO.org;
const CLIENT = DEMO.partyClient;
const key = (c: string) => `${ORG}/${c.repeat(64)}`;

/** Runs one statement in a savepoint and gives its refusal's message, or null when it was allowed. */
async function attempt(q: Query, text: string, params: unknown[] = []): Promise<string | null> {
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

const FILES = { shared: '', unshared: '' };

async function addFile(c: string, title: string, parties: string[]): Promise<string> {
  const f = { fileKey: key(c), sha256: c.repeat(64), fileName: `${title}.pdf`, size: 10, contentType: 'application/pdf', textState: 'text', kind: 'deliverable', title, lifecycle: 'approved', tags: [], roles: [], parties };
  return app.commitAs(U.layla.id, ORG, async (q) => (await q('select app.add_archive_file($1, $2::jsonb) as id', [P, JSON.stringify(f)]))[0]!.id as string);
}

/** The pack's content as the server composes it: the items it holds, each with its identity. */
async function composeContent(q: Query, pack: string, included: string[] = [], payments: unknown[] = []): Promise<void> {
  const items = await q('select item_type as type, item_id::text as id, identity::text as identity from closure_pack_item where pack_id = $1 order by place', [pack]);
  await q("update outgoing set content = jsonb_build_object('kind', 'closure_pack', 'items', $2::jsonb, 'payments', $4::jsonb, 'open', '[]'::jsonb, 'includedOnPurpose', $3::jsonb), updated_at = now(), version = version + 1 where id = $1", [
    pack,
    JSON.stringify(items),
    JSON.stringify(included),
    JSON.stringify(payments),
  ]);
}

const version = async (q: Query, id: string) => (await q('select version from outgoing where id = $1', [id]))[0]!.version as number;

/** Prepares a pack for Qamar as Layla Haddad and picks both files; commits. Returns its id. */
async function preparedPack(): Promise<string> {
  return app.commitAs(U.layla.id, ORG, async (q) => {
    const id = (await q("select app.prepare_closure_pack($1, $2, 'Closure pack', 'en', null) as id", [P, CLIENT]))[0]!.id as string;
    await q('select app.set_pack_items($1, $2, $3::jsonb)', [id, await version(q, id), JSON.stringify([{ type: 'file', id: FILES.shared }, { type: 'file', id: FILES.unshared }])]);
    return id;
  });
}

const RECIPIENTS = JSON.stringify([{ name: 'Salma Rahman', party: 'Qamar Health Cluster', personId: DEMO.people.salma, partyId: CLIENT }]);
/** Marks an approved pack sent to Salma Rahman, shared with the roles given. */
const markSent = async (q: Query, id: string, roles: string[]) =>
  q('select app.mark_outgoing_sent($1, $2, current_date, $3::project_role[], null, null, $4::jsonb)', [id, await version(q, id), roles, RECIPIENTS]);

beforeAll(async () => {
  await prepareTestDatabase();
  owner = await Conn.open('owner');
  app = await Conn.open('app');
  await owner.commitAs(null, null, async (q) => {
    const c = { query: (text: string, params?: unknown[]) => q(text, params) } as unknown as Parameters<typeof addObserver>[0];
    await addObserver(c);
  });
  FILES.shared = await addFile('a', 'User guide', [CLIENT]);
  FILES.unshared = await addFile('b', 'Site photo', []);
}, 60_000);
afterAll(async () => {
  await owner?.close();
  await app?.close();
});

const ROLES = {
  manager: U.layla.id,
  co_manager: U.hana.id,
  team: U.yousef.id,
  sponsor: U.omar.id,
  client_rep: U.salma.id,
  vendor_rep: U.rami.id,
  observer: OBSERVER.id,
  owner: U.faris.id,
  admin: U.maha.id,
  portfolio_lead: U.noura.id,
} as const;
type Role = keyof typeof ROLES;
const EVERYONE = Object.keys(ROLES) as Role[];

describe('preparing and picking', () => {
  it('lets only the managers prepare a pack, for a party owed a milestone, one live pack per party', async () => {
    for (const who of EVERYONE) {
      const refusal = await app.as(ROLES[who], ORG, (q) => attempt(q, "select app.prepare_closure_pack($1, $2, 'Closure pack', 'en', null)", [P, CLIENT]));
      expect([who, refusal === null]).toEqual([who, who === 'manager' || who === 'co_manager']);
    }
    // Bayan Hosting, the vendor, is owed no milestone: nothing to hand over to it.
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await attempt(q, "select app.prepare_closure_pack($1, $2, 'Closure pack', 'en', null)", [P, DEMO.partyVendor])).toMatch(/notOwed/);
      await q("select app.prepare_closure_pack($1, $2, 'Closure pack', 'en', null)", [P, CLIENT]);
      expect(await attempt(q, "select app.prepare_closure_pack($1, $2, 'Closure pack', 'en', null)", [P, CLIENT])).toMatch(/packLive/);
      // Another organisation's project is not found.
      expect(await attempt(q, "select app.prepare_closure_pack($1, $2, 'Closure pack', 'en', null)", [OTHER.project, OTHER.clientParty])).toMatch(/not found/);
    });
  });

  it('asks for an answer 10 working days after the project’s day, numbered for the party', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await q("select set_config('app.today', '2027-03-10', true)");
      const id = (await q("select app.prepare_closure_pack($1, $2, 'Closure pack', 'en', null) as id", [P, CLIENT]))[0]!.id as string;
      const [row] = await q('select c.number, c.answer_by::text as answer_by, c.letter_from, o.kind::text as kind, o.status::text as status from closure_pack c join outgoing o on o.id = c.outgoing_id where c.outgoing_id = $1', [id]);
      // Wednesday 10 March 2027 on a Sunday-to-Thursday week: ten working days later is Wednesday 24 March.
      expect(row).toEqual({ number: 1, answer_by: '2027-03-24', letter_from: 'code', kind: 'closure_pack', status: 'draft' });
    });
  });

  it('holds only what a pack may hold, each read from the record itself, a file the party never had flagged', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      const id = (await q("select app.prepare_closure_pack($1, $2, 'Closure pack', 'en', null) as id", [P, CLIENT]))[0]!.id as string;
      await q('select app.set_pack_items($1, $2, $3::jsonb)', [id, await version(q, id), JSON.stringify([{ type: 'file', id: FILES.shared }, { type: 'file', id: FILES.unshared }])]);
      const items = await q('select item_id::text as id, title, identity::text as identity, shared_before, flagged, lifecycle from closure_pack_item where pack_id = $1 order by place', [id]);
      expect(items).toEqual([
        { id: FILES.shared, title: 'User guide', identity: 'a'.repeat(64), shared_before: true, flagged: false, lifecycle: 'approved' },
        { id: FILES.unshared, title: 'Site photo', identity: 'b'.repeat(64), shared_before: false, flagged: true, lifecycle: 'approved' },
      ]);
      // A source with no stored file, a file of another project, an item of no known kind and a pack itself are refused.
      for (const bad of [{ type: 'source', id: DEMO.docContract }, { type: 'file', id: OTHER.doc }, { type: 'register', id: FILES.shared }, { type: 'outgoing', id }]) {
        expect([bad.type, await attempt(q, 'select app.set_pack_items($1, $2, $3::jsonb)', [id, await version(q, id), JSON.stringify([bad])])]).toEqual([bad.type, expect.stringMatching(/unknownItem/)]);
      }
      // The app role writes no item directly, only through the function.
      expect(await attempt(q, "insert into closure_pack_item (id, org_id, project_id, pack_id, place, item_type, item_id, identity, title, kind, lifecycle, dated_on, shared_before, flagged) values (app.uuidv7(), $1, $2, $3, 9, 'file', $4, repeat('c', 64), 'Forged', 'other', 'received', current_date, true, false)", [ORG, P, id, FILES.unshared])).toMatch(/permission denied/);
    });
  });

  it('tells the managers alone what a pack may hold, by the same facts picking reads, so nothing is offered that picking would refuse', async () => {
    const offerable = (q: Query) =>
      q(
        `select app.pack_offerable($1, $2, 'file', $3) as shared, app.pack_offerable($1, $2, 'file', $4) as unshared,
                app.pack_offerable($1, $2, 'source', $5) as contract, app.pack_offerable($1, $2, 'file', $6) as other`,
        [P, CLIENT, FILES.shared, FILES.unshared, DEMO.docContract, OTHER.doc],
      );
    for (const who of EVERYONE) {
      await app.as(ROLES[who], ORG, async (q) => {
        const manages = who === 'manager' || who === 'co_manager';
        // The contract as seeded has no stored file, and a file of another organisation is no item of this project.
        expect([who, await offerable(q)]).toEqual([who, [{ shared: manages, unshared: manages, contract: false, other: false }]]);
      });
    }
  });
});

describe('approval binds the items', () => {
  it('refuses approval until the flagged file is included on purpose, and when the content does not list the items held', async () => {
    const id = await preparedPack();
    await app.as(U.layla.id, ORG, async (q) => {
      await composeContent(q, id);
      expect(await attempt(q, 'select app.approve_outgoing($1, $2)', [id, await version(q, id)])).toMatch(/flaggedNotIncluded/);
      await q("update outgoing set content = jsonb_set(content, '{items}', '[]'::jsonb), version = version + 1 where id = $1", [id]);
      expect(await attempt(q, 'select app.approve_outgoing($1, $2)', [id, await version(q, id)])).toMatch(/itemsChanged/);
      await composeContent(q, id, [FILES.unshared]);
      // The co-manager prepares and edits, never approves.
      expect(await attempt(q, 'select app.approve_outgoing($1, $2)', [id, await version(q, id)])).toBeNull();
    });
    await app.as(U.hana.id, ORG, async (q) => {
      await composeContent(q, id, [FILES.unshared]);
      expect(await attempt(q, 'select app.approve_outgoing($1, $2)', [id, await version(q, id)])).toMatch(/only the project manager approves/);
    });
    await owner.commitAs(null, null, (q) => q("update outgoing set status = 'cancelled', version = version + 1 where id = $1", [id]));
  });

  it('refuses export, the link, the package and Mark as sent once a picked file is gone, naming it, and every item changes only while a draft', async () => {
    const id = await preparedPack();
    await app.commitAs(U.layla.id, ORG, async (q) => {
      await composeContent(q, id, [FILES.unshared]);
      await q('select app.approve_outgoing($1, $2)', [id, await version(q, id)]);
    });
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await q('select app.pack_items_hold($1) as changed', [id])).toEqual([{ changed: null }]);
      expect(await attempt(q, 'delete from closure_pack_item where pack_id = $1', [id])).toMatch(/permission denied|only a draft/);
    });
    // The file gone from the archive (as the owner, past every rule): each way out names it.
    await owner.as(null, null, async (q) => {
      await q('update source_document set sha256 = repeat($2, 64) where id = $1', [FILES.unshared, 'e']);
      await q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [U.layla.id, ORG]);
      expect(await q('select app.pack_items_hold($1) as changed', [id])).toEqual([{ changed: 'Site photo' }]);
      expect(await attempt(q, "select app.mark_outgoing_sent($1, $2, current_date, '{}'::project_role[], null, null, $3::jsonb)", [id, await version(q, id), RECIPIENTS])).toMatch(/itemChanged/);
      expect(await attempt(q, 'select * from app.make_pack_link($1, $2, 30)', [id, randomBytes(32).toString('base64url')])).toMatch(/itemChanged/);
      expect(await attempt(q, "select app.request_pack_export($1, 'en')", [id])).toMatch(/itemChanged/);
    });
    await owner.commitAs(null, null, (q) => q("update outgoing set status = 'cancelled', version = version + 1 where id = $1", [id]));
  });
});

describe('who reads a pack, and who sends and answers it', () => {
  let pack = '';
  let token = '';

  // Approved with the flagged file included on purpose, holding a payment request's line.
  beforeAll(async () => {
    pack = await preparedPack();
    await app.commitAs(U.layla.id, ORG, async (q) => {
      await composeContent(q, pack, [FILES.unshared], [{ id: OTHER.outgoing }]);
      await q('select app.approve_outgoing($1, $2)', [pack, await version(q, pack)]);
    });
  });

  it('keeps no file of a cancelled one (migration 0216)', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      const files = async () => (await q('select id from paper_file where outgoing_id = $1', [pack])).length;
      await q("select app.keep_paper($1, null, (select approval_id from app.kept_paper($1, null, 'pdf', 'en', null)), 'pdf', 'en', null, $2, $3)", [pack, key('1'), '1'.repeat(64)]);
      expect(await files()).toBe(1);
      await q('select app.cancel_outgoing($1, $2)', [pack, await version(q, pack)]);
      expect(await files()).toBe(0);
    });
  });

  it('refuses ticking the team or observers for a pack holding payments, or files shared with neither, allows the sponsor, and needs recipients of the party', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await q('select role::text as role, reason from app.report_share_refusals($1)', [pack])).toEqual([
        { role: 'team', reason: 'items' },
        { role: 'team', reason: 'payments' },
        { role: 'observer', reason: 'items' },
        { role: 'observer', reason: 'payments' },
      ]);
      expect(await attempt(q, 'select app.mark_outgoing_sent($1, $2, current_date, $3::project_role[], null, null, $4::jsonb)', [pack, await version(q, pack), ['team'], RECIPIENTS])).toMatch(/shareRefused/);
      expect(await attempt(q, "select app.mark_outgoing_sent($1, $2, current_date, '{}'::project_role[], null, null, null)", [pack, await version(q, pack)])).toMatch(/recipientsRequired/);
      const rami = JSON.stringify([{ name: 'Rami Aoun', party: 'Bayan Hosting', partyId: DEMO.partyVendor }]);
      expect(await attempt(q, "select app.mark_outgoing_sent($1, $2, current_date, '{}'::project_role[], null, null, $3::jsonb)", [pack, await version(q, pack), rami])).toMatch(/badRecipients/);
    });
    await app.commitAs(U.layla.id, ORG, (q) => markSent(q, pack, ['sponsor']));
    token = randomBytes(32).toString('base64url');
    await app.commitAs(U.layla.id, ORG, (q) => q('select * from app.make_pack_link($1, $2, 30)', [pack, token]));
    await app.commitAs(U.layla.id, ORG, (q) => q("select app.request_pack_export($1, 'en')", [pack]));
  });

  it('gives the tables to the managers alone, for every role', async () => {
    for (const who of EVERYONE) {
      await app.as(ROLES[who], ORG, async (q) => {
        const counts = [];
        for (const table of ['closure_pack', 'closure_pack_item', 'closure_pack_link', 'closure_pack_export']) {
          counts.push(Number((await q(`select count(*) as n from ${table} where org_id = $1`, [ORG]))[0]!.n) > 0);
        }
        const manages = who === 'manager' || who === 'co_manager';
        // The export is its asker's: the co-manager reads the pack, its items and links, not the project manager's package.
        expect([who, counts]).toEqual([who, [manages, manages, manages, who === 'manager']]);
      });
    }
  });

  it('gives a sent pack’s items to its party and to the roles ticked, through the pack, without changing the item’s own sharing', async () => {
    for (const who of EVERYONE) {
      await app.as(ROLES[who], ORG, async (q) => {
        const items = await q('select item_id::text as id from app.pack_items($1)', [pack]);
        const reads = ['manager', 'co_manager', 'sponsor', 'client_rep'].includes(who);
        expect([who, items.length]).toEqual([who, reads ? 2 : 0]);
      });
    }
    await app.as(U.salma.id, ORG, async (q) => {
      const item = (await q('select id from app.pack_items($1) where item_id = $2', [pack, FILES.unshared]))[0]!.id as string;
      const [access] = await q('select item_type, file_key, file_name from app.pack_item_access($1, $2)', [pack, item]);
      expect(access).toEqual({ item_type: 'file', file_key: key('b'), file_name: 'Site photo.pdf' });
      // The photo's own sharing is unchanged: Documents does not list it for Salma.
      expect(await q("select id from app.archive_items($1) where item_type = 'file' and id = $2", [P, FILES.unshared])).toEqual([]);
      expect(await q('select app.document_access($1) as a', [FILES.unshared])).toEqual([{ a: 'none' }]);
    });
    for (const who of ['team', 'vendor_rep', 'observer', 'owner', 'portfolio_lead'] as const) {
      await app.as(ROLES[who], ORG, async (q) => {
        const item = (await owner.as(null, null, (o) => o('select id from closure_pack_item where pack_id = $1 limit 1', [pack])))[0]!.id as string;
        // Nothing for anyone who does not read the pack, and nothing named: not the item, not whether it changed.
        expect([who, await q('select * from app.pack_item_access($1, $2)', [pack, item]), await q('select app.pack_items_hold($1) as changed', [pack])]).toEqual([who, [], [{ changed: null }]]);
      });
    }
  });

  it('keeps the first file made of its approval, for whoever may take the pack along and for nobody else, and lets every other file go (migration 0216)', async () => {
    const kept = (q: Query, answer: string | null = null, t: string | null = null) =>
      q("select approval_id, file_key from app.kept_paper($1, $2, 'pdf', 'en', $3)", [t ? null : pack, t, answer]);
    const keep = async (q: Query, c: string, { approval, t = null, answer = null, k = key(c) }: { approval: string; t?: string | null; answer?: string | null; k?: string }) =>
      (await q("select app.keep_paper($1, $2, $3, 'pdf', 'en', $4, $5, $6) as key", [t ? null : pack, t, approval, answer, k, c.repeat(64)]))[0]!.key;
    const gone = async (k: string) => (await owner.as(null, null, (o) => o('select 1 as n from conversation_file_removed where file_key = $1', [k]))).length > 0;
    const approval = (await owner.as(null, null, (o) => o('select id from outgoing_approval where outgoing_id = $1 order by approved_at desc limit 1', [pack])))[0]!.id as string;

    // Nothing for whoever doesn't read the pack: not the approval, and nothing is kept for them.
    for (const who of EVERYONE) {
      await app.as(ROLES[who], ORG, async (q) => {
        const reads = ['manager', 'co_manager', 'sponsor', 'client_rep'].includes(who);
        expect([who, await kept(q)]).toEqual([who, reads ? [{ approval_id: approval, file_key: null }] : []]);
        expect([who, await keep(q, '1', { approval })]).toEqual([who, reads ? key('1') : null]);
      });
    }
    await app.as(OTHER.pm.id, OTHER.org, async (q) => expect([await kept(q), await keep(q, '1', { approval })]).toEqual([[], null]));

    // The client took it along first: it is what the manager and the link give from then on, and what they made leaves storage.
    await app.commitAs(U.salma.id, ORG, async (q) => expect(await keep(q, '1', { approval })).toBe(key('1')));
    await app.commitAs(U.layla.id, ORG, async (q) => {
      expect(await keep(q, '2', { approval })).toBe(key('1'));
      expect(await kept(q)).toEqual([{ approval_id: approval, file_key: key('1') }]);
      // Of an answer it is another paper, which stands beside the one that was sent.
      expect(await keep(q, '3', { approval, answer: 'a'.repeat(64) })).toBe(key('3'));
      expect(await kept(q, 'a'.repeat(64))).toEqual([{ approval_id: approval, file_key: key('3') }]);
      expect(await attempt(q, "select app.keep_paper($1, null, $2, 'docx', 'en', null, $3, $4)", [pack, approval, `${OTHER.org}/${'4'.repeat(64)}`, '4'.repeat(64)])).toMatch(/not a file of this organisation/);
      // Under an approval that stands no more, none is kept.
      expect(await keep(q, '4', { approval: OTHER.approval })).toBeNull();
    });
    await app.commitAs(null, null, async (q) => expect([await kept(q, null, token), await keep(q, '5', { approval, t: token })]).toEqual([[{ approval_id: approval, file_key: key('1') }], key('1')]));
    await app.as(null, null, async (q) => expect(await kept(q, null, randomBytes(32).toString('base64url'))).toEqual([]));
    expect([await gone(key('1')), await gone(key('2')), await gone(key('5'))]).toEqual([false, true, true]);
    // The rows themselves are the managers' alone.
    for (const who of EVERYONE) await app.as(ROLES[who], ORG, async (q) => expect([who, (await q('select id from paper_file where outgoing_id = $1', [pack])).length]).toEqual([who, ['manager', 'co_manager'].includes(who) ? 2 : 0]));

    // Approved again: its files go, and leave storage.
    await owner.as(null, null, async (o) => {
      await o("insert into outgoing_approval (id, org_id, project_id, outgoing_id, content_hash, approved_by, approved_at) select app.uuidv7(), org_id, project_id, id, content_hash, created_by, now() from outgoing where id = $1", [pack]);
      expect(await o('select id from paper_file where outgoing_id = $1', [pack])).toEqual([]);
      expect(await o('select file_key from conversation_file_removed where file_key = any($1) order by 1', [[key('1'), key('3')]])).toEqual([{ file_key: key('1') }, { file_key: key('3') }]);
    });
  });

  it('lets only the party answer in the app, and only the project manager record a paper answer', async () => {
    for (const who of EVERYONE.filter((w) => w !== 'client_rep')) {
      await app.as(ROLES[who], ORG, async (q) => {
        expect([who, await attempt(q, 'select app.answer_closure_pack($1, true, null)', [pack])]).toEqual([who, expect.stringMatching(/only the party|not found/)]);
      });
    }
    for (const who of EVERYONE.filter((w) => w !== 'manager')) {
      await app.as(ROLES[who], ORG, async (q) => {
        const v = (await owner.as(null, null, (o) => o('select version from outgoing where id = $1', [pack])))[0]!.version as number;
        expect([who, await attempt(q, "select app.record_pack_answer($1, $2, true, current_date, null)", [pack, v])]).toEqual([who, expect.stringMatching(/only the project manager|not found/)]);
      });
    }
    await app.as(U.salma.id, ORG, async (q) => {
      // Returning it needs a reason.
      expect(await attempt(q, 'select app.answer_closure_pack($1, false, null)', [pack])).toMatch(/reasonNeeded/);
      await q('select app.answer_closure_pack($1, false, $2)', [pack, 'The user guide has no Arabic edition.']);
      // Read in Salma's own transaction, through what she reads: the outcome on the sent document.
      expect(await q('select outcome::text as outcome from app.shared_outgoing($1) where id = $2', [P, pack])).toEqual([{ outcome: 'declined' }]);
    });
  });

  it('gives readiness the party’s acceptance once a pack is accepted, and records an answer once', async () => {
    await app.commitAs(U.salma.id, ORG, async (q) => {
      // An acceptance may carry exceptions, no longer than a reason may be.
      expect(await attempt(q, 'select app.answer_closure_pack($1, true, $2)', [pack, 'x'.repeat(1001)])).toMatch(/reasonNeeded/);
      return q('select app.answer_closure_pack($1, true, $2)', [pack, ' The Arabic user guide follows in April. ']);
    });
    const [row] = await owner.as(null, null, (o) => o('select o.outcome::text as outcome, o.outcome_by, c.answer_via, c.answer_reason, c.settled from outgoing o join closure_pack c on c.outgoing_id = o.id where o.id = $1', [pack]));
    expect(row).toEqual({ outcome: 'signed', outcome_by: U.salma.id, answer_via: 'app', answer_reason: 'The Arabic user guide follows in April.', settled: true });
    // How it was answered is told to whoever reads the pack, and to no one else.
    for (const who of EVERYONE) {
      await app.as(ROLES[who], ORG, async (q) => {
        const answer = await q('select via, by_name, by_role, reason from app.pack_answer($1)', [pack]);
        const reads = ['manager', 'co_manager', 'sponsor', 'client_rep'].includes(who);
        expect([who, answer]).toEqual([who, reads ? [{ via: 'app', by_name: 'Salma Rahman', by_role: 'Director of digital health', reason: 'The Arabic user guide follows in April.' }] : []]);
      });
    }
    await app.as(U.layla.id, ORG, async (q) => {
      const [{ e }] = (await q('select app.readiness_evidence($1) as e', [P])) as [{ e: { handover: { owed: number; answered: { party: string; via: string }[] } } }];
      expect(e.handover).toMatchObject({ owed: 1, answered: [{ party: 'Qamar Health Cluster', via: 'app' }] });
      // Answered once.
      expect(await attempt(q, "select app.record_pack_answer($1, $2, true, current_date, null)", [pack, await version(q, pack)])).toMatch(/alreadyAnswered/);
    });
  });

  it('says the answer to whoever holds the link, and lets only a manager make a task of what it was accepted with, once', async () => {
    const answer = (t: string) => app.as(null, null, (q) => q('select outcome, via, by_name, reason from app.pack_link_answer($1)', [t]));
    expect(await answer(token)).toEqual([{ outcome: 'signed', via: 'app', by_name: 'Salma Rahman', reason: 'The Arabic user guide follows in April.' }]);
    expect(await answer(randomBytes(32).toString('base64url'))).toEqual([]);
    const [{ id: task }] = (await owner.as(null, null, (o) => o('select id from plan_task where project_id = $1 order by id limit 1', [P]))) as [{ id: string }];
    for (const who of EVERYONE.filter((w) => w !== 'manager' && w !== 'co_manager')) {
      await app.as(ROLES[who], ORG, async (q) => expect([who, await attempt(q, 'select app.make_exceptions_a_task($1, $2)', [pack, task])]).toEqual([who, expect.stringMatching(/pack not found/)]));
    }
    await app.as(U.hana.id, ORG, async (q) => {
      expect(await attempt(q, 'select app.make_exceptions_a_task($1, $2)', [pack, randomUUID()])).toMatch(/task not found/);
      await q('select app.make_exceptions_a_task($1, $2)', [pack, task]);
      expect(await q('select exceptions_task_id from closure_pack where outgoing_id = $1', [pack])).toEqual([{ exceptions_task_id: task }]);
      expect(await attempt(q, 'select app.make_exceptions_a_task($1, $2)', [pack, task])).toMatch(/noLongerValid/);
    });
  });

  it('has the task made of its exceptions again once that is put back, unless another was made of them since', () =>
    app.as(U.layla.id, ORG, async (q) => {
      const made = async () => (await q('select exceptions_task_id as id from closure_pack where outgoing_id = $1', [pack]))[0]!.id as string | null;
      const create = async () =>
        (
          await q(
            `insert into plan_task (id, org_id, project_id, position, name, duration, created_by)
             select app.uuidv7(), $1, $2, max(position) + 1024, 'The Arabic user guide', 5, app.user_id() from plan_task where project_id = $2 returning id`,
            [ORG, P],
          )
        )[0]!.id as string;
      const gone = async (id: string) =>
        (await q("select app.delete_tasks($1, (select jsonb_build_array(jsonb_build_object('id', id, 'version', version)) from plan_task where id = $2)) as trash", [P, id]))[0]!.trash as string;
      const first = await create();
      await q('select app.make_exceptions_a_task($1, $2)', [pack, first]);
      const trash = await gone(first);
      expect(await made()).toBeNull();
      await q('select * from app.restore_tasks($1)', [trash]);
      expect(await made()).toBe(first);
      expect(await attempt(q, 'select app.make_exceptions_a_task($1, $2)', [pack, first])).toMatch(/noLongerValid/);

      const again = await gone(first);
      const second = await create();
      await q('select app.make_exceptions_a_task($1, $2)', [pack, second]);
      await q('select * from app.restore_tasks($1)', [again]);
      expect(await made()).toBe(second);
    }));

  it('serves the link with no session, opening only its own pack, until it is revoked; it outlives archiving', async () => {
    const open = (t: string) => app.commitAs(null, null, (q) => q('select available, org_name, project_name, party_name, jsonb_array_length(items) as items from app.pack_by_link($1)', [t]));
    expect(await open(token)).toEqual([{ available: true, org_name: 'Sarab Systems', project_name: 'Qamar patient portal', party_name: 'Qamar Health Cluster', items: 2 }]);
    const item = (await owner.as(null, null, (o) => o('select id from closure_pack_item where pack_id = $1 and item_id = $2', [pack, FILES.shared])))[0]!.id as string;
    expect(await app.as(null, null, (q) => q('select item_type, file_key from app.pack_item_by_link($1, $2)', [token, item]))).toEqual([{ item_type: 'file', file_key: key('a') }]);
    // An item of another pack, or any other id, is refused through this token.
    expect(await app.as(null, null, (q) => q('select * from app.pack_item_by_link($1, $2)', [token, FILES.shared]))).toEqual([]);
    expect(await open(randomBytes(32).toString('base64url'))).toEqual([]);
    // Archiving does not stop it; recording an answer on the archived project is refused as every write is.
    await owner.commitAs(null, null, (q) => q("update project set phase = 'closing' where id = $1", [P]));
    await app.commitAs(U.layla.id, ORG, (q) => q("select app.archive_project($1, 'Closed for the test.', '{}'::jsonb)", [P]));
    try {
      expect((await open(token))[0]).toMatchObject({ available: true, items: 2 });
      await app.as(U.layla.id, ORG, async (q) => {
        expect(await attempt(q, "update closure_pack set answer_by = answer_by + 1 where outgoing_id = $1", [pack])).toMatch(/projectArchived|only a draft/);
        expect(await attempt(q, "select app.prepare_closure_pack($1, $2, 'Closure pack', 'en', null)", [P, CLIENT])).toMatch(/projectArchived/);
      });
      const [{ n }] = (await owner.as(null, null, (q) => q('select open_count as n from closure_pack_link where pack_id = $1', [pack]))) as [{ n: number }];
      expect(n).toBe(2);
    } finally {
      await app.commitAs(U.layla.id, ORG, (q) => q("select app.restore_project($1, 'Back for the test.', '{}'::uuid[], null)", [P]));
    }
    const link = (await owner.as(null, null, (o) => o('select id from closure_pack_link where pack_id = $1', [pack])))[0]!.id as string;
    await app.as(U.hana.id, ORG, async (q) => expect(await attempt(q, 'select app.revoke_pack_link($1)', [link])).toMatch(/only the project manager/));
    await app.commitAs(U.layla.id, ORG, (q) => q('select app.revoke_pack_link($1)', [link]));
    expect(await open(token)).toEqual([{ available: false, org_name: 'Sarab Systems', project_name: null, party_name: null, items: null }]);
    // Only the token's hash is kept.
    const [{ h }] = (await owner.as(null, null, (q) => q('select token_hash as h from closure_pack_link where id = $1', [link]))) as [{ h: string }];
    expect(h).toBe(createHash('sha256').update(token).digest('hex'));
  });

  it('guards the pack and its items on an archived project, and leaves the link and the package exempt with their reasons', async () => {
    await owner.as(null, null, async (q) => {
      const exempt = new Map((await q("select table_name, reason from archive_guard_exemption where table_name like 'closure_pack%'")).map((r) => [r.table_name as string, r.reason as string]));
      expect([...exempt.keys()].sort()).toEqual(['closure_pack_export', 'closure_pack_link']);
      const guarded = (await q("select c.relname as t from pg_trigger tr join pg_class c on c.oid = tr.tgrelid where c.relname like 'closure_pack%' and tr.tgname = c.relname || '_archived'")).map((r) => r.t);
      expect(guarded.sort()).toEqual(['closure_pack', 'closure_pack_item']);
    });
  });
});
