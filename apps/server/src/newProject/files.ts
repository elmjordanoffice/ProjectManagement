/**
 * The contract of a project that doesn't exist yet (docs/delivery-and-agile.md section 4.2, migration 0211, decision E187). It goes
 * up once, is read once by code, and waits where only the person who chose it reaches it, in the organisation they chose it in. It
 * goes into the project with the change that makes the project (routers/newProject.ts), and is deleted when they start over.
 *
 * What it holds stays out of every log: a file that arrived is written down by its format and its size.
 */
import { randomUUID } from 'node:crypto';
import { Hono, type Context as HonoContext } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { detectFormat, MAX_BYTES, type DayOrder } from '@almodeer/documents';
import { lookThrough, NotLookedThrough, readApart } from '../apart';
import type { Env } from '../env';
import { sha256, type FileStore } from '../files';
import { log } from '../logger';
import { titleFromFileName } from '../uploads';
import { answered, saidOfFiles, type DateAnswer, type DatesSaid } from '../reading/openDates';
import type { ContractSays, ReadFile } from './contract';

/** The person's files for their next project here, and what somebody said of their dates. */
export interface Kept {
  files: readonly ReadFile[];
  ours: string;
  answers: DatesSaid;
}

/** Null where there are none. */
export async function keptFiles(tx: Tx): Promise<Kept | null> {
  const files = (
    await tx.execute<{ id: string; name: string; title: string; kind: ReadFile['kind']; language: ReadFile['language']; pages: number; text: string; passages: ReadFile['passages']; day_order: DayOrder | null; days_said: Record<string, string> }>(
      sql`select id, file_name as name, title, kind, language, page_count as pages, text, passages, day_order, days_said from new_project_file
          where org_id = app.org_id() and person = app.user_id() order by kind, created_at, id`,
    )
  ).rows;
  if (files.length === 0) return null;
  const ours = (await tx.execute<{ name: string }>(sql`select name from organisation where id = app.org_id()`)).rows[0]!.name;
  return { files, ours, answers: saidOfFiles(files) };
}

/** What they say. Asked once the database has given them: a long contract takes a while, and nobody else waits for it. */
export const keptSays = async (kept: Kept | null): Promise<ContractSays | null> =>
  kept && lookThrough('contract', kept.files.reduce((sum, f) => sum + f.text.length, 0), kept.files, kept.ours, kept.answers);

/** Whether there are any that opening them would show. */
export const hasKept = async (tx: Tx): Promise<boolean> =>
  (await tx.execute<{ any: boolean }>(sql`select exists (select 1 from new_project_file where org_id = app.org_id() and person = app.user_id() and not app.new_project_file_over(opened_at)) as any`)).rows[0]!.any;

/** The same as their person opens them, which keeps them for another 14 days (app.open_new_project_files). */
export async function openKept(tx: Tx): Promise<Kept | null> {
  await tx.execute(sql`select app.open_new_project_files()`);
  return keptFiles(tx);
}

/** Deletes one annex, or with null all of it. The contract goes with everything that came out of it, never alone. */
export async function forgetKept(tx: Tx, file: string | null): Promise<void> {
  await tx.execute(file ? sql`delete from new_project_file where id = ${file} and kind = 'annex'` : sql`delete from new_project_file where org_id = app.org_id() and person = app.user_id()`);
}

/** Says what a date is that the contract leaves open: for all of it, and for what is added to it later. */
export async function sayDate(tx: Tx, answer: DateAnswer): Promise<void> {
  await tx.execute(sql`update new_project_file set ${answered(answer)} where org_id = app.org_id() and person = app.user_id()`);
}

