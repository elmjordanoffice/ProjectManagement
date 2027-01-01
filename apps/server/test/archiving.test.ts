/**
 * Closing Qamar lab results app (docs/knowledge-and-archive.md gate items 7, 8, 10, 11 and 12, sections
 * 9 to 12): the archive check, archiving read-only for every space with the guests' access ended, the
 * status standing, restoring with the guests not ticked left out, the export with its index of 19 items
 * and their SHA-256, and keeping and deleting with a tombstone.
 */
import { createHash } from 'node:crypto';
import { readdir, utimes } from 'node:fs/promises';
import path from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readXlsx } from '@almodeer/documents';
import { createDb, createPool, DEMO } from '@almodeer/db';
import { runArchiveExport } from '../src/archive/jobs';
import { LocalEncryptedStore } from '../src/files';
import { PreviewDrawer } from '../src/archive/preview';
import { baseEnv, code, message } from './helpers';
import { namedUnknown } from './namedFiles';
import { playedQamarLab, type PlayedQlr } from './qamar-lab-setup';

let p: PlayedQlr;
beforeAll(async () => {
  p = await playedQamarLab();
}, 180_000);
afterAll(async () => p?.close());

const P = () => p.qlr.project;

describe('the archive check', () => {
  it('reads 9 of 10 with CR-2’s signed copy missing, and 10 of 10 once it is attached', async () => {
    let check = await p.api('hana').archive.check.query({ projectId: P() });
    expect(check.summary).toEqual({ met: 9, total: 10, gaps: 1 });
    expect(check.lines.filter((l) => l.state === 'gap').map((l) => [l.check, l.items.map((i) => i.label)])).toEqual([['signed_copy_missing', ['CR-2']]]);
    expect(check.canArchive).toBe(true);
    // A team member is not offered the check, and a direct call is refused.
    expect(code(await p.api('yousef').archive.check.query({ projectId: P() }).catch((e) => e))).toBe('FORBIDDEN');
    // Dismissing needs a reason, and is kept.
    expect(code(await p.api('hana').archive.dismissCheck.mutate({ projectId: P(), check: 'signed_copy_missing', reason: '' }).catch((e) => e))).toBe('BAD_REQUEST');
    await p.api('hana').archive.dismissCheck.mutate({ projectId: P(), check: 'signed_copy_missing', reason: 'Qamar is sending the paper copy.' });
    check = await p.api('hana').archive.check.query({ projectId: P() });
    // The reason answers the gap, and the copy still isn't kept.
    expect(check.summary).toEqual({ met: 9, total: 10, gaps: 0 });
    await p.owner.query("delete from gap_check_answer where project_id = $1 and subject_key = 'archive'", [P()]);
    const signed = (more: Record<string, string> = {}) => p.addFile('hana', 'archive/qlr-cr2-signed-scan.pdf', 'CR-2 signed.pdf', { signedCopyOf: p.qlr.outgoing.cr2, description: 'CR-2, Add a results history screen, signed by both parties.', ...more });
    const res = await signed();
    expect(res.status).toBe(201);
    // Pressed again after its answer was lost: the same copy, once. For other readers it is refused, so that nobody takes them for its readers.
    const again = await signed();
    expect([again.status, ((await again.json()) as { id: string }).id]).toEqual([200, ((await res.json()) as { id: string }).id]);
    expect((await signed({ roles: '["team"]' })).status).toBe(409);
    check = await p.api('hana').archive.check.query({ projectId: P() });
    expect(check.summary).toEqual({ met: 10, total: 10, gaps: 0 });
    expect((await p.api('hana').archive.items.query({ projectId: P() })).waiting).toBe(0);
    // Version 2 of the user guide, as journey H3 adds it, so the index holds the 19 items the export lists.
    expect((await p.addFile('hana', 'archive/qlr-user-guide-v2.pdf', 'User guide v2.pdf', { supersedes: p.qlr.files.userGuide, lifecycle: 'approved' })).status).toBe(201);
    expect((await p.api('hana').archive.items.query({ projectId: P() })).items.length).toBe(19);
  });
});

