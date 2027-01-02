/**
 * Phase 1a on the server: upload, parse, read, review. The model is replaced by a hand-written
 * test fixture (fixture-provider.ts); what it returns is never presented as Deputy's work.
 */
import pg from 'pg';
import { strToU8, zipSync } from 'fflate';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AiError, type AiSetup } from '@almodeer/ai';
import { createDb, createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp, ORG_HEADER } from '../src/app';
import { loadEnv } from '../src/env';
import { LINK_LIFETIME_MS, LocalEncryptedStore, sha256, signFileLink, verifyFileLink } from '../src/files';
import { titleFromFileName } from '../src/uploads';
import { Worker } from '../src/worker';
import { DEMO_ANSWERS, FixtureProvider, passageWith } from './fixture-provider';
import { baseEnv, client as clientFor, code, message, signIn as signInTo } from './helpers';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = (name: string) => readFileSync(path.resolve(here, '../../../packages/documents/test/fixtures', name));

let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
let provider: FixtureProvider;
let ai: AiSetup = { available: false, reason: 'no_key', effort: 'high' };
let layla: string;
let yousef: string;
let rami: string;

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv(baseEnv), pools, { ai: () => ai });
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  // The database harness seeds a reading of the demo project for its access tests; these tests start from none.
  await owner.query('delete from extraction_run where project_id = $1', [DEMO.project]);
  await owner.query('delete from job where org_id = $1', [DEMO.org]);
  layla = await signInTo(built.app, DEMO.users.layla.email);
  yousef = await signInTo(built.app, DEMO.users.yousef.email);
  rami = await signInTo(built.app, DEMO.users.rami.email);
}, 60_000);

