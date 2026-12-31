/**
 * Uploading documents and downloading the original files. Plain HTTP routes, because files do not
 * travel well through tRPC. Every database step runs under row-level security as the person asking.
 */
import { Hono, type Context as HonoContext } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { sql, withContext, type Db } from '@almodeer/db';
import { detectFormat, MAX_BYTES } from '@almodeer/documents';
import { DOCUMENT_KINDS, type DocumentKind } from '@almodeer/domain';
import type { Env } from './env';
import { verifyFileLink, type FileStore } from './files';
import { log } from './logger';
import { verifyLink } from './transfer/links';
import { oneUploadOf, pinDay } from './archive/routes';

/** What a person can upload; answers are written by the app when the PM answers a question. */
export const UPLOAD_KINDS = DOCUMENT_KINDS.filter((k): k is Exclude<DocumentKind, 'answer'> => k !== 'answer');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The largest file a comment carries, and how many files one comment carries (UX-55). */
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
export const MAX_COMMENT_FILES = 10;
/** Where a file on a comment is downloaded from, with a signed link (tasks.attachmentLink). */
export const attachmentPath = (attachmentId: string) => `/api/attachments/${attachmentId}`;
const MEDIA_TYPES = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' } as const;

interface Deps {
  env: Env;
  db: Db;
  files: FileStore;
  session: (headers: Headers) => Promise<{ userId: string } | null>;
  orgHeader: string;
}

/** A title from the file name: no folders, no extension, separators read as spaces. */
export function titleFromFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? name;
  const title = base.replace(/\.(pdf|docx?)$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return title.slice(0, 200) || 'Document';
}

const refuse = (c: HonoContext, status: 400 | 401 | 403 | 404 | 409 | 413 | 415, error: string, extra: Record<string, unknown> = {}) => c.json({ error, ...extra }, status);

