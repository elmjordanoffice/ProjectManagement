/**
 * Downloads of the registers as Excel, Word and PDF (docs/spaces-and-registers.md section 14): plain
 * HTTP, because files do not travel well through tRPC. A download takes a link signed for one person
 * a moment ago; the route reads the register again as that person, through the same procedures as
 * the app, so access is checked again and the file holds exactly what they may read.
 */
import { Hono, type Context as HonoContext } from 'hono';
import { sql, withContext, type Db } from '@almodeer/db';
import { writeXlsx } from '@almodeer/documents';
import { messages, type Locale } from '@almodeer/i18n';
import type { Env } from '../env';
import { projectToday } from '../commitments/load';
import { log } from '../logger';
import type { appRouter } from '../router';
import { renderDocx, renderHtml, type ExportBlock, type ExportDoc, type PdfRenderer } from '../exports/render';
import { verifyLink } from '../transfer/links';
import { REGISTER_EXPORTS, REGISTER_EXPORT_FORMATS, REGISTER_EXPORT_MEDIA, REGISTER_EXPORT_PARAMS, registerExportPath, type RegisterExport, type RegisterExportFormat } from './exportNames';
import { cellText, layoutRegister, registerSheets, type RegisterData } from './exportLayout';
import { registerRole } from './load';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

type Caller = ReturnType<typeof appRouter.createCaller>;

interface Deps {
  env: Env;
  db: Db;
  pdf: PdfRenderer;
  /** The app's procedures, called as the person the link was signed for. */
  caller: (grant: { userId: string; orgId: string }) => Caller;
}

const ENTRY_VIEWS = { risks: 'risks', raid: 'raid', issues: 'issues', assumptions: 'assumptions', dependencies: 'dependencies', lessons: 'lessons', benefits: 'benefits' } as const;

const refuse = (c: HonoContext, status: 400 | 403 | 404 | 500, error: string) => c.json({ error }, status);

