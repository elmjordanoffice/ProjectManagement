/**
 * What binds a closure pack's package, link and sharing to the approval they serve (docs/closure-and-portfolio.md
 * sections 4.4 to 4.8; migration 0108), as the review of Phase 5 found them wanting:
 * - a package keeps the fingerprint of the approval it was asked for; reopening, cancelling or a new approval marks
 *   it stale, finishing a stale one fails it, and `app.pack_export_problem` says why one no longer serves;
 * - the worker's file key is the organisation's own, for its bytes;
 * - reopening stops the pack's links, so an identical approval again revives none of them;
 * - no new link on an archived project;
 * - `app.pack_party_owed` is the pack functions' own, never the app role's;
 * - the share refusals ignore removed lines, and refuse the team and observers while the pack holds an item the role
 *   does not read on its own, naming it;
 * - readiness counts the parties owed a milestone for whom a pack was ever prepared;
 * - an item's reader is told it is gone apart from changed.
 *
 * On the demo's Qamar patient portal, with two files added to its archive for the test: one shared with Qamar Health
 * Cluster and one it never had, both shared with no role of ours.
 */
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Conn, DEMO, OTHER, U, prepareTestDatabase, type Query } from './harness';
import { OBSERVER, addObserver } from './registers-fixture';

let owner: Conn;
let app: Conn;
const P = DEMO.project;
const ORG = DEMO.org;
const CLIENT = DEMO.partyClient;
const key = (c: string) => `${ORG}/${c.repeat(64)}`;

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

const version = async (q: Query, id: string) => (await q('select version from outgoing where id = $1', [id]))[0]!.version as number;

/** The pack's content as the server composes it: its items with their identities, its payments, its open lines and what was removed. */
async function composeContent(q: Query, pack: string, extra: { included?: string[]; payments?: unknown[]; open?: unknown[]; removed?: unknown[]; entries?: string[] } = {}): Promise<void> {
  const items = await q('select item_type as type, item_id::text as id, identity::text as identity from closure_pack_item where pack_id = $1 order by place', [pack]);
  const content = { kind: 'closure_pack', items, payments: extra.payments ?? [], open: extra.open ?? [], removed: extra.removed ?? [], entries: extra.entries ?? [], includedOnPurpose: extra.included ?? [] };
  await q('update outgoing set content = $2::jsonb, updated_at = now(), version = version + 1 where id = $1', [pack, JSON.stringify(content)]);
}

/** Prepares a pack for Qamar as Layla Haddad holding both files, composed and approved with the flagged one included on purpose; commits. */
async function approvedPack(extra: Parameters<typeof composeContent>[2] = {}): Promise<string> {
  return app.commitAs(U.layla.id, ORG, async (q) => {
    const id = (await q("select app.prepare_closure_pack($1, $2, 'Closure pack', 'en', null) as id", [P, CLIENT]))[0]!.id as string;
    await q('select app.set_pack_items($1, $2, $3::jsonb)', [id, await version(q, id), JSON.stringify([{ type: 'file', id: FILES.shared }, { type: 'file', id: FILES.unshared }])]);
    await composeContent(q, id, { included: [FILES.unshared], ...extra });
    await q('select app.approve_outgoing($1, $2)', [id, await version(q, id)]);
    return id;
  });
}

const cancel = (id: string) => app.commitAs(U.layla.id, ORG, async (q) => q('select app.cancel_outgoing($1, $2)', [id, await version(q, id)]));
const exportOf = async (id: string) => (await owner.as(null, null, (q) => q('select approval_hash::text as approval_hash, state::text as state, stale_at, error from closure_pack_export where id = $1', [id])))[0]!;
const problem = (id: string) => app.as(U.layla.id, ORG, async (q) => (await q('select app.pack_export_problem($1) as p', [id]))[0]!.p as string | null);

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

