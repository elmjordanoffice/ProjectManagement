/**
 * The Jira file a manager chose (docs/delivery-and-agile.md section 16.3), as a plain HTTP route,
 * because files do not travel well through tRPC: read to check it is a Jira export, CSV or XML, of 10
 * MB and 2,000 issues at most, then kept encrypted under its fingerprint, so the preview and the
 * import both read the same bytes again. Nothing is written to the project until the manager imports.
 * Only the project's managers send one, on a project whose work runs in sprints; the file is not read
 * for anyone else. Nothing of what it holds is logged.
 */
import { Hono, type Context as HonoContext } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { MAX_JIRA_BYTES, readJira } from '@almodeer/documents';
import { sql, withContext, type Db } from '@almodeer/db';
import type { Env } from '../env';
import { sha256, type FileStore } from '../files';
import { log } from '../logger';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface Deps {
  env: Env;
  db: Db;
  files: FileStore;
  session: (headers: Headers) => Promise<{ userId: string } | null>;
  orgHeader: string;
}

const refuse = (c: HonoContext, status: 400 | 401 | 403 | 413 | 415 | 422, error: string) => c.json({ error }, status);

export const jiraImportPath = (projectId: string) => `/api/projects/${projectId}/backlog/jira`;

export function jiraRoutes({ env, db, files, session, orgHeader }: Deps) {
  const routes = new Hono();
  const allowedOrigins = new Set([env.APP_ORIGIN, env.BETTER_AUTH_URL]);

  routes.post(
    '/api/projects/:projectId/backlog/jira',
    // A browser always sends Origin on a cross-site POST; a form posted from another site is refused.
    async (c, next) => {
      const origin = c.req.header('origin');
      if (origin && !allowedOrigins.has(origin)) return refuse(c, 403, 'not_allowed');
      await next();
    },
    bodyLimit({ maxSize: MAX_JIRA_BYTES + 1024 * 1024, onError: (c) => refuse(c, 413, 'too_large') }),
    async (c) => {
      const who = await session(c.req.raw.headers);
      if (!who) return refuse(c, 401, 'sign_in_required');
      const orgId = c.req.header(orgHeader);
      const projectId = c.req.param('projectId');
      if (!orgId || !UUID.test(orgId) || !UUID.test(projectId)) return refuse(c, 400, 'invalid');
      const may = await withContext(db, { userId: who.userId, orgId }, async (tx) => {
        const row = (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${projectId}) and app.works_in_sprints(${projectId}) as ok`)).rows[0];
        return row?.ok ?? false;
      });
      if (!may) return refuse(c, 403, 'not_allowed');
      const body = await c.req.parseBody();
      const file = body.file;
      if (!(file instanceof File) || file.size === 0) return refuse(c, 400, 'no_file');
      if (file.size > MAX_JIRA_BYTES) return refuse(c, 413, 'too_large');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const read = readJira(bytes);
      if (!read.ok) {
        if (read.reason === 'tooLarge') return refuse(c, 413, 'too_large');
        return refuse(c, read.reason === 'notJira' ? 415 : 422, read.reason);
      }
      // Written down first, so that a file nobody then imports is found again and goes (app.expect_import).
      await withContext(db, { userId: who.userId, orgId }, (tx) => tx.execute(sql`select app.expect_import(${projectId}, ${`${orgId}/${sha256(bytes)}`})`));
      const stored = await files.put(orgId, bytes);
      log('info', 'jira.import_read', { format: read.file.format, issues: read.file.issues.length, skipped: read.file.skipped });
      return c.json({
        file: { key: stored.key, sha256: stored.sha256, name: (file.name || `jira.${read.file.format}`).split(/[\\/]/).pop()!.slice(0, 255) },
        format: read.file.format,
      });
    },
  );

  return routes;
}
