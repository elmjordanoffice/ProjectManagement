/**
 * The closure pack's files (docs/closure-and-portfolio.md sections 4.5 to 4.7), as plain HTTP through links
 * signed for five minutes after a permission check, checked again when used:
 * - the pack itself as PDF or Word, in English, Arabic or both side by side: for its managers while the
 *   latest approval matches and every item holds, and for the readers of the sent pack;
 * - one of its items, for a reader of the pack through `app.pack_item_access`: a file as it is stored, a plan
 *   version or a sent document as the PDF of its frozen copy, printed as the project manager who approved the
 *   pack (the same file a manager's export gives), without the item's own sharing changing;
 * - its package, for the manager who asked, while kept and while the approval it was asked for stands and every
 *   item holds (`app.pack_export_problem`);
 * - through a pack link, with no account: the pack's PDF and its items, while the link is live
 *   (`app.pack_document_by_link`, `app.pack_item_by_link`). A token never opens anything else.
 * A reader is told why an item is not given, each apart: changed since approval (409 `item_changed`), gone (410
 * `item_gone`), its frozen copy could not be printed (422 `item_unprintable`), or where files are kept doesn't
 * answer now (503 `try_again`).
 * The pack's own file is the first one made of its approval, kept from then on, so a pack downloaded again is the very paper that
 * was given (../keptFile). Nothing is cached, and nothing logs a token, a name or a pack's words.
 */
import { Hono, type Context as HonoContext } from 'hono';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { ClosurePackContent, type PackItem } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import type { Env } from '../env';
import { FileGone, type FileStore, type Outgoing } from '../files';
import { asNoOne, keptPaper, paperFile, type Paper } from '../keptFile';
import { fault, log } from '../logger';
import { renderDocx, renderDocxPair, type PdfRenderer } from '../exports/render';
import { frozenLogo } from '../delivery/load';
import { MEDIA_TYPES } from '../exports/links';
import { signLink, verifyLink } from '../transfer/links';
import type { ExportFetch } from '../archive/export';
import { give } from '../given';
import { itemPdf, packFileName, packPdf } from './jobs';
import { packExportDoc, type PackAnswered, type PackFileWith } from './layout';
import { linkAnswer, ownAnswer, packApprovalMatches, readPack, readSharedPacks, sharedAnswer } from './store';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export const closurePaths = {
  file: (id: string) => `/api/closure/${id}/file`,
  item: (id: string, item: string) => `/api/closure/${id}/items/${item}`,
  package: (id: string) => `/api/closure/packages/${id}`,
  linkFile: (token: string) => `/api/p/${token}/file`,
  linkItem: (token: string, item: string) => `/api/p/${token}/items/${item}`,
};

export type PackFormat = 'pdf' | 'docx';
export type PackLanguage = 'en' | 'ar' | 'both';
const FORMATS: readonly PackFormat[] = ['pdf', 'docx'];
const LANGUAGES: readonly PackLanguage[] = ['en', 'ar', 'both'];

/** The pack's own file, for a manager or a reader of the sent pack, in one format and language. */
export const signPackFile = (env: Env, a: { id: string; projectId: string; format: PackFormat; language: PackLanguage }, grant: { userId: string; orgId: string }) =>
  signLink(env.FILE_SIGNING_SECRET, closurePaths.file(a.id), { p: a.projectId, f: a.format, l: a.language }, grant);
export const signPackItem = (env: Env, a: { id: string; projectId: string; item: string }, grant: { userId: string; orgId: string }) =>
  signLink(env.FILE_SIGNING_SECRET, closurePaths.item(a.id, a.item), { p: a.projectId }, grant);
export const signPackage = (env: Env, id: string, grant: { userId: string; orgId: string }) => signLink(env.FILE_SIGNING_SECRET, closurePaths.package(id), {}, grant);
/** Through a pack link: signed for no one, the token itself the key, for five minutes. */
const NO_ONE = { userId: 'link', orgId: 'link' };
export const signLinkFile = (env: Env, token: string, language: PackLanguage) => signLink(env.FILE_SIGNING_SECRET, closurePaths.linkFile(token), { l: language }, NO_ONE);
/** An item through a pack link: what the item is and the pack's language are signed in with it, from the pack's frozen content. */
export const signLinkItem = (env: Env, token: string, item: { id: string; kind: string }, language: PackLanguage) =>
  signLink(env.FILE_SIGNING_SECRET, closurePaths.linkItem(token, item.id), { k: item.kind, l: language }, NO_ONE);

const languagesFor = (own: PackLanguage): PackLanguage[] => (own === 'both' ? ['en', 'ar', 'both'] : [own]);

