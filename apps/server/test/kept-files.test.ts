/**
 * A stored file goes once nothing can bring it back, and never before (docs/architecture.md section 3.15): a deleted task's, one
 * uploaded for something that was never made, and none that an Undo, an archived project, an export or another record still
 * needs. What nothing here knows of stays, until an operator who asked is told of it and says so. All of it on both kinds of
 * storage, a disk and a bucket.
 */
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { uuidv7 } from '@almodeer/domain';
import { createDb, createPool, DEMO } from '@almodeer/db';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { createApp, ORG_HEADER } from '../src/app';
import { loadEnv } from '../src/env';
import { LocalEncryptedStore, type ServerFileStore } from '../src/files';
import { storeTaken } from '../src/keptFile';
import { ObjectStore } from '../src/objectStore';
import { S3 } from '../src/s3';
import { takeOut } from '../src/takeOut';
import { unusedFiles } from '../src/unusedFiles';
import { baseEnv, client, code, signIn } from './helpers';
import { ObjectStandIn } from './objectStandIn';

const P = DEMO.project;
const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const BUCKET = { bucket: 'files', region: 'me-central-1' };
const KEYS = { accessKeyId: 'standin', secretAccessKey: 'a-secret-of-the-stand-in' };
const fixture = (name: string) => new Uint8Array(readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../e2e/fixtures', name)));
const FINANCE = fixture('finance-costs.xlsx');
const IMPORTS = [
  [`/api/projects/${P}/budget/import`, FINANCE],
  [`/api/projects/${P}/backlog/jira`, fixture('jira/wadi-ghaim-jira.csv')],
  [`/api/projects/${P}/benefits/import`, fixture('qlr-benefit-values.xlsx')],
] as const;

const kinds: [string, () => Promise<{ store: ServerFileStore; end: () => Promise<void> }>][] = [
  [
    'on a disk',
    async () => {
      const dir = await mkdtemp(path.join(os.tmpdir(), 'kept-files-'));
      return { store: new LocalEncryptedStore(dir, baseEnv.FILE_ENCRYPTION_KEY), end: () => rm(dir, { recursive: true, force: true }) };
    },
  ],
  [
    'in a bucket',
    async () => {
      const standIn = new ObjectStandIn({ ...BUCKET, ...KEYS, page: 2 });
      const endpoint = await standIn.start();
      return { store: new ObjectStore(new S3({ ...BUCKET, endpoint, pathStyle: true }, async () => KEYS, 1), baseEnv.FILE_ENCRYPTION_KEY), end: () => standIn.stop() };
    },
  ],
];

describe.each(kinds)('stored files %s', (_where, open) => {
  let store: ServerFileStore;
  let end: () => Promise<void>;
  let pools: { app: pg.Pool; auth: pg.Pool };
  let owner: pg.Client;
  let built: ReturnType<typeof createApp>;
  let cookie: string;
  const logs: string[] = [];
  const api = () => client(built.app, cookie);
  const run = (text: string, params: unknown[] = []) => owner.query(text, params);

  beforeAll(async () => {
    await prepareTestDatabase();
    ({ store, end } = await open());
    pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
    owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await owner.connect();
    built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' }), pools, { files: store });
    cookie = await signIn(built.app, DEMO.users.layla.email);
    vi.spyOn(process.stdout, 'write').mockImplementation((line) => logs.push(String(line)) > 0);
  }, 120_000);
  afterAll(async () => {
    vi.restoreAllMocks();
    await built?.events.stop();
    await pools?.app.end();
    await pools?.auth.end();
    await owner?.end();
    await end?.();
  });
  // Each test looks at its own files, with none left over.
  afterEach(async () => {
    await run('delete from plan_trash');
    await run('delete from import_upload');
    await run('delete from conversation_file_removed');
    for await (const key of store.keys()) await store.remove(key);
    logs.length = 0;
  });

  /** What the worker does each quarter of an hour, this much later by its clock and by the database's. Returns how many files it took out. */
  const sweepAfter = async (ms: number): Promise<number> => {
    for (const [table, column] of [['plan_trash', 'deleted_at'], ['removed_line', 'removed_at'], ['import_upload', 'uploaded_at'], ['knowledge_upload', 'created_at'], ['task_attachment', 'created_at']]) {
      await run(`update ${table} set ${column} = ${column} - $1 * interval '1 millisecond'${table === 'task_attachment' ? ' where comment_id is null' : ''}`, [ms]);
    }
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + ms });
    try {
      return await built.worker.sweepConversation();
    } finally {
      vi.useRealTimers();
    }
  };
  const letGo = (key: string) => run('select app.let_file_go($1)', [key]);

  const post = (route: string, bytes: Uint8Array, name: string): Promise<Response> => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(bytes)]), name);
    return Promise.resolve(built.app.fetch(new Request(`http://localhost:8787${route}`, { method: 'POST', body: form, headers: { cookie, [ORG_HEADER]: DEMO.org, origin: baseEnv.APP_ORIGIN } })));
  };
  const send = async (route: string, bytes: Uint8Array, name: string) => {
    const res = await post(route, bytes, name);
    expect([res.status < 300, route]).toEqual([true, route]);
    return (await res.json()) as Record<string, unknown>;
  };
  const words = (said: string) => new TextEncoder().encode(`${said} ${uuidv7()}`);
  const put = async (said: string) => (await store.put(DEMO.org, words(said))).key;
  /** A file on a task's comment, or uploaded for one that isn't sent, all through the server. */
  const fileOn = async (taskId: string, bytes: Uint8Array, sent = true) => {
    const attachment = (await send(`/api/tasks/${taskId}/attachments`, bytes, 'notes.txt')).id as string;
    if (sent) await api().tasks.addComment.mutate({ taskId, body: 'The notes.', files: [attachment] });
    const key = (await run('select file_key from task_attachment where id = $1', [attachment])).rows[0].file_key as string;
    return { attachment, key };
  };
  const taskWithFile = async (bytes = words('of a task')) => {
    const { id: taskId } = await api().plan.addTask.mutate({ projectId: P, name: 'With notes' });
    return { taskId, ...(await fileOn(taskId, bytes)) };
  };
  const trash = async (taskId: string) => {
    const { version } = (await run('select version from plan_task where id = $1', [taskId])).rows[0] as { version: number };
    return (await api().plan.deleteTasks.mutate({ projectId: P, tasks: [{ taskId, version }] })).trashId;
  };
  const opens = async (attachmentId: string) => {
    const { url } = await api().tasks.attachmentLink.mutate({ attachmentId });
    return (await built.app.fetch(new Request(`http://localhost:8787${url}`))).status;
  };
  const document = async (project: string, key: string) => {
    const id = uuidv7();
    await run(
      `insert into source_document (id, org_id, project_id, kind, title, language, status, file_key, sha256, file_name, purpose, file_kind, lifecycle)
       values ($1, $2, $3, 'other', 'The same file', 'en', 'stored', $4, $5, 'f.txt', 'archive', 'other', 'received')`,
      [id, DEMO.org, project, key, key.split('/')[1]],
    );
    return id;
  };

  it('a deleted task’s file is there for Undo all day, and goes when the day is over', async () => {
    const one = await taskWithFile();
    const undone = await trash(one.taskId);
    expect(await sweepAfter(DAY - HOUR)).toBe(0);
    await api().plan.restoreTasks.mutate({ trashId: undone });
    expect(await opens(one.attachment)).toBe(200);
    // Put back, it holds its file as before.
    expect(await sweepAfter(2 * DAY)).toBe(0);

    const trashId = await trash(one.taskId);
    // Whether or not anybody deletes another task.
    expect(await sweepAfter(DAY + HOUR)).toBe(1);
    expect(await store.has(one.key)).toBe(false);
    expect((await run('select 1 from plan_trash')).rows).toEqual([]);
    expect(code(await api().plan.restoreTasks.mutate({ trashId }).catch((e) => e))).toBe('NOT_FOUND');
  });

  it('the same bytes removed elsewhere don’t take a deleted task’s file from under its Undo', async () => {
    const bytes = words('attached twice');
    const one = await taskWithFile(bytes);
    const { attachment } = await fileOn(planId('sdd'), bytes, false);
    const trashId = await trash(one.taskId);
    // Taken back before it was sent.
    await api().tasks.removeAttachment.mutate({ attachmentId: attachment });
    expect(await sweepAfter(HOUR)).toBe(0);
    await api().plan.restoreTasks.mutate({ trashId });
    expect(await opens(one.attachment)).toBe(200);
  });

  it('a file that two records hold stays until the last of them lets go', async () => {
    const one = await taskWithFile();
    const held = await document(P, one.key);
    await trash(one.taskId);
    expect(await sweepAfter(DAY + HOUR)).toBe(0);
    expect(await store.has(one.key)).toBe(true);
    await run('delete from source_document where id = $1', [held]);
    await letGo(one.key);
    expect(await sweepAfter(HOUR)).toBe(1);
  });

  it('a file taken back before its comment was sent goes, and one never sent goes after a week', async () => {
    const back = await fileOn(planId('sdd'), words('taken back'), false);
    await api().tasks.removeAttachment.mutate({ attachmentId: back.attachment });
    const left = await fileOn(planId('sdd'), words('left there'), false);
    expect(await sweepAfter(HOUR)).toBe(1);
    expect([await store.has(back.key), await store.has(left.key)]).toEqual([false, true]);
    expect(await sweepAfter(WEEK - 2 * HOUR)).toBe(0);
    expect(await sweepAfter(2 * HOUR)).toBe(1);
    expect(await store.has(left.key)).toBe(false);
  });

  it('a file uploaded for the Library goes after a week if no item was saved with it', async () => {
    const { fileKey } = await send('/api/knowledge/files', words('a template'), 'template.txt');
    expect(await sweepAfter(WEEK - HOUR)).toBe(0);
    expect(await sweepAfter(2 * HOUR)).toBe(1);
    expect(await store.has(fileKey as string)).toBe(false);
  });

  it('an import’s file waits a week for somebody to go through it, stays while the import does, and goes with it', async () => {
    const route = `/api/projects/${P}/budget/import`;
    const read = (await send(route, FINANCE, 'costs.xlsx')) as { file: { key: string; sha256: string; name: string }; mapping: Record<string, number> };
    const input = { projectId: P, file: read.file, mapping: read.mapping as never };
    // The same bytes let go of elsewhere meanwhile don't take it.
    await letGo(read.file.key);
    expect(await sweepAfter(WEEK - HOUR)).toBe(0);
    const { rows } = await api().budget.importPreview.query(input);
    const { id } = await api().budget.importApply.mutate({ ...input, choices: Object.fromEntries(rows.filter((r) => !r.lineId).map((r) => [String(r.index), 'leave' as const])) });
    expect(await sweepAfter(2 * WEEK)).toBe(0);
    expect((await run('select 1 from import_upload')).rows).toEqual([]);
    await api().budget.undoImport.mutate({ id });
    expect(await sweepAfter(HOUR)).toBe(1);

    // Looked at, and left.
    const again = (await send(route, FINANCE, 'costs.xlsx')) as typeof read;
    expect(await sweepAfter(WEEK + HOUR)).toBe(1);
    expect(await store.has(again.file.key)).toBe(false);
  });

  it('each kind of import writes its file down before storing it', async () => {
    // Jira's is for a project that works in sprints, which has a board.
    await run('begin');
    await run("insert into agile_setup (project_id, org_id, cadence) values ($1, $2, 'sprints')", [P, DEMO.org]);
    await run(
      `insert into board_column (id, org_id, project_id, position, preset, category)
       values (app.uuidv7(), $2, $1, 1, 'to_do', 'not_started'), (app.uuidv7(), $2, $1, 2, 'in_progress', 'in_progress'), (app.uuidv7(), $2, $1, 3, 'done', 'done')`,
      [P, DEMO.org],
    );
    await run('commit');
    const stored = vi.spyOn(store, 'put').mockRejectedValue(new Error('no answer'));
    try {
      for (const [route, bytes] of IMPORTS) expect([route, (await post(route, bytes, 'file')).status]).toEqual([route, 500]);
      expect(stored).toHaveBeenCalledTimes(IMPORTS.length);
    } finally {
      stored.mockRestore();
      await run('begin');
      for (const table of ['board_column', 'agile_setup']) await run(`delete from ${table} where project_id = $1`, [P]);
      await run('commit');
    }
    expect((await run('select 1 from import_upload')).rows).toHaveLength(IMPORTS.length);
    // Nothing was stored under them, so there is nothing to take out.
    expect(await sweepAfter(WEEK + HOUR)).toBe(0);
    expect((await run('select 1 from import_upload union all select 1 from conversation_file_removed')).rows).toEqual([]);
  });

  it('an archived project and its export keep their files, whatever was deleted there before', async () => {
    const [held, zip] = [await put('in the archive'), await put('its export')];
    const other = uuidv7();
    await run("insert into project select (jsonb_populate_record(p, jsonb_build_object('id', $1::uuid, 'name', 'Closed', 'code', 'CLP'))).* from project p where p.id = $2", [other, P]);
    await document(other, held);
    await run("insert into plan_trash (id, org_id, project_id, deleted_by, task_ids, saved) values (app.uuidv7(), $1, $2, $3, array[app.uuidv7()], '{}')", [DEMO.org, other, DEMO.users.layla.id]);
    await run('update project set archived_at = now(), archived_on = current_date, archived_by = $2 where id = $1', [other, DEMO.users.layla.id]);
    await run(
      `insert into archive_export (id, org_id, project_id, language, state, file_key, sha256, size_bytes, item_count, requested_by, made_at, expires_at)
       values (app.uuidv7(), $1, $2, 'en', 'ready', $3, $4, 10, 1, $5, now(), now() + interval '7 days')`,
      [DEMO.org, other, zip, zip.split('/')[1], DEMO.users.layla.id],
    );
    for (const key of [held, zip]) await letGo(key);
    expect(await sweepAfter(2 * WEEK)).toBe(0);
    expect([await store.has(held), await store.has(zip)]).toEqual([true, true]);
    expect((await run('select 1 from plan_trash')).rows).toEqual([]);
  });

  it('a file that was made and that its row didn’t take goes, and the one that the row holds stays', async () => {
    const db = createDb(pools.app);
    const keys: string[] = [];
    const storing = (take: (key: string) => string | null) =>
      storeTaken(db, store, DEMO.org, words('of an export'), async ({ key }) => {
        keys.push(key);
        return take(key);
      });
    const held = (key: string) => run("insert into archive_export (id, org_id, project_id, language, state, file_key, sha256, requested_by, made_at, expires_at) values (app.uuidv7(), $1, $2, 'en', 'ready', $3, $4, $5, now(), now() + interval '7 days')", [DEMO.org, P, key, key.split('/')[1], DEMO.users.layla.id]);
    expect((await storing((key) => key)).taken).toBe(keys[0]);
    await held(keys[0]!);
    // Overtaken by the one before it, by nothing at all, and refused.
    expect((await storing(() => keys[0]!)).taken).toBe(keys[0]);
    expect((await storing(() => null)).taken).toBeNull();
    await expect(
      storing(() => {
        throw new Error('not allowed');
      }),
    ).rejects.toThrow('not allowed');
    expect(await sweepAfter(HOUR)).toBe(3);
    expect(await Promise.all(keys.map((key) => store.has(key)))).toEqual([true, false, false, false]);
    await run('delete from archive_export where file_key = $1', [keys[0]]);
  });

  it('a removal that storage doesn’t answer is made later', async () => {
    const keys = [await put('one'), await put('two')];
    const db = createDb(pools.app);
    const later = new Date(Date.now() + HOUR);
    const failing = vi.spyOn(store, 'remove').mockRejectedValue(new Error('no answer'));
    expect(await takeOut(db, store, keys, later)).toBe(0);
    // It is asked once, and not again for each file.
    expect(failing).toHaveBeenCalledTimes(1);
    failing.mockRestore();
    expect(await sweepAfter(HOUR)).toBe(2);
    for (const key of keys) expect(await store.has(key)).toBe(false);
  });

  describe('what nothing here knows of', () => {
    const command = (remove: boolean, in_: number) => unusedFiles(createDb(pools.app), store, remove, Date.now() + in_);

    it('stays, however long, until an operator who was told says so', async () => {
      const [unknown, one] = [await put('from before'), await taskWithFile()];
      expect(await sweepAfter(52 * WEEK)).toBe(0);
      expect(await store.has(unknown)).toBe(true);
      // Stored a moment ago, it may be an upload under way.
      expect(await command(true, HOUR)).toEqual({ words: '2 files stored, and each is in use, or was stored within the last day.', refused: false });
      const { words: told } = await command(false, 2 * DAY);
      expect(told).toMatch(/^Stored more than a day ago and named by nothing in this database: 1 of 2 files, 1 KB\. None was removed\.\n.*unused-files remove$/);
      expect(await store.has(unknown)).toBe(true);
      expect(await command(true, 2 * DAY)).toEqual({ words: '1 file, 1 KB, removed.', refused: false });
      expect([await store.has(unknown), await store.has(one.key)]).toEqual([false, true]);
    });

    it('stays when any of it is of an organisation this database doesn’t hold: another copy uses the same place', async () => {
      const ours = await put('perhaps another copy’s too');
      const theirs = (await store.put(uuidv7(), words('surely another copy’s'))).key;
      const [told, asked] = [await command(false, 2 * DAY), await command(true, 2 * DAY)];
      expect([told.refused, asked.refused]).toEqual([false, true]);
      for (const { words: said } of [told, asked]) expect(said).toMatch(/^Another copy of Almodeer keeps its files here too\. .*: 1 of 2\. None was removed/);
      expect([await store.has(ours), await store.has(theirs)]).toEqual([true, true]);
    });

    it('is asked about outside any request, and by nobody who is signed in', async () => {
      await run('begin');
      await run("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
      await expect(run('select * from app.unheld_file_keys($1)', [[]])).rejects.toThrow('only an operator looks over the stored files');
      await run('rollback');
    });
  });

  it('are logged by their number, never by name', async () => {
    const keys = [await put('one'), await put('two')];
    for (const key of keys) await letGo(key);
    expect(await sweepAfter(HOUR)).toBe(2);
    const said = logs.filter((l) => l.includes('"event":"files.')).map((l) => JSON.parse(l) as Record<string, unknown>);
    expect(said).toMatchObject([{ event: 'files.removed', files: 2 }]);
    for (const key of keys) expect(logs.join('\n')).not.toContain(key.split('/')[1]);
  });
});
