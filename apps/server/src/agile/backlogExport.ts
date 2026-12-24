/**
 * Plan → Backlog's "Export to Excel" (docs/delivery-and-agile.md section 6.2): one sheet of every
 * item in the backlog's order, in the reader's language. The managers, the team lead and the sponsor
 * get each item's kind, name, epic, estimate, sprint, release, column, owners, acceptance criteria and
 * state. A client or vendor representative gets only the items shared with their party, as
 * `app.shared_backlog` gives them: no epic, the column as its category in words, and the estimate only
 * for the party's product owner. A team member who does not lead the team is offered no export, and
 * the route refuses anyone else, as the person the link was signed for.
 */
import { Hono, type Context as HonoContext } from 'hono';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { writeXlsx, type WriteCell, type WriteValue } from '@almodeer/documents';
import type { ColumnCategory, ItemKind } from '@almodeer/domain';
import { interpolate, messages, type Locale } from '@almodeer/i18n';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import type { Env } from '../env';
import { log } from '../logger';
import { signLink, verifyLink } from '../transfer/links';
import { orgProcedure, router } from '../trpc';
import { agileFacts, backlogItems, loadAgile } from './load';

export const backlogExportPath = (projectId: string) => `/api/projects/${projectId}/backlog/export`;
const PARAMS = ['l'] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** One item as the sheet writes it; a field the reader may not read is left out of the row, not blanked. */
export interface ExportItem {
  kind: Exclude<ItemKind, 'epic'>;
  name: string;
  epic: string | null;
  /** Points; null when it has none or the reader may not read it. */
  estimate: number | null;
  sprint: { number: number; name: string | null } | null;
  release: { number: number; name: string | null } | null;
  /** The column's own name or preset, for those who read the board; null for a representative, who reads its category. */
  column: { name: string | null; preset: 'to_do' | 'in_progress' | 'in_review' | 'done' | null } | null;
  category: ColumnCategory;
  owners: string[];
  criteria: string[];
  answer: 'accepted' | 'returned' | null;
}

/** Who reads what: our side all of it; a representative what is shared with their party, the estimate only as its product owner. */
export interface ExportReach {
  side: 'ours' | 'party';
  estimates: boolean;
}

/** Whether the reader may export the backlog, and what of it (section 6.2). Null for anyone else. */
export async function exportReach(tx: Tx, projectId: string): Promise<ExportReach | null> {
  const f = await agileFacts(tx, projectId);
  if (!f.works) return null;
  if (f.manages || f.runsSprints || f.role === 'sponsor') return { side: 'ours', estimates: true };
  if (f.readingParty && (await tx.execute(sql`select 1 from app.shared_backlog(${projectId}) limit 1`)).rows.length > 0) return { side: 'party', estimates: f.productOwner };
  return null;
}

/** The items the reader exports, in the backlog's order. */
export async function exportItems(tx: Tx, projectId: string, reach: ExportReach, pinnedToday: string | undefined): Promise<ExportItem[]> {
  if (reach.side === 'party') {
    const rows = (
      await tx.execute<{
        kind: Exclude<ItemKind, 'epic'>; name: string; criteria: string[]; category: ColumnCategory; sprint_number: number | null; sprint_name: string | null;
        release_number: number | null; release_name: string | null; answer: 'accepted' | 'returned' | null; owners: string[]; estimate: string | null;
      }>(sql`select kind, name, criteria, category, sprint_number, sprint_name, release_number, release_name, answer, owners, estimate
             from app.shared_backlog(${projectId}) order by place`)
    ).rows;
    return rows.map((r) => ({
      kind: r.kind,
      name: r.name,
      epic: null,
      estimate: reach.estimates && r.estimate !== null ? Number(r.estimate) : null,
      sprint: r.sprint_number === null ? null : { number: r.sprint_number, name: r.sprint_name },
      release: r.release_number === null ? null : { number: r.release_number, name: r.release_name },
      column: null,
      category: r.category,
      owners: r.owners,
      criteria: r.criteria,
      answer: r.answer,
    }));
  }
  const data = await loadAgile(tx, projectId, pinnedToday);
  const epics = new Map(data.items.filter((i) => i.kind === 'epic').map((e) => [e.id, e.name]));
  const sprints = new Map(data.sprints.map((s) => [s.id, s]));
  const releases = new Map(data.releases.map((r) => [r.id, r]));
  const columns = new Map(data.columns.map((c) => [c.id, c]));
  return backlogItems(data).map((i) => {
    const sprint = i.sprintId ? sprints.get(i.sprintId) : undefined;
    const release = i.releaseId ? releases.get(i.releaseId) : undefined;
    const column = i.columnId ? columns.get(i.columnId) : undefined;
    return {
      kind: i.kind as Exclude<ItemKind, 'epic'>,
      name: i.name,
      epic: i.epicId ? (epics.get(i.epicId) ?? null) : null,
      estimate: i.estimateTenths === null ? null : i.estimateTenths / 10,
      sprint: sprint ? { number: sprint.number, name: sprint.name } : null,
      release: release ? { number: release.number, name: release.name } : null,
      column: column ? { name: column.name, preset: column.preset } : null,
      category: i.status,
      owners: i.owners.map((o) => o.name),
      criteria: i.criteria,
      answer: data.answers.get(i.id)?.outcome ?? null,
    };
  });
}