interface Deps {
  env: Env;
  db: Db;
  files: FileStore;
  session: (headers: Headers) => Promise<{ userId: string } | null>;
  orgHeader: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const refuse = (c: HonoContext, status: 400 | 401 | 403 | 413 | 422, error: string) => c.json({ error }, status);

/** Another window of the same person was first: it kept a contract, took the contract away, or started the project. */
const changedElsewhere = (error: unknown): boolean => {
  const { code, constraint, message } = ((error as { cause?: unknown }).cause ?? error) as { code?: string; constraint?: string; message?: string };
  return message === 'filesChanged' || (code === '23505' && constraint === 'new_project_file_contract_idx');
};

export function newProjectFileRoutes({ env, db, files, session, orgHeader }: Deps) {
  const routes = new Hono();
  const allowedOrigins = new Set([env.APP_ORIGIN, env.BETTER_AUTH_URL]);
  routes.post(
    '/api/new-project/files',
    // A browser always sends Origin on a cross-site POST; a form posted from another site is refused.
    async (c, next) => {
      const origin = c.req.header('origin');
      if (origin && !allowedOrigins.has(origin)) return refuse(c, 403, 'not_allowed');
      await next();
    },
    bodyLimit({ maxSize: MAX_BYTES + 1024 * 1024, onError: (c) => refuse(c, 413, 'too_large') }),
    async (c) => {
      const who = await session(c.req.raw.headers);
      if (!who) return refuse(c, 401, 'sign_in_required');
      const orgId = c.req.header(orgHeader);
      if (!orgId || !UUID.test(orgId)) return refuse(c, 400, 'invalid');
      const ctx = { userId: who.userId, orgId };
      // Only those who may start a project here have a contract read for one; nothing is read or stored for anyone else.
      const allowed = await withContext(db, ctx, async (tx) => (await tx.execute<{ ok: boolean }>(sql`select app.can_create_project() as ok`)).rows[0]?.ok);
      if (!allowed) return refuse(c, 403, 'not_allowed');

      const { file, kind } = await c.req.parseBody();
      if (!(file instanceof File) || (kind !== 'contract' && kind !== 'annex')) return refuse(c, 400, 'invalid');
      if (file.size === 0) return refuse(c, 422, 'empty');
      if (file.size > MAX_BYTES) return refuse(c, 413, 'too_large');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const read = await readApart('document', bytes);
      // A file with nothing to read in it is of no use to the project's start, so it isn't kept.
      if (!read.ok) return refuse(c, 422, read.refused);

      const fileName = (file.name || 'document').split(/[\\/]/).pop()!.slice(0, 255) || 'document';
      const hash = sha256(bytes);
      const key = `${orgId}/${hash}`;
      // Written down as let go first: the sweep takes it out again if no row comes to hold it, whatever stops this in between.
      await withContext(db, ctx, (tx) => tx.execute(sql`select app.let_file_go(${key})`));
      await files.put(orgId, bytes);
      const id = randomUUID();
      try {
        const kept = await withContext(db, ctx, async (tx) => {
          // The same file again is the one that is there.
          await tx.execute(sql`insert into new_project_file (id, org_id, person, kind, title, file_name, file_size, file_key, sha256, language, page_count, text, page_starts, passages)
                               select ${id}, ${orgId}, app.user_id(), ${kind}, ${titleFromFileName(fileName)}, ${fileName}, ${bytes.byteLength}, ${key}, ${hash},
                                      ${read.language}, ${read.pageCount}, ${read.text}, ${sql.param(read.pageStarts)}::int[], ${JSON.stringify(read.passages)}::jsonb
                               where not exists (select 1 from new_project_file where org_id = ${orgId} and person = app.user_id() and sha256 = ${hash})`);
          return openKept(tx);
        });
        log('info', 'new_project.file', { format: detectFormat(bytes), bytes: bytes.byteLength });
        return c.json(await keptSays(kept), 201);
      } catch (error) {
        if (error instanceof NotLookedThrough) {
          // Nobody is left with a contract that can't be looked through.
          await withContext(db, ctx, (tx) => tx.execute(sql`delete from new_project_file where id = ${id}`));
          return refuse(c, 422, 'unreadable');
        }
        if (!changedElsewhere(error)) throw error;
        return c.json({ error: 'another', kept: await keptSays(await withContext(db, ctx, keptFiles)) }, 409);
      }
    },
  );
  return routes;
}
