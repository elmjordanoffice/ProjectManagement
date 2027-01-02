/**
 * Files for the budget, the decision log and the change log, as plain HTTP routes, because files do
 * not travel well through tRPC:
 * - the finance export a manager chose for the cost import: kept encrypted under its fingerprint and
 *   read for its headings; nothing becomes a cost until the manager applies the import;
 * - the registers as Excel, Word or PDF, from a link signed for one person a moment ago, read again
 *   here as that person, under row-level security, in case their access changed since.
 */
import { Hono, type Context as HonoContext } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { decisionsInOrder, suggestCostMapping } from '@almodeer/domain';
import { writeXlsx } from '@almodeer/documents';
import type { Env } from '../env';
import { sha256, type FileStore } from '../files';
import { log } from '../logger';
import { renderDocx, renderHtml, withPngs, type PdfRenderer } from '../exports/render';
import { loadBudget } from '../budget/load';
import { readApart } from '../apart';
import { MAX_FINANCE_BYTES } from '../budget/import';
import { changeItem, readChangeDocs, readChanges } from '../decisions/changes';
import { listItem, optionsOf, optionView, readDecisions, withReadableCites } from '../decisions/load';
import { todayOf } from '../living/load';
import { peopleOf, registerRole } from '../registers/load';
import { budgetFile, changesFile, decisionsFile, type ExportHeader, type RegisterFile } from './exports';
import { MONEY_REGISTERS, REGISTER_MEDIA_TYPES, verifyRegisterLink, type RegisterGrant } from './links';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface Deps {
  env: Env;
  db: Db;
  pdf: PdfRenderer;
  files: FileStore;
  session: (headers: Headers) => Promise<{ userId: string } | null>;
  orgHeader: string;
}

const refuse = (c: HonoContext, status: 400 | 401 | 403 | 404 | 409 | 413 | 415 | 422 | 500, error: string) => c.json({ error }, status);

async function exportHeader(tx: Tx, projectId: string, userId: string, today: string): Promise<ExportHeader | null> {
  const row = (
    await tx.execute<{ name: string; code: string; organisation: string; me: string }>(
      sql`select p.name, p.code, o.name as organisation, (select u.name from app_user u where u.id = ${userId}) as me
          from project p join organisation o on o.id = p.org_id where p.id = ${projectId}`,
    )
  ).rows[0];
  return row ? { organisation: row.organisation, project: { name: row.name, code: row.code }, today, exportedBy: row.me } : null;
}

/** The register as the person who asked may read it, or null when they may not read it at all. */
async function registerFile(tx: Tx, grant: RegisterGrant, pinned: string | undefined): Promise<RegisterFile | null> {
  const role = await registerRole(tx, grant.projectId);
  if (!role) return null;
  const manages = role === 'manager';
  const today = await todayOf(tx, grant.projectId, pinned);
  const head = await exportHeader(tx, grant.projectId, grant.userId, today);
  if (!head) return null;
  switch (grant.register) {
    case 'budget':
      // The sponsor has no budget in this step (section 16): the managers only.
      return manages ? budgetFile(await loadBudget(tx, grant.projectId, today), head, grant.language) : null;
    case 'changes': {
      if (!manages) return null;
      const people = await peopleOf(tx, grant.projectId);
      const decisions = await readDecisions(tx, grant.projectId);
      const docs = await readChangeDocs(tx, { projectId: grant.projectId });
      return changesFile((await readChanges(tx, grant.projectId)).map((r) => changeItem(r, decisions, docs, people)), head, grant.language);
    }
    case 'decisions': {
      // Each option's sources as the reader may read them: only the managers' file names the reading's issues, its answers and the contract's dates.
      const rows = await withReadableCites(tx, await readDecisions(tx, grant.projectId), manages);
      const people = await peopleOf(tx, grant.projectId);
      const tasks = new Map((await tx.execute<{ id: string; name: string }>(sql`select id, name from plan_task where project_id = ${grant.projectId}`)).rows.map((t) => [t.id, t.name]));
      const questions = new Map(rows.map((r) => [r.id, r.question]));
      const items = decisionsInOrder(rows.map((r) => ({ ...listItem(r, people, tasks, today), allOptions: optionsOf(r).map(optionView), replacesQuestion: r.replaces_id ? (questions.get(r.replaces_id) ?? null) : null })));
      return decisionsFile(items, today, head, grant.language);
    }
  }
}

