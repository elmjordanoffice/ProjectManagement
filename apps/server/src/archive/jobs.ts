/**
 * The archive's jobs (docs/knowledge-and-archive.md sections 5.2, 7 and 12), each run by the worker as
 * the person who asked, so adding a file never waits on them:
 * - `read_archive_text`: a digital PDF or Word file's text and passages, kept for search and for Ask to
 *   cite. It stops there: no reading runs on a file of purpose `archive`, so no fact is ever read from it.
 * - `make_thumbnail`: a PDF's pages drawn once as pictures, its first page the thumbnail; a picture reduced.
 * - `export_archive`: the archive as one ZIP in the standard folders, with an index in Excel and PDF.
 */
import { sql, withContext, type Db } from '@almodeer/db';
import { parseDocument } from '@almodeer/documents';
import type { FileStore } from '../files';
import type { PdfRenderer } from '../exports/render';
import type { ClaimedJob, JobOutcome } from '../pipeline';
import { log } from '../logger';
import { buildArchiveExport, type ExportFetch } from './export';

const DONE: JobOutcome = { outcome: 'done' };
const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });

/** The most pages drawn for a preview; a longer file shows these and is downloaded for the rest. */
export const MAX_PREVIEW_PAGES = 60;

export async function runArchiveText(db: Db, files: FileStore, job: ClaimedJob): Promise<JobOutcome> {
  const doc = await withContext(db, asJob(job), async (tx) => {
    const rows = await tx.execute<{ file_key: string | null; status: string; purpose: string }>(sql`select file_key, status, purpose from source_document where id = ${job.subject_id}`);
    return rows.rows[0];
  });
  if (!doc) return { outcome: 'failed', error: 'document.not_found' };
  if (doc.purpose !== 'archive' || doc.status !== 'uploaded' || !doc.file_key) return DONE;
  const result = await parseDocument(await files.get(doc.file_key));
  await withContext(db, asJob(job), async (tx) => {
    if (!result.ok) {
      // Words it cannot read leave it stored and shown, found by its title, description and tags.
      await tx.execute(sql`update source_document set status = 'stored', parsed_at = now(), updated_at = now(), version = version + 1 where id = ${job.subject_id}`);
      return;
    }
    await tx.execute(sql`insert into document_text (document_id, org_id, text, page_starts) values (${job.subject_id}, ${job.org_id}, ${result.text}, ${sql.param(result.pageStarts)}::int[])`);
    const p = result.passages;
    for (let i = 0; i < p.length; i += 500) {
      const batch = p.slice(i, i + 500);
      await tx.execute(sql`insert into passage (id, org_id, document_id, ordinal, page_start, page_end, clause_ref, heading, text, start_offset, end_offset)
        select app.uuidv7(), ${job.org_id}, ${job.subject_id}, x.* from unnest(
          ${sql.param(batch.map((x) => x.ordinal))}::int[], ${sql.param(batch.map((x) => x.pageStart))}::int[], ${sql.param(batch.map((x) => x.pageEnd))}::int[],
          ${sql.param(batch.map((x) => x.clauseRef))}::text[], ${sql.param(batch.map((x) => x.heading))}::text[], ${sql.param(batch.map((x) => x.text))}::text[],
          ${sql.param(batch.map((x) => x.start))}::int[], ${sql.param(batch.map((x) => x.end))}::int[]) as x`);
    }
    await tx.execute(sql`update source_document set status = 'parsed', page_count = ${result.pageCount}, language = ${result.language},
                           parsed_at = now(), updated_at = now(), version = version + 1
                         where id = ${job.subject_id}`);
  });
  return DONE;
}

export async function runThumbnail(db: Db, files: FileStore, pdf: PdfRenderer, job: ClaimedJob): Promise<JobOutcome> {
  const doc = await withContext(db, asJob(job), async (tx) => {
    const rows = await tx.execute<{ org_id: string; file_key: string | null; content_type: string | null }>(sql`select org_id, file_key, content_type from source_document where id = ${job.subject_id}`);
    return rows.rows[0];
  });
  if (!doc?.file_key) return { outcome: 'failed', error: 'document.not_found' };
  const bytes = await files.get(doc.file_key);
  let thumbnail: Buffer;
  const pages: string[] = [];
  if (doc.content_type === 'application/pdf') {
    const drawn = await pdf.pdfPages(bytes, MAX_PREVIEW_PAGES, 1.6);
    for (const page of drawn.pages) pages.push((await files.put(doc.org_id, page)).key);
    const first = (await pdf.pdfPages(bytes, 1, 0.8)).pages[0];
    if (!first) return { outcome: 'failed', error: 'document.no_pages' };
    // The top of the first page, where a document's title is.
    thumbnail = await pdf.thumbnail(first, 'image/png', 320, 240, 'top');
  } else if (doc.content_type === 'image/png' || doc.content_type === 'image/jpeg') {
    thumbnail = await pdf.thumbnail(bytes, doc.content_type, 320, 240);
  } else {
    return DONE;
  }
  const key = (await files.put(doc.org_id, thumbnail)).key;
  await withContext(db, asJob(job), (tx) => tx.execute(sql`select app.set_file_thumbnail(${job.subject_id}, ${key}, ${sql.param(pages)}::text[])`));
  return DONE;
}

export async function runArchiveExport(
  db: Db,
  files: FileStore,
  pdf: PdfRenderer,
  fetchExport: ExportFetch,
  signingSecret: string,
  job: ClaimedJob,
  pinned: string | undefined,
): Promise<JobOutcome> {
  try {
    const built = await buildArchiveExport(db, files, pdf, fetchExport, signingSecret, job, pinned);
    if (!built) return DONE;
    const stored = await files.put(job.org_id, built.zip);
    await withContext(db, asJob(job), (tx) =>
      tx.execute(sql`select app.finish_archive_export(${job.subject_id}, ${stored.key}, ${stored.sha256}, ${built.zip.byteLength}, ${built.items}, null)`),
    );
    return DONE;
  } catch (error) {
    log('warn', 'archive.export_failed', { job: job.id, attempts: job.attempts, error: error instanceof Error ? error.name : 'unknown' });
    if (job.attempts < 3) return { outcome: 'retry', error: 'export.failed', delaySeconds: 30 };
    await withContext(db, asJob(job), (tx) => tx.execute(sql`select app.finish_archive_export(${job.subject_id}, null, null, null, null, ${error instanceof Error ? error.name.slice(0, 120) : 'internal'})`));
    return { outcome: 'failed', error: 'export.failed' };
  }
}
