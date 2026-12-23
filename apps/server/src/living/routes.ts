/**
 * Downloading a payment request, a change request or a request for word as Word or PDF. The link was signed for one person after a
 * permission check; the row is read again here as that person, under row-level security, and the
 * file is made only while the latest approval matches the document exactly. Nothing is cached.
 */
import { Hono } from 'hono';
import { withContext, type Db } from '@almodeer/db';
import type { Env } from '../env';
import { MEDIA_TYPES, verifyLink } from '../exports/links';
import { renderDocx, renderHtml, type PdfRenderer } from '../exports/render';
import { log } from '../logger';
import { layoutOutgoing } from './export';
import { todayOf } from './load';
import { approvalMatches, readOutgoing, sourceFor } from './outgoing';
import { changeApprovalMatches, changeDocSource, layoutChangeRequest, readChangeDocs } from '../decisions/changes';
import { layoutWordRequest, readWordRequest } from '../foresight/wordRequestExport';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function outgoingRoutes({ env, db, pdf }: { env: Env; db: Db; pdf: PdfRenderer }) {
  const routes = new Hono();

  routes.get('/api/outgoing/:id/export', async (c) => {
    const id = c.req.param('id');
    if (!UUID.test(id)) return c.json({ error: 'not_found' }, 404);
    const grant = verifyLink(env.FILE_SIGNING_SECRET, 'outgoing', id, c.req.query());
    if (!grant) return c.json({ error: 'link_expired' }, 403);
    const found = await withContext(db, { userId: grant.userId, orgId: grant.orgId }, async (tx) => {
      const row = await readOutgoing(tx, id);
      if (row) {
        if (!approvalMatches(row)) return { stale: true as const };
        const source = await sourceFor(tx, row, await todayOf(tx, row.project_id, env.ALMODEER_TODAY));
        return { stale: false as const, code: source.project.code, file: `payment-request-${row.sequence}`, doc: layoutOutgoing(source, grant.language) };
      }
      // A change request, approved and exported as payment requests are (docs/living-plans.md section 8.3).
      const change = (await readChangeDocs(tx, { id }))[0];
      if (!change) {
        // A request for word to another party (docs/foresight.md section 8), so a closure pack can hand it over.
        const word = await readWordRequest(tx, id, env.ALMODEER_TODAY);
        if (!word) return null;
        if (!word.matches || (word.status !== 'approved' && word.status !== 'sent')) return { stale: true as const };
        return { stale: false as const, code: word.code, file: 'request-for-word', doc: layoutWordRequest(word, grant.language) };
      }
      if (!changeApprovalMatches(change)) return { stale: true as const };
      const source = await changeDocSource(tx, change, await todayOf(tx, change.project_id, env.ALMODEER_TODAY));
      return { stale: false as const, code: source.project.code, file: `change-request-${change.content.request.number}`, doc: layoutChangeRequest(source, grant.language) };
    });
    if (!found) return c.json({ error: 'not_found' }, 404);
    if (found.stale) return c.json({ error: 'approval_stale' }, 409);
    const doc = found.doc;
    let bytes: Buffer;
    try {
      bytes = grant.format === 'docx' ? await renderDocx(doc) : await pdf.render(renderHtml(doc));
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

