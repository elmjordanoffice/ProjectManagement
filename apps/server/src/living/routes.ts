/**
 * Downloading a payment request, a change request or a request for word as Word or PDF. The link was signed for one person after a
 * permission check; the row is read again here as that person, under row-level security, and the
 * file is given only while the latest approval matches the document exactly: the first one made of that
 * approval, kept from then on, so a paper downloaded again is the very paper that was sent (../keptFile).
 */
import { Hono } from 'hono';
import { withContext, type Db, type Tx } from '@almodeer/db';
import type { Locale } from '@almodeer/i18n';
import type { Env } from '../env';
import { MEDIA_TYPES, verifyLink } from '../exports/links';
import { renderDocx, renderHtml, type PdfRenderer } from '../exports/render';
import type { FileStore } from '../files';
import { keptPaper, paperFile, type Paper } from '../keptFile';
import { log } from '../logger';
import { layoutOutgoing } from './export';
import { todayOf } from './load';
import { approvalMatches, readOutgoing, sourceFor } from './outgoing';
import { changeApprovalMatches, changeDocSource, layoutChangeRequest, readChangeDocs } from '../decisions/changes';
import { layoutWordRequest, readWordRequest } from '../foresight/wordRequestExport';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The document as the caller may read it, laid out in a language; stale where its latest approval is not of exactly this. */
async function paperOf(tx: Tx, id: string, language: Locale, today: string | undefined) {
  const row = await readOutgoing(tx, id);
  if (row) {
    if (!approvalMatches(row)) return { stale: true as const };
    const source = await sourceFor(tx, row, await todayOf(tx, row.project_id, today));
    return { stale: false as const, code: source.project.code, file: `payment-request-${row.sequence}`, doc: layoutOutgoing(source, language) };
  }
  // A change request, approved and exported as payment requests are (docs/living-plans.md section 8.3).
  const change = (await readChangeDocs(tx, { id }))[0];
  if (change) {
    if (!changeApprovalMatches(change)) return { stale: true as const };
    const source = await changeDocSource(tx, change, await todayOf(tx, change.project_id, today));
    return { stale: false as const, code: source.project.code, file: `change-request-${change.content.request.number}`, doc: layoutChangeRequest(source, language) };
  }
  // A request for word to another party (docs/foresight.md section 8), so a closure pack can hand it over.
  const word = await readWordRequest(tx, id, today);
  if (!word) return null;
  if (!word.matches || (word.status !== 'approved' && word.status !== 'sent')) return { stale: true as const };
  return { stale: false as const, code: word.code, file: 'request-for-word', doc: layoutWordRequest(word, language) };
}

export function outgoingRoutes({ env, db, files, pdf }: { env: Env; db: Db; files: FileStore; pdf: PdfRenderer }) {
  const routes = new Hono();

  routes.get('/api/outgoing/:id/export', async (c) => {
    const id = c.req.param('id');
    if (!UUID.test(id)) return c.json({ error: 'not_found' }, 404);
    const grant = verifyLink(env.FILE_SIGNING_SECRET, 'outgoing', id, c.req.query());
    if (!grant) return c.json({ error: 'link_expired' }, 403);
    const as = <T>(fn: (tx: Tx) => Promise<T>) => withContext(db, { userId: grant.userId, orgId: grant.orgId }, fn);
    const paper: Paper = { id, format: grant.format, language: grant.language };
    const { kept, found } = await as(async (tx) => ({ kept: await keptPaper(tx, paper), found: await paperOf(tx, id, grant.language, env.ALMODEER_TODAY) }));
    if (!found) return c.json({ error: 'not_found' }, 404);
    if (found.stale || !kept) return c.json({ error: 'approval_stale' }, 409);
    const doc = found.doc;
    let bytes: Uint8Array;
    try {
      const made = await paperFile(db, files, grant.orgId, as, paper, kept, async () => new Uint8Array(grant.format === 'docx' ? await renderDocx(doc) : await pdf.render(renderHtml(doc))));
      // Opened again while its file was being made: what was made is not what stands.
      if (!made.stands) return c.json({ error: 'approval_stale' }, 409);
      bytes = made.bytes;
    } catch (error) {
      log('error', 'outgoing.export_failed', { format: grant.format, error: error instanceof Error ? error.name : 'unknown' });
      return c.json({ error: 'export_failed' }, 500);
    }
    log('info', 'outgoing.export', { outgoing: id, format: grant.format, language: grant.language });
    const name = `${found.code} ${doc.title}.${grant.format}`;
    return c.body(new Uint8Array(bytes), 200, {
      'content-type': MEDIA_TYPES[grant.format],
      'content-disposition': `attachment; filename="${found.code}-${found.file}.${grant.format}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      'cache-control': 'private, no-store',
    });
  });

  return routes;
}