describe('archiving and restoring', () => {
  it('archives QLR read-only: writes refused, the status standing, Salma’s access ended, our side still reading', async () => {
    expect(code(await p.api('yousef').archive.archive.mutate({ projectId: P(), note: null }).catch((e) => e))).toBe('FORBIDDEN');
    const snapshots = async () => (await p.owner.query('select count(*)::int as n from status_snapshot where project_id = $1', [P()])).rows[0].n as number;
    const [status] = (await p.owner.query('select id from status_snapshot where project_id = $1 order by id desc limit 1', [P()])).rows as { id: string }[];
    const thread = { projectId: P(), subjectType: 'status_snapshot' as const, subjectId: status!.id };
    await p.api('hana').comments.add.mutate({ ...thread, replyTo: null, body: 'Closed with the contract.' });
    expect((await p.api('hana').comments.list.query(thread)).canWrite).toBe(true);
    // Somebody was invited and hasn't answered: the check says that archiving withdraws it, before it is done.
    const { id: invitation } = await p.api('hana').invitations.create.mutate({ projectId: P(), email: 'late@qamar-health.example', orgRole: 'member', projectRole: 'team' });
    expect((await p.api('hana').archive.check.query({ projectId: P() })).invitations).toBe(1);
    await p.api('hana').archive.archive.mutate({ projectId: P(), note: null });
    expect((await p.api('hana').archive.check.query({ projectId: P() })).invitations).toBe(0);
    // Their link says that it was withdrawn to them alone.
    expect(await p.api('hana').invitations.withdrawn.query({ id: invitation })).toEqual({ withdrawn: false });
    // What was said is still read, and nobody is offered a box the database would refuse.
    expect(await p.api('hana').comments.list.query(thread)).toMatchObject({ canWrite: false, comments: [{ body: 'Closed with the contract.' }] });
    const before = await snapshots();
    const project = await p.api('hana').projects.get.query({ projectId: P() });
    expect(project.archived).toEqual({ on: '2027-03-10', by: 'Hana Aziz' });
    // So its manager is offered no change to the plan, to the project's details or to how the work runs.
    expect(project.can.editDetails).toBe(false);
    expect((await p.api('hana').plan.get.query({ projectId: P() })).canEdit).toBe(false);
    expect(Object.values((await p.api('hana').approach.get.query({ projectId: P() })).can)).not.toContain(true);
    // Every write is refused at the database, whoever makes it.
    const letter = await p.api('hana').archive.file.query({ id: p.qlr.files.hosting });
    expect(message(await p.api('hana').archive.setTags.mutate({ id: letter.id, version: letter.version, tags: ['x'] }).catch((e) => e))).toBe('projectArchived');
    expect(message(await p.api('hana').plan.addTask.mutate({ projectId: P(), name: 'One more' }).catch((e) => e))).toBe('projectArchived');
    expect((await p.addFile('hana', 'archive/qlr-user-guide-v2.pdf', 'x.pdf', { kind: 'other', lifecycle: 'draft' })).status).toBe(403);
    // The status rule records nothing more for it; the last snapshot stands.
    p.day('2027-04-01');
    await p.api('omar').sponsor.projects.query();
    await p.api('hana').projects.get.query({ projectId: P() });
    expect(await snapshots()).toBe(before);
    p.day('2027-03-10');
    // Yousef and Omar still read what they read; Salma's access ended.
    expect((await p.api('yousef').archive.items.query({ projectId: P() })).items.length).toBeGreaterThan(5);
    expect((await p.api('omar').sponsor.projects.query()).find((r) => r.id === P())?.archivedOn).toBe('2027-03-10');
    expect((await p.api('salma').projects.list.query()).map((r) => r.code)).not.toContain('QLR');
    expect((await p.api('salma').archive.items.query({ projectId: P() })).items).toEqual([]);
    // It sits under Archived in Organisation → Projects, not with the projects in progress.
    expect((await p.api('faris').portfolio.list.query()).rows.map((r) => r.code)).not.toContain('QLR');
    expect((await p.api('faris').retention.archived.query()).projects.map((r) => r.code)).toEqual(['QLR']);
  });

  it('restores with a reason, brings back only the guests ticked, and keeps every archiving in the history', async () => {
    const sheet = await p.api('hana').archive.restoreSheet.query({ projectId: P() });
    expect(sheet.guests.map((g) => g.name)).toEqual(['Salma Rahman']);
    expect(code(await p.api('hana').archive.restore.mutate({ projectId: P(), note: '', guests: [], managerId: null }).catch((e) => e))).toBe('BAD_REQUEST');
    await p.api('hana').archive.restore.mutate({ projectId: P(), note: 'Warranty fix for the results screen.', guests: [], managerId: null });
    const letter = await p.api('hana').archive.file.query({ id: p.qlr.files.hosting });
    await p.api('hana').archive.setTags.mutate({ id: letter.id, version: letter.version, tags: ['hosting', 'approvals', 'warranty'] });
    expect((await p.api('salma').projects.list.query()).map((r) => r.code)).not.toContain('QLR');
    await p.api('hana').archive.archive.mutate({ projectId: P(), note: null });
    expect((await p.api('hana').archive.history.query({ projectId: P() })).map((h) => h.event)).toEqual(['archived', 'restored', 'archived']);
  });
});

