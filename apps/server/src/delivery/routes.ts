/**
 * Files for delivering reports and for Organisation settings, as plain HTTP routes, because files do
 * not travel well through tRPC (docs/reports-and-sponsor.md sections 12.6 and 12.7):
 * - an approved report as PDF, Word or PowerPoint, in English, Arabic or both, in Almodeer's layout or
 *   an organisation template, from a link signed for one person a moment ago. The report is read again
 *   here as that person, under row-level security, and the file is made from its frozen content only
 *   while its latest approval still matches it exactly;
 * - the same report as a PDF, for whoever holds its live link, with no account: signed by the link's page a
 *   moment ago, and given only while the link still opens;
 * - an organisation template or logo, uploaded by the organisation's owners and admins, checked by its
 *   content and refused with the reason in words;
 * - the organisation's logo, from a signed link, for its members.
 * Logs hold ids, formats and sizes, never a report's words or a file's name.
 */
import { Hono, type Context as HonoContext } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { MAX_TEMPLATE_BYTES } from '@almodeer/documents';
import { dayOnCalendar, FrozenReportContent, templateFits, templateLanguage, type ReportKind, type ReportLanguage } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import type { Env } from '../env';
import { FileGone, type FileStore } from '../files';
import { log } from '../logger';
import { verifyReportLink } from '../exports/links';
import type { PdfRenderer } from '../exports/render';
import { REPORT_MEDIA_TYPES, renderReport } from '../exports/report';
import type { ReportAudience } from '../exports/reportFields';
import { readApart } from '../apart';
import { checkLogo, checkTemplate, fillReportTemplate, logoProblemWords, MAX_LOGO_BYTES, templateBranding, templateProblemWords } from '../exports/reportTemplates';
import { todayOf } from '../living/load';
import { todayIn } from '../plan/snapshot';
import { signLink, verifyLink, type LinkGrant } from '../transfer/links';
import { reportDocument } from './document';
import { LOGO_PATH } from './letterhead';
import { frozenContent, frozenLogo, readReport, readTemplates, reportApproved, reportFacts, templateServesAudience } from './load';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;


const LINK_TOKEN = /^[A-Za-z0-9_-]{43}$/;
/** Signed for no one: the live link's own token is the key. */
const NO_ONE = { userId: 'link', orgId: 'link' };
const linkFile = (token: string) => `/api/r/${token}/file`;
/** The PDF of the report behind a live link, in one language, for five minutes. */
export const signReportFile = (env: Pick<Env, 'FILE_SIGNING_SECRET'>, token: string, language: Locale) => signLink(env.FILE_SIGNING_SECRET, linkFile(token), { l: language }, NO_ONE);

type LinkedReport = {
  org_id: string;
  org_name: string;
  project_name: string;
  project_code: string;
  party_name: string | null;
  title: string;
  report_kind: ReportKind;
  audience: ReportAudience;
  language: ReportLanguage;
  period_from: string | null;
  period_to: string | null;
  content: unknown;
  time_zone: string;
  /** The approval that the link shows. */
  approval_id: string;
  approved_by_name: string | null;
  approved_on: string;
  replaces_on: string | null;
  /** The PDF that is kept of it in this language, once one was made. */
  file_key: string | null;
};

/** What the page and the file of a report need of it, from the function that says whether it may be read. */
const LINKED = sql`org_id, org_name, project_name, project_code, party_name, title, report_kind, audience, language::text as language, period_from::text, period_to::text, content,
                     time_zone, approval_id, approved_by_name, (approved_at at time zone time_zone)::date::text as approved_on, (replaces_at at time zone time_zone)::date::text as replaces_on, file_key`;
const inLanguage = (row: LinkedReport | undefined, language: Locale): LinkedReport | null => (row && (row.language === 'both' || row.language === language) ? row : null);

/** In a transaction acting for no one: what a live link's token opens is the only key. */
const asNoOne = <T>(db: Db, fn: (tx: Tx) => Promise<T>): Promise<T> =>
  db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.user_id', '', true), set_config('app.org_id', '', true)`);
    return fn(tx);
  });

/** The report behind a live link that still opens, in a language it was approved in. Reading it is no opening. */
export async function linkedReport(db: Db, token: string, language: Locale): Promise<LinkedReport | null> {
  if (!LINK_TOKEN.test(token)) return null;
  const row = await asNoOne(
    db,
    async (tx) =>
      (
        await tx.execute<LinkedReport>(
          sql`select ${LINKED} from app.report_file_by_link(${token}, ${language}::document_language)`,
        )
      ).rows[0],
  );
  return inLanguage(row, language);
}

const givenPath = (projectId: string, id: string) => `/api/projects/${projectId}/reports/${id}/given`;
/** The PDF of a report that was given to the reader, in one language, for five minutes. */
export const signGivenReport = (env: Pick<Env, 'FILE_SIGNING_SECRET'>, { projectId, id, language }: { projectId: string; id: string; language: Locale }, grant: LinkGrant) =>
  signLink(env.FILE_SIGNING_SECRET, givenPath(projectId, id), { l: language }, grant);