describe('the package keeps the approval it was asked for (review finding 1)', () => {
  it('keeps the approval’s fingerprint; a reopen marks it stale, finishing it then fails it as approvalStale, and it says why it no longer serves', async () => {
    const pack = await approvedPack();
    const asked = await app.commitAs(U.layla.id, ORG, async (q) => (await q("select app.request_pack_export($1, 'en') as id", [pack]))[0]!.id as string);
    const hash = (await owner.as(null, null, (q) => q('select content_hash::text as h from outgoing where id = $1', [pack])))[0]!.h as string;
    expect(await exportOf(asked)).toMatchObject({ approval_hash: hash, state: 'queued', stale_at: null });
    expect(await problem(asked)).toBeNull();
    // Reopened before the worker runs: the package is stale, and finishing it fails it rather than making it ready.
    await app.commitAs(U.layla.id, ORG, async (q) => q('select app.reopen_outgoing($1, $2)', [pack, await version(q, pack)]));
    expect((await exportOf(asked)).stale_at).not.toBeNull();
    expect(await problem(asked)).toBe('approvalStale');
    await app.commitAs(U.layla.id, ORG, (q) => q('select app.finish_pack_export($1, $2, $3, 10, 2, null)', [asked, key('c'), 'c'.repeat(64)]));
    expect(await exportOf(asked)).toMatchObject({ state: 'failed', error: 'approvalStale' });
    await cancel(pack);
  });

  it('marks a ready package stale on a cancel, and one asked for under an earlier approval stale on a new approval', async () => {
    const pack = await approvedPack();
    const first = await app.commitAs(U.layla.id, ORG, async (q) => (await q("select app.request_pack_export($1, 'en') as id", [pack]))[0]!.id as string);
    await app.commitAs(U.layla.id, ORG, (q) => q('select app.finish_pack_export($1, $2, $3, 10, 2, null)', [first, key('c'), 'c'.repeat(64)]));
    expect(await exportOf(first)).toMatchObject({ state: 'ready', stale_at: null });
    expect(await problem(first)).toBeNull();
    // An item changed after approval: the ready package no longer serves, though its approval stands.
    await owner.commitAs(null, null, (q) => q("update source_document set sha256 = repeat('e', 64) where id = $1", [FILES.shared]));
    expect(await problem(first)).toBe('itemChanged');
    await owner.commitAs(null, null, (q) => q("update source_document set sha256 = repeat('a', 64) where id = $1", [FILES.shared]));
    expect(await problem(first)).toBeNull();
    // A new approval of other content: the earlier package is stale even before anyone looks.
    await app.commitAs(U.layla.id, ORG, async (q) => {
      await q('select app.reopen_outgoing($1, $2)', [pack, await version(q, pack)]);
      await composeContent(q, pack, { included: [FILES.unshared], open: [{ type: 'commitment', id: OTHER.taskA, text: 'Train the second clinic', on: null, flagged: false }] });
      await q('select app.approve_outgoing($1, $2)', [pack, await version(q, pack)]);
    });
    expect((await exportOf(first)).stale_at).not.toBeNull();
    expect(await problem(first)).toBe('approvalStale');
    const second = await app.commitAs(U.layla.id, ORG, async (q) => (await q("select app.request_pack_export($1, 'en') as id", [pack]))[0]!.id as string);
    await app.commitAs(U.layla.id, ORG, (q) => q('select app.finish_pack_export($1, $2, $3, 10, 2, null)', [second, key('c'), 'c'.repeat(64)]));
    await cancel(pack);
    expect((await exportOf(second)).stale_at).not.toBeNull();
    expect(await problem(second)).toBe('approvalStale');
  });

  it('tells no one but the manager who asked whether a package serves', async () => {
    const pack = await approvedPack();
    const asked = await app.commitAs(U.layla.id, ORG, async (q) => (await q("select app.request_pack_export($1, 'en') as id", [pack]))[0]!.id as string);
    for (const who of [U.hana.id, U.omar.id, U.salma.id, U.faris.id]) {
      expect([who, await app.as(who, ORG, async (q) => (await q('select app.pack_export_problem($1) as p', [asked]))[0]!.p)]).toEqual([who, 'notFound']);
    }
    expect(await app.as(OTHER.pm.id, OTHER.org, async (q) => (await q('select app.pack_export_problem($1) as p', [asked]))[0]!.p)).toBe('notFound');
    await cancel(pack);
  });
});