/** The refusal a database function raised, by its message: `itemChanged`, `itemGone`, `notApproved`. */
function refusalOf(error: unknown): string | null {
  const found = error as { message?: string; cause?: { message?: string; code?: string }; code?: string } | undefined;
  const pg = found?.code ? found : found?.cause;
  return pg?.code === '22023' || pg?.code === 'P0002' ? (pg.message ?? null) : null;
}

/** Why an item is not given, as the reader's page and the routes say it. */
const ITEM_REFUSALS: Record<string, { status: 404 | 409 | 410; error: string }> = {
  itemChanged: { status: 409, error: 'item_changed' },
  itemGone: { status: 410, error: 'item_gone' },
  notApproved: { status: 409, error: 'approval_stale' },
  'item not found': { status: 404, error: 'not_found' },
};

/** The pack's own file: PDF printed by headless Chromium, or Word, one language or both side by side. */
export async function renderPack(pdf: PdfRenderer, content: ClosurePackContent, format: PackFormat, language: PackLanguage, made: PackFileWith = {}): Promise<Uint8Array> {
  if (format === 'pdf') return packPdf(pdf, content, language, made);
  const doc = (l: Locale) => packExportDoc(content, l, made);
  return new Uint8Array(language === 'both' ? await renderDocxPair(doc('en'), doc('ar')) : await renderDocx(doc(language)));
}

/** The pack as a manager reads it, while its approval stands and every item holds, or as whoever it was sent to does, and how it was answered. */
async function packOf(tx: Tx, id: string, projectId: string) {
  const own = await readPack(tx, id);
  if (own) {
    if (!packApprovalMatches(own)) return { error: 'approval_stale' as const };
    const changed = (await tx.execute<{ changed: string | null }>(sql`select app.pack_items_hold(${id}) as changed`)).rows[0]?.changed ?? null;
    if (changed) return { error: 'item_changed' as const, item: changed };
    return { content: own.content, language: own.language, code: own.content.project.code, answered: ownAnswer(own) };
  }
  const shared = (await readSharedPacks(tx, projectId, id))[0];
  if (!shared) return null;
  return { content: shared.content, language: shared.language, code: shared.content.project.code, answered: await sharedAnswer(tx, shared) };
}

const attachment = (name: string) => `attachment; filename="file"; filename*=UTF-8''${encodeURIComponent(name)}`;

