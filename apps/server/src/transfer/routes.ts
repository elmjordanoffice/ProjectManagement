/**
 * Files in and out of the Project plan and Commitments (UX-41): plain HTTP routes, because files do
 * not travel well through tRPC. Downloads take a link signed for one person a moment ago, and
 * access is checked again here, as that person, in case it changed since. The import route reads a
 * file a manager chose and returns what it holds; nothing is written until they import it.
 */
import { Hono, type Context as HonoContext } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { finishOf } from '@almodeer/domain';
import { messages, type Locale } from '@almodeer/i18n';
import type { Env } from '../env';
import { log } from '../logger';
import { lateWorkIn } from '../plan/catchUp';
import { calendarOf, computePlan, readPlan, todayIn } from '../plan/snapshot';
import { loadCommitments, myPerson, projectToday } from '../commitments/load';
import { inContract, partyCommitments, withDaysOff, workingDays } from '../commitments/party';
import type { PdfRenderer } from '../exports/render';
import { readStatus } from '../status/view';
import { commitmentsXlsx, partyCommitmentsSheet, teamCommitmentsSheet } from './commitmentsExport';
import { verifyLink } from './links';
import { PLAN_FORMATS, PLAN_MEDIA_TYPES, renderPlanPdfHtml, writePlanXlsx, ZOOMS, type PlanFormat, type Zoom } from './planExport';
import { MAX_IMPORT_BYTES, readPlanFile } from './planImport';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const LANGUAGES = ['en', 'ar'] as const;

export const planExportPath = (projectId: string) => `/api/projects/${projectId}/plan/export`;
export const commitmentsExportPath = (projectId: string) => `/api/projects/${projectId}/commitments/export`;
export const PLAN_EXPORT_PARAMS = ['f', 'l', 'from', 'to', 'z', 'c', 'b'] as const;
export const COMMITMENTS_EXPORT_PARAMS = ['l'] as const;

interface Deps {
  env: Env;
  db: Db;
  pdf: PdfRenderer;
  session: (headers: Headers) => Promise<{ userId: string } | null>;
  orgHeader: string;
}

const refuse = (c: HonoContext, status: 400 | 401 | 403 | 404 | 413 | 415 | 422 | 500, error: string, extra: Record<string, unknown> = {}) => c.json({ error, ...extra }, status);