describe('the package’s file is the organisation’s own (review finding 16)', () => {
  it('refuses a file key of another organisation, or one that does not name the bytes’ SHA-256', async () => {
    const pack = await approvedPack();
    const asked = await app.commitAs(U.layla.id, ORG, async (q) => (await q("select app.request_pack_export($1, 'en') as id", [pack]))[0]!.id as string);
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await attempt(q, 'select app.finish_pack_export($1, $2, $3, 10, 2, null)', [asked, `${OTHER.org}/${'c'.repeat(64)}`, 'c'.repeat(64)])).toBe('badFile');
      expect(await attempt(q, 'select app.finish_pack_export($1, $2, $3, 10, 2, null)', [asked, key('c'), 'd'.repeat(64)])).toBe('badFile');
      expect(await attempt(q, 'select app.finish_pack_export($1, $2, $3, 10, 2, null)', [asked, key('c'), 'c'.repeat(64)])).toBeNull();
    });
    await cancel(pack);
  });
});

describe('links end with the approval (review finding 16) and none is made on an archived project (finding 7)', () => {
  it('stops a pack’s links when it is reopened, so approving the same content again revives none', async () => {
    const pack = await approvedPack();
    const token = randomBytes(32).toString('base64url');
    await app.commitAs(U.layla.id, ORG, (q) => q('select * from app.make_pack_link($1, $2, 30)', [pack, token]));
    const open = () => app.commitAs(null, null, async (q) => (await q('select available from app.pack_by_link($1)', [token]))[0]?.available);
    expect(await open()).toBe(true);
    await app.commitAs(U.layla.id, ORG, async (q) => {
      await q('select app.reopen_outgoing($1, $2)', [pack, await version(q, pack)]);
      await q('select app.approve_outgoing($1, $2)', [pack, await version(q, pack)]);
    });
    expect(await owner.as(null, null, (q) => q('select revoked_at is not null as revoked, revoked_by from closure_pack_link where pack_id = $1', [pack]))).toEqual([{ revoked: true, revoked_by: U.layla.id }]);
    expect(await open()).toBe(false);
    await cancel(pack);
  });

  it('refuses a new link once the project is archived, while the package can still be asked for', async () => {
    const pack = await approvedPack();
    await owner.commitAs(null, null, (q) => q("update project set phase = 'closing' where id = $1", [P]));
    await app.as(U.layla.id, ORG, async (q) => {
      await q("select app.archive_project($1, 'Closed for the test.', '{}'::jsonb)", [P]);
      expect(await attempt(q, 'select * from app.make_pack_link($1, $2, 30)', [pack, randomBytes(32).toString('base64url')])).toBe('projectArchived');
      expect(await attempt(q, "select app.request_pack_export($1, 'en')", [pack])).toBeNull();
    });
    await cancel(pack);
  });
});

describe('whether a party is owed a milestone is the pack functions’ own (review finding 5)', () => {
  it('cannot be asked by the app role, in this organisation or another', async () => {
    for (const [who, org] of [[OTHER.pm.id, OTHER.org], [U.layla.id, ORG], [U.omar.id, ORG]] as const) {
      expect([who, await app.as(who, org, (q) => attempt(q, 'select app.pack_party_owed($1, $2)', [P, CLIENT]))]).toEqual([who, expect.stringMatching(/permission denied/)]);
    }
    // Preparing a pack still asks it, inside the definer functions: a party owed nothing is refused.
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await attempt(q, "select app.prepare_closure_pack($1, $2, 'Closure pack', 'en', null)", [P, DEMO.partyVendor])).toBe('notOwed');
    });
  });
});

