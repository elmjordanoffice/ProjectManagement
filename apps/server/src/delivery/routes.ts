/**
 * Files for delivering reports and for Organisation settings, as plain HTTP routes, because files do
 * not travel well through tRPC (docs/reports-and-sponsor.md sections 12.6 and 12.7):
 * - an approved report as PDF, Word or PowerPoint, in English, Arabic or both, in Almodeer's layout or
 *   an organisation template, from a link signed for one person a moment ago. The report is read again
 *   here as that person, under row-level security, and the file is made from its frozen content only
 *   while its latest approval still matches it exactly;
 * - an organisation template or logo, uploaded by the organisation's owners and admins, checked by its
 *   content and refused with the reason in words;
 * - the organisation's logo, from a signed link, for its members.
 * Logs hold ids, formats and sizes, never a report's words or a file's name.
 */
import { Hono, type Context as HonoContext } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { MAX_TEMPLATE_BYTES } from '@almodeer/documents';
import { templateFits, templateLanguage } from '@almodeer/domain';
import type { Env } from '../env';
import type { FileStore } from '../files';
import { log } from '../logger';
import { verifyReportLink } from '../exports/links';
import type { PdfRenderer } from '../exports/render';
import { REPORT_MEDIA_TYPES, renderReport } from '../exports/report';
import { checkLogo, checkTemplate, fillReportTemplate, logoProblemWords, MAX_LOGO_BYTES, templateBranding, templateProblemWords } from '../exports/reportTemplates';
import { todayOf } from '../living/load';
import { verifyLink } from '../transfer/links';
import { reportDocument } from './document';
import { frozenContent, frozenLogo, readReport, readTemplates, reportApproved, reportFacts, templateServesAudience } from './load';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Where the organisation's logo is read from, with a link signed for one member (organisation.settings). */
export const LOGO_PATH = '/api/organisation/logo';

interface Deps {
  env: Env;
  db: Db;
  pdf: PdfRenderer;
  files: FileStore;
  session: (headers: Headers) => Promise<{ userId: string } | null>;
  orgHeader: string;
}

type Refusal = 400 | 401 | 403 | 404 | 409 | 413 | 415 | 422 | 500;
const refuse = (c: HonoContext, status: Refusal, error: string, extra: Record<string, unknown> = {}) => c.json({ error, ...extra }, status);

const isOwnerOrAdmin = async (tx: Tx) => {
  const role = (await tx.execute<{ role: string | null }>(sql`select app.org_role()::text as role`)).rows[0]?.role;
  return role === 'owner' || role === 'admin';
};

/** A file's name without folders or extension, for a template's name. */
function nameOf(file: string): string {
  const base = file.split(/[\\/]/).pop() ?? file;
  return base.replace(/\.(docx|pptx|potx)$/i, '').replace(/\s+/g, ' ').trim().slice(0, 200) || 'Template';
}