export function fileRoutes({ env, db, files, session, orgHeader }: Deps) {
  const routes = new Hono();
  const allowedOrigins = new Set([env.APP_ORIGIN, env.BETTER_AUTH_URL]);

  routes.post(
    '/api/projects/:projectId/documents',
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

      // Check permission before reading the file, so nothing is stored for someone who may not upload.
      const allowed = await withContext(db, ctx, async (tx) =>
        (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${projectId}) and not app.project_archived(${projectId}) as ok`)).rows[0]?.ok,
      );
      if (!allowed) return refuse(c, 403, 'not_allowed');

      const body = await c.req.parseBody();
      const file = body.file;
      const kind = String(body.kind ?? 'contract');
      if (!(file instanceof File) || file.size === 0) return refuse(c, 400, 'no_file');
      if (!(UPLOAD_KINDS as readonly string[]).includes(kind)) return refuse(c, 400, 'invalid');
      if (file.size > MAX_BYTES) return refuse(c, 413, 'too_large');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const format = detectFormat(bytes);
      if (format === 'doc' || format === 'unknown') return refuse(c, 415, 'unsupported', { format });

      const fileName = (file.name || 'document').split(/[\\/]/).pop()!.slice(0, 255);
      const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 200) : titleFromFileName(fileName);
      // From the New project page: Deputy reads the documents once every one of them is parsed (docs/delivery-and-agile.md section 4.2).
      const parse = body.read === '1' ? JSON.stringify({ read: true }) : null;
      // The answer to an earlier press was lost, so the document may be here already, and that press has asked for its reading.
      const again = body.again === '1';
      const stored = await files.put(orgId, bytes);

      const result = await withContext(db, ctx, async (tx) => {
        await pinDay(tx, env);
        await oneUploadOf(tx, projectId, stored.sha256);
        const same = (
          await tx.execute<{ id: string; status: string; pressed: boolean }>(
            sql`select id, status, uploaded_by = app.user_id() and kind = ${kind} and title = ${title} as pressed from source_document where project_id = ${projectId} and sha256 = ${stored.sha256} and kind <> 'answer' limit 1`,
          )
        ).rows[0];
        // A copy whose processing failed is processed again, as its card asks the PM to add it again.
        // It keeps its title and kind; nothing was read from it, so nothing else needs undoing. When
        // two people add it again at once, the first brings it back and the second finds a duplicate.
        if (same?.status === 'failed') {
          const reset = await tx.execute(
            sql`update source_document set status = 'uploaded', updated_at = now(), version = version + 1 where id = ${same.id} and status = 'failed' returning id`,
          );
          if (reset.rows.length > 0) {
            await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by, payload) values (app.uuidv7(), ${orgId}, 'parse_document', ${same.id}, app.user_id(), ${parse}::jsonb)`);
            return { id: same.id };
          }
        }
        if (same) return again && same.pressed ? { kept: same.id } : { duplicate: same.id };
        const id = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
        await tx.execute(sql`insert into source_document (id, org_id, project_id, kind, title, language, file_key, sha256, file_name, file_size, uploaded_by)
                             values (${id}, ${orgId}, ${projectId}, ${kind}, ${title},
                                     coalesce((select locale from app_user where id = app.user_id()), 'en'), ${stored.key}, ${stored.sha256}, ${fileName}, ${bytes.byteLength}, app.user_id())`);
        await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by, payload) values (app.uuidv7(), ${orgId}, 'parse_document', ${id}, app.user_id(), ${parse}::jsonb)`);
        return { id };
      });
      if ('duplicate' in result) return refuse(c, 409, 'duplicate', { documentId: result.duplicate });
      if ('kept' in result) return c.json({ id: result.kept });
      log('info', 'document.upload', { document: result.id, format, bytes: bytes.byteLength });
      return c.json({ id: result.id }, 201);
    },
  );

  routes.post(
    '/api/tasks/:taskId/attachments',
    async (c, next) => {
      const origin = c.req.header('origin');
      if (origin && !allowedOrigins.has(origin)) return refuse(c, 403, 'not_allowed');
      await next();
    },
    bodyLimit({ maxSize: MAX_ATTACHMENT_BYTES + 1024 * 1024, onError: (c) => refuse(c, 413, 'too_large') }),
    async (c) => {
      const who = await session(c.req.raw.headers);
      if (!who) return refuse(c, 401, 'sign_in_required');
      const orgId = c.req.header(orgHeader);
      const taskId = c.req.param('taskId');
      if (!orgId || !UUID.test(orgId) || !UUID.test(taskId)) return refuse(c, 400, 'invalid');
      const ctx = { userId: who.userId, orgId };
      // Anyone who sees the task may comment on it with files; check before storing anything.
      const projectId = await withContext(db, ctx, async (tx) =>
        (await tx.execute<{ project_id: string }>(sql`select t.project_id from plan_task t where t.id = ${taskId} and not app.project_archived(t.project_id)`)).rows[0]?.project_id,
      );
      if (!projectId) return refuse(c, 403, 'not_allowed');
      const body = await c.req.parseBody();
      const file = body.file;
      if (!(file instanceof File) || file.size === 0) return refuse(c, 400, 'no_file');
      if (file.size > MAX_ATTACHMENT_BYTES) return refuse(c, 413, 'too_large');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const fileName = (file.name || 'file').split(/[\\/]/).pop()!.slice(0, 255) || 'file';
      const stored = await files.put(orgId, bytes);
      const id = await withContext(db, ctx, async (tx) => {
        await pinDay(tx, env);
        const row = (
          await tx.execute<{ id: string }>(sql`insert into task_attachment (id, org_id, project_id, task_id, file_key, sha256, file_name, file_size, uploaded_by)
                                               values (app.uuidv7(), ${orgId}, ${projectId}, ${taskId}, ${stored.key}, ${stored.sha256}, ${fileName}, ${bytes.byteLength}, app.user_id())
                                               returning id`)
        ).rows[0]!;
        return row.id;
      });
      log('info', 'attachment.upload', { attachment: id, bytes: bytes.byteLength });
      return c.json({ id, fileName, fileSize: bytes.byteLength }, 201);
    },
  );

  routes.get('/api/attachments/:attachmentId', async (c) => {
    const attachmentId = c.req.param('attachmentId');
    if (!UUID.test(attachmentId)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, attachmentPath(attachmentId), c.req.query(), []);
    if (!link) return refuse(c, 403, 'link_expired');
    // Seen again as the person the link names: someone taken off the project since cannot use it.
    const found = await withContext(db, link.grant, async (tx) => {
      const rows = await tx.execute<{ file_key: string; file_name: string }>(sql`select file_key, file_name from task_attachment where id = ${attachmentId}`);
      return rows.rows[0];
    });
    if (!found) return refuse(c, 404, 'not_found');
    const bytes = await files.get(found.file_key);
    // Any kind of file, so it is only ever downloaded, never shown in the page.
    return c.body(Buffer.from(bytes), 200, {
      'content-type': 'application/octet-stream',
      'content-disposition': `attachment; filename="file"; filename*=UTF-8''${encodeURIComponent(found.file_name)}`,
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, no-store',
    });
  });

  routes.get('/api/files/:documentId', async (c) => {
    const documentId = c.req.param('documentId');
    if (!UUID.test(documentId)) return refuse(c, 404, 'not_found');
    const grant = verifyFileLink(env.FILE_SIGNING_SECRET, documentId, c.req.query());
    if (!grant) return refuse(c, 403, 'link_expired');
    // The link names the person; access is checked again now, in case it changed since the link was made.
    const doc = await withContext(db, { userId: grant.userId, orgId: grant.orgId }, async (tx) => {
      const rows = await tx.execute<{ file_key: string | null; file_name: string | null; title: string; access: string }>(
        sql`select file_key, file_name, title, app.document_access(id) as access from source_document where id = ${documentId}`,
      );
      return rows.rows[0];
    });
    if (!doc || doc.access !== 'content' || !doc.file_key) return refuse(c, 404, 'not_found');
    const bytes = await files.get(doc.file_key);
    const format = detectFormat(bytes);
    const type = format === 'pdf' || format === 'docx' ? MEDIA_TYPES[format] : 'application/octet-stream';
    const name = doc.file_name ?? `${doc.title}.${format === 'docx' ? 'docx' : 'pdf'}`;
    return c.body(Buffer.from(bytes), 200, {
      'content-type': type,
      'content-disposition': `attachment; filename="document.${format === 'docx' ? 'docx' : 'pdf'}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'cache-control': 'private, no-store',
    });
  });

  return routes;
}
