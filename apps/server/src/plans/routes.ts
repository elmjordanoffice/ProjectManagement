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
import { layoutPlan, planTitle, verifyExportLink } from './export';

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
        kind: PlanKind; number: number; status: 'draft' | 'approved' | 'superseded'; content: unknown; approved_at: Date | null; approver: string | null;
        name: string; code: string; client: string | null; project_id: string; release_plan: boolean;
      }>(sql`select d.kind, v.number, v.status, v.content, v.approved_at, u.name as approver, p.name, p.code, p.id as project_id,
                    (p.approach = 'agile' and app.works_in_sprints(p.id)) as release_plan,
                    (select pa.name from party pa where pa.project_id = p.id and pa.kind = 'client' order by pa.created_at limit 1) as client
             from plan_version v join plan_document d on d.id = v.document_id join project p on p.id = v.project_id
             left join app_user u on u.id = v.approved_by
             where v.id = ${versionId}`);
      const found = rows.rows[0];
      if (!found) return undefined;
      // The exported Schedule carries the same warning as its page while late work sits before today.
      const lateWork = found.kind === 'schedule' ? await lateWorkIn(tx, found.project_id, grant.userId, env.ALMODEER_TODAY) : 0;
      return { ...found, lateWork };
    });
    if (!row) return c.json({ error: 'not_found' }, 404);
    const doc = layoutPlan(
      {
        kind: row.kind,
        content: parsePlanContent(row.kind, row.content),
        number: row.number,
        status: row.status,
        approvedBy: row.approver,
        approvedAt: row.approved_at ? new Date(row.approved_at) : null,
        project: { name: row.name, code: row.code, client: row.client },
        today: env.ALMODEER_TODAY ?? new Date().toISOString().slice(0, 10),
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
