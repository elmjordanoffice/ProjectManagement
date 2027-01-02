/**
 * The archive's file routes (docs/knowledge-and-archive.md sections 5, 7 and 12): adding a file, a new
 * version or a signed copy, and the five-minute links its preview, thumbnail, file and export are read
 * through. Plain HTTP, because files do not travel well through tRPC. Every database step runs under
 * row-level security as the person asking, and every link is signed for one person after a permission
 * check and checked again when it is used (docs/architecture.md section 8).
 */
import { Hono, type Context as HonoContext } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { ARCHIVE_EXTENSIONS, MAX_BYTES, type ArchiveFormat } from '@almodeer/documents';
import { readApart } from '../apart';
import { ARCHIVE_FILE_KINDS, FILE_LIFECYCLES_SET, MAX_DESCRIPTION, FileTagsSchema } from '@almodeer/domain';
import type { Env } from '../env';
import type { FileStore } from '../files';
import { log } from '../logger';
import { signLink, verifyLink } from '../transfer/links';
import { fromDatabase } from '../trpc';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Where each of a file's parts is read, through a link signed for one person. */
export const archivePaths = {
  file: (id: string) => `/api/archive/files/${id}`,
  view: (id: string) => `/api/archive/files/${id}/view`,
  page: (id: string, n: number) => `/api/archive/files/${id}/pages/${n}`,
  thumbnail: (id: string) => `/api/archive/files/${id}/thumbnail`,
  attachmentThumbnail: (id: string) => `/api/archive/attachments/${id}/thumbnail`,
  export: (id: string) => `/api/archive/exports/${id}`,
};

/** Signs a link to one of the archive's paths for the person asking. */
export const signArchiveLink = (env: Env, path: string, grant: { userId: string; orgId: string }) => signLink(env.FILE_SIGNING_SECRET, path, {}, grant);

interface Deps {
  env: Env;
  db: Db;
  files: FileStore;
  session: (headers: Headers) => Promise<{ userId: string } | null>;
  orgHeader: string;
}

const refuse = (c: HonoContext, status: 400 | 401 | 403 | 404 | 409 | 413 | 415, error: string, extra: Record<string, unknown> = {}) => c.json({ error, ...extra }, status);

const jsonList = <T extends z.ZodType>(item: T) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v) return [];
      try {
        return JSON.parse(v) as unknown;
      } catch {
        ctx.addIssue({ code: 'custom', message: 'invalid' });
        return z.NEVER;
      }
    })
    .pipe(z.array(item).max(20));

/** What the add sheet sends with the file (section 5.1). */
const addForm = z.object({
  kind: z.enum(ARCHIVE_FILE_KINDS).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  datedOn: z.iso.date().optional(),
  lifecycle: z.enum(FILE_LIFECYCLES_SET).optional(),
  description: z.string().trim().max(MAX_DESCRIPTION).optional(),
  tags: jsonList(z.string()).pipe(FileTagsSchema),
  roles: jsonList(z.enum(['team', 'sponsor', 'observer'])),
  parties: jsonList(z.uuid()),
  supersedes: z.uuid().optional(),
  signedCopyOf: z.uuid().optional(),
});

/** A file of the project with the same content, as far as it says what it was added as. */
type Same = { id: string; supersedes_id: string | null; signed_copy_of: string | null; lifecycle: string | null; description: string | null; roles: string[]; parties: string[] };

const alike = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join();

/**
 * Whether a file that is there already is the version or the signed copy that is asked for, with the same words: then the answer to
 * an earlier press was lost, and this one gets it. With other words it is refused as any file that is there twice, so that nobody
 * takes those for kept. A version keeps its readers from the one before it, so only a signed copy's are asked.
 */
function isAsked(there: Same, f: Pick<z.infer<typeof addForm>, 'supersedes' | 'signedCopyOf' | 'lifecycle' | 'description' | 'roles' | 'parties'>): boolean {
  if (!f.supersedes && !f.signedCopyOf) return false;
  if (there.supersedes_id !== (f.supersedes ?? null) || there.signed_copy_of !== (f.signedCopyOf ?? null)) return false;
  if ((there.description ?? '') !== (f.description ?? '')) return false;
  if (!f.signedCopyOf && there.lifecycle !== (f.lifecycle ?? 'received')) return false;
  return !!f.supersedes || (alike(there.roles, f.roles) && alike(there.parties, f.parties));
}

/** A title from the file name: no folders, no extension, separators read as spaces. */
export function fileTitle(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? name;
  const title = base.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return title.slice(0, 200) || 'File';
}

/** The project's day, carried into the transaction where the day is pinned, as the API's transactions carry it. */
export async function pinDay(tx: Tx, env: Env): Promise<void> {
  if (env.ALMODEER_TODAY) await tx.execute(sql`select set_config('app.today', ${env.ALMODEER_TODAY}, true)`);
}

/** One upload of a file at a time, so that a press while an earlier one is still on its way finds what that one adds. Other files don't wait. */
export async function oneUploadOf(tx: Tx, projectId: string, sha256: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${projectId}:${sha256}`}, 0))`);
}