/** "QPP Risk register 2027-03-10 EN.xlsx", with a plain fallback for programs that cannot read the UTF-8 name. */
function attachment(ascii: string, name: string): string {
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

/** What a register is drawn from, read as the person exporting; null when they read none of it. */
async function loadRegister(call: Caller, register: RegisterExport, projectId: string, parties: { id: string; name: string; ourSide: boolean }[], readsAll: boolean): Promise<RegisterData | null> {
  if (register in ENTRY_VIEWS) {
    const entries = await call.registers.entries({ projectId, view: ENTRY_VIEWS[register as keyof typeof ENTRY_VIEWS] });
    if (entries.today === null) return null;
    const [links, clauses] = await Promise.all([call.registerPages.links({ projectId }), call.registerPages.clauses({ projectId })]);
    return { kind: 'entries', entries, links: links.links, clauses: clauses.clauses, parties };
  }
  switch (register) {
    case 'stakeholders': {
      const list = await call.stakeholders.list({ projectId });
      return { kind: 'stakeholders', list, items: await call.communication.items({ projectId }) };
    }
    case 'communication':
      return { kind: 'communication', items: await call.communication.items({ projectId }), dates: await call.registerPages.messageDates({ projectId }), parties, readsAll };
    case 'responsibilities':
      return { kind: 'responsibilities', letters: await call.matrix.letters({ projectId }), deliverables: await call.registerPages.deliverables({ projectId }) };
    case 'quality':
      return { kind: 'quality', checks: await call.quality.checks({ projectId }), deliverables: await call.registerPages.deliverables({ projectId }) };
    default:
      return null;
  }
}

export function registerExportRoutes({ env, db, pdf, caller }: Deps) {
  const routes = new Hono();

  routes.get('/api/projects/:projectId/registers/:register/export', async (c) => {
    const projectId = c.req.param('projectId');
    const register = c.req.param('register') as RegisterExport;
    if (!UUID.test(projectId) || !(REGISTER_EXPORTS as readonly string[]).includes(register)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, registerExportPath(projectId, register), c.req.query(), REGISTER_EXPORT_PARAMS);
    if (!link) return refuse(c, 403, 'link_expired');
    const { f, l, x } = link.params;
    if (!(REGISTER_EXPORT_FORMATS as readonly string[]).includes(f ?? '') || (l !== 'en' && l !== 'ar') || (x !== '0' && x !== '1')) return refuse(c, 400, 'invalid');
    const format = f as RegisterExportFormat;
    const language = l as Locale;
    const externalOnly = x === '1';
    const facts = await withContext(db, link.grant, async (tx) => {
      const role = await registerRole(tx, projectId);
      const pm = (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${projectId}) as ok`)).rows[0]?.ok ?? false;
      const project = (await tx.execute<{ name: string; code: string }>(sql`select name, code from project where id = ${projectId}`)).rows[0];
      const organisation = (await tx.execute<{ name: string }>(sql`select name from organisation where id = app.org_id()`)).rows[0]?.name ?? '';
      const me = (await tx.execute<{ name: string }>(sql`select name from app_user where id = app.user_id()`)).rows[0]?.name ?? '';
      const parties = (
        await tx.execute<{ id: string; name: string; our_side: boolean }>(sql`select id, name, kind in ('internal', 'sponsor') as our_side from party where project_id = ${projectId} order by created_at`)
      ).rows.map((p) => ({ id: p.id, name: p.name, ourSide: p.our_side }));
      const today = await projectToday(tx, projectId, env.ALMODEER_TODAY);
      return { role, pm, project, organisation, me, parties, today };
    });
    // Nobody but the managers and the sponsor reads the stakeholder register; only the project manager
    // exports entries safe to share outside, and never the stakeholder register, which never is.
    if (!facts.role || !facts.project || (register === 'stakeholders' && facts.role === 'team')) return refuse(c, 404, 'not_found');
    if (externalOnly && (!facts.pm || register === 'stakeholders')) return refuse(c, 403, 'not_allowed');
    let data: RegisterData | null;
    try {
      data = await loadRegister(caller(link.grant), register, projectId, facts.parties, facts.role !== 'team');
    } catch {
      return refuse(c, 404, 'not_found');
    }
    if (!data) return refuse(c, 404, 'not_found');
    const layout = layoutRegister(
      register,
      data,
      { organisation: facts.organisation, project: facts.project, today: facts.today ?? '', exportedBy: facts.me, externalOnly },
      language,
    );
    const m = messages(language);
    let bytes: Uint8Array<ArrayBuffer>;
    try {
      if (format === 'xlsx') {
        bytes = new Uint8Array(writeXlsx(registerSheets(layout, language), { title: `${facts.project.code} ${layout.title}`, creator: 'Almodeer' }));
      } else {
        const sections: ExportDoc['sections'] = [];
        if (layout.visual) {
          // Word needs a picture beside the SVG it may not draw; the PDF prints the SVG itself.
          const png = format === 'docx' ? await pdf.renderPng(layout.visual.svg, layout.visual.width, layout.visual.height) : Buffer.alloc(0);
          const image: ExportBlock = { type: 'image', svg: layout.visual.svg, png, width: layout.visual.width, height: layout.visual.height, alt: layout.visual.alt };
          sections.push({ heading: layout.sentence, blocks: [image] });
        } else {
          sections.push({ heading: m.registerPages.exports.visual, blocks: [{ type: 'paragraph', text: layout.sentence, sources: null }] });
        }
        sections.push({
          heading: m.registerPages.exports.table,
          blocks:
            layout.rows.length === 0
              ? [{ type: 'note', text: m.registerPages.exports.noEntries }]
              : [{ type: 'table', header: layout.header, rows: layout.rows.map((r) => r.map((cell) => cellText(language, cell))) }],
        });
        if (layout.checks && layout.checks.rows.length > 0) {
          sections.push({ heading: m.registerPages.columns.checks, blocks: [{ type: 'table', header: layout.checks.header, rows: layout.checks.rows.map((r) => r.map((cell) => cellText(language, cell))) }] });
        }
        sections.push({ heading: m.registerPages.exports.key, blocks: layout.key.map((text) => ({ type: 'note' as const, text })) });
        if (layout.sources.length > 0) {
          sections.push({ heading: m.registerPages.exports.sourcesSheet, blocks: [{ type: 'table', header: [m.registerPages.columns.title, m.registerPages.columns.sources], rows: layout.sources }] });
        }
        const doc: ExportDoc = { language, title: layout.title, meta: layout.meta, sections, footer: layout.footer, landscape: layout.landscape };
        bytes = new Uint8Array(format === 'docx' ? await renderDocx(doc) : await pdf.render(renderHtml(doc)));
      }
    } catch (error) {
      log('error', 'register.export_failed', { register, format, error: error instanceof Error ? error.name : 'unknown' });
      return refuse(c, 500, 'export_failed');
    }
    return c.body(bytes, 200, {
      'content-type': REGISTER_EXPORT_MEDIA[format],
      'content-disposition': attachment(`${facts.project.code}-${register}.${format}`, `${layout.fileName}.${format}`),
      'cache-control': 'private, no-store',
    });
  });

  return routes;
}