describe('the share refusals (review finding 9)', () => {
  it('ignores payment and change lines a manager removed', async () => {
    const pay = { id: OTHER.outgoing };
    const change = { type: 'change', id: OTHER.decision, text: 'CR-1: Add Arabic', on: null, flagged: false };
    const removed = [{ section: 'payments', id: OTHER.outgoing, by: 'Layla Haddad' }, { section: 'open', id: OTHER.decision, by: 'Layla Haddad' }];
    const pack = await approvedPack({ payments: [pay], open: [change], removed });
    const reasons = await app.as(U.layla.id, ORG, (q) => q('select role::text as role, reason from app.report_share_refusals($1)', [pack]));
    expect(reasons.filter((r) => r.reason === 'payments' || r.reason === 'changes')).toEqual([]);
    await cancel(pack);
  });

  it('refuses the team and observers while the pack holds an item the role does not read on its own, naming it; the sponsor never', async () => {
    const pack = await approvedPack();
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await q('select role::text as role, reason from app.report_share_refusals($1)', [pack])).toEqual([
        { role: 'team', reason: 'items' },
        { role: 'observer', reason: 'items' },
      ]);
      expect(await q('select role::text as role, title from app.pack_items_unread($1)', [pack])).toEqual([
        { role: 'team', title: 'User guide' },
        { role: 'team', title: 'Site photo' },
        { role: 'observer', title: 'User guide' },
        { role: 'observer', title: 'Site photo' },
      ]);
      expect(await attempt(q, "select app.mark_outgoing_sent($1, $2, current_date, '{team}'::project_role[], null, null, $3::jsonb)", [
        pack, await version(q, pack), JSON.stringify([{ name: 'Salma Rahman', party: 'Qamar Health Cluster', personId: DEMO.people.salma, partyId: CLIENT }]),
      ])).toBe('shareRefused');
    });
    // Once both files are shared with the team, the team may be ticked; observers still may not.
    await owner.commitAs(null, null, (q) => q("update source_document set shared_with_roles = '{team}' where id = any($1::uuid[])", [[FILES.shared, FILES.unshared]]));
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await q('select role::text as role, reason from app.report_share_refusals($1)', [pack])).toEqual([{ role: 'observer', reason: 'items' }]);
    });
    // The unread items are the managers' to read, as the refusals are.
    for (const who of [U.yousef.id, U.omar.id, U.salma.id, OBSERVER.id]) {
      expect([who, await app.as(who, ORG, (q) => q('select * from app.pack_items_unread($1)', [pack]))]).toEqual([who, []]);
    }
    expect(await app.as(OTHER.pm.id, OTHER.org, (q) => q('select * from app.pack_items_unread($1)', [pack]))).toEqual([]);
    await owner.commitAs(null, null, (q) => q("update source_document set shared_with_roles = '{}' where id = any($1::uuid[])", [[FILES.shared, FILES.unshared]]));
    await cancel(pack);
  });
});

describe('readiness and the reader’s item (review findings 10 and 16)', () => {
  it('counts the parties owed a milestone for whom a pack was ever prepared', async () => {
    const evidence = () => app.as(U.layla.id, ORG, async (q) => ((await q('select app.readiness_evidence($1) as e', [P]))[0]!.e as { handover: unknown }).handover);
    // Packs were prepared for Qamar above, cancelled since: it was prepared for all the same.
    expect(await evidence()).toMatchObject({ owed: 1, prepared: 1, answered: [] });
  });

  it('tells a reader of the pack an item is gone apart from changed', async () => {
    const pack = await approvedPack();
    const item = (await owner.as(null, null, (q) => q('select id from closure_pack_item where pack_id = $1 and item_id = $2', [pack, FILES.shared])))[0]!.id as string;
    await owner.commitAs(null, null, (q) => q("update source_document set sha256 = repeat('e', 64) where id = $1", [FILES.shared]));
    await app.as(U.layla.id, ORG, async (q) => expect(await attempt(q, 'select * from app.pack_item_access($1, $2)', [pack, item])).toBe('itemChanged'));
    await owner.commitAs(null, null, (q) => q('update source_document set sha256 = null, file_key = null where id = $1', [FILES.shared]));
    await app.as(U.layla.id, ORG, async (q) => expect(await attempt(q, 'select * from app.pack_item_access($1, $2)', [pack, item])).toBe('itemGone'));
    await owner.commitAs(null, null, (q) => q("update source_document set sha256 = repeat('a', 64), file_key = $2 where id = $1", [FILES.shared, key('a')]));
    await cancel(pack);
  });
});