describe('the export', () => {
  it('packs every item the index holds, with the frozen copies, the registers and an index of 19 with their SHA-256', async () => {
    expect(code(await p.api('yousef').archive.requestExport.mutate({ projectId: P(), language: 'en' }).catch((e) => e))).toBe('FORBIDDEN');
    await p.api('hana').archive.requestExport.mutate({ projectId: P(), language: 'en' });
    await p.built.worker.drain();
    const exports = await p.api('hana').archive.exports.query({ projectId: P() });
    const ready = exports.exports[0]!;
    expect([ready.state, ready.items]).toEqual(['ready', 19]);
    const zip = unzipSync(new Uint8Array(await (await p.built.app.fetch(new Request(`http://localhost:8787${ready.download!}`))).arrayBuffer()));
    const names = Object.keys(zip);
    expect(names).toContain('Index.xlsx');
    expect(names).toContain('Index.pdf');
    const sheet = readXlsx(zip['Index.xlsx']!);
    if (!('sheets' in sheet)) throw new Error('the index did not read');
    const rows = sheet.sheets[0]!.rows.map((r) => r.map((c) => (c.value === null ? '' : String(c.value))));
    expect(rows[0]![0]).toBe('Internal: managers only');
    const header = rows.findIndex((r) => r[0] === 'No.');
    const listed = rows.slice(header + 1).filter((r) => r[0]);
    expect(listed.length).toBe(19);
    for (const r of listed) {
      const [sha, path] = [r[8]!, r[9]!];
      expect([path, createHash('sha256').update(zip[path]!).digest('hex')]).toEqual([path, sha]);
    }
    expect(listed.some((r) => r[9]!.startsWith('4 Closing/') || r[9]!.startsWith('3 Delivering/'))).toBe(true);
    // The approved documents as their frozen PDF copies, and every register in Excel.
    expect(names.filter((n) => n.endsWith('.pdf') && n.includes('/Plans/')).length).toBe(4);
    expect(names.filter((n) => n.startsWith('Registers/')).length).toBeGreaterThan(5);
    expect(strFromU8(zip['Index.pdf']!.subarray(0, 4))).toBe('%PDF');
    // The same export in Arabic names its folders in Arabic.
    await p.api('hana').archive.requestExport.mutate({ projectId: P(), language: 'ar' });
    await p.built.worker.drain();
    const arabic = (await p.api('hana').archive.exports.query({ projectId: P() })).exports.find((e) => e.language === 'ar')!;
    // Its report was written in English alone, and is there as it was written: no file is left out of the copy.
    expect([arabic.state, arabic.items]).toEqual(['ready', 19]);
    const arZip = unzipSync(new Uint8Array(await (await p.built.app.fetch(new Request(`http://localhost:8787${arabic.download!}`))).arrayBuffer()));
    expect(Object.keys(arZip).some((n) => n.startsWith('1 الانطلاق/'))).toBe(true);
  });

  it('refuses an export larger than the limit, saying so, instead of building it in memory', async () => {
    const tools = { pdf: p.built.pdf, preview: new PreviewDrawer(), fetch: async (path: string) => p.built.app.fetch(new Request(`http://localhost${path}`)), secret: p.env.FILE_SIGNING_SECRET };
    p.built.worker.useArchive({ ...tools, maxExportBytes: 64 * 1024 });
    try {
      await p.api('hana').archive.requestExport.mutate({ projectId: P(), language: 'both' });
      await p.built.worker.drain();
    } finally {
      p.built.worker.useArchive(tools);
    }
    const refused = (await p.api('hana').archive.exports.query({ projectId: P() })).exports.find((e) => e.language === 'both')!;
    expect([refused.state, refused.tooLarge, refused.download]).toEqual(['failed', true, null]);
    expect((await p.owner.query("select error from archive_export where language = 'both' and project_id = $1", [P()])).rows[0].error).toBe('tooLarge');
  });

  it('is never ready with a paper or a register missing: it is tried again, and then says that it wasn’t made', async () => {
    const real = async (path: string) => p.built.app.fetch(new Request(`http://localhost${path}`));
    const tools = { pdf: p.built.pdf, preview: new PreviewDrawer(), secret: p.env.FILE_SIGNING_SECRET };
    const refused: string[] = [];
    /** Refuses one of the server's own files as often as it says. */
    const without = (which: RegExp, times: number) => async (path: string) => {
      if (!which.test(path) || refused.length >= times) return real(path);
      refused.push(path);
      return new Response(null, { status: 500 });
    };
    const made = async (which: RegExp, times: number) => {
      refused.length = 0;
      p.built.worker.useArchive({ ...tools, fetch: without(which, times) });
      const { id } = await p.api('hana').archive.requestExport.mutate({ projectId: P(), language: 'both' });
      const states: string[] = [];
      for (let i = 0; i < 3; i += 1) {
        await p.built.worker.drain();
        const it = (await p.api('hana').archive.exports.query({ projectId: P() })).exports.find((e) => e.id === id)!;
        states.push(`${it.state} ${it.items ?? '-'}`);
        await p.owner.query("update job set run_after = now() where subject_id = $1 and status = 'queued'", [id]);
      }
      await p.owner.query('delete from archive_export where id = $1', [id]);
      return states;
    };
    try {
      expect(await made(/plan/, 1)).toEqual(['queued -', 'ready 19', 'ready 19']);
      expect(await made(/outgoing|report/, 9)).toEqual(['queued -', 'queued -', 'failed -']);
      expect(await made(/register/, 9)).toEqual(['queued -', 'queued -', 'failed -']);
    } finally {
      p.built.worker.useArchive({ ...tools, fetch: real });
    }
  });

  it('leaves no file where the same export was made twice at once, but the one it gives', async () => {
    const { id } = await p.api('hana').archive.requestExport.mutate({ projectId: P(), language: 'en' });
    const job = (await p.owner.query('select id, org_id, kind, subject_id, requested_by, attempts from job where subject_id = $1', [id])).rows[0];
    const db = createDb(createPool(baseEnv.DATABASE_URL));
    const files = new LocalEncryptedStore(p.env.FILE_STORAGE_DIR, p.env.FILE_ENCRYPTION_KEY);
    const tools = { pdf: p.built.pdf, preview: new PreviewDrawer(), fetch: async (path: string) => p.built.app.fetch(new Request(`http://localhost${path}`)), secret: p.env.FILE_SIGNING_SECRET };
    const real = files.put.bind(files);
    const keys: string[] = [];
    // The second begins as the first is storing its file, and ends before it.
    vi.spyOn(files, 'put').mockImplementation(async (orgId, bytes) => {
      const made = await real(orgId, bytes);
      keys.push(made.key);
      if (keys.length === 1) await runArchiveExport(db, files, tools, job, '2027-03-10');
      return made;
    });
    await runArchiveExport(db, files, tools, job, '2027-03-10');
    expect(new Set(keys).size).toBe(2);
    expect((await p.owner.query('select state::text as state, file_key from archive_export where id = $1', [id])).rows).toEqual([{ state: 'ready', file_key: keys[1] }]);
    expect((await p.owner.query('select file_key from conversation_file_removed where file_key = any($1)', [keys])).rows).toEqual([{ file_key: keys[0] }]);
    await p.owner.query('delete from archive_export where id = $1', [id]);
    await p.built.worker.drain();
  });

  it('removes each export’s file after its seven days and marks it expired', async () => {
    const ready = (await p.owner.query("select id, file_key from archive_export where project_id = $1 and state = 'ready'", [P()])).rows as { id: string; file_key: string }[];
    expect(ready.length).toBe(2);
    await uploadedAgo(3600);
    await p.owner.query("update archive_export set expires_at = now() - interval '1 minute' where project_id = $1 and state = 'ready'", [P()]);
    expect(await p.built.worker.sweepExports()).toBe(2);
    const after = await p.api('hana').archive.exports.query({ projectId: P() });
    expect(after.exports.filter((e) => e.state === 'expired').map((e) => e.download)).toEqual([null, null]);
    for (const r of ready) await expect(readStored(r.file_key)).rejects.toThrow();
  });
});