afterAll(async () => {
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

const api = (cookie: string) => clientFor(built.app, cookie);

function upload(cookie: string | null, file: Buffer, name: string, kind = 'contract', headers: Record<string, string> = {}, fields: Record<string, string> = {}) {
  const form = new FormData();
  form.set('file', new Blob([new Uint8Array(file)]), name);
  form.set('kind', kind);
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  return built.app.fetch(
    new Request(`http://localhost:8787/api/projects/${DEMO.project}/documents`, {
      method: 'POST',
      headers: { ...(cookie ? { cookie } : {}), [ORG_HEADER]: DEMO.org, origin: baseEnv.APP_ORIGIN, ...headers },
      body: form,
    }),
  );
}

describe('files at rest and download links', () => {
  const store = new LocalEncryptedStore(baseEnv.FILE_STORAGE_DIR, baseEnv.FILE_ENCRYPTION_KEY);

  it('stores a file encrypted, once per organisation, and reads it back', async () => {
    const bytes = new TextEncoder().encode('The Supplier shall deliver the design.');
    const a = await store.put(DEMO.org, bytes);
    const b = await store.put(DEMO.org, bytes);
    expect(a).toEqual(b);
    const onDisk = readFileSync(path.join(baseEnv.FILE_STORAGE_DIR, DEMO.org, `${a.sha256}.bin`));
    expect(onDisk.includes(Buffer.from('Supplier'))).toBe(false);
    expect(new TextDecoder().decode(await store.get(a.key))).toBe('The Supplier shall deliver the design.');
  });

  it('refuses a file moved under another organisation, or a different key', async () => {
    const { key, sha256 } = await store.put(DEMO.org, new TextEncoder().encode('secret'));
    const other = '01a2309f-0000-7000-8000-000000000001';
    const { copyFileSync, mkdirSync } = await import('node:fs');
    mkdirSync(path.join(baseEnv.FILE_STORAGE_DIR, other), { recursive: true });
    copyFileSync(path.join(baseEnv.FILE_STORAGE_DIR, DEMO.org, `${sha256}.bin`), path.join(baseEnv.FILE_STORAGE_DIR, other, `${sha256}.bin`));
    await expect(store.get(`${other}/${sha256}`)).rejects.toThrow();
    await expect(new LocalEncryptedStore(baseEnv.FILE_STORAGE_DIR, Buffer.alloc(32, 9).toString('base64')).get(key)).rejects.toThrow();
    await expect(store.get('../etc/passwd')).rejects.toThrow(/Invalid file key/);
  });

  it('signs links for one person and one document, for five minutes', () => {
    const grant = { documentId: DEMO.docContract, userId: DEMO.users.layla.id, orgId: DEMO.org };
    const now = Date.now();
    const query = Object.fromEntries(new URL(`http://x${signFileLink(baseEnv.FILE_SIGNING_SECRET, grant, now)}`).searchParams);
    expect(verifyFileLink(baseEnv.FILE_SIGNING_SECRET, DEMO.docContract, query, now)).toEqual(grant);
    expect(verifyFileLink(baseEnv.FILE_SIGNING_SECRET, DEMO.docContract, query, now + LINK_LIFETIME_MS + 1)).toBeNull();
    expect(verifyFileLink(baseEnv.FILE_SIGNING_SECRET, DEMO.docAnnex, query, now)).toBeNull();
    expect(verifyFileLink(baseEnv.FILE_SIGNING_SECRET, DEMO.docContract, { ...query, u: DEMO.users.hana.id }, now)).toBeNull();
    expect(verifyFileLink('another-secret-that-is-long-enough-too', DEMO.docContract, query, now)).toBeNull();
  });

  it('names a document from its file name', () => {
    expect(titleFromFileName('C:\\Contracts\\Qamar_services_agreement v3.PDF')).toBe('Qamar services agreement v3');
    expect(titleFromFileName('.pdf')).toBe('Document');
  });
});

describe('uploading and parsing', () => {
  let uploaded: string;

  it('the PM uploads a PDF; the worker reads it into passages', async () => {
    const res = await upload(layla, fixture('contract-en.pdf'), 'Hosting agreement.pdf');
    expect(res.status).toBe(201);
    uploaded = ((await res.json()) as { id: string }).id;
    let docs = await api(layla).projects.documents.query({ projectId: DEMO.project });
    expect(docs.find((d) => d.id === uploaded)).toMatchObject({ status: 'uploaded', title: 'Hosting agreement', fileName: 'Hosting agreement.pdf', hasFile: true });

    await built.worker.drain();
    docs = await api(layla).projects.documents.query({ projectId: DEMO.project });
    const doc = docs.find((d) => d.id === uploaded)!;
    expect(doc).toMatchObject({ status: 'parsed', pageCount: 3, language: 'en', refusalReason: null });
    expect(doc.passageCount).toBeGreaterThan(5);
  });

  it('the same file is not uploaded twice', async () => {
    const res = await upload(layla, fixture('contract-en.pdf'), 'again.pdf');
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'duplicate', documentId: uploaded });
  });

  describe('a contract that is sent more than once', () => {
    /** The same agreement with a remark after its end: another file each. */
    const agreement = (n: number) => Buffer.concat([fixture('contract-en.pdf'), Buffer.from(`\n% ${n}\n`)]);
    const press = async (file: Buffer, fields: Record<string, string> = {}, name = 'Support agreement.pdf', who = layla) => {
      const res = await upload(who, file, name, 'contract', {}, { read: '1', ...fields });
      return { status: res.status, body: (await res.json()) as { id?: string; error?: string; documentId?: string } };
    };
    /** Each one that is there, and how often it was given out to be read. */
    const there = async () =>
      (await owner.query("select d.id, (select count(*)::int from job j where j.subject_id = d.id) as readings from source_document d where d.project_id = $1 and d.title = 'Support agreement'", [DEMO.project])).rows as { id: string; readings: number }[];

    afterEach(async () => {
      const ids = (await there()).map((d) => d.id);
      await owner.query('delete from job where subject_id = any($1)', [ids]);
      await owner.query('delete from source_document where id = any($1)', [ids]);
    });

    it('is there once and read once where two presses meet, and both get it', async () => {
      const presses = await Promise.all([press(agreement(1), { again: '1' }), press(agreement(1), { again: '1' })]);
      const [one, ...more] = await there();
      expect([more, one!.readings]).toEqual([[], 1]);
      expect(presses.map((p) => p.status).sort()).toEqual([200, 201]);
      expect(presses.map((p) => p.body)).toEqual([{ id: one!.id }, { id: one!.id }]);
    });

    it('is given back to a second press after the answer to the first was lost, and nobody else’s press or name is taken for it', async () => {
      const first = await press(agreement(1));
      expect(first.status).toBe(201);
      expect(await press(agreement(1), { again: '1' })).toEqual({ status: 200, body: first.body });
      const already = { status: 409, body: { error: 'duplicate', documentId: first.body.id } };
      expect(await press(agreement(1))).toEqual(already);
      expect(await press(agreement(1), { again: '1' }, 'Another name.pdf')).toEqual(already);
      expect(await press(agreement(1), { again: '1' }, undefined, await signInTo(built.app, DEMO.users.hana.email))).toEqual(already);
      expect(await there()).toEqual([{ id: first.body.id, readings: 1 }]);
    });

    it('holds back no other file that is sent at the same moment', async () => {
      let waits: ReturnType<typeof press> | undefined;
      let answered = false;
      await owner.query('begin');
      try {
        // As if the first press for this file were still on its way.
        await owner.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [`${DEMO.project}:${sha256(agreement(1))}`]);
        waits = press(agreement(1)).finally(() => (answered = true));
        expect((await press(agreement(2))).status).toBe(201);
        expect(answered).toBe(false);
      } finally {
        await owner.query('commit');
      }
      expect((await waits)!.status).toBe(201);
      expect((await there()).map((d) => d.readings)).toEqual([1, 1]);
    });
  });

  it('a file whose processing failed can be added again, and is processed afresh', async () => {
    const first = await upload(layla, fixture('contract-ar.pdf'), 'عقد.pdf');
    const { id } = (await first.json()) as { id: string };
    // Every attempt failed, as when the file store was out of reach: the worker gave up.
    await owner.query("update job set status = 'failed', last_error = 'internal' where subject_id = $1", [id]);
    await owner.query("update source_document set status = 'failed' where id = $1", [id]);

    // The PM and the co-manager add it again at the same moment. The row is held until both are
    // waiting to bring it back, so they meet: the first brings it back, the second finds a duplicate.
    const hana = await signInTo(built.app, DEMO.users.hana.email);
    let adding: Promise<Response[]> | undefined;
    await owner.query('begin');
    try {
      await owner.query('select 1 from source_document where id = $1 for update', [id]);
      adding = Promise.all([upload(layla, fixture('contract-ar.pdf'), 'عقد.pdf'), upload(hana, fixture('contract-ar.pdf'), 'عقد.pdf')]);
      const deadline = Date.now() + 10_000;
      for (;;) {
        // PostgreSQL reads the activity view once per transaction. Clearing that copy before each look
        // lets it see an upload whose connection opened after the first look.
        await owner.query('select pg_stat_clear_snapshot()');
        const { rows } = await owner.query(
          'select count(*)::int as n from pg_locks l join pg_stat_activity a on a.pid = l.pid where not l.granted and a.datname = current_database()',
        );
        if (rows[0].n >= 2) break;
        if (Date.now() > deadline) throw new Error('The two uploads never both waited for the held row');
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    } finally {
      // The transaction only holds the row. Ending it whatever happened lets the uploads finish, and a
      // failure here cannot leave the row held for the tests that follow.
      await owner.query('commit');
    }
    const answers = await Promise.all((await adding).map(async (r) => ({ status: r.status, body: await r.json() })));
    const won = answers.findIndex((a) => a.status === 201);
    expect(answers[won]).toEqual({ status: 201, body: { id } });
    expect(answers[1 - won]).toEqual({ status: 409, body: { error: 'duplicate', documentId: id } });
    expect((await owner.query("select count(*)::int as n from job where subject_id = $1 and status = 'queued'", [id])).rows[0].n).toBe(1);
    // Adding it again is an upload, recorded under whoever brought it back.
    const size = fixture('contract-ar.pdf').length;
    const by = [DEMO.users.layla.id, DEMO.users.hana.id][won];
    expect((await owner.query('select action, actor_user_id, details from audit_event where subject_id = $1 order by at, cmin::text::bigint', [id])).rows).toEqual([
      { action: 'source_document.upload', actor_user_id: DEMO.users.layla.id, details: { kind: 'contract', size } },
      { action: 'source_document.upload', actor_user_id: by, details: { kind: 'contract', size, again: true } },
    ]);
    let docs = await api(layla).projects.documents.query({ projectId: DEMO.project });
    expect(docs.filter((d) => d.title === 'عقد')).toMatchObject([{ id, status: 'uploaded' }]);
    await built.worker.drain();
    docs = await api(layla).projects.documents.query({ projectId: DEMO.project });
    expect(docs.find((d) => d.id === id)).toMatchObject({ status: 'parsed', language: 'ar' });
  });

  it('a scan is refused with the pages that are images', async () => {
    const res = await upload(layla, fixture('partly-scanned.pdf'), 'scan.pdf');
    const { id } = (await res.json()) as { id: string };
    await built.worker.drain();
    const doc = (await api(layla).projects.documents.query({ projectId: DEMO.project })).find((d) => d.id === id)!;
    expect(doc.status).toBe('refused');
    expect(doc.refusalReason).toBe('scanned');
    expect(doc.refusalPages.length).toBeGreaterThan(0);
    expect(doc.passageCount).toBe(0);
  });

  it('refuses files it cannot read, and people who may not upload', async () => {
    expect((await upload(layla, Buffer.from('just some text'), 'notes.txt')).status).toBe(415);
    expect((await upload(yousef, fixture('contract-ar.pdf'), 'x.pdf')).status).toBe(403);
    expect((await upload(null, fixture('contract-ar.pdf'), 'x.pdf')).status).toBe(401);
    expect((await upload(layla, fixture('contract-ar.pdf'), 'x.pdf', 'answer')).status).toBe(400);
    expect((await upload(layla, fixture('contract-ar.pdf'), 'x.pdf', 'contract', { origin: 'https://evil.example' })).status).toBe(403);
  });

  it('records the upload in the audit trail, with no file name or text', async () => {
    const rows = (await owner.query('select action, details from audit_event where subject_id = $1', [uploaded])).rows;
    expect(rows).toEqual([{ action: 'source_document.upload', details: { kind: 'contract', size: fixture('contract-en.pdf').length } }]);
  });

  it('the PM downloads the original through a five-minute link; others cannot', async () => {
    const { path: link } = await api(layla).projects.fileLink.mutate({ documentId: uploaded });
    const res = await built.app.fetch(new Request(`http://localhost:8787${link}`));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(Buffer.from(await res.arrayBuffer()).equals(fixture('contract-en.pdf'))).toBe(true);

    const altered = link.replace(/s=[^&]+/, 's=AAAA');
    expect((await built.app.fetch(new Request(`http://localhost:8787${altered}`))).status).toBe(403);
    await expect(api(rami).projects.fileLink.mutate({ documentId: uploaded })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    // The seeded demo documents have no original file.
    await expect(api(layla).projects.fileLink.mutate({ documentId: DEMO.docContract })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
  });

  it('a link stops working when the person loses access', async () => {
    const { path: link } = await api(layla).projects.fileLink.mutate({ documentId: uploaded });
    await owner.query("update project_member set role = 'team' where user_id = $1", [DEMO.users.layla.id]);
    try {
      expect((await built.app.fetch(new Request(`http://localhost:8787${link}`))).status).toBe(404);
    } finally {
      await owner.query("update project_member set role = 'manager' where user_id = $1", [DEMO.users.layla.id]);
    }
  });

  afterAll(async () => {
    // Later tests read the demo contract and annex only.
    await owner.query("delete from source_document where project_id = $1 and kind <> 'answer' and id not in ($2, $3)", [DEMO.project, DEMO.docContract, DEMO.docAnnex]);
  });
});

describe('reading the documents', () => {
  it('says plainly when the AI is not configured, and does not start', async () => {
    ai = { available: false, reason: 'no_key', effort: 'high' };
    const state = await api(layla).reading.state.query({ projectId: DEMO.project });
    expect(state).toMatchObject({ canManage: true, ai: { available: false, reason: 'no_key' }, documents: { parsed: 2, pending: 0 }, run: null });
    await expect(api(layla).reading.start.mutate({ projectId: DEMO.project })).rejects.toSatisfy((e) => message(e) === 'aiNotConfigured');
  });

  it('only the PM and co-manager can start or see a reading', async () => {
    provider = new FixtureProvider(DEMO_ANSWERS);
    ai = { available: true, provider, effort: 'high' };
    expect((await api(yousef).reading.state.query({ projectId: DEMO.project })).canManage).toBe(false);
    await expect(api(yousef).reading.start.mutate({ projectId: DEMO.project })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await expect(api(yousef).reading.items.query({ projectId: DEMO.project })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });

  it('reads the contract into verified facts, findings and questions', async () => {
    const { runId } = await api(layla).reading.start.mutate({ projectId: DEMO.project });
    await expect(api(layla).reading.start.mutate({ projectId: DEMO.project })).rejects.toSatisfy((e) => message(e) === 'readingInProgress');
    expect((await api(layla).reading.state.query({ projectId: DEMO.project })).run).toMatchObject({ id: runId, status: 'queued', step: 'extract' });

    await built.worker.drain();
    expect(provider.calls).toEqual(['extract_contract', 'find_issues', 'ask_questions']);
    const state = await api(layla).reading.state.query({ projectId: DEMO.project });
    expect(state.run).toMatchObject({ status: 'succeeded', step: 'done', documentCount: 2, whole: true, errorCode: null });
    // A file that came after it isn't in it.
    const [all] = (await owner.query<{ document_ids: string[] }>('select document_ids from extraction_run where id = $1', [state.run!.id])).rows;
    await owner.query('update extraction_run set document_ids = $2 where id = $1', [state.run!.id, all!.document_ids.slice(0, 1)]);
    expect((await api(layla).reading.state.query({ projectId: DEMO.project })).run).toMatchObject({ documentCount: 1, whole: false });
    await owner.query('update extraction_run set document_ids = $2 where id = $1', [state.run!.id, all!.document_ids]);
    expect(state.counts).toEqual({ proposed: 4, confirmed: 0, corrected: 0, rejected: 0, needsConfirmation: 0, findingsOpen: 1, questionsOpen: 1 });

    const items = await api(layla).reading.items.query({ projectId: DEMO.project });
    expect(items.map((i) => i.kind)).toEqual(['deliverable', 'milestone', 'payment_term', 'obligation']);
    const milestone = items.find((i) => i.kind === 'milestone')!;
    expect(milestone).toMatchObject({ needsConfirmation: null, citations: [{ quote: 'M4 Release for user acceptance testing: 22 June 2027' }] });
    const deliverable = items[0]!;
    const c = deliverable.citations[0]!;
    expect(c).toMatchObject({ documentTitle: 'Services agreement: Qamar patient portal', clauseRef: '4.3', page: 2 });
    expect(c.passageText.slice(c.start, c.end)).toBe(c.quote);

    // The invented penalty never became a fact; the rejection is kept with the run for evaluation.
    const rejections = (await owner.query('select subject, reason from extraction_rejection where run_id = $1 order by subject', [runId])).rows;
    expect(rejections).toEqual(
      expect.arrayContaining([
        { subject: 'penalty', reason: 'quote_not_found' },
        { subject: 'finding', reason: 'quote_not_found' },
      ]),
    );

    const findings = await api(layla).reading.findings.query({ projectId: DEMO.project });
    expect(findings).toHaveLength(1);
    expect(findings[0]!.citations.map((x) => x.clauseRef)).toEqual(['4.3', 'B.2']);
    const questions = await api(layla).reading.questions.query({ projectId: DEMO.project });
    expect(questions.map((q) => q.status)).toEqual(['open']);
  });

  it('records the model and token use on the run, and nothing of the contract in it', async () => {
    const run = (await owner.query("select model, effort, input_tokens, output_tokens, prompt_versions, error_code from extraction_run where status = 'succeeded' and project_id = $1", [DEMO.project])).rows[0];
    expect(run).toMatchObject({ model: 'test-fixture', effort: 'high', input_tokens: 3000, output_tokens: 600, error_code: null });
    expect(Object.keys(run.prompt_versions).sort()).toEqual(['ask_questions', 'extract_contract', 'find_issues']);
  });
});

describe('reviewing', () => {
  const items = () => api(layla).reading.items.query({ projectId: DEMO.project });

  it('confirms a fact, and refuses a change made from an out-of-date copy', async () => {
    const [item] = await items();
    const { version } = await api(layla).reading.review.mutate({ action: 'confirm', itemId: item!.id, version: item!.version });
    expect(version).toBe(item!.version + 1);
    await expect(api(layla).reading.review.mutate({ action: 'reject', itemId: item!.id, version: item!.version, reason: 'duplicate' })).rejects.toSatisfy(
      (e) => code(e) === 'CONFLICT',
    );
  });

  it('a correction keeps what was read beside it; reopening restores the reading', async () => {
    const milestone = (await items()).find((i) => i.kind === 'milestone')!;
    const fields = { ...milestone.fields, date: '2027-06-15' };
    let { version } = await api(layla).reading.review.mutate({ action: 'correct', itemId: milestone.id, version: milestone.version, fields, note: 'Agreed by email' });
    let now = (await items()).find((i) => i.id === milestone.id)!;
    expect(now).toMatchObject({ reviewStatus: 'corrected', fields: { date: '2027-06-15' }, extractedFields: { date: '2027-06-22' }, note: 'Agreed by email' });

    ({ version } = await api(layla).reading.review.mutate({ action: 'reopen', itemId: milestone.id, version }));
    now = (await items()).find((i) => i.id === milestone.id)!;
    expect(now).toMatchObject({ reviewStatus: 'proposed', fields: { date: '2027-06-22' }, extractedFields: null, note: null });
    expect(now.version).toBe(version);
  });

  it('a correction must be a sound value; saving the reading unchanged is a confirmation', async () => {
    const payment = (await items()).find((i) => i.kind === 'payment_term')!;
    await expect(
      api(layla).reading.review.mutate({ action: 'correct', itemId: payment.id, version: payment.version, fields: { ...payment.fields, daysToPay: -3 } }),
    ).rejects.toSatisfy((e) => message(e) === 'invalidFields');
    await expect(api(layla).reading.review.mutate({ action: 'correct', itemId: payment.id, version: payment.version, fields: { trigger: 1 } })).rejects.toSatisfy(
      (e) => message(e) === 'invalidFields',
    );
    await api(layla).reading.review.mutate({ action: 'correct', itemId: payment.id, version: payment.version, fields: payment.fields });
    expect((await items()).find((i) => i.id === payment.id)!.reviewStatus).toBe('confirmed');
  });

  it('rejects a fact with a reason', async () => {
    const obligation = (await items()).find((i) => i.kind === 'obligation')!;
    await api(layla).reading.review.mutate({ action: 'reject', itemId: obligation.id, version: obligation.version, reason: 'not_relevant' });
    expect((await items()).find((i) => i.id === obligation.id)).toMatchObject({ reviewStatus: 'rejected', rejectionReason: 'not_relevant' });
  });

  it('a team member cannot review', async () => {
    const [item] = await items();
    await expect(api(yousef).reading.review.mutate({ action: 'reopen', itemId: item!.id, version: item!.version + 1 })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
  });

  it('resolves a finding with a note, and opens it again', async () => {
    const [finding] = await api(layla).reading.findings.query({ projectId: DEMO.project });
    const { version } = await api(layla).reading.setFinding.mutate({ findingId: finding!.id, version: finding!.version, status: 'resolved', note: 'Client chose 15 June' });
    expect((await api(layla).reading.findings.query({ projectId: DEMO.project }))[0]).toMatchObject({ status: 'resolved', note: 'Client chose 15 June' });
    await api(layla).reading.setFinding.mutate({ findingId: finding!.id, version, status: 'open' });
    expect((await api(layla).reading.findings.query({ projectId: DEMO.project }))[0]).toMatchObject({ status: 'open', note: null });
  });
});

describe('answering questions and reading again', () => {
  it('an answer becomes a source document of its own', async () => {
    const [question] = await api(layla).reading.questions.query({ projectId: DEMO.project });
    const { documentId } = await api(layla).reading.answer.mutate({ questionId: question!.id, version: question!.version, answer: 'The client agreed to 15 June 2027 in writing.' });
    expect((await api(layla).reading.questions.query({ projectId: DEMO.project }))[0]).toMatchObject({ status: 'answered', answer: 'The client agreed to 15 June 2027 in writing.' });
    const docs = await api(layla).projects.documents.query({ projectId: DEMO.project });
    expect(docs.find((d) => d.id === documentId)).toMatchObject({ kind: 'answer', status: 'parsed', passageCount: 1, hasFile: false });
    await expect(api(layla).reading.answer.mutate({ questionId: question!.id, version: question!.version, answer: 'Again' })).rejects.toSatisfy((e) => code(e) === 'CONFLICT');
  });

  it('reading again includes the answers and keeps every decision on an item read the same way', async () => {
    const before = await api(layla).reading.items.query({ projectId: DEMO.project });
    provider.calls = [];
    await api(layla).reading.start.mutate({ projectId: DEMO.project });
    await built.worker.drain();
    const state = await api(layla).reading.state.query({ projectId: DEMO.project });
    expect(state.run).toMatchObject({ status: 'succeeded', documentCount: 3 });
    const after = await api(layla).reading.items.query({ projectId: DEMO.project });
    expect(after.map((i) => i.id)).not.toEqual(before.map((i) => i.id));
    expect(after.map((i) => [i.kind, i.reviewStatus])).toEqual(before.map((i) => [i.kind, i.reviewStatus]));
    expect(after.find((i) => i.kind === 'obligation')!.rejectionReason).toBe('not_relevant');
  });

  it('each document says how many facts were read from it, how many are confirmed, and when Deputy last read it (UX-65)', async () => {
    const items = (await api(layla).reading.items.query({ projectId: DEMO.project })).filter((i) => i.reviewStatus !== 'rejected');
    const docs = await api(layla).projects.documents.query({ projectId: DEMO.project });
    const { run } = await api(layla).reading.state.query({ projectId: DEMO.project });
    for (const d of docs) {
      const cited = items.filter((i) => i.citations.some((c) => c.documentId === d.id));
      expect(d.facts).toEqual({ total: cited.length, confirmed: cited.filter((i) => i.reviewStatus === 'confirmed' || i.reviewStatus === 'corrected').length });
      // A file that could not be read was never part of a reading.
      if (d.status !== 'parsed') expect(d.readOn).toBeNull();
    }
    const contract = docs.find((d) => d.kind === 'contract' && d.status === 'parsed')!;
    expect(contract.facts.total).toBeGreaterThan(0);
    expect(contract.readOn).toEqual(run!.readOn);
  });
});

describe('when the AI fails', () => {
  it('a passing outage is retried later, and the reading resumes where it stopped', async () => {
    provider.calls = [];
    provider.failures = [];
    const realFind = provider.complete.bind(provider);
    let failedOnce = false;
    provider.complete = async (request) => {
      if (request.task === 'find_issues' && !failedOnce) {
        failedOnce = true;
        provider.calls.push(request.task);
        throw new AiError('unavailable', '529');
      }
      return realFind(request);
    };
    const { runId } = await api(layla).reading.start.mutate({ projectId: DEMO.project });
    await built.worker.drain();
    let run = (await owner.query('select status, step from extraction_run where id = $1', [runId])).rows[0];
    expect(run).toEqual({ status: 'running', step: 'issues' });
    const job = (await owner.query("select status, last_error, run_after > now() as later from job where subject_id = $1", [runId])).rows[0];
    expect(job).toEqual({ status: 'queued', last_error: 'ai.unavailable', later: true });

    await owner.query('update job set run_after = now() where subject_id = $1', [runId]);
    await built.worker.drain();
    run = (await owner.query('select status, step from extraction_run where id = $1', [runId])).rows[0];
    expect(run).toEqual({ status: 'succeeded', step: 'done' });
    expect(provider.calls).toEqual(['extract_contract', 'find_issues', 'find_issues', 'ask_questions']);
    provider.complete = realFind;
  });

  it('a refusal stops the reading with a code the app can explain', async () => {
    provider.failures = [new AiError('refused', 'cyber')];
    const { runId } = await api(layla).reading.start.mutate({ projectId: DEMO.project });
    await built.worker.drain();
    const state = await api(layla).reading.state.query({ projectId: DEMO.project });
    expect(state.run).toMatchObject({ id: runId, status: 'failed', errorCode: 'refused' });
    // The last completed reading is still the one shown.
    expect((await api(layla).reading.items.query({ projectId: DEMO.project })).length).toBe(4);
  });
});

describe('while a reading runs', () => {
  const items = () => api(layla).reading.items.query({ projectId: DEMO.project });
  const files = new LocalEncryptedStore(baseEnv.FILE_STORAGE_DIR, baseEnv.FILE_ENCRYPTION_KEY);
  const worker = (leaseSeconds?: number) => new Worker(createDb(pools.app), files, () => ai, undefined, leaseSeconds);

  it('decisions made while a new reading runs are kept in it, and the reading it replaced takes no more', async () => {
    provider.failures = [];
    const real = provider.complete.bind(provider);
    const before = await items();
    const deliverable = before.find((i) => i.kind === 'deliverable')!;
    const milestone = before.find((i) => i.kind === 'milestone')!;
    expect([deliverable.reviewStatus, milestone.reviewStatus]).toEqual(['confirmed', 'proposed']);
    const [finding] = await api(layla).reading.findings.query({ projectId: DEMO.project });
    const [question] = await api(layla).reading.questions.query({ projectId: DEMO.project });

    let corrected = 0;
    provider.complete = async (request) => {
      if (request.task === 'ask_questions' && !corrected) {
        // The new reading's facts are stored; the PM is still reviewing the reading on screen.
        corrected = (await api(layla).reading.review.mutate({ action: 'correct', itemId: milestone.id, version: milestone.version, fields: { ...milestone.fields, date: '2027-06-15' } })).version;
        await api(layla).reading.review.mutate({ action: 'reopen', itemId: deliverable.id, version: deliverable.version });
      }
      return real(request);
    };
    try {
      await api(layla).reading.start.mutate({ projectId: DEMO.project });
      await built.worker.drain();
    } finally {
      provider.complete = real;
    }

    const after = await items();
    expect(after.map((i) => i.id).filter((id) => before.some((b) => b.id === id))).toEqual([]);
    expect(after.map((i) => [i.kind, i.reviewStatus])).toEqual([
      ['deliverable', 'proposed'],
      ['milestone', 'corrected'],
      ['payment_term', 'confirmed'],
      ['obligation', 'rejected'],
    ]);
    expect(after.find((i) => i.kind === 'milestone')).toMatchObject({ fields: { date: '2027-06-15' }, extractedFields: { date: '2027-06-22' } });
    // Carried decisions are already in the audit trail, on the facts they were made on.
    expect((await owner.query('select count(*)::int as n from audit_event where subject_id = any($1)', [after.map((i) => i.id)])).rows[0].n).toBe(0);

    // A screen still showing the replaced reading is told it changed, rather than saving into it.
    const stale = (e: unknown) => code(e) === 'CONFLICT' && message(e) === 'changedElsewhere';
    await expect(api(layla).reading.review.mutate({ action: 'confirm', itemId: milestone.id, version: corrected })).rejects.toSatisfy(stale);
    await expect(api(layla).reading.setFinding.mutate({ findingId: finding!.id, version: finding!.version, status: 'dismissed' })).rejects.toSatisfy(stale);
    await expect(api(layla).reading.setQuestion.mutate({ questionId: question!.id, version: question!.version, status: 'dismissed' })).rejects.toSatisfy(stale);
    await expect(api(layla).reading.answer.mutate({ questionId: question!.id, version: question!.version, answer: 'Agreed at the kickoff meeting.' })).rejects.toSatisfy(stale);
  });

  it('a long reading keeps its worker: the lease is renewed while it runs', async () => {
    const real = provider.complete.bind(provider);
    let runId = '';
    const seen: unknown[] = [];
    provider.complete = async (request) => {
      if (request.task === 'extract_contract' && seen.length === 0) {
        // The model takes longer than the whole lease.
        await new Promise((resolve) => setTimeout(resolve, 3000));
        seen.push((await owner.query('select locked_until > now() as held from job where subject_id = $1', [runId])).rows[0].held);
        seen.push(await built.worker.runOnce());
      }
      return real(request);
    };
    try {
      ({ runId } = await api(layla).reading.start.mutate({ projectId: DEMO.project }));
      await worker(2).runOnce();
    } finally {
      provider.complete = real;
    }
    // Still held, so another worker found nothing to take.
    expect(seen).toEqual([true, false]);
    expect((await owner.query('select status, attempts from job where subject_id = $1', [runId])).rows[0]).toEqual({ status: 'done', attempts: 1 });
  });

  it('a worker whose lease ran out stores nothing twice, and leaves the job to the worker that took it', async () => {
    const real = provider.complete.bind(provider);
    let runId = '';
    let stalled = false;
    provider.calls = [];
    provider.complete = async (request) => {
      if (request.task === 'extract_contract' && !stalled) {
        stalled = true;
        // The first worker is still waiting for the model when its lease runs out; a second worker takes the job and reads it all.
        await owner.query("update job set locked_until = now() - interval '1 second' where subject_id = $1", [runId]);
        await built.worker.drain();
      }
      return real(request);
    };
    try {
      ({ runId } = await api(layla).reading.start.mutate({ projectId: DEMO.project }));
      await worker().runOnce();
    } finally {
      provider.complete = real;
    }
    // The second worker's three steps, then the first worker's answer, which is dropped: nothing after it is asked twice.
    expect(provider.calls).toEqual(['extract_contract', 'find_issues', 'ask_questions', 'extract_contract']);
    const counts = (
      await owner.query(
        `select (select count(*)::int from contract_item where run_id = $1) as items, (select count(*)::int from finding where run_id = $1) as findings,
                (select count(*)::int from question where run_id = $1) as questions`,
        [runId],
      )
    ).rows[0];
    expect(counts).toEqual({ items: 4, findings: 1, questions: 1 });
    expect((await owner.query('select status, step from extraction_run where id = $1', [runId])).rows[0]).toEqual({ status: 'succeeded', step: 'done' });
    expect((await owner.query('select status, attempts from job where subject_id = $1', [runId])).rows[0]).toEqual({ status: 'done', attempts: 2 });
  });

  it('a server that is stopping hands a long reading back, and another worker takes it up at once and stores it once', async () => {
    const real = provider.complete.bind(provider);
    let answer!: () => void;
    const answered = new Promise<void>((resolve) => (answer = resolve));
    let asked!: () => void;
    const waiting = new Promise<void>((resolve) => (asked = resolve));
    let first = true;
    provider.complete = async (request) => {
      if (request.task === 'extract_contract' && first) {
        first = false;
        asked();
        await answered;
      }
      return real(request);
    };
    const stopping = worker();
    try {
      const { runId } = await api(layla).reading.start.mutate({ projectId: DEMO.project });
      const job = async () => (await owner.query('select status, attempts, run_after <= now() as due, last_error from job where subject_id = $1', [runId])).rows[0];
      stopping.start();
      await waiting;
      await stopping.stop(50);
      expect(await job()).toEqual({ status: 'queued', attempts: 1, due: true, last_error: 'stopped' });
      // The other server's worker, long before the lease of the first would have run out.
      await built.worker.drain();
      expect(await job()).toMatchObject({ status: 'done', attempts: 2 });
      // Were the first still there when its answer came, it would store nothing.
      answer();
      await stopping.stop();
      expect((await owner.query('select count(*)::int as n from contract_item where run_id = $1', [runId])).rows[0].n).toBe(4);
      expect(await job()).toMatchObject({ status: 'done', attempts: 2 });
    } finally {
      answer();
      provider.complete = real;
    }
  });

  /**
   * The first worker's lease runs out while it waits for the model to read the contract, and a
   * second worker takes the job. The first worker's answer, or the model's refusal, comes back
   * while the second worker is finding issues.
   */
  async function overtaken(refused: boolean): Promise<string> {
    const real = provider.complete.bind(provider);
    let runId = '';
    let second: Promise<boolean> | undefined;
    let secondFindsIssues!: () => void;
    let firstStopped!: () => void;
    const finding = new Promise<void>((resolve) => (secondFindsIssues = resolve));
    const stopped = new Promise<void>((resolve) => (firstStopped = resolve));
    let extracts = 0;
    let issues = 0;
    provider.calls = [];
    provider.complete = async (request) => {
      if (request.task === 'extract_contract' && extracts++ === 0) {
        await owner.query("update job set locked_until = now() - interval '1 second' where subject_id = $1", [runId]);
        second = built.worker.runOnce();
        await finding;
        if (refused) throw new AiError('refused', 'cyber');
      } else if (request.task === 'find_issues' && issues++ === 0) {
        secondFindsIssues();
        await stopped;
      }
      return real(request);
    };
    try {
      ({ runId } = await api(layla).reading.start.mutate({ projectId: DEMO.project }));
      await worker().runOnce();
      firstStopped();
      await second;
    } finally {
      provider.complete = real;
    }
    expect((await owner.query('select status, attempts from job where subject_id = $1', [runId])).rows[0]).toEqual({ status: 'done', attempts: 2 });
    return runId;
  }

  it('a worker that has lost its job asks the model nothing more', async () => {
    const runId = await overtaken(false);
    // Each worker read the contract once; only the worker that holds the job went on.
    expect(provider.calls).toEqual(['extract_contract', 'extract_contract', 'find_issues', 'ask_questions']);
    expect((await owner.query('select status, step from extraction_run where id = $1', [runId])).rows[0]).toEqual({ status: 'succeeded', step: 'done' });
    expect((await owner.query('select count(*)::int as n from contract_item where run_id = $1', [runId])).rows[0].n).toBe(4);
  });

  it('a worker that has lost its job does not stop the reading of the worker that took it', async () => {
    const runId = await overtaken(true);
    expect((await owner.query('select status, step, error_code from extraction_run where id = $1', [runId])).rows[0]).toEqual({ status: 'succeeded', step: 'done', error_code: null });
  });
});

describe('a file is cut into passages once, when it is read in', () => {
  const texts = async (documentId: string) => (await owner.query<{ id: string; text: string }>('select id, text from passage where document_id = $1 order by ordinal', [documentId])).rows;
  const added = async (file: Buffer, name: string) => {
    const { id } = (await (await upload(layla, file, name)).json()) as { id: string };
    await built.worker.drain();
    return id;
  };

  it('a project read before titles were passages keeps what its facts point to, and a file added since has them', async () => {
    const old = await added(fixture('contract-ar.pdf'), 'عقد قديم.pdf');
    // As it was cut before: its first line, a title that nothing comes under, stood in no passage.
    const title = (await texts(old))[0]!;
    expect(title.text).toBe('Confidential');
    await owner.query('delete from passage where id = $1', [title.id]);
    for (const p of await texts(old)) await owner.query('update passage set ordinal = ordinal - 1 where id = $1', [p.id]);
    const before = await texts(old);

    const fee = 'قيمة العقد الإجمالية 250,000 ريال سعودي';
    provider = new FixtureProvider({
      ...DEMO_ANSWERS,
      extract_contract: (d, request) => {
        const read = DEMO_ANSWERS.extract_contract!(d, request) as { payment_terms: unknown[] };
        return { ...read, payment_terms: [{ fields: { trigger: 'الدفعات', amount: 250_000, currency: 'SAR', percentage: null, daysToPay: null }, citations: [{ passage: passageWith(d, fee), quote: fee }] }] };
      },
    });
    ai = { available: true, provider, effort: 'high' };
    const cited = async () => {
      await api(layla).reading.start.mutate({ projectId: DEMO.project });
      await built.worker.drain();
      const items = await api(layla).reading.items.query({ projectId: DEMO.project });
      return items.flatMap((i) => i.citations).filter((c) => c.documentId === old).map((c) => [c.passageId, c.clauseRef, c.passageText.slice(c.start, c.end)]);
    };
    const first = await cited();
    expect(first).toEqual([[before.find((p) => p.text.startsWith(fee))!.id, '٢-١', fee]]);

    // Asked to be read in again, and read by Deputy again.
    await owner.query("insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), $1, 'parse_document', $2, $3)", [DEMO.org, old, DEMO.users.layla.id]);
    await built.worker.drain();
    expect(await cited()).toEqual(first);
    expect(await texts(old)).toEqual(before);

    const since = await added(fixture('marks-ar.pdf'), 'عقد جديد.pdf');
    expect((await texts(since)).map((p) => p.text)).toEqual(expect.arrayContaining(['عقد توريد أجهزة حاسب']));
    expect(await texts(old)).toEqual(before);
  });

  it('a day that a numbered heading writes is among the dates of the contract, in both languages', async () => {
    const lines = ['1. Fees', '1.1 The fee is fixed.', '2. Completion by 30 November 2028', '2.1 It may be moved once.', '٣. الإنجاز بحلول ٣١ ديسمبر ٢٠٢٨', '٣-١ يجوز تأجيله مرة واحدة.'];
    const document = lines.map((line) => `<w:p><w:r><w:t>${line}</w:t></w:r></w:p>`).join('');
    const word = zipSync({ 'word/document.xml': strToU8(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${document}</w:body></w:document>`) });
    const id = await added(Buffer.from(word), 'Dates.docx');
    const { days } = await api(layla).reading.written.query({ projectId: DEMO.project });
    const here = days.flatMap((d) => d.places.filter((p) => p.documentId === id).map((p) => [d.on, p.clauseRef, p.sentence]));
    expect(here).toEqual([
      ['2028-11-30', '2', 'Completion by 30 November 2028'],
      ['2028-12-31', '٣', 'الإنجاز بحلول ٣١ ديسمبر ٢٠٢٨'],
    ]);
  });
});
