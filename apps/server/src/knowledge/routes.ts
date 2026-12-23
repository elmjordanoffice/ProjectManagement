/**
 * The Library's template files as plain HTTP routes, because files do not travel well through tRPC
 * (docs/knowledge-and-archive.md section 15): any member of the organisation uploads one, never a
 * guest, and the upload is recorded for them, so only its uploader saves it in an item; a member
 * downloads one from a link signed for them a moment ago, read again here as that person. Almodeer never fills a template file, so it is only ever downloaded. Logs hold ids and
 * sizes, never a file's name.
 */
import { Hono, type Context as HonoContext } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { sql, withContext, type Db } from '@almodeer/db';
import type { Env } from '../env';
import type { FileStore } from '../files';
import { log } from '../logger';
import { verifyLink } from '../transfer/links';
import { knowledgeFilePath } from '../routers/knowledge';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** The largest template file the Library keeps. */
export const MAX_TEMPLATE_FILE_BYTES = 50 * 1024 * 1024;

interface Deps {
  env: Env;
  db: Db;
  files: FileStore;
  session: (headers: Headers) => Promise<{ userId: string } | null>;
  orgHeader: string;
}

const refuse = (c: HonoContext, status: 400 | 401 | 403 | 404 | 413, error: string) => c.json({ error }, status);

export function knowledgeRoutes({ env, db, files, session, orgHeader }: Deps) {
  const routes = new Hono();
  const allowedOrigins = new Set([env.APP_ORIGIN, env.BETTER_AUTH_URL]);

  routes.post(
    '/api/knowledge/files',
    async (c, next) => {
      const origin = c.req.header('origin');
      if (origin && !allowedOrigins.has(origin)) return refuse(c, 403, 'not_allowed');
      await next();
    },
    bodyLimit({ maxSize: MAX_TEMPLATE_FILE_BYTES + 1024 * 1024, onError: (c) => refuse(c, 413, 'too_large') }),
    async (c) => {
      const who = await session(c.req.raw.headers);
      if (!who) return refuse(c, 401, 'sign_in_required');
      const orgId = c.req.header(orgHeader);
      if (!orgId || !UUID.test(orgId)) return refuse(c, 400, 'invalid');
      // Every member adds to the Library; a guest is refused before anything is stored.
      const member = await withContext(db, { userId: who.userId, orgId }, async (tx) => (await tx.execute<{ ok: boolean }>(sql`select app.reads_knowledge() as ok`)).rows[0]?.ok ?? false);
      if (!member) return refuse(c, 403, 'not_allowed');
      const body = await c.req.parseBody();
      const file = body.file;
      if (!(file instanceof File) || file.size === 0) return refuse(c, 400, 'no_file');
      if (file.size > MAX_TEMPLATE_FILE_BYTES) return refuse(c, 413, 'too_large');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const stored = await files.put(orgId, bytes);
      // Recorded for this person: saving a template checks its saver uploaded it (routers/knowledge.ts).
      await withContext(db, { userId: who.userId, orgId }, (tx) =>
        tx.execute(sql`insert into knowledge_upload (id, org_id, file_key, uploaded_by) values (app.uuidv7(), app.org_id(), ${stored.key}, app.user_id()) on conflict do nothing`),
      );
      log('info', 'knowledge.file_upload', { bytes: bytes.byteLength });
      return c.json(
        {
          fileKey: stored.key,
          sha256: stored.sha256,
          fileName: (file.name || 'file').split(/[\\/]/).pop()!.slice(0, 255) || 'file',
          contentType: (file.type || 'application/octet-stream').slice(0, 120),
          sizeBytes: bytes.byteLength,
        },
        201,
      );
    },
  );

  routes.get('/api/knowledge/:itemId/file', async (c) => {
    const itemId = c.req.param('itemId');
    if (!UUID.test(itemId)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, knowledgeFilePath(itemId), c.req.query(), []);
    if (!link) return refuse(c, 403, 'link_expired');
    // Read again as the member the link names: someone who has left the organisation since cannot use it.
    const found = await withContext(db, link.grant, async (tx) => {
      const rows = await tx.execute<{ file_key: string; file_name: string }>(
        sql`select fields->>'fileKey' as file_key, fields->>'fileName' as file_name from knowledge_item where id = ${itemId} and kind = 'template_file' and status = 'published'`,
      );
      return rows.rows[0];
    });
    if (!found) return refuse(c, 404, 'not_found');
    const bytes = await files.get(found.file_key);
    log('info', 'knowledge.file_download', { item: itemId, bytes: bytes.byteLength });
    return c.body(Buffer.from(bytes), 200, {
      'content-type': 'application/octet-stream',
      'content-disposition': `attachment; filename="file"; filename*=UTF-8''${encodeURIComponent(found.file_name)}`,
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, no-store',
    });
  });

  return routes;
}