it('names every stored file where the database looks for it before it lets one go', async () => {
  expect(await namedUnknown(p.owner)).toEqual([]);
});

describe('keeping and deleting', () => {
  it('marks QLR past a seven-year keeping period, deletes nothing until an owner asks, and deletes it 30 days after with a tombstone', async () => {
    expect(code(await p.api('maha').retention.setYears.mutate({ years: 0 }).catch((e) => e))).toBe('BAD_REQUEST');
    await p.api('faris').retention.setYears.mutate({ years: 7 });
    p.day('2034-03-11');
    const list = await p.api('faris').retention.archived.query();
    expect(list.projects[0]).toMatchObject({ code: 'QLR', keepUntil: '2034-03-10', past: true, deletion: null });
    expect((await p.api('maha').retention.archived.query()).projects[0]!.past).toBe(true);
    await p.built.worker.sweepDeletions();
    expect((await p.owner.query('select count(*)::int as n from project where id = $1', [P()])).rows[0].n).toBe(1);
    // Maha, an admin, cannot ask for a deletion; Faris, the owner, must type the code.
    expect(message(await p.api('maha').retention.requestDeletion.mutate({ projectId: P(), code: 'QLR', note: 'Past its period.' }).catch((e) => e))).toBe('notAllowed');
    expect(message(await p.api('faris').retention.requestDeletion.mutate({ projectId: P(), code: 'QPP', note: 'Past its period.' }).catch((e) => e))).toBe('codeMismatch');
    const { after } = await p.api('faris').retention.requestDeletion.mutate({ projectId: P(), code: 'QLR', note: 'Past its keeping period.' });
    expect(after).toBe('2034-04-10');
    const keys = (await p.owner.query('select file_key from source_document where project_id = $1 and file_key is not null', [P()])).rows.map((r) => r.file_key as string);
    p.day('2034-04-09');
    await p.built.worker.sweepDeletions();
    expect((await p.owner.query('select count(*)::int as n from project where id = $1', [P()])).rows[0].n).toBe(1);
    p.day('2034-04-10');
    // Every file as uploaded long ago; then the bytes of one uploaded again as the deletion runs, which a
    // new row is about to use: identical bytes share their stored file, so it must stay.
    await uploadedAgo(3600);
    const [org] = keys[0]!.split('/');
    await store().put(org!, await readStored(keys[0]!));
    expect(await p.built.worker.sweepDeletions()).toBe(1);
    expect((await p.owner.query('select count(*)::int as n from project where id = $1', [P()])).rows[0].n).toBe(0);
    const stone = (await p.owner.query('select name, code, deletion_requested_by from project_tombstone where project_id = $1', [P()])).rows[0];
    expect(stone).toEqual({ name: 'Qamar lab results app', code: 'QLR', deletion_requested_by: DEMO.users.faris.id });
    // Files no other row uses are gone from storage; a file the demo project also holds would stay, and so
    // does the one uploaded again while the deletion ran.
    for (const key of keys.slice(1, 3)) await expect(readStored(key)).rejects.toThrow();
    expect((await readStored(keys[0]!)).byteLength).toBeGreaterThan(0);
  });
});

const store = () => new LocalEncryptedStore(p.env.FILE_STORAGE_DIR, p.env.FILE_ENCRYPTION_KEY);

/** Reads a stored file straight from the file store the app uses. */
async function readStored(key: string): Promise<Uint8Array> {
  return store().get(key);
}

/** Marks every stored file as uploaded `seconds` ago. */
async function uploadedAgo(seconds: number): Promise<void> {
  const when = new Date(Date.now() - seconds * 1000);
  for (const entry of await readdir(p.env.FILE_STORAGE_DIR, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) await utimes(path.join(entry.parentPath, entry.name), when, when);
  }
}