const MEDIA: Record<ArchiveFormat, string> = {
  pdf: 'application/pdf',
  docx: 'application/octet-stream',
  xlsx: 'application/octet-stream',
  pptx: 'application/octet-stream',
  png: 'image/png',
  jpeg: 'image/jpeg',
  heic: 'application/octet-stream',
};

export function archiveRoutes({ env, db, files, session, orgHeader }: Deps) {
  const routes = new Hono();
  const allowedOrigins = new Set([env.APP_ORIGIN, env.BETTER_AUTH_URL]);

  routes.post(
    '/api/projects/:projectId/archive',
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
      const projectId = c.req.param('projectId');
      if (!orgId || !UUID.test(orgId) || !UUID.test(projectId)) return refuse(c, 400, 'invalid');
      const ctx = { userId: who.userId, orgId };

      // Permission first, so nothing is stored for someone who may not add files, or for an archived project.
      const allowed = await withContext(db, ctx, async (tx) => {
        const r = (await tx.execute<{ manages: boolean; archived: boolean }>(sql`select app.manages_project(${projectId}) as manages, app.project_archived(${projectId}) as archived`)).rows[0];
        return r?.manages ? (r.archived ? 'archived' : 'ok') : 'no';
      });
      if (allowed === 'no') return refuse(c, 403, 'not_allowed');
      if (allowed === 'archived') return refuse(c, 403, 'project_archived');

      const body = await c.req.parseBody();
      const file = body.file;
      if (!(file instanceof File) || file.size === 0) return refuse(c, 400, 'no_file');
      if (file.size > MAX_BYTES) return refuse(c, 413, 'too_large');
      const form = addForm.safeParse(Object.fromEntries(Object.entries(body).filter(([k]) => k !== 'file')));
      if (!form.success) return refuse(c, 400, 'invalid');
      const f = form.data;
      if (!f.supersedes && !f.signedCopyOf && (!f.kind || !f.lifecycle)) return refuse(c, 400, 'invalid');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const kind = await readApart('archived', bytes);
      if (!kind.ok) return refuse(c, kind.refused === 'too_large' ? 413 : 415, kind.refused);
      // A scan or an image is found by its description alone (section 5.2), so one is needed before it is stored.
      if ((kind.textState === 'scan' || kind.textState === 'image') && !f.description) return refuse(c, 400, 'description_needed', { textState: kind.textState });

      const fileName = (file.name || 'file').split(/[\\/]/).pop()!.slice(0, 255) || 'file';
      const stored = await files.put(orgId, bytes);
      const result = await withContext(db, ctx, async (tx) => {
        await pinDay(tx, env);
        await oneUploadOf(tx, projectId, stored.sha256);
        const there = (await tx.execute<Same>(sql`
          select id, supersedes_id, signed_copy_of, lifecycle, description, shared_with_roles::text[] as roles, shared_with_parties::text[] as parties
          from source_document where project_id = ${projectId} and sha256 = ${stored.sha256} and kind <> 'answer' and status <> 'failed'`)).rows;
        const kept = there.find((d) => isAsked(d, f));
        if (kept) return { kept: kept.id };
        if (there[0]) return { duplicate: there[0].id };
        const id = (
          await tx.execute<{ id: string }>(
            sql`select app.add_archive_file(${projectId}, ${JSON.stringify({
              fileKey: stored.key,
              sha256: stored.sha256,
              fileName,
              size: bytes.byteLength,
              contentType: kind.contentType,
              textState: kind.textState,
              kind: f.kind ?? 'other',
              title: f.title ?? fileTitle(fileName),
              datedOn: f.datedOn ?? null,
              lifecycle: f.lifecycle ?? 'received',
              description: f.description ?? null,
              tags: f.tags,
              roles: f.roles,
              parties: f.parties,
              supersedes: f.supersedes ?? null,
              signedCopyOf: f.signedCopyOf ?? null,
            })}::jsonb) as id`,
          )
        ).rows[0]!.id;
        // Its words are read for search only (read_archive_text), and its first page or picture drawn for the grid (make_thumbnail).
        if (kind.textState === 'text') await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${orgId}, 'read_archive_text', ${id}, app.user_id())`);
        if (kind.format === 'pdf' || kind.format === 'png' || kind.format === 'jpeg') {
          await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${orgId}, 'make_thumbnail', ${id}, app.user_id())`);
        }
        return { id };
      }).catch(async (error: unknown) => {
        // Stored, and no row took it: the sweep takes it out of storage, unless another row uses the same file.
        await withContext(db, ctx, (tx) => tx.execute(sql`select app.let_file_go(${stored.key})`));
        const refused = fromDatabase(error);
        if (!refused) throw error;
        return { refused: refused.message };
      });
      if ('refused' in result) {
        if (result.refused === 'projectArchived') return refuse(c, 403, 'project_archived');
        return refuse(c, 409, result.refused === 'alreadyReplaced' ? 'already_replaced' : result.refused);
      }
      if ('duplicate' in result) return refuse(c, 409, 'duplicate', { documentId: result.duplicate });
      if ('kept' in result) return c.json({ id: result.kept, textState: kind.textState });
      log('info', 'archive.file_add', { document: result.id, format: kind.format, bytes: bytes.byteLength });
      return c.json({ id: result.id, textState: kind.textState }, 201);
    },
  );

  /** Checks a link and reads the file's row again as the person it names, in case their access changed since. */
  const readable = async (c: HonoContext, id: string, path: string) => {
    if (!UUID.test(id)) return null;
    const link = verifyLink(env.FILE_SIGNING_SECRET, path, c.req.query(), []);
    if (!link) return null;
    return withContext(db, link.grant, async (tx) => {
      const rows = await tx.execute<{ file_key: string | null; file_name: string | null; title: string; content_type: string | null; thumbnail_key: string | null; page_keys: string[] }>(
        sql`select file_key, file_name, title, content_type, thumbnail_key, page_keys from source_document where id = ${id} and app.document_access(id) = 'content'`,
      );
      return rows.rows[0] ?? null;
    });
  };
  const send = (c: HonoContext, bytes: Uint8Array, type: string, name: string | null) =>
    c.body(Buffer.from(bytes), 200, {
      'content-type': type,
      ...(name ? { 'content-disposition': `attachment; filename="file"; filename*=UTF-8''${encodeURIComponent(name)}` } : { 'content-disposition': 'inline' }),
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, no-store',
    });

  // The file as it was added, to download.
  routes.get('/api/archive/files/:id', async (c) => {
    const id = c.req.param('id');
    const doc = await readable(c, id, archivePaths.file(id));
    if (!doc?.file_key) return refuse(c, 404, 'not_found');
    const bytes = await files.get(doc.file_key);
    const ext = doc.content_type ? Object.entries(ARCHIVE_EXTENSIONS).find(([f]) => MEDIA[f as ArchiveFormat] === doc.content_type)?.[1] : null;
    return send(c, bytes, 'application/octet-stream', doc.file_name ?? `${doc.title}${ext ? `.${ext}` : ''}`);
  });

  // A picture shown in the page: a PNG or JPEG as it was added.
  routes.get('/api/archive/files/:id/view', async (c) => {
    const id = c.req.param('id');
    const doc = await readable(c, id, archivePaths.view(id));
    if (!doc?.file_key || (doc.content_type !== 'image/png' && doc.content_type !== 'image/jpeg')) return refuse(c, 404, 'not_found');
    return send(c, await files.get(doc.file_key), doc.content_type, null);
  });

  // One page of a PDF, drawn once by the worker as a picture.
  routes.get('/api/archive/files/:id/pages/:n', async (c) => {
    const id = c.req.param('id');
    const n = Number(c.req.param('n'));
    if (!Number.isInteger(n) || n < 1 || n > 500) return refuse(c, 404, 'not_found');
    const doc = await readable(c, id, archivePaths.page(id, n));
    const key = doc?.page_keys[n - 1];
    if (!key) return refuse(c, 404, 'not_found');
    return send(c, await files.get(key), 'image/png', null);
  });

  routes.get('/api/archive/files/:id/thumbnail', async (c) => {
    const id = c.req.param('id');
    const doc = await readable(c, id, archivePaths.thumbnail(id));
    if (!doc?.thumbnail_key) return refuse(c, 404, 'not_found');
    return send(c, await files.get(doc.thumbnail_key), 'image/png', null);
  });

  // A picture on a task, shown in the grid as itself, under the task's own rules.
  routes.get('/api/archive/attachments/:id/thumbnail', async (c) => {
    const id = c.req.param('id');
    if (!UUID.test(id)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, archivePaths.attachmentThumbnail(id), c.req.query(), []);
    if (!link) return refuse(c, 403, 'link_expired');
    const found = await withContext(db, link.grant, async (tx) => (await tx.execute<{ file_key: string }>(sql`select file_key from task_attachment where id = ${id}`)).rows[0]);
    if (!found) return refuse(c, 404, 'not_found');
    const bytes = await files.get(found.file_key);
    const png = bytes[0] === 0x89 && bytes[1] === 0x50;
    const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
    if (!png && !jpeg) return refuse(c, 404, 'not_found');
    return send(c, bytes, png ? 'image/png' : 'image/jpeg', null);
  });

  // The archive's export, for the manager who asked for it, while it is kept.
  routes.get('/api/archive/exports/:id', async (c) => {
    const id = c.req.param('id');
    if (!UUID.test(id)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, archivePaths.export(id), c.req.query(), []);
    if (!link) return refuse(c, 403, 'link_expired');
    const found = await withContext(db, link.grant, async (tx) =>
      (
        await tx.execute<{ file_key: string; code: string; language: string }>(
          sql`select x.file_key, p.code, x.language from archive_export x join project p on p.id = x.project_id
              where x.id = ${id} and x.state = 'ready' and x.expires_at > now()`,
        )
      ).rows[0],
    );
    if (!found) return refuse(c, 404, 'not_found');
    return send(c, await files.get(found.file_key), 'application/zip', `${found.code} archive (${found.language}).zip`);
  });

  return routes;
}