/** The sheet in the reader's language: the columns the reader may read, one row per item. */
export function backlogXlsx(items: readonly ExportItem[], reach: ExportReach, project: { code: string }, language: Locale): Uint8Array {
  const m = messages(language);
  const w = m.agilePlan.export;
  const c = w.columns;
  const ours = reach.side === 'ours';
  const named = (pattern: string, ref: { number: number; name: string | null } | null) => (ref ? (ref.name ?? interpolate(pattern, { number: String(ref.number) })) : '');
  const header = [c.kind, c.name, ...(ours ? [c.epic] : []), ...(reach.estimates ? [c.estimate] : []), c.sprint, c.release, ...(ours ? [c.column] : []), c.owner, c.criteria, c.state];
  const rows = items.map((i): (WriteCell | WriteValue)[] => [
    m.agile.kinds[i.kind],
    { value: i.name },
    ...(ours ? [i.epic ?? ''] : []),
    ...(reach.estimates ? [i.estimate ?? ''] : []),
    named(m.agile.sprint.name, i.sprint),
    named(m.agile.release.name, i.release),
    ...(ours ? [i.column ? (i.column.name ?? (i.column.preset ? m.agile.board.columns[i.column.preset] : '')) : ''] : []),
    i.owners.join(language === 'ar' ? '، ' : ', '),
    i.criteria.join('\n'),
    [w.states[i.category], i.answer === 'accepted' ? w.accepted : i.answer === 'returned' ? w.returned : null].filter(Boolean).join(' · '),
  ]);
  const widths = [8, 48, ...(ours ? [24] : []), ...(reach.estimates ? [10] : []), 12, 14, ...(ours ? [14] : []), 24, 48, 20];
  return writeXlsx([{ name: w.sheet, rows: [header, ...rows], widths, rtl: language === 'ar' }], { title: interpolate(w.title, { code: project.code }), creator: 'Almodeer' });
}

export const backlogExportRouter = router({
  /** A five-minute link to the backlog as an Excel file, for those section 6.2 names. */
  link: orgProcedure.input(z.object({ projectId: z.uuid(), language: z.enum(['en', 'ar']) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (!(await exportReach(tx, input.projectId))) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      return { url: signLink(ctx.config.FILE_SIGNING_SECRET, backlogExportPath(input.projectId), { l: input.language }, { userId: ctx.userId, orgId: ctx.orgId }) };
    }),
  ),
});

const refuse = (c: HonoContext, status: 403 | 404 | 500, error: string) => c.json({ error }, status);

/** The download, checked again as the person the link was signed for. */
export function backlogExportRoutes({ env, db }: { env: Env; db: Db }) {
  const routes = new Hono();
  routes.get('/api/projects/:projectId/backlog/export', async (c) => {
    const projectId = c.req.param('projectId');
    if (!UUID.test(projectId)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, backlogExportPath(projectId), c.req.query(), PARAMS);
    if (!link || (link.params.l !== 'en' && link.params.l !== 'ar')) return refuse(c, 403, 'link_expired');
    const language = link.params.l as Locale;
    const found = await withContext(db, link.grant, async (tx) => {
      const reach = await exportReach(tx, projectId).catch(() => null);
      if (!reach) return null;
      const project = (await tx.execute<{ code: string }>(sql`select code from project where id = ${projectId}`)).rows[0];
      return project ? { reach, project, items: await exportItems(tx, projectId, reach, env.ALMODEER_TODAY) } : null;
    });
    if (!found) return refuse(c, 404, 'not_found');
    let bytes: Uint8Array;
    try {
      bytes = backlogXlsx(found.items, found.reach, found.project, language);
    } catch (error) {
      log('error', 'backlog.export_failed', { error: error instanceof Error ? error.name : 'unknown' });
      return refuse(c, 500, 'export_failed');
    }
    const name = `${interpolate(messages(language).agilePlan.export.title, { code: found.project.code })}.xlsx`;
    return c.body(new Uint8Array(bytes), 200, {
      'content-type': XLSX,
      'content-disposition': `attachment; filename="${found.project.code}-backlog.xlsx"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'cache-control': 'private, no-store',
    });
  });
  return routes;
}