/** A report that was given to the caller, in a language it was approved in: what its link would show, for whoever reads it in the app. */
export async function givenReport(tx: Tx, projectId: string, id: string, language: Locale): Promise<LinkedReport | null> {
  return inLanguage((await tx.execute<LinkedReport>(sql`select ${LINKED} from app.given_report_file(${projectId}, ${id}, ${language}::document_language)`)).rows[0], language);
}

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

/**
 * The file that is kept of an approval: the first one made is given again from then on, whatever the organisation, the project or
 * whoever approved it is called by then (decision E184). `keep` writes down the one just made and says which is kept: another, where
 * two were asked for at once. A kept file that storage has lost is made again, and that is an error of ours.
 */
async function keptFile(files: FileStore, orgId: string, kept: string | null, make: () => Promise<Uint8Array>, keep: (made: { key: string; sha256: string }) => Promise<string | null>): Promise<Uint8Array> {
  if (kept) {
    try {
      return await files.get(kept);
    } catch (error) {
      if (!(error instanceof FileGone)) throw error;
      log('error', 'report.kept_file_gone', { org: orgId });
      return make();
    }
  }
  const bytes = await make();
  const stored = await files.put(orgId, bytes);
  const first = await keep(stored);
  return first && first !== stored.key ? files.get(first) : bytes;
}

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
      const kept = (
        await tx.execute<{ file_key: string }>(
          sql`select file_key from report_file where approval_id = ${row.approval_id} and format = ${grant.format} and language = ${grant.language}::document_language
                and template_id is not distinct from ${template?.id ?? null}::uuid and not for_link`,
        )
      ).rows[0];
      return { stale: false as const, row, facts, template: template ?? null, kept: kept?.file_key ?? null };
    });
    if (!found) return refuse(c, 404, 'not_found');
    if (found.stale) return refuse(c, 409, 'approval_stale');
    const { row, facts, template } = found;
    const make = async () => {
      const content = frozenContent(row);
      const doc = reportDocument(content, facts, grant.language, await frozenLogo(files, content.logo, facts.names.organisation));
      if (!template) return (await renderReport(doc, grant.format, pdf)).bytes;
      const own = await files.get(template.file_key);
      return (grant.format === 'pdf' ? await renderReport(doc, 'pdf', pdf, await templateBranding(own, doc, pdf)) : await fillReportTemplate(own, doc, pdf)).bytes;
    };
    let bytes: Uint8Array;
    try {
      bytes = await keptFile(files, row.org_id, found.kept, make, ({ key, sha256 }) =>
        withContext(db, { userId: grant.userId, orgId: grant.orgId }, async (tx) =>
          (
            await tx.execute<{ kept: string | null }>(
              sql`select app.keep_report_file(${row.id}, ${row.approval_id}::uuid, ${grant.format}, ${grant.language}::document_language, ${template?.id ?? null}::uuid, ${key}, ${sha256}) as kept`,
            )
          ).rows[0]!.kept,
        ),
      );
    } catch (error) {
      // Opened again, or approved again, while its file was being made: what was made is not what stands.
      if (error instanceof Error && ((error.cause as Error | undefined)?.message ?? error.message) === 'approvalStale') return refuse(c, 409, 'approval_stale');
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

  /** The PDF of a report for whoever it was given to: the one that is kept, or one made now, which `keep` writes down. */
  const given = async (c: HonoContext, row: LinkedReport, language: Locale, keep: (made: { key: string; sha256: string }) => Promise<string | null>) => {
    const content = FrozenReportContent.parse(row.content);
    const day = (on: string) => dayOnCalendar(on, todayIn(row.time_zone), todayIn(row.time_zone, env.ALMODEER_TODAY));
    // It names whom its page names: who approved it, and nobody else of the organisation.
    const facts = {
      kind: row.report_kind,
      audience: row.audience,
      language: row.language,
      title: row.title,
      periodFrom: row.period_from,
      periodTo: row.period_to,
      dated: null,
      preparedBy: null,
      approvedBy: row.approved_by_name,
      approvedOn: day(row.approved_on),
      corrected: row.replaces_on ? { on: day(row.approved_on), earlier: day(row.replaces_on) } : null,
      names: { organisation: row.org_name, project: row.project_name, code: row.project_code, client: row.party_name, manager: null, sponsor: null },
    };
    const make = async () => (await renderReport(reportDocument(content, facts, language, await frozenLogo(files, content.logo, row.org_name)), 'pdf', pdf)).bytes;
    const bytes = await keptFile(files, row.org_id, row.file_key, make, keep);
    return c.body(new Uint8Array(bytes), 200, {
      'content-type': REPORT_MEDIA_TYPES.pdf,
      'content-disposition': `attachment; filename="${row.project_code}-report-${language.toUpperCase()}.pdf"; filename*=UTF-8''${encodeURIComponent(`${row.project_code} ${row.title} ${language.toUpperCase()}.pdf`)}`,
      'cache-control': 'private, no-store',
    });
  };

  routes.get('/api/r/:token/file', async (c) => {
    const token = c.req.param('token');
    const link = verifyLink(env.FILE_SIGNING_SECRET, linkFile(token), c.req.query(), ['l']);
    const language = link?.params.l;
    if (language !== 'en' && language !== 'ar') return refuse(c, 403, 'link_expired');
    const row = await linkedReport(db, token, language);
    if (!row) return refuse(c, 404, 'not_found');
    log('info', 'report.link_file', { language });
    return given(c, row, language, ({ key, sha256 }) =>
      asNoOne(db, async (tx) => (await tx.execute<{ kept: string | null }>(sql`select app.keep_linked_file(${token}, ${row.approval_id}::uuid, ${language}::document_language, ${key}, ${sha256}) as kept`)).rows[0]!.kept),
    );
  });

  routes.get('/api/projects/:project/reports/:id/given', async (c) => {
    const { project, id } = c.req.param();
    if (!UUID.test(project) || !UUID.test(id)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, givenPath(project, id), c.req.query(), ['l']);
    const language = link?.params.l;
    if (!link || (language !== 'en' && language !== 'ar')) return refuse(c, 403, 'link_expired');
    const row = await withContext(db, link.grant, (tx) => givenReport(tx, project, id, language));
    if (!row) return refuse(c, 404, 'not_found');
    log('info', 'report.given_file', { report: id, language });
    return given(c, row, language, ({ key, sha256 }) =>
      withContext(db, link.grant, async (tx) => (await tx.execute<{ kept: string | null }>(sql`select app.keep_given_file(${project}, ${id}, ${row.approval_id}::uuid, ${language}::document_language, ${key}, ${sha256}) as kept`)).rows[0]!.kept),
    );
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
    const check = checkTemplate(bytes, await readApart('template', bytes));
    if (!check.ok) {
      log('info', 'template.refused', { problems: check.problems.map((p) => p.kind).join(',') });
      return refuse(c, 422, 'refused', { reasons: { en: check.problems.map((p) => templateProblemWords(p, 'en')), ar: check.problems.map((p) => templateProblemWords(p, 'ar')) } });
    }
    const stored = await files.put(orgId, bytes);
    const name = nameOf(file.name || 'Template');
    const id = await withContext(db, ctx, async (tx) => {
      // A template retired meanwhile is not replaced, and nothing of the upload is kept: an upload
      // again finds the same refusal rather than leaving two copies.
      if (replaces && (await tx.execute(sql`select 1 from report_template where id = ${replaces} and status = 'active' for update`)).rows.length === 0) return null;
      const made = (
        await tx.execute<{ id: string }>(
          sql`insert into report_template (id, org_id, name, file_key, sha256, file_type, fields, language, uploaded_by)
              values (app.uuidv7(), ${orgId}, ${name}, ${stored.key}, ${stored.sha256}, ${check.info.format}, ${sql.param(check.fields)}::text[],
                      ${templateLanguage(check.fields, chosen)}::document_language, app.user_id())
              returning id`,
        )
      ).rows[0]!.id;
      // Replacing keeps the old file for what was approved with it, and stops offering it: the rows scheduled with it and the
      // drafts made with it have the new one from here (migration 0180).
      if (replaces) await tx.execute(sql`update report_template set status = 'retired', replaced_by = ${made}, updated_at = now() where id = ${replaces}`);
      return made;
    });
    if (!id) return refuse(c, 409, 'changed_elsewhere');
    log('info', 'template.upload', { template: id, type: check.info.format, fields: check.fields.length });
    return c.json({ id, name, fields: check.fields }, 201);
  });

  routes.post(LOGO_PATH, sameSite, bodyLimit({ maxSize: MAX_LOGO_BYTES + 256 * 1024, onError: (c) => refuse(c, 413, 'too_large') }), async (c) => {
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
    const link = verifyLink(env.FILE_SIGNING_SECRET, LOGO_PATH, c.req.query(), ['k']);
    if (!link) return refuse(c, 403, 'link_expired');
    // Read again as the member the link names: someone who has left the organisation since cannot use it.
    const theirs = await withContext(db, link.grant, async (tx) => (await tx.execute(sql`select 1 from organisation where id = app.org_id()`)).rows.length > 0);
    if (!theirs) return refuse(c, 404, 'not_found');
    // Which logo it is was signed with the link: an approved paper keeps the one it was approved with.
    const bytes = await files.get(link.params.k!);
    const check = checkLogo(bytes);
    if (!check.ok) return refuse(c, 404, 'not_found');
    return c.body(Buffer.from(bytes), 200, { 'content-type': `image/${check.type}`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' });
  });

  return routes;
}
