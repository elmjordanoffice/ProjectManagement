/**
 * The file a manager chose for "Import values" (docs/closure-and-portfolio.md section 5.3), as a plain
 * HTTP route, because files do not travel well through tRPC: kept encrypted under its fingerprint and
 * read for its columns. Nothing becomes a value until the manager applies the import
 * (`benefits.importApply`), which reads the same bytes again.
 */
import { Hono, type Context as HonoContext } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { sql, withContext, type Db } from '@almodeer/db';
import type { Env } from '../env';
import { sha256, type FileStore } from '../files';
import { log } from '../logger';
import { readApart } from '../apart';
import { MAX_BENEFIT_BYTES } from './import';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface Deps {
  env: Env;
  db: Db;
  files: FileStore;
  session: (headers: Headers) => Promise<{ userId: string } | null>;
  orgHeader: string;
}

const refuse = (c: HonoContext, status: 400 | 401 | 403 | 413 | 415 | 422, error: string) => c.json({ error }, status);

export function benefitRoutes({ env, db, files, session, orgHeader }: Deps) {
  const routes = new Hono();
  const allowedOrigins = new Set([env.APP_ORIGIN, env.BETTER_AUTH_URL]);

  routes.post(
    '/api/projects/:projectId/benefits/import',
    // A browser always sends Origin on a cross-site POST; a form posted from another site is refused.
    async (c, next) => {
      const origin = c.req.header('origin');
      if (origin && !allowedOrigins.has(origin)) return refuse(c, 403, 'not_allowed');
      await next();
    },
    bodyLimit({ maxSize: MAX_BENEFIT_BYTES + 1024 * 1024, onError: (c) => refuse(c, 413, 'tooLarge') }),
    async (c) => {
      const who = await session(c.req.raw.headers);
      if (!who) return refuse(c, 401, 'sign_in_required');
      const orgId = c.req.header(orgHeader);
      const projectId = c.req.param('projectId');
      if (!orgId || !UUID.test(orgId) || !UUID.test(projectId)) return refuse(c, 400, 'invalid');
      // Only a manager imports values, so the file is not even read for anyone else.
      const manages = await withContext(db, { userId: who.userId, orgId }, async (tx) => (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${projectId}) as ok`)).rows[0]?.ok ?? false);
      if (!manages) return refuse(c, 403, 'not_allowed');
      const body = await c.req.parseBody();
      const file = body.file;
      if (!(file instanceof File) || file.size === 0) return refuse(c, 400, 'noRows');
      if (file.size > MAX_BENEFIT_BYTES) return refuse(c, 413, 'tooLarge');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const sheet = await readApart('benefits', bytes);
      if (!sheet.ok) return refuse(c, sheet.error === 'unreadable' ? 415 : 422, sheet.error);
      // Written down first, so that a file nobody then imports is found again and goes (app.expect_import).
      await withContext(db, { userId: who.userId, orgId }, (tx) => tx.execute(sql`select app.expect_import(${projectId}, ${`${orgId}/${sha256(bytes)}`})`));
      const stored = await files.put(orgId, bytes);
      log('info', 'benefits.import_read', { rows: sheet.rows.length });
      return c.json({ file: { key: stored.key, sha256: stored.sha256, name: (file.name || 'values.xlsx').split(/[\\/]/).pop()!.slice(0, 255) } });
    },
  );

  return routes;
}