export function closureRoutes({ env, db, files, pdf, fetch }: { env: Env; db: Db; files: FileStore; pdf: PdfRenderer; fetch: ExportFetch }) {
  const routes = new Hono();
  const refuse = (c: HonoContext, status: 403 | 404 | 409 | 410 | 422 | 500 | 503, error: string, extra: Record<string, unknown> = {}) => c.json({ error, ...extra }, status);
  const send = (c: HonoContext, file: Uint8Array | Outgoing, type: string, name: string) =>
    give(c, file, { 'content-type': type, 'content-disposition': attachment(name), 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store' });

  const logoOf = (content: ClosurePackContent) => frozenLogo(files, content.logo, content.organisation);

  /** The file of a pack that was sent, as it stands now. Once it was answered its certificate says so: that is another paper, kept beside the one that was sent. */
  const fileOf = async (orgId: string, as: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>, sent: Paper, stands: { approval: string; key: string | null }, content: ClosurePackContent, answered: PackAnswered | null) => {
    const paper: Paper = { ...sent, answer: answered };
    const key = answered ? ((await as((tx) => keptPaper(tx, paper)))?.key ?? null) : stands.key;
    return paperFile(db, files, orgId, as, paper, { approval: stands.approval, key }, async () => renderPack(pdf, content, sent.format, sent.language, { answered, logo: await logoOf(content) }));
  };

  /** An item's bytes: a stored file as it is, or a plan version's or sent document's frozen copy as the approver prints it. */
  const itemBytes = async (found: { item_type: PackItem['type']; item_id: string; file_key: string | null; title: string }, kind: string, approver: string, org: string, locale: Locale) => {
    if (found.item_type === 'plan' || found.item_type === 'outgoing') {
      const printed = await itemPdf(fetch, env.FILE_SIGNING_SECRET, { type: found.item_type, id: found.item_id, kind }, locale, { userId: approver, orgId: org });
      return printed ? { bytes: printed, refused: null } : { bytes: null, refused: 'unprintable' as const };
    }
    if (!found.file_key) return { bytes: null, refused: 'gone' as const };
    try {
      return { bytes: await files.read(found.file_key), refused: null };
    } catch (error) {
      // Gone only when the store no longer holds it, not when the store doesn't answer for a moment.
      if (error instanceof FileGone) return { bytes: null, refused: 'gone' as const };
      log('error', 'files.not_read', fault(error));
      return { bytes: null, refused: 'away' as const };
    }
  };
  /** An item's bytes refused: gone from the store, a store that doesn't answer now, or a frozen copy that could not be printed. */
  const itemRefused = (c: HonoContext, why: 'gone' | 'away' | 'unprintable') =>
    why === 'gone' ? refuse(c, 410, 'item_gone') : why === 'away' ? refuse(c, 503, 'try_again') : refuse(c, 422, 'item_unprintable');

  // The pack's own file, for its managers or a reader of the sent pack.
  routes.get('/api/closure/:id/file', async (c) => {
    const id = c.req.param('id');
    if (!UUID.test(id)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, closurePaths.file(id), c.req.query(), ['p', 'f', 'l']);
    if (!link) return refuse(c, 403, 'link_expired');
    const { p, f, l } = link.params as { p: string; f: PackFormat; l: PackLanguage };
    if (!UUID.test(p) || !FORMATS.includes(f) || !LANGUAGES.includes(l)) return refuse(c, 404, 'not_found');
    const as = <T>(fn: (tx: Tx) => Promise<T>) => withContext(db, link.grant, fn);
    const sent: Paper = { id, format: f, language: l };
    const { stands, found } = await as(async (tx) => {
      if (env.ALMODEER_TODAY) await tx.execute(sql`select set_config('app.today', ${env.ALMODEER_TODAY}, true)`);
      return { stands: await keptPaper(tx, sent), found: await packOf(tx, id, p) };
    });
    if (!found) return refuse(c, 404, 'not_found');
    if ('error' in found) return refuse(c, 409, found.error ?? 'approval_stale', 'item' in found ? { item: found.item } : {});
    if (!stands) return refuse(c, 409, 'approval_stale');
    if (!languagesFor(found.language).includes(l)) return refuse(c, 404, 'not_found');
    let bytes: Uint8Array;
    try {
      const made = await fileOf(link.grant.orgId, as, sent, stands, found.content, found.answered);
      if (!made.stands) return refuse(c, 409, 'approval_stale');
      bytes = made.bytes;
    } catch (error) {
      log('error', 'closure.export_failed', { format: f, error: error instanceof Error ? error.name : 'unknown' });
      return refuse(c, 500, 'export_failed');
    }
    log('info', 'closure.export', { pack: id, format: f, language: l });
    return send(c, bytes, MEDIA_TYPES[f], `${found.code} ${packFileName(l).replace(/\.pdf$/, '')} ${found.content.number}.${f}`);
  });

  // One item, through the pack, for a reader of it.
  routes.get('/api/closure/:id/items/:item', async (c) => {
    const id = c.req.param('id');
    const item = c.req.param('item');
    if (!UUID.test(id) || !UUID.test(item)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, closurePaths.item(id, item), c.req.query(), ['p']);
    if (!link) return refuse(c, 403, 'link_expired');
    const refusal: { reason: string | null } = { reason: null };
    const found = await withContext(db, link.grant, async (tx) => {
      const rows = await tx.execute<{ item_type: PackItem['type']; item_id: string; title: string; file_key: string | null; file_name: string | null; content_type: string | null; approver: string | null }>(
        sql`select item_type, item_id, title, file_key, file_name, content_type, approver from app.pack_item_access(${id}, ${item})`,
      );
      const kind = (await tx.execute<{ kind: string }>(sql`select kind from app.pack_items(${id}) where id = ${item}`)).rows[0]?.kind ?? '';
      const language = (await tx.execute<{ language: string }>(sql`select language::text as language from app.shared_outgoing(${link.params.p ?? id}) where id = ${id}`)).rows[0]?.language;
      return rows.rows[0] ? { ...rows.rows[0], kind, language } : null;
    }).catch((error: unknown) => {
      refusal.reason = refusalOf(error);
      if (refusal.reason === null) throw error;
      return null;
    });
    const named = refusal.reason ? ITEM_REFUSALS[refusal.reason] : undefined;
    if (named) return refuse(c, named.status, named.error);
    if (!found?.approver) return refuse(c, 404, 'not_found');
    const got = await itemBytes(found, found.kind, found.approver, link.grant.orgId, found.language === 'ar' ? 'ar' : 'en');
    if (got.refused !== null) return itemRefused(c, got.refused);
    log('info', 'closure.item_download', { pack: id, item });
    return send(c, got.bytes, found.item_type === 'plan' || found.item_type === 'outgoing' ? 'application/pdf' : 'application/octet-stream', found.item_type === 'plan' || found.item_type === 'outgoing' ? `${found.title}.pdf` : (found.file_name ?? found.title));
  });

  // The package, for the manager who asked for it, while it is kept.
  routes.get('/api/closure/packages/:id', async (c) => {
    const id = c.req.param('id');
    if (!UUID.test(id)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, closurePaths.package(id), c.req.query(), []);
    if (!link) return refuse(c, 403, 'link_expired');
    const found = await withContext(db, link.grant, async (tx) =>
      (
        await tx.execute<{ file_key: string; code: string; number: number; language: string; problem: string | null }>(
          sql`select x.file_key, p.code, cp.number, x.language::text as language, app.pack_export_problem(x.id) as problem
              from closure_pack_export x join project p on p.id = x.project_id
              join closure_pack cp on cp.outgoing_id = x.pack_id where x.id = ${id} and x.state = 'ready' and x.expires_at > now()`,
        )
      ).rows[0],
    );
    if (!found) return refuse(c, 404, 'not_found');
    // A package serves only the approval it was asked for, while every item holds (E111).
    if (found.problem === 'approvalStale') return refuse(c, 409, 'approval_stale');
    if (found.problem === 'itemChanged') return refuse(c, 409, 'item_changed');
    if (found.problem !== null) return refuse(c, 404, 'not_found');
    return send(c, await files.read(found.file_key), 'application/zip', `${found.code} closure pack ${found.number} (${found.language}).zip`);
  });

  // Through a pack link, with no account: the pack's own PDF.
  routes.get('/api/p/:token/file', async (c) => {
    const token = c.req.param('token');
    if (!TOKEN.test(token)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, closurePaths.linkFile(token), c.req.query(), ['l']);
    if (!link) return refuse(c, 403, 'link_expired');
    const l = link.params.l as PackLanguage;
    if (!LANGUAGES.includes(l)) return refuse(c, 404, 'not_found');
    const sent: Paper = { id: null, token, format: 'pdf', language: l };
    const as = <T>(fn: (tx: Tx) => Promise<T>) => asNoOne(db, fn);
    const { kept, found, answered } = await as(async (tx) => ({
      kept: await keptPaper(tx, sent),
      found: (await tx.execute<{ org_id: string; content: unknown; language: PackLanguage; project_code: string }>(sql`select org_id, content, language::text as language, project_code from app.pack_document_by_link(${token})`)).rows[0],
      answered: await linkAnswer(tx, token),
    }));
    if (!kept || !found || !languagesFor(found.language).includes(l)) return refuse(c, 404, 'not_found');
    const content = ClosurePackContent.parse(found.content);
    // Whoever asked gets what the link gave them, also where it was stopped meanwhile: then it isn't kept.
    const { bytes } = await fileOf(found.org_id, as, sent, kept, content, answered);
    log('info', 'closure.link_file', { language: l });
    return send(c, bytes, 'application/pdf', `${found.project_code} ${packFileName(l).replace(/\.pdf$/, '')} ${content.number}.pdf`);
  });

  // Through a pack link, with no account: one of its items.
  routes.get('/api/p/:token/items/:item', async (c) => {
    const token = c.req.param('token');
    const item = c.req.param('item');
    if (!TOKEN.test(token) || !UUID.test(item)) return refuse(c, 404, 'not_found');
    const link = verifyLink(env.FILE_SIGNING_SECRET, closurePaths.linkItem(token, item), c.req.query(), ['k', 'l']);
    if (!link) return refuse(c, 403, 'link_expired');
    const found = await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', '', true), set_config('app.org_id', '', true)`);
      return (
        await tx.execute<{ org_id: string; pack_id: string; item_type: PackItem['type']; item_id: string; title: string; file_key: string | null; file_name: string | null; approver: string | null }>(
          sql`select org_id, pack_id, item_type, item_id, title, file_key, file_name, approver from app.pack_item_by_link(${token}, ${item})`,
        )
      ).rows[0];
    });
    if (!found?.approver) return refuse(c, 404, 'not_found');
    const got = await itemBytes(found, link.params.k ?? '', found.approver, found.org_id, link.params.l === 'ar' ? 'ar' : 'en');
    if (got.refused !== null) return itemRefused(c, got.refused);
    log('info', 'closure.link_item', { item });
    return send(c, got.bytes, found.item_type === 'plan' || found.item_type === 'outgoing' ? 'application/pdf' : 'application/octet-stream', found.item_type === 'plan' || found.item_type === 'outgoing' ? `${found.title}.pdf` : (found.file_name ?? found.title));
  });

  return routes;
}
