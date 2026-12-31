/**
 * The archive on Qamar lab results app as its fixture plays it (docs/knowledge-and-archive.md gate items
 * 1 to 6 and 14, sections 4 to 7): the index for every role, files' text read for search and never for
 * facts, scans described before they are stored, versions and lifecycle, tags, the preview's signed links,
 * a task's file kept once, and the scanned contract kept in the archive instead.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { code, message } from './helpers';
import { playedQamarLab, type PlayedQlr } from './qamar-lab-setup';

let p: PlayedQlr;
beforeAll(async () => {
  p = await playedQamarLab();
}, 180_000);
afterAll(async () => p?.close());

const items = async (who: Parameters<PlayedQlr['api']>[0]) => (await p.api(who).archive.items.query({ projectId: p.qlr.project })).items;
const fetchLink = (path: string) => p.built.app.fetch(new Request(`http://localhost:8787${path}`));

describe('Documents is the archive', () => {
  it('holds the 17 items of section 21.4 for Hana, one waiting for her', async () => {
    const index = await p.api('hana').archive.items.query({ projectId: p.qlr.project });
    const count = (type: string) => index.items.filter((i) => i.type === type).length;
    expect([index.items.length, count('source'), count('plan'), count('outgoing'), count('file'), count('task_file')]).toEqual([17, 1, 4, 5, 5, 2]);
    expect(index.waiting).toBe(1);
    // CR-2 is signed with no signed copy: it waits first.
    expect(index.items[0]).toMatchObject({ type: 'outgoing', subKind: 'change_request', lifecycle: 'signed', waits: true });
    const lifecycles = Object.fromEntries(index.items.filter((i) => i.type !== 'task_file').map((i) => [i.title || i.subKind, i.lifecycle]));
    expect(lifecycles).toMatchObject({
      'Qamar lab results app agreement': 'received',
      'User guide': 'approved',
      'Acceptance certificate': 'signed',
      'Hosting approval letter': 'received',
      'CR-1 signed': 'signed',
      'The agreement was signed.': 'sent',
      'Change request 1': 'signed',
      'Change request 2': 'signed',
    });
    expect(index.items.filter((i) => i.type === 'plan').map((i) => i.lifecycle).sort()).toEqual(['approved', 'approved', 'approved', 'replaced']);
  });

  it('gives each reader only what they may read', async () => {
    const titles = async (who: Parameters<PlayedQlr['api']>[0]) => (await items(who)).map((i) => `${i.type}:${i.title || i.subKind}`).sort();
    // Yousef: files shared with the team, the plan versions a team member reads, the sent documents shared with the team, and the task files.
    expect(await titles('yousef')).toEqual(
      [
        'file:Go-live day', 'file:Hosting approval letter', 'file:User guide', 'outgoing:Change request 1', 'outgoing:Change request 2',
        'plan:charter', 'plan:schedule', 'plan:schedule', 'plan:scope', 'task_file:Results screen.png', 'task_file:Test report.xlsx',
      ].sort(),
    );
    // Salma: what was shared with Qamar Health Cluster and what was sent to it, and no plan.
    expect((await titles('salma')).filter((t) => t.startsWith('plan') || t.startsWith('task_file'))).toEqual([]);
    expect(await titles('salma')).toContain('file:Acceptance certificate');
    // An owner, admin or portfolio lead with no role on QLR: titles and kinds only.
    for (const who of ['noura', 'maha'] as const) expect((await items(who)).every((i) => i.access === 'metadata' && (i.type === 'file' || i.type === 'source'))).toBe(true);
    // Lina and Layla are not on QLR.
    expect(await items('lina')).toEqual([]);
  });
});

describe('text, scans and images', () => {
  it('finds the user guide by a word inside it, reads no fact from it, and finds the certificate by its description only', async () => {
    const found = await p.api('yousef').search.find.query({ projectId: p.qlr.project, query: 'released' });
    expect(JSON.stringify(found)).toContain('Results are released after the doctor reviews them.');
    const facts = await p.owner.query(
      `select count(*)::int as n from extraction_run r where r.project_id = $1 and $2 = any(r.document_ids)`,
      [p.qlr.project, p.qlr.files.userGuide],
    );
    expect(facts.rows[0].n).toBe(0);
    const passages = await p.owner.query('select count(*)::int as n from passage where document_id = $1', [p.qlr.files.certificate]);
    expect(passages.rows[0].n).toBe(0);
    const certificate = (await items('hana')).filter((i) => (i.description ?? '').includes('signed acceptance certificate'));
    expect(certificate.map((i) => i.id)).toEqual([p.qlr.files.certificate]);
  });

  it('refuses a scan with no description until one is given', async () => {
    const without = await p.addFile('hana', 'archive/qlr-cr2-signed-scan.pdf', 'Another scan.pdf', { kind: 'other', lifecycle: 'received' });
    expect([without.status, ((await without.json()) as { error: string }).error]).toEqual([400, 'description_needed']);
    const withIt = await p.addFile('hana', 'archive/qlr-cr2-signed-scan.pdf', 'Another scan.pdf', { kind: 'other', lifecycle: 'received', description: 'A scan kept for the test.' });
    expect(withIt.status).toBe(201);
    const id = ((await withIt.json()) as { id: string }).id;
    const f = await p.api('hana').archive.file.query({ id });
    expect([f.textState, f.status]).toEqual(['scan', 'stored']);
    // The same file again is refused as already there.
    expect((await p.addFile('hana', 'archive/qlr-cr2-signed-scan.pdf', 'Again.pdf', { kind: 'other', lifecycle: 'received', description: 'Again.' })).status).toBe(409);
    await p.owner.query('delete from source_document where id = $1', [id]);
    // A team member adds nothing to the archive.
    expect((await p.addFile('yousef', 'archive/qlr-user-guide-v2.pdf', 'Guide.pdf', { kind: 'deliverable', lifecycle: 'draft' })).status).toBe(403);
  });

  it('keeps a scanned contract refused as a source in the archive instead', async () => {
    const form = new FormData();
    form.set('file', new Blob([new Uint8Array((await import('../scripts/qamar-lab')).qlrFile('archive/qpp-contract-scan.pdf'))]), 'QPP contract scan.pdf');
    form.set('kind', 'contract');
    const cookie = await (await import('./helpers')).signIn(p.built.app, DEMO.users.layla.email);
    const res = await p.built.app.fetch(
      new Request(`http://localhost:8787/api/projects/${DEMO.project}/documents`, { method: 'POST', headers: { cookie, 'x-almodeer-org': DEMO.org, origin: p.env.APP_ORIGIN }, body: form }),
    );
    expect(res.status).toBe(201);
    const id = ((await res.json()) as { id: string }).id;
    await p.built.worker.drain();
    const layla = (await import('./helpers')).client(p.built.app, cookie);
    const refused = await layla.projects.document.query({ documentId: id });
    expect([refused.status, refused.refusalReason, refused.purpose]).toEqual(['refused', 'scanned', 'source']);
    await layla.archive.keepRefusedSource.mutate({ id, version: refused.version, kind: 'other', description: 'A scanned copy of the patient portal agreement.' });
    const kept = await layla.archive.file.query({ id });
    expect([kept.purpose, kept.status, kept.textState, kept.lifecycle]).toEqual(['archive', 'stored', 'scan', 'received']);
    // The contract reading never reads it.
    expect((await layla.projects.documents.query({ projectId: DEMO.project })).some((d) => d.id === id)).toBe(false);
  });
});

describe('versions, lifecycle, tags and preview', () => {
  it('adds version 2 of the user guide, marks it Approved, and reads version 1 as Replaced', async () => {
    // Pressed twice while the first press is still on its way, and once more after its answer was lost: one version, and each press gets it.
    const add = (more: Record<string, string> = {}) => p.addFile('hana', 'archive/qlr-user-guide-v2.pdf', 'User guide v2.pdf', { supersedes: p.qlr.files.userGuide, lifecycle: 'draft', ...more });
    const presses = [...(await Promise.all([add(), add()])), await add()];
    expect(presses.map((r) => r.status).sort()).toEqual([200, 200, 201]);
    const added = await Promise.all(presses.map(async (r) => ((await r.json()) as { id: string }).id));
    expect(new Set(added).size).toBe(1);
    const v2 = added[0]!;
    // With other words it is no press again: nobody is told that those were kept.
    const reworded = await add({ description: 'Checked by the client.' });
    expect([reworded.status, await reworded.json()]).toEqual([409, { error: 'duplicate', documentId: v2 }]);
    let f = await p.api('hana').archive.file.query({ id: v2 });
    await p.api('hana').archive.setLifecycle.mutate({ id: v2, version: f.version, lifecycle: 'approved' });
    f = await p.api('hana').archive.file.query({ id: v2 });
    expect([f.title, f.kind, f.lifecycle, f.lifecycleOn, f.versions.map((v) => v.lifecycle)]).toEqual(['User guide', 'deliverable', 'approved', '2027-03-10', ['replaced', 'approved']]);
    // Only the managers set a lifecycle.
    expect(code(await p.api('yousef').archive.setLifecycle.mutate({ id: v2, version: f.version, lifecycle: 'signed' }).catch((e) => e))).toBe('FORBIDDEN');
  });

  it('tags the hosting letter, filters by the tag, and refuses an eleventh tag', async () => {
    const letter = await p.api('hana').archive.file.query({ id: p.qlr.files.hosting });
    await p.api('hana').archive.setTags.mutate({ id: letter.id, version: letter.version, tags: ['hosting', 'approvals'] });
    expect((await items('hana')).filter((i) => i.tags.includes('hosting')).map((i) => i.id)).toEqual([p.qlr.files.hosting]);
    const again = await p.api('hana').archive.file.query({ id: letter.id });
    const eleven = Array.from({ length: 11 }, (_, i) => `tag ${i + 1}`);
    expect(code(await p.api('hana').archive.setTags.mutate({ id: letter.id, version: again.version, tags: eleven }).catch((e) => e))).toBe('BAD_REQUEST');
  });

  it('previews through links signed for five minutes, checked again when used', async () => {
    const guide = await p.api('yousef').archive.file.query({ id: p.qlr.files.userGuide });
    expect(guide.links!.pages.length).toBe(6);
    const page = await fetchLink(guide.links!.pages[0]!);
    expect([page.status, page.headers.get('content-type')]).toEqual([200, 'image/png']);
    const photo = await p.api('yousef').archive.file.query({ id: p.qlr.files.photo });
    expect((await fetchLink(photo.links!.view!)).headers.get('content-type')).toBe('image/jpeg');
    const download = await fetchLink(guide.links!.download!);
    expect([download.status, download.headers.get('content-disposition')]).toEqual([200, expect.stringContaining('attachment')]);
    // An altered link is refused.
    expect((await fetchLink(guide.links!.download!.replace(/s=[^&]+/, 's=AAAA'))).status).toBe(404);
    // Salma does not read the hosting letter, so she gets no link to it.
    expect(code(await p.api('salma').archive.file.query({ id: p.qlr.files.hosting }).catch((e) => e))).toBe('NOT_FOUND');
    expect(message(await p.api('salma').archive.file.query({ id: p.qlr.files.hosting }).catch((e) => e))).toBe('notFound');
  });

  it('keeps a task’s file in the archive once, linked to its task, so the index counts it once', async () => {
    const before = (await items('hana')).length;
    const screen = (await items('hana')).find((i) => i.type === 'task_file' && i.title === 'Results screen.png')!;
    await p.api('hana').archive.keepTaskFile.mutate({ attachmentId: screen.id, kind: 'photo', title: 'Results screen', lifecycle: 'approved', datedOn: '2027-01-14', description: 'The results screen as designed.', tags: [], roles: ['team'] });
    const after = await items('hana');
    expect(after.length).toBe(before);
    const kept = after.find((i) => i.title === 'Results screen')!;
    expect([kept.type, kept.taskName]).toEqual(['file', 'Design the results screen']);
    // The day that was given stands on its page; the index goes by the day of its state, as for every file.
    expect((await p.api('hana').archive.file.query({ id: kept.id })).datedOn).toBe('2027-01-14');
    expect(kept.datedOn).toBe('2027-03-10');
  });
});

describe('files drawn and kept by what their bytes are', () => {
  /** Stores bytes as a QLR task's file, as the task's upload route keeps them. */
  async function taskFile(bytes: Uint8Array, name: string): Promise<string> {
    const { LocalEncryptedStore } = await import('../src/files');
    const stored = await new LocalEncryptedStore(p.env.FILE_STORAGE_DIR, p.env.FILE_ENCRYPTION_KEY).put(DEMO.org, bytes);
    const { rows } = await p.owner.query(
      `insert into task_attachment (id, org_id, project_id, task_id, file_key, sha256, file_name, file_size, uploaded_by)
       values (app.uuidv7(), $1, $2, $3, $4, $5, $6, $7, $8) returning id`,
      [DEMO.org, p.qlr.project, p.qlr.tasks.test, stored.key, stored.sha256, name, bytes.byteLength, DEMO.users.hana.id],
    );
    return rows[0].id as string;
  }
  const keep = (attachmentId: string, title: string) =>
    p.api('hana').archive.keepTaskFile.mutate({ attachmentId, kind: 'other', title, lifecycle: 'received', description: null, tags: [], roles: [] });

  it('keeps a task’s file named .pdf that is no PDF as a file with no preview, never handed to the PDF reader, and still downloads it', async () => {
    const fake = await taskFile(new TextEncoder().encode('<html><script>alert(1)</script></html>'), 'Fake.pdf');
    const { id } = await keep(fake, 'Fake');
    const row = (await p.owner.query('select content_type, text_state from source_document where id = $1', [id])).rows[0];
    expect(row).toEqual({ content_type: null, text_state: 'none' });
    expect((await p.owner.query("select count(*)::int as n from job where subject_id = $1 and kind = 'make_thumbnail'", [id])).rows[0].n).toBe(0);
    const f = await p.api('hana').archive.file.query({ id });
    expect(f.links!.pages).toEqual([]);
    expect((await fetchLink(f.links!.download!)).status).toBe(200);
  });

  it('reads a digital PDF kept from a task for search, as adding it to the archive does', async () => {
    const guide = await taskFile(new Uint8Array((await import('../scripts/qamar-lab')).qlrFile('archive/qlr-user-guide-v2.pdf')), 'Guide from the task.pdf');
    const { id } = await keep(guide, 'Guide from the task');
    await p.built.worker.drain();
    const row = (await p.owner.query('select content_type, text_state, status from source_document where id = $1', [id])).rows[0];
    expect(row).toEqual({ content_type: 'application/pdf', text_state: 'text', status: 'parsed' });
    expect((await p.owner.query('select count(*)::int as n from passage where document_id = $1', [id])).rows[0].n).toBeGreaterThan(0);
  });

  it('says a scanned PDF on a task is a scan, so the keep sheet asks for its description, and keeps it only with one', async () => {
    const scan = await taskFile(new Uint8Array((await import('../scripts/qamar-lab')).qlrFile('archive/qlr-cr2-signed-scan.pdf')), 'Scan from the task.pdf');
    const guide = await taskFile(new Uint8Array((await import('../scripts/qamar-lab')).qlrFile('archive/qlr-user-guide.pdf')), 'Guide again.pdf');
    expect(await p.api('hana').archive.taskFileKind.query({ attachmentId: scan })).toEqual({ textState: 'scan' });
    expect(await p.api('hana').archive.taskFileKind.query({ attachmentId: guide })).toEqual({ textState: 'text' });
    // The managers' alone, refused to anyone else as keeping it is.
    const refusal = code(await p.api('yousef').archive.keepTaskFile.mutate({ attachmentId: scan, kind: 'other', title: 'Scan', lifecycle: 'received', description: 'A scan.', tags: [], roles: [] }).catch((e) => e));
    expect([code(await p.api('yousef').archive.taskFileKind.query({ attachmentId: scan }).catch((e) => e)), refusal]).toEqual(['NOT_FOUND', 'NOT_FOUND']);
    expect(message(await keep(scan, 'Scan from the task').catch((e) => e))).toBe('descriptionNeeded');
    const { id } = await p.api('hana').archive.keepTaskFile.mutate({ attachmentId: scan, kind: 'signed_copy', title: 'Scan from the task', lifecycle: 'signed', description: 'CR-2, signed by both parties.', tags: [], roles: [] });
    expect((await p.owner.query('select text_state from source_document where id = $1', [id])).rows[0].text_state).toBe('scan');
  });

  it('fails the preview of a PDF it cannot draw cleanly, once, leaving the file stored and downloadable with "No preview"', async () => {
    const { id } = await keep(await taskFile(new TextEncoder().encode('%PDF-1.7\nnot really a PDF after all'), 'Broken.pdf'), 'Broken');
    // As if its bytes had been read as a PDF: the drawing is what fails.
    await p.owner.query("update source_document set content_type = 'application/pdf' where id = $1", [id]);
    await p.owner.query("insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), $1, 'make_thumbnail', $2, $3)", [DEMO.org, id, DEMO.users.hana.id]);
    await p.built.worker.drain();
    const job = (await p.owner.query("select status, attempts, last_error from job where subject_id = $1 and kind = 'make_thumbnail'", [id])).rows[0];
    expect(job).toEqual({ status: 'failed', attempts: 1, last_error: 'preview.failed' });
    const f = await p.api('hana').archive.file.query({ id });
    expect(f.links!.pages).toEqual([]);
    expect((await p.owner.query('select thumbnail_key from source_document where id = $1', [id])).rows[0].thumbnail_key).toBeNull();
    expect((await fetchLink(f.links!.download!)).status).toBe(200);
  });
});