export function deliveryRoutes({ env, db, pdf, files, session, orgHeader }: Deps) {
  const routes = new Hono();
  const allowedOrigins = new Set([env.APP_ORIGIN, env.BETTER_AUTH_URL]);
  // A browser always sends Origin on a cross-site POST; a form posted from another site is refused.
  const sameSite = async (c: HonoContext, next: () => Promise<void>) => {
    const origin = c.req.header('origin');
    if (origin && !allowedOrigins.has(origin)) return refuse(c, 403, 'not_allowed');
    await next();
  };

  routes.get('/api/reports/:id/export', async (c) => {
    const id = c.req.param('id');
    if (!UUID.test(id)) return refuse(c, 404, 'not_found');
    const grant = verifyReportLink(env.FILE_SIGNING_SECRET, id, c.req.query());
    if (!grant) return refuse(c, 403, 'link_expired');
    const found = await withContext(db, { userId: grant.userId, orgId: grant.orgId }, async (tx) => {
      const row = await readReport(tx, id);
      if (!row) return null;
      if (!reportApproved(row)) return { stale: true as const };
      const template = grant.template ? (await readTemplates(tx, { id: grant.template, active: true }))[0] : null;
      if (grant.template && (!template || !templateFits({ type: template.file_type, language: template.language }, grant) || !templateServesAudience(template.fields, row.audience))) {
        return { stale: true as const };
      }
      const facts = await reportFacts(tx, row, await todayOf(tx, row.project_id, env.ALMODEER_TODAY));
      return { stale: false as const, row, facts, template: template ?? null };
    });
    if (!found) return refuse(c, 404, 'not_found');
    if (found.stale) return refuse(c, 409, 'approval_stale');
    const { row, facts, template } = found;
    let bytes: Uint8Array;
    try {
      const content = frozenContent(row);
      const doc = reportDocument(content, facts, grant.language, await frozenLogo(files, content.logo, facts.names.organisation));
      if (template && grant.format !== 'pdf') {
        bytes = (await fillReportTemplate(await files.get(template.file_key), doc, pdf)).bytes;
      } else if (template) {
        bytes = (await renderReport(doc, 'pdf', pdf, await templateBranding(await files.get(template.file_key), doc, pdf))).bytes;
      } else {
        bytes = (await renderReport(doc, grant.format, pdf)).bytes;
      }
    } catch (error) {
      log('error', 'report.export_failed', { report: id, format: grant.format, error: error instanceof Error ? error.name : 'unknown' });
      return refuse(c, 500, 'export_failed');
    }
    log('info', 'report.export', { report: id, format: grant.format, language: grant.language, template: template?.id ?? null });
    const suffix = grant.language === 'both' ? 'EN-AR' : grant.language.toUpperCase();
    const name = `${facts.names.code} ${row.title} ${suffix}.${grant.format}`;
    return c.body(new Uint8Array(bytes), 200, {
      'content-type': REPORT_MEDIA_TYPES[grant.format],
      'content-disposition': `attachment; filename="${facts.names.code}-report-${suffix}.${grant.format}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'cache-control': 'private, no-store',
    });
  });

  routes.post('/api/organisation/templates', sameSite, bodyLimit({ maxSize: MAX_TEMPLATE_BYTES + 1024 * 1024, onError: (c) => refuse(c, 413, 'too_large') }), async (c) => {
    const who = await session(c.req.raw.headers);
    if (!who) return refuse(c, 401, 'sign_in_required');
    const orgId = c.req.header(orgHeader);
    if (!orgId || !UUID.test(orgId)) return refuse(c, 400, 'invalid');
    const ctx = { userId: who.userId, orgId };
    // Only owners and admins upload, so the file is not even read for anyone else.
    if (!(await withContext(db, ctx, isOwnerOrAdmin))) return refuse(c, 403, 'not_allowed');
    const body = await c.req.parseBody();
    const file = body.file;
    if (!(file instanceof File) || file.size === 0) return refuse(c, 400, 'no_file');
    const replaces = typeof body.replaces === 'string' && body.replaces ? body.replaces : null;
    if (replaces !== null && !UUID.test(replaces)) return refuse(c, 400, 'invalid');
    const chosen = body.language === 'ar' ? 'ar' : 'en';
    const bytes = new Uint8Array(await file.arrayBuffer());
    const check = checkTemplate(bytes);
    if (!check.ok) {
      log('info', 'template.refused', { problems: check.problems.map((p) => p.kind).join(',') });
      return refuse(c, 422, 'refused', { reasons: { en: check.problems.map((p) => templateProblemWords(p, 'en')), ar: check.problems.map((p) => templateProblemWords(p, 'ar')) } });
    }
    const stored = await files.put(orgId, bytes);
    const name = nameOf(file.name || 'Template');
    const id = await withContext(db, ctx, async (tx) => {
      // Replacing keeps the old file for what was made with it, and stops offering it. A template
      // retired meanwhile is not replaced, and nothing of the upload is kept: an upload again finds
      // the same refusal rather than leaving two copies.
      if (replaces) {
        const retired = await tx.execute(sql`update report_template set status = 'retired', updated_at = now() where id = ${replaces} and status = 'active' returning id`);
        if (retired.rows.length === 0) return null;
      }
      return (
        await tx.execute<{ id: string }>(
          sql`insert into report_template (id, org_id, name, file_key, sha256, file_type, fields, language, uploaded_by)
              values (app.uuidv7(), ${orgId}, ${name}, ${stored.key}, ${stored.sha256}, ${check.info.format}, ${sql.param(check.fields)}::text[],
                      ${templateLanguage(check.fields, chosen)}::document_language, app.user_id())
              returning id`,
        )
      ).rows[0]!.id;
    });
    if (!id) return refuse(c, 409, 'changed_elsewhere');
    log('info', 'template.upload', { template: id, type: check.info.format, fields: check.fields.length });
    return c.json({ id, name, fields: check.fields }, 201);
  });

  routes.post('/api/organisation/logo', sameSite, bodyLimit({ maxSize: MAX_LOGO_BYTES + 256 * 1024, onError: (c) => refuse(c, 413, 'too_large') }), async (c) => {
    const who = await session(c.req.raw.headers);
    if (!who) return refuse(c, 401, 'sign_in_required');
    const orgId = c.req.header(orgHeader);
    if (!orgId || !UUID.test(orgId)) return refuse(c, 400, 'invalid');
    const ctx = { userId: who.userId, orgId };
    if (!(await withContext(db, ctx, isOwnerOrAdmin))) return refuse(c, 403, 'not_allowed');
    const body = await c.req.parseBody();
    const file = body.file;
    if (!(file instanceof File) || file.size === 0) return refuse(c, 400, 'no_file');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const check = checkLogo(bytes);
    if (!check.ok) return refuse(c, 422, 'refused', { reasons: { en: [logoProblemWords(check.problem, 'en')], ar: [logoProblemWords(check.problem, 'ar')] } });
    const stored = await files.put(orgId, bytes);
    await withContext(db, ctx, (tx) => tx.execute(sql`select app.set_organisation_logo(${stored.key}, ${stored.sha256}, ${check.type === 'png' ? 'image/png' : 'image/jpeg'})`));
    log('info', 'organisation.logo', { type: check.type, bytes: bytes.byteLength });
    return c.json({ width: check.width, height: check.height }, 201);
  });

  routes.get(LOGO_PATH, async (c) => {
    const link = verifyLink(env.FILE_SIGNING_SECRET, LOGO_PATH, c.req.query(), ['h']);
    if (!link) return refuse(c, 403, 'link_expired');
    // Read again as the member the link names: someone who has left the organisation since cannot use it.
    const logo = await withContext(db, link.grant, async (tx) => {
      const rows = await tx.execute<{ logo_key: string | null; logo_type: string | null }>(sql`select logo_key, logo_type from organisation where id = app.org_id()`);
      return rows.rows[0];
    });
    if (!logo?.logo_key || !logo.logo_type) return refuse(c, 404, 'not_found');
    return c.body(Buffer.from(await files.get(logo.logo_key)), 200, { 'content-type': logo.logo_type, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' });
  });

  return routes;
}