/** "PRJ-7 Project plan.pdf", with a plain fallback for programs that cannot read the UTF-8 name. */
function attachment(ascii: string, name: string): string {
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

async function projectFacts(tx: Tx, projectId: string) {
  return (
    await tx.execute<{ name: string; code: string; client: string | null }>(sql`select p.name, p.code,
        (select pa.name from party pa where pa.project_id = p.id and pa.kind = 'client' order by pa.created_at limit 1) as client
      from project p where p.id = ${projectId}`)
  ).rows[0];
}

export function transferRoutes({ env, db, pdf, session, orgHeader }: Deps) {
  const routes = new Hono();
  const allowedOrigins = new Set([env.APP_ORIGIN, env.BETTER_AUTH_URL]);

  routes.get('/api/projects/:projectId/plan/export', async (c) => {
    const projectId = c.req.param('projectId');
    if (!UUID.test(projectId)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, planExportPath(projectId), c.req.query(), PLAN_EXPORT_PARAMS);
    if (!link) return refuse(c, 403, 'link_expired');
    const { f, l, from, to, z, c: critical, b } = link.params;
    const valid =
      (PLAN_FORMATS as readonly string[]).includes(f ?? '') &&
      (LANGUAGES as readonly string[]).includes(l ?? '') &&
      (ZOOMS as readonly string[]).includes(z ?? '') &&
      (from === '' || ISO_DATE.test(from ?? '')) &&
      (to === '' || ISO_DATE.test(to ?? '')) &&
      (!from || !to || from <= to);
    if (!valid) return refuse(c, 400, 'invalid');
    const format = f as PlanFormat;
    const language = l as Locale;
    const found = await withContext(db, link.grant, async (tx) => {
      const data = await readPlan(tx, projectId, link.grant.userId);
      if (!data) return undefined;
      const project = await projectFacts(tx, projectId);
      if (!project) return undefined;
      const { snapshot } = computePlan(data, todayIn(data.project.time_zone, env.ALMODEER_TODAY));
      // The exported plan carries the same warning as its page while late work sits before today.
      const lateWork = await lateWorkIn(tx, projectId, link.grant.userId, env.ALMODEER_TODAY);
      return { snapshot, project, lateWork };
    });
    if (!found) return refuse(c, 404, 'not_found');
    // When it is expected to finish: the status's own forecast, as this reader reads it on every page.
    const { view } = format === 'pdf' ? await readStatus(db, { ...link.grant, pinned: env.ALMODEER_TODAY }, projectId) : { view: null };
    const source = { ...found, finish: view?.forecast ? finishOf(view.forecast) : null };
    const m = messages(language);
    let bytes: Uint8Array<ArrayBuffer>;
    try {
      bytes =
        format === 'pdf'
          ? new Uint8Array(
              await pdf.render(
                renderPlanPdfHtml(source, {
                  language,
                  from: from || null,
                  to: to || null,
                  zoom: z as Zoom,
                  critical: critical === '1',
                  baseline: b === '1' && found.snapshot.baseline !== null,
                }),
              ),
            )
          : new Uint8Array(writePlanXlsx(source, language));
    } catch (error) {
      log('error', 'plan.file_export_failed', { format, error: error instanceof Error ? error.name : 'unknown' });
      return refuse(c, 500, 'export_failed');
    }
    return c.body(bytes, 200, {
      'content-type': PLAN_MEDIA_TYPES[format],
      'content-disposition': attachment(`${found.project.code}-plan.${format}`, `${found.project.code} ${m.transfer.docTitle}.${format}`),
      'cache-control': 'private, no-store',
    });
  });

  routes.get('/api/projects/:projectId/commitments/export', async (c) => {
    const projectId = c.req.param('projectId');
    if (!UUID.test(projectId)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, commitmentsExportPath(projectId), c.req.query(), COMMITMENTS_EXPORT_PARAMS);
    if (!link || !(LANGUAGES as readonly string[]).includes(link.params.l ?? '')) return refuse(c, 403, 'link_expired');
    const language = link.params.l as Locale;
    const found = await withContext(db, link.grant, async (tx) => {
      const project = await projectFacts(tx, projectId);
      if (!project) return undefined;
      // The team gets every commitment, as their page shows them.
      const team = await loadCommitments(tx, projectId, link.grant.userId, env.ALMODEER_TODAY);
      if (team) return { project, sheet: teamCommitmentsSheet(team.snapshot, team.commitments, language, await myPerson(tx, projectId)) };
      // A client's or vendor's representative gets their own side only; row-level security returns nothing to anyone else.
      const role = (await tx.execute<{ role: string | null }>(sql`select app.project_role(${projectId})::text as role`)).rows[0]?.role;
      if (role !== 'client_rep' && role !== 'vendor_rep') return undefined;
      const today = await projectToday(tx, projectId, env.ALMODEER_TODAY);
      if (!today) return undefined;
      const { rows } = await partyCommitments(tx, projectId, today);
      const expected = new Map(
        (
          await tx.execute<{ task_id: string; person_id: string; expected_on: string | null }>(
            sql`select distinct on (task_id, person_id) task_id, person_id, expected_on::text from commitment_checkin
                where project_id = ${projectId} order by task_id, person_id, checked_on desc, created_at desc`,
          )
        ).rows.map((r) => [`${r.task_id}:${r.person_id}`, r.expected_on]),
      );
      const withExpected = rows.map((r) => (r.relation === 'owed' ? r : { ...r, owners: r.owners.map((o) => ({ ...o, expectedOn: expected.get(`${r.taskId}:${o.personId}`) ?? null })) }));
      return { project, today, rows: withExpected, calendar: await workingDays(tx, projectId) };
    });
    if (!found) return refuse(c, 404, 'not_found');
    let sheet;
    if (found.sheet) sheet = found.sheet;
    else {
      const reader = { db, orgId: link.grant.orgId, run: <T>(fn: (tx: Tx) => Promise<T>) => withContext(db, link.grant, fn) };
      sheet = partyCommitmentsSheet(await withDaysOff(reader, projectId, found), language, found.today, await inContract(reader, projectId, found.rows));
    }
    const m = messages(language);
    return c.body(new Uint8Array(commitmentsXlsx(sheet, found.project, language)), 200, {
      'content-type': PLAN_MEDIA_TYPES.xlsx,
      'content-disposition': attachment(`${found.project.code}-commitments.xlsx`, `${found.project.code} ${m.transfer.commitmentsSheet}.xlsx`),
      'cache-control': 'private, no-store',
    });
  });

  routes.post(
    '/api/projects/:projectId/plan/import',
    // A browser always sends Origin on a cross-site POST; a form posted from another site is refused.
    async (c, next) => {
      const origin = c.req.header('origin');
      if (origin && !allowedOrigins.has(origin)) return refuse(c, 403, 'not_allowed');
      await next();
    },
    bodyLimit({ maxSize: MAX_IMPORT_BYTES + 1024 * 1024, onError: (c) => refuse(c, 413, 'too_large') }),
    async (c) => {
      const who = await session(c.req.raw.headers);
      if (!who) return refuse(c, 401, 'sign_in_required');
      const orgId = c.req.header(orgHeader);
      const projectId = c.req.param('projectId');
      if (!orgId || !UUID.test(orgId) || !UUID.test(projectId)) return refuse(c, 400, 'invalid');
      const ctx = { userId: who.userId, orgId };
      // Only a manager may import, so the file is not even read for anyone else.
      const calendar = await withContext(db, ctx, async (tx) => {
        const manages = (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${projectId}) as ok`)).rows[0]?.ok;
        if (!manages) return null;
        const project = (
          await tx.execute<{ working_weekdays: number[]; holidays: string[] }>(sql`select working_weekdays, holidays::text[] as holidays from project where id = ${projectId}`)
        ).rows[0];
        return project ? calendarOf(project) : null;
      });
      if (!calendar) return refuse(c, 403, 'not_allowed');
      const body = await c.req.parseBody();
      const file = body.file;
      if (!(file instanceof File) || file.size === 0) return refuse(c, 400, 'no_file');
      if (file.size > MAX_IMPORT_BYTES) return refuse(c, 413, 'too_large');
      const read = readPlanFile(new Uint8Array(await file.arrayBuffer()), calendar);
      if (!read.ok) return refuse(c, read.error === 'unsupported' ? 415 : 422, read.error);
      log('info', 'plan.import_read', { source: read.source, tasks: read.plan.tasks.length, links: read.plan.links.length });
      return c.json({ fileName: (file.name || '').split(/[\\/]/).pop()!.slice(0, 255), source: read.source, plan: read.plan });
    },
  );

  return routes;
}
