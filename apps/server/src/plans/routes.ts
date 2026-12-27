/**
 * Downloading a plan as Word or PDF. The link was signed for one person after a permission check;
 * access is checked again here, as that person, in case it changed since. Nothing is cached.
 */
import { Hono } from 'hono';
import { sql, withContext, type Db } from '@almodeer/db';
import { messages } from '@almodeer/i18n';
import { parsePlanContent, type PlanKind } from '@almodeer/domain';
import type { Env } from '../env';
import { log } from '../logger';
import { MEDIA_TYPES } from '../exports/links';
import { renderDocx, renderHtml, type PdfRenderer } from '../exports/render';
import { lateWorkIn } from '../plan/catchUp';
import { clockIn, keptDay } from '../plan/clock';
import { planMarks } from './brief';
import { layoutPlan, planTitle, verifyExportLink } from './export';
import { withoutOwn } from './fromRegisters';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface Deps {
  env: Env;
  db: Db;
  pdf: PdfRenderer;
}

export function exportRoutes({ env, db, pdf }: Deps) {
  const routes = new Hono();

  routes.get('/api/plans/:versionId/export', async (c) => {
    const versionId = c.req.param('versionId');
    if (!UUID.test(versionId)) return c.json({ error: 'not_found' }, 404);
    const grant = verifyExportLink(env.FILE_SIGNING_SECRET, versionId, c.req.query());
    if (!grant) return c.json({ error: 'link_expired' }, 403);
    const row = await withContext(db, { userId: grant.userId, orgId: grant.orgId }, async (tx) => {
      const rows = await tx.execute<{
        kind: PlanKind; number: number; status: 'draft' | 'approved' | 'superseded'; content: unknown; approved_on: string | null; approved_at: Date | null; approver: string | null;
        name: string; code: string; time_zone: string; client: string | null; project_id: string; release_plan: boolean;
      }>(sql`select d.kind, v.number, v.status, v.content, v.approved_on::text, v.approved_at, u.name as approver, p.name, p.code, p.time_zone, p.id as project_id,
                    (p.approach = 'agile' and app.works_in_sprints(p.id)) as release_plan,
                    (select pa.name from party pa where pa.project_id = p.id and pa.kind = 'client' order by pa.created_at limit 1) as client
             from plan_version v join plan_document d on d.id = v.document_id join project p on p.id = v.project_id
             left join app_user u on u.id = v.approved_by
             where v.id = ${versionId}`);
      const found = rows.rows[0];
      if (!found) return undefined;
      // The exported Schedule carries the same warning as its page while late work sits before today.
      const lateWork = found.kind === 'schedule' ? await lateWorkIn(tx, found.project_id, grant.userId, env.ALMODEER_TODAY) : 0;
      const content = await withoutOwn(tx, found.project_id, found.kind, parsePlanContent(found.kind, found.content));
      // A draft's file says what its page says of a date the contract gives twice; an approved version's file is what was approved.
      const marks = found.status === 'draft' ? await planMarks(tx, found.project_id, grant.userId, found.kind, content, env.ALMODEER_TODAY) : [];
      return { ...found, content, lateWork, marks };
    });
    if (!row) return c.json({ error: 'not_found' }, 404);
    const clock = clockIn(row.time_zone, env.ALMODEER_TODAY);
    const doc = layoutPlan(
      {
        kind: row.kind,
        content: row.content,
        marks: row.marks,
        number: row.number,
        status: row.status,
        approvedBy: row.approver,
        approvedOn: keptDay(clock, row.approved_on, row.approved_at),
        project: { name: row.name, code: row.code, client: row.client },
        today: clock.today,
        lateWork: row.lateWork,
        releasePlan: row.release_plan,
      },
      grant.language,
    );
    let bytes: Buffer;
    try {
      bytes = grant.format === 'docx' ? await renderDocx(doc) : await pdf.render(renderHtml(doc));
    } catch (error) {
      log('error', 'plan.export_failed', { format: grant.format, error: error instanceof Error ? error.name : 'unknown' });
      return c.json({ error: 'export_failed' }, 500);
    }
    const name = `${row.code} ${planTitle(messages(grant.language), row.kind, row.release_plan)} v${row.number}.${grant.format}`;
    return c.body(new Uint8Array(bytes), 200, {
      'content-type': MEDIA_TYPES[grant.format],
      'content-disposition': `attachment; filename="${row.code}-${row.kind}-v${row.number}.${grant.format}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'cache-control': 'private, no-store',
    });
  });

  return routes;
}
