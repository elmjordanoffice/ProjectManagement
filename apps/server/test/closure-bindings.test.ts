/**
 * The closure pack on Qamar lab results app as the review of Phase 5 found it wanting (docs/closure-and-portfolio.md
 * sections 4.3 to 4.8), with the day pinned to Wednesday 10 March 2027:
 * - Deputy's letter never replaces a language's letter a manager edited after it was asked for;
 * - a register entry is added to the pack and taken out again, and approval then passes;
 * - the package is built and served only while the approval it was asked for stands and every item holds;
 * - a sent request for word is printed into the package and through the link, in English and Arabic, and an item
 *   that cannot be printed fails the package as such, never as changed;
 * - the link's page gives its days on the project's calendar;
 * - "Mark as sent" names the items the team and observers do not read on their own;
 * - the party's reader is told an item changed, is gone or cannot be printed, each apart;
 * - no new link on an archived project.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { unzipSync } from 'fflate';
import { FixtureProvider, NO_USAGE } from '@almodeer/ai';
import { createDb, createPool, DEMO } from '@almodeer/db';
import { FileGone, LocalEncryptedStore } from '../src/files';
import { runPackExport } from '../src/closure/jobs';
import { signLink as signExportScope } from '../src/exports/links';
import { S3Error } from '../src/s3';
import { baseEnv, code, message, toldAtWork } from './helpers';
import { playedQamarLab, type PlayedQlr } from './qamar-lab-setup';

let p: PlayedQlr;
let pack = '';
let token = '';
let wordRequest = '';
beforeAll(async () => {
  p = await playedQamarLab();
}, 240_000);
afterAll(async () => p?.close());

const fetchPath = (path: string) => p.built.app.fetch(new Request(`http://localhost:8787${path}`));
const managerView = async () => {
  const v = await p.api('hana').closurePack.get.query({ projectId: p.qlr.project, id: pack });
  if (v.view !== 'manager') throw new Error('Hana manages QLR');
  return v;
};
const readerView = async () => {
  const v = await p.api('salma').closurePack.get.query({ projectId: p.qlr.project, id: pack });
  if (v.view !== 'shared') throw new Error('Salma reads the sent pack');
  return v;
};
const offers = () => p.api('hana').closurePack.offers.query({ id: pack });
const pick = async (filter: (o: Awaited<ReturnType<typeof offers>>['offers'][number]) => boolean) => {
  const v = await managerView();
  const items = (await offers()).offers.filter(filter).map((o) => ({ type: o.packType, id: o.id }));
  await p.api('hana').closurePack.setItems.mutate({ id: pack, version: v.version, items });
};
const approve = async () => {
  const v = await managerView();
  const done = await p.api('hana').closurePack.approve.mutate({ id: pack, version: v.version, includeOnPurpose: true });
  if (!done.ok) throw new Error(`approval refused: ${done.problem}`);
};
const reopen = async () => p.api('hana').closurePack.reopen.mutate({ id: pack, version: (await managerView()).version });
const exportRow = async (id: string) => (await p.owner.query('select state::text as state, error, stale_at is not null as stale from closure_pack_export where id = $1', [id])).rows[0];

describe('Deputy’s letter and a manager’s edit (review finding 11)', () => {
  it('keeps the English letter Hana edited while Deputy was drafting, and takes Deputy’s Arabic', async () => {
    p.deputy(true);
    try {
      pack = (await p.api('hana').closurePack.prepare.mutate({ projectId: p.qlr.project, partyId: p.qlr.partyClient })).id;
      const v = await managerView();
      expect(v.letter.drafting).toBe(true);
      await p.api('hana').closurePack.editLetter.mutate({ id: pack, version: v.version, language: 'en', sentences: [{ text: 'The pack lists what Sarab Systems hands over to Qamar Health Cluster.', from: null }] });
      await p.built.worker.drain();
    } finally {
      p.deputy(false);
    }
    const after = await managerView();
    const en = after.documents.find((d) => d.language === 'en')!.letter;
    const ar = after.documents.find((d) => d.language === 'ar')!.letter;
    expect(en.sentences.map((s) => [s.origin, s.by, s.text])).toEqual([['added', 'Hana Aziz', 'The pack lists what Sarab Systems hands over to Qamar Health Cluster.']]);
    expect(ar.sentences.every((s) => s.origin === 'deputy')).toBe(true);
    expect(after.letterFrom).toBe('manager');
    expect(after.letter).toMatchObject({ drafting: false, ended: { en: 'theirs', ar: 'written' } });
  });

  it('keeps a letter of which none of Deputy’s new sentences holds, and says that Deputy couldn’t write it until a manager has', async () => {
    const stood = (await managerView()).documents.map((d) => d.letter.sentences);
    // No line says anything of 99 clinics.
    const wrote = vi.spyOn(FixtureProvider.prototype, 'complete').mockImplementation(async (request) => ({ output: request.schema.parse({ sentences: [{ text: 'All 99 clinics are live.', refs: ['H1'] }] }), model: 'test-fixture', usage: NO_USAGE, replayed: false }));
    p.deputy(true);
    try {
      await p.api('hana').closurePack.draftLetter.mutate({ id: pack });
      await p.built.worker.drain();
    } finally {
      p.deputy(false);
      wrote.mockRestore();
    }
    const after = await managerView();
    expect(after.documents.map((d) => d.letter.sentences)).toEqual(stood);
    expect(after.letter.ended).toEqual({ en: 'failed', ar: 'failed' });
    expect((await p.owner.query('select status, error, kept, dropped from assistant_action where subject_id = $1 order by created_at desc, id desc limit 1', [pack])).rows).toEqual([{ status: 'failed', error: 'nothing_kept', kept: 0, dropped: 2 }]);
    await p.api('hana').closurePack.editLetter.mutate({ id: pack, version: after.version, language: 'ar', sentences: [{ text: 'كتبت هناء هذا بنفسها.', from: null }] });
    expect((await managerView()).letter.ended).toEqual({ en: 'failed', ar: 'theirs' });
  });

  it('records a letter as failed whose asker manages the project no more', async () => {
    const yousefIs = (role: string) => p.owner.query('update project_member set role = $3 where project_id = $1 and user_id = $2', [p.qlr.project, DEMO.users.yousef.id, role]);
    p.deputy(true);
    try {
      await yousefIs('co_manager');
      expect(await p.api('yousef').closurePack.draftLetter.mutate({ id: pack })).toEqual({ queued: true });
      await yousefIs('team');
      await p.built.worker.drain();
    } finally {
      await yousefIs('team');
      p.deputy(false);
    }
    expect((await managerView()).letter).toMatchObject({ drafting: false, ended: { en: 'failed', ar: 'failed' } });
    expect((await p.owner.query('select requested_by, status, error from assistant_action where subject_id = $1 order by created_at desc, id desc limit 1', [pack])).rows).toEqual([{ requested_by: DEMO.users.yousef.id, status: 'failed', error: 'not_manager' }]);
  });

  it('takes no request for Deputy’s words once the project is archived, for the pack or a report, as it takes no other change', async () => {
    const hana = p.api('hana');
    const { id: report } = await hana.reports.create.mutate({ projectId: p.qlr.project, kind: 'weekly_status', language: 'en', milestoneTaskId: null });
    await hana.archive.archive.mutate({ projectId: p.qlr.project, note: 'Closed for now.' });
    p.deputy(true);
    try {
      for (const ask of [() => hana.reports.draftWords.mutate({ id: report }), () => hana.closurePack.draftLetter.mutate({ id: pack })]) {
        const refused = await ask().catch((e: unknown) => e);
        expect([code(refused), message(refused)]).toEqual(['BAD_REQUEST', 'projectArchived']);
      }
      expect((await p.owner.query("select count(*)::int as n from job where kind in ('draft_report', 'draft_handover_letter') and status in ('queued', 'running')")).rows).toEqual([{ n: 0 }]);
    } finally {
      p.deputy(false);
      const { guests } = await hana.archive.restoreSheet.query({ projectId: p.qlr.project });
      await hana.archive.restore.mutate({ projectId: p.qlr.project, note: 'Open again.', guests: guests.map((g) => g.userId), managerId: null });
    }
    const { version } = await hana.reports.get.query({ projectId: p.qlr.project, id: report, locale: 'en' }).then((v) => (v.view === 'manager' ? v : Promise.reject(new Error('Hana manages QLR'))));
    await hana.reports.cancel.mutate({ id: report, version });
  });
});

describe('a letter that one manager asked for', () => {
  it('is said to both managers to be on its way, and is drafted once; the sponsor is told nothing', async () => {
    const yousefIs = (role: string) => p.owner.query('update project_member set role = $3 where project_id = $1 and user_id = $2', [p.qlr.project, DEMO.users.yousef.id, role]);
    const read = (who: 'hana' | 'yousef' | 'omar') => p.api(who).closurePack.get.query({ projectId: p.qlr.project, id: pack });
    const drafting = async (who: 'hana' | 'yousef') => {
      const v = await read(who);
      return v.view === 'manager' && v.letter.drafting;
    };
    const told = (who: 'hana' | 'yousef' | 'omar') => toldAtWork(p.owner, DEMO.users[who].id, 'draft_handover_letter', pack);
    p.deputy(true);
    await yousefIs('co_manager');
    try {
      expect(await p.api('hana').closurePack.draftLetter.mutate({ id: pack })).toEqual({ queued: true });
      expect([await drafting('hana'), await drafting('yousef')]).toEqual([true, true]);
      expect([await told('hana'), await told('yousef'), await told('omar')]).toEqual([true, true, false]);
      expect(code(await read('omar').catch((e: unknown) => e))).toBe('NOT_FOUND');
      // His press waits for her run instead of ending in an error.
      expect(await p.api('yousef').closurePack.draftLetter.mutate({ id: pack })).toEqual({ queued: false });
    } finally {
      // The letter stays as it stands for what follows.
      await p.owner.query("delete from job where kind = 'draft_handover_letter' and subject_id = $1", [pack]);
      await yousefIs('team');
      p.deputy(false);
    }
    expect([await drafting('hana'), await told('hana')]).toEqual([false, false]);
  });
});

describe('a register entry in the pack (review finding 8)', () => {
  const offered = () => p.api('hana').closurePack.entries.query({ id: pack });
  const TITLE = 'The clinics’ tablets may not hold the next version of the browser';
  let risk: string;

  it('offers what is still open and nothing else: no lesson, no decision, and no risk that is closed', async () => {
    const kinds = (await p.owner.query("select distinct kind::text as kind from register_entry where project_id = $1 and state = 'confirmed'", [p.qlr.project])).rows.map((r) => r.kind as string);
    expect(kinds).toContain('lesson');
    expect((await offered()).map((e) => e.kind)).not.toContain('lesson');
    risk = (
      await p.api('hana').registers.create.mutate({
        projectId: p.qlr.project,
        kind: 'risk',
        entry: { title: TITLE, description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: null, sharing: 'internal' },
        fields: { likelihood: 2, impact: 3, cause: null, effect: null, response: null, earlySign: null },
      })
    ).id;
    expect(await offered()).toEqual([{ id: risk, title: TITLE, kind: 'risk', flagged: true }]);
    await p.owner.query("update register_entry set status = 'closed' where id = $1", [risk]);
    try {
      expect(await offered()).toEqual([]);
      const { version } = await managerView();
      const add = (entryId: string) => p.api('hana').closurePack.includeEntry.mutate({ id: pack, version, entryId }).catch((e: unknown) => (e as Error).message);
      const lesson = (await p.owner.query("select id from register_entry where project_id = $1 and kind = 'lesson' and state = 'confirmed' limit 1", [p.qlr.project])).rows[0].id as string;
      expect([await add(risk), await add(lesson)]).toEqual(['unknownEntry', 'unknownEntry']);
    } finally {
      await p.owner.query("update register_entry set status = 'open' where id = $1", [risk]);
    }
  });

  it('is flagged as it is added, and taken out again, after which approval passes', async () => {
    let v = await managerView();
    await p.api('hana').closurePack.includeEntry.mutate({ id: pack, version: v.version, entryId: risk });
    v = await managerView();
    expect(v.flagged).toEqual([{ id: risk, kind: 'entry', title: TITLE }]);
    expect(await offered()).toEqual([]);
    await p.api('hana').closurePack.removeLine.mutate({ id: pack, version: v.version, lineId: risk });
    v = await managerView();
    expect(v.counts.flags).toBe(0);
    // Taken out, the entry is offered again, and the pack holds no entry the database would refuse to share.
    expect((await offered()).map((e) => e.id)).toEqual([risk]);
    expect(await p.api('hana').closurePack.approve.mutate({ id: pack, version: v.version, includeOnPurpose: false })).toMatchObject({ ok: true });
    await reopen();
  });
});

describe('the package keeps its approval (review finding 1)', () => {
  it('is not built from what a reopened pack holds by the time the worker runs', async () => {
    await pick((o) => o.offer === 'proposed');
    await approve();
    const asked = await p.api('hana').closurePack.requestPackage.mutate({ id: pack, language: 'en' });
    if (!asked.ok) throw new Error('every item holds');
    await reopen();
    await pick((o) => o.itemType === 'plan' && o.subKind === 'charter');
    await p.built.worker.drain();
    expect(await exportRow(asked.id)).toEqual({ state: 'failed', error: 'approvalStale', stale: true });
    const [listed] = await p.api('hana').closurePack.packages.query({ id: pack });
    expect([listed!.id, listed!.state, listed!.problem, listed!.download]).toEqual([asked.id, 'stale', 'approvalStale', null]);
  });

  it('is no longer served or offered once an item changes, or once the pack is reopened', async () => {
    await pick((o) => o.offer === 'proposed' || o.id === p.qlr.files.photo);
    await approve();
    const asked = await p.api('hana').closurePack.requestPackage.mutate({ id: pack, language: 'en' });
    if (!asked.ok) throw new Error('every item holds');
    await p.built.worker.drain();
    const ready = (await p.api('hana').closurePack.packages.query({ id: pack })).find((x) => x.id === asked.id)!;
    expect([ready.state, ready.problem]).toEqual(['ready', null]);
    expect((await fetchPath(ready.download!)).status).toBe(200);
    const sha = (await p.owner.query('select sha256 from source_document where id = $1', [p.qlr.files.photo])).rows[0].sha256 as string;
    await p.owner.query("update source_document set sha256 = repeat('f', 64) where id = $1", [p.qlr.files.photo]);
    try {
      const refused = await fetchPath(ready.download!);
      expect([refused.status, await refused.json()]).toEqual([409, { error: 'item_changed' }]);
      const listed = (await p.api('hana').closurePack.packages.query({ id: pack })).find((x) => x.id === asked.id)!;
      expect([listed.state, listed.problem, listed.download]).toEqual(['stale', 'itemChanged', null]);
    } finally {
      await p.owner.query('update source_document set sha256 = $2 where id = $1', [p.qlr.files.photo, sha]);
    }
    expect((await fetchPath(ready.download!)).status).toBe(200);
    await reopen();
    const stale = await fetchPath(ready.download!);
    expect([stale.status, await stale.json()]).toEqual([409, { error: 'approval_stale' }]);
    const listed = (await p.api('hana').closurePack.packages.query({ id: pack })).find((x) => x.id === asked.id)!;
    expect([listed.state, listed.problem, listed.download]).toEqual(['stale', 'approvalStale', null]);
  });

  it('leaves no file where its approval ends while it is built', async () => {
    await approve();
    const asked = await p.api('hana').closurePack.requestPackage.mutate({ id: pack, language: 'en' });
    if (!asked.ok) throw new Error('every item holds');
    const job = (await p.owner.query("select id, org_id, kind, subject_id, requested_by, attempts from job where kind = 'export_closure_pack' and subject_id = $1", [asked.id])).rows[0];
    const files = new LocalEncryptedStore(p.env.FILE_STORAGE_DIR, p.env.FILE_ENCRYPTION_KEY);
    const real = files.put.bind(files);
    let zip = '';
    vi.spyOn(files, 'put').mockImplementation(async (orgId, bytes) => {
      const made = await real(orgId, bytes);
      if (bytes[0] === 0x50) {
        zip = made.key;
        await reopen();
      }
      return made;
    });
    const tools = { pdf: p.built.pdf, fetch: async (path: string) => p.built.app.fetch(new Request(`http://localhost${path}`)), secret: p.env.FILE_SIGNING_SECRET };
    await runPackExport(createDb(createPool(baseEnv.DATABASE_URL)), files, tools as never, job);
    expect(await exportRow(asked.id)).toEqual({ state: 'failed', error: 'approvalStale', stale: true });
    expect(zip).not.toBe('');
    expect((await p.owner.query('select 1 from conversation_file_removed where file_key = $1', [zip])).rows).toHaveLength(1);
    await p.built.worker.drain();
  });
});

describe('a sent request for word in the pack (review finding 2)', () => {
  beforeAll(async () => {
    // Sent to Qamar from Not heard yet, as Hana prepares, approves and marks one sent: its content as the route composes it.
    const o = p.owner;
    await o.query('begin');
    await o.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.hana.id, DEMO.org]);
    const content = {
      party: { id: p.qlr.partyClient, name: 'Qamar Health Cluster' },
      records: [{ kind: 'party', id: p.qlr.partyClient, name: 'Test accounts for the clinic staff', on: '2027-03-01', lastWordOn: '2027-02-15', clause: null }],
    };
    wordRequest = (await o.query('select app.uuidv7() as id')).rows[0].id;
    await o.query(
      `insert into outgoing (id, org_id, project_id, kind, sequence, title, language, to_party_id, content, content_hash, created_by)
       values ($1, $2, $3, 'word_request', 1, 'Request for word: Qamar Health Cluster', 'en', $4, $5::jsonb, repeat('0', 64), $6)`,
      [wordRequest, DEMO.org, p.qlr.project, p.qlr.partyClient, JSON.stringify(content), DEMO.users.hana.id],
    );
    const v1 = (await o.query('select version from outgoing where id = $1', [wordRequest])).rows[0].version;
    const v2 = (await o.query('select app.approve_outgoing($1, $2) as v', [wordRequest, v1])).rows[0].v;
    await o.query("select app.mark_outgoing_sent($1, $2, '2027-03-05', '{}', null, null, null)", [wordRequest, v2]);
    await o.query('commit');
  });

  it('prints it in English and Arabic through the exports’ own route', async () => {
    for (const language of ['en', 'ar'] as const) {
      const path = signExportScope(p.env.FILE_SIGNING_SECRET, 'outgoing', { id: wordRequest, format: 'pdf', language, userId: DEMO.users.hana.id, orgId: DEMO.org });
      const res = await fetchPath(path);
      expect([language, res.status, res.headers.get('content-type')]).toEqual([language, 200, 'application/pdf']);
    }
  });

  it('opens from Documents for the managers and for whom it was sent to, with its first words on its cover', async () => {
    for (const who of ['hana', 'salma'] as const) {
      const page = await p.api(who).outgoing.get.query({ projectId: p.qlr.project, id: wordRequest });
      expect([who, page.view, page.kind, page.sentOn, page.head.to, page.doc.title]).toEqual([who, 'shared', 'word_request', '2027-03-05', 'Qamar Health Cluster', 'Request for word: Qamar Health Cluster']);
      const { covers } = await p.api(who).shelf.covers.query({ projectId: p.qlr.project });
      expect(covers[wordRequest]).toMatchObject({ head: { kind: 'Request for word' } });
      expect(covers[wordRequest]!.lines.at(-1)!.text).toMatch(/^Test accounts for the clinic staff: needed by 1\sMarch\s2027/);
    }
    // The team wasn't given it.
    await expect(p.api('yousef').outgoing.get.query({ projectId: p.qlr.project, id: wordRequest })).rejects.toMatchObject({ message: 'notFound' });
  });

  it('proposes it, packages it, and serves it through the link', async () => {
    const offer = (await offers()).offers.find((o) => o.id === wordRequest)!;
    expect(offer.offer).toBe('proposed');
    await pick((o) => o.offer === 'proposed' || o.id === p.qlr.files.photo);
    await approve();
    const asked = await p.api('hana').closurePack.requestPackage.mutate({ id: pack, language: 'en' });
    if (!asked.ok) throw new Error('every item holds');
    await p.built.worker.drain();
    const ready = (await p.api('hana').closurePack.packages.query({ id: pack })).find((x) => x.id === asked.id)!;
    expect([ready.state, ready.problem]).toEqual(['ready', null]);
    const zip = unzipSync(new Uint8Array(await (await fetchPath(ready.download!)).arrayBuffer()));
    expect(Object.keys(zip).some((k) => k.includes('Request for word'))).toBe(true);
    const made = await p.api('hana').closurePack.makeLink.mutate({ id: pack, days: 30 });
    if (!made.ok) throw new Error('every item holds');
    token = made.url.split('/p/')[1]!;
    const opened = await p.api('hana').closurePack.openLink.mutate({ token });
    if (!opened.available) throw new Error('the link serves');
    const item = opened.items.find((i) => i.kind === 'word_request')!;
    expect((await fetchPath(item.url)).status).toBe(200);
  });

  it('fails a package whose item cannot be printed as such, never as an item changed', async () => {
    const asked = await p.api('hana').closurePack.requestPackage.mutate({ id: pack, language: 'en' });
    if (!asked.ok) throw new Error('every item holds');
    const job = (await p.owner.query("select id, org_id, kind, subject_id, requested_by, attempts from job where kind = 'export_closure_pack' and subject_id = $1", [asked.id])).rows[0];
    const db = createDb(createPool(baseEnv.DATABASE_URL));
    const files = new LocalEncryptedStore(p.env.FILE_STORAGE_DIR, p.env.FILE_ENCRYPTION_KEY);
    const unprintable = async () => new Response(JSON.stringify({ error: 'export_failed' }), { status: 500 });
    const outcome = await runPackExport(db, files, { pdf: p.built.pdf, fetch: unprintable, secret: p.env.FILE_SIGNING_SECRET } as never, job);
    expect(outcome).toEqual({ outcome: 'failed', error: 'export.item_unprintable' });
    expect(await exportRow(asked.id)).toEqual({ state: 'failed', error: 'itemUnprintable', stale: false });
    const listed = (await p.api('hana').closurePack.packages.query({ id: pack })).find((x) => x.id === asked.id)!;
    expect([listed.state, listed.problem]).toEqual(['failed', 'itemUnprintable']);
    await p.built.worker.drain();
  });
});

describe('the link’s page (review finding 13)', () => {
  it('gives the day of approval on the project’s calendar, as the managers’ pages do', async () => {
    // Approved at 01:30 in Riyadh on its day: 22:30 the evening before in UTC.
    await p.owner.query(
      "update outgoing set approved_at = (date_trunc('day', now() at time zone 'Asia/Riyadh') + interval '1 hour 30 minutes') at time zone 'Asia/Riyadh' where id = $1",
      [pack],
    );
    const opened = await p.api('hana').closurePack.openLink.mutate({ token });
    if (!opened.available) throw new Error('the link serves');
    expect(opened.approvedOn).toBe((await managerView()).approvedOn);
    const link = (await p.api('hana').closurePack.links.query({ id: pack })).links[0]!;
    expect(opened.expiresOn).toBe(link.expiresOn);
  });
});

describe('Mark as sent (review finding 9)', () => {
  it('names the items the team and observers do not read on their own, and refuses ticking them', async () => {
    const options = await p.api('hana').closurePack.sendOptions.query({ id: pack });
    const team = options.unread.find((u) => u.role === 'team')!;
    const observer = options.unread.find((u) => u.role === 'observer')!;
    // The certificate is shared with the sponsor alone; the go-live photo with the team and the sponsor.
    expect(team.items).toContain("Qamar's signed acceptance certificate for the go-live delivery.");
    expect(team.items).not.toContain('The results screen at the first clinic on go-live day.');
    expect(observer.items).toContain('The results screen at the first clinic on go-live day.');
    expect(options.unread.map((u) => u.role)).toEqual(['team', 'observer']);
    const v = await managerView();
    const refused = await p.api('hana').closurePack.markSent.mutate({ id: pack, version: v.version, sentOn: '2027-03-10', share: ['team'], recipients: [options.people[0]!.id] }).catch((e: unknown) => e);
    expect(message(refused)).toBe('shareRefused');
    const sent = await p.api('hana').closurePack.markSent.mutate({ id: pack, version: v.version, sentOn: '2027-03-10', share: [], recipients: [options.people[0]!.id] });
    expect(sent.ok).toBe(true);
  });
});

describe('the party’s reader and an item (review finding 16)', () => {
  it('tells Salma an item changed, is gone or cannot be printed, each apart, on the page and from the route', async () => {
    let v = await readerView();
    expect(v.items.every((i) => i.state === 'ready')).toBe(true);
    const photo = v.items.find((i) => i.description === 'The results screen at the first clinic on go-live day.')!;
    const row = (await p.owner.query('select sha256, file_key from source_document where id = $1', [p.qlr.files.photo])).rows[0] as { sha256: string; file_key: string };
    try {
      await p.owner.query("update source_document set sha256 = repeat('f', 64) where id = $1", [p.qlr.files.photo]);
      v = await readerView();
      expect(v.items.find((i) => i.id === photo.id)!.state).toBe('changed');
      let res = await fetchPath(photo.url);
      expect([res.status, await res.json()]).toEqual([409, { error: 'item_changed' }]);
      await p.owner.query('update source_document set sha256 = null, file_key = null where id = $1', [p.qlr.files.photo]);
      v = await readerView();
      expect(v.items.find((i) => i.id === photo.id)!.state).toBe('gone');
      res = await fetchPath(photo.url);
      expect([res.status, await res.json()]).toEqual([410, { error: 'item_gone' }]);
    } finally {
      await p.owner.query('update source_document set sha256 = $2, file_key = $3 where id = $1', [p.qlr.files.photo, row.sha256, row.file_key]);
    }
    expect((await fetchPath(photo.url)).status).toBe(200);
    // Kept, but no longer where files are kept; then there, while that place doesn't answer for a moment.
    const store = vi.spyOn(p.built.files, 'read');
    store.mockRejectedValueOnce(new FileGone());
    let res = await fetchPath(photo.url);
    expect([res.status, await res.json()]).toEqual([410, { error: 'item_gone' }]);
    store.mockRejectedValueOnce(new S3Error(503, 'SlowDown'));
    res = await fetchPath(photo.url);
    expect([res.status, await res.json()]).toEqual([503, { error: 'try_again' }]);
    store.mockRestore();
    expect((await fetchPath(photo.url)).status).toBe(200);
    // The project manager who approved it, whose copy a plan version or a sent document is printed as, has left the project.
    const printed = v.items.find((i) => i.type === 'outgoing')!;
    await p.owner.query('update project_member set access_ended_at = now() where project_id = $1 and user_id = $2', [p.qlr.project, DEMO.users.hana.id]);
    try {
      const res = await fetchPath(printed.url);
      expect([res.status, await res.json()]).toEqual([422, { error: 'item_unprintable' }]);
    } finally {
      await p.owner.query('update project_member set access_ended_at = null where project_id = $1 and user_id = $2', [p.qlr.project, DEMO.users.hana.id]);
    }
  });
});

describe('an archived project (review finding 7)', () => {
  it('makes no new link and offers none, while the link made before still serves', async () => {
    await p.api('hana').archive.archive.mutate({ projectId: p.qlr.project, note: 'Handover pack sent; closing the project.' });
    const refused = await p.api('hana').closurePack.makeLink.mutate({ id: pack, days: 90 }).catch((e: unknown) => e);
    expect([code(refused), message(refused)]).toEqual(['BAD_REQUEST', 'projectArchived']);
    expect((await managerView()).actions.link).toBe(false);
    expect((await p.api('hana').closurePack.openLink.mutate({ token })).available).toBe(true);
  });
});