export function moneyRoutes({ env, db, pdf, files, session, orgHeader }: Deps) {
  const routes = new Hono();
  const allowedOrigins = new Set([env.APP_ORIGIN, env.BETTER_AUTH_URL]);

  // The other registers' exports share this address and are answered first (registers/exportRoutes.ts); a name neither knows is not found.
  routes.get('/api/projects/:projectId/registers/:register/export', async (c) => {
    const projectId = c.req.param('projectId');
    if (!UUID.test(projectId) || !(MONEY_REGISTERS as readonly string[]).includes(c.req.param('register'))) return refuse(c, 404, 'not_found');
    const grant = verifyRegisterLink(env.FILE_SIGNING_SECRET, projectId, c.req.param('register'), c.req.query());
    if (!grant) return refuse(c, 403, 'link_expired');
    const file = await withContext(db, { userId: grant.userId, orgId: grant.orgId }, (tx) => registerFile(tx, grant, env.ALMODEER_TODAY));
    if (!file) return refuse(c, 404, 'not_found');
    let bytes: Uint8Array;
    try {
      if (grant.format === 'xlsx') bytes = writeXlsx(file.sheets, { title: file.doc.title, creator: 'Almodeer' });
      else if (grant.format === 'docx') bytes = new Uint8Array(await renderDocx(await withPngs(file.doc, pdf)));
      else bytes = new Uint8Array(await pdf.render(renderHtml(file.doc)));
    } catch (error) {
      log('error', 'register.export_failed', { register: grant.register, format: grant.format, error: error instanceof Error ? error.name : 'unknown' });
      return refuse(c, 500, 'export_failed');
    }
    log('info', 'register.export', { register: grant.register, format: grant.format, language: grant.language });
    const name = `${file.name}.${grant.format}`;
    return c.body(new Uint8Array(bytes), 200, {
      'content-type': REGISTER_MEDIA_TYPES[grant.format],
      'content-disposition': `attachment; filename="${grant.register}-${grant.language}.${grant.format}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'cache-control': 'private, no-store',
    });
  });

  routes.post(
    '/api/projects/:projectId/budget/import',
    // A browser always sends Origin on a cross-site POST; a form posted from another site is refused.
    async (c, next) => {
      const origin = c.req.header('origin');
      if (origin && !allowedOrigins.has(origin)) return refuse(c, 403, 'not_allowed');
      await next();
    },
    bodyLimit({ maxSize: MAX_FINANCE_BYTES + 1024 * 1024, onError: (c) => refuse(c, 413, 'too_large') }),
    async (c) => {
      const who = await session(c.req.raw.headers);
      if (!who) return refuse(c, 401, 'sign_in_required');
      const orgId = c.req.header(orgHeader);
      const projectId = c.req.param('projectId');
      if (!orgId || !UUID.test(orgId) || !UUID.test(projectId)) return refuse(c, 400, 'invalid');
      // Only a manager imports costs, so the file is not even read for anyone else.
      const manages = await withContext(db, { userId: who.userId, orgId }, async (tx) => (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${projectId}) as ok`)).rows[0]?.ok ?? false);
      if (!manages) return refuse(c, 403, 'not_allowed');
      const body = await c.req.parseBody();
      const file = body.file;
      if (!(file instanceof File) || file.size === 0) return refuse(c, 400, 'no_file');
      if (file.size > MAX_FINANCE_BYTES) return refuse(c, 413, 'too_large');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const sheet = await readApart('finance', bytes);
      if (!sheet.ok) return refuse(c, sheet.error === 'unreadable' ? 415 : 422, sheet.error);
      // Written down first, so that a file nobody then imports is found again and goes (app.expect_import).
      await withContext(db, { userId: who.userId, orgId }, (tx) => tx.execute(sql`select app.expect_import(${projectId}, ${`${orgId}/${sha256(bytes)}`})`));
      const stored = await files.put(orgId, bytes);
      log('info', 'budget.import_read', { rows: sheet.rows.length });
      return c.json({
        file: { key: stored.key, sha256: stored.sha256, name: (file.name || 'finance.xlsx').split(/[\\/]/).pop()!.slice(0, 255) },
        headings: sheet.headings,
        mapping: suggestCostMapping(sheet.headings),
      });
    },
  );

  return routes;
}
