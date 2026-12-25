/**
 * The worker's part of the conversation (docs/conversation.md sections 8.1 and 13.5): a photo's thumbnail,
 * and the sweep that takes the files of removed messages out of storage.
 */
import { sql, withContext, type Db } from '@almodeer/db';
import { PreviewError, type PreviewDrawer } from '../archive/preview';
import { REMOVAL_GRACE_MS, type FileStore } from '../files';
import { log } from '../logger';
import type { ClaimedJob, JobOutcome } from '../pipeline';

const DONE: JobOutcome = { outcome: 'done' };

/** Draws a photo's thumbnail once, as the person who sent it. A photo taken back or removed meanwhile has none to draw. */
export async function runMessageThumbnail(db: Db, files: FileStore, preview: PreviewDrawer, job: ClaimedJob): Promise<JobOutcome> {
  const as = { userId: job.requested_by, orgId: job.org_id };
  const photo = await withContext(db, as, async (tx) =>
    (await tx.execute<{ file_key: string; content_type: 'image/png' | 'image/jpeg' }>(sql`select file_key, content_type from message_file where id = ${job.subject_id} and kind = 'photo'`)).rows[0],
  );
  if (!photo) return DONE;
  // Outside the try: a store of files that doesn't answer now is asked again later, as any job that fails is.
  const bytes = await files.get(photo.file_key);
  let drawn: Buffer;
  try {
    drawn = await preview.picture(bytes, photo.content_type, 320, 240);
  } catch (error) {
    // A picture it cannot draw is shown by its name; trying again would only take as long.
    log('warn', 'conversation.thumbnail_failed', { job: job.id, error: error instanceof PreviewError ? error.code : error instanceof Error ? error.name : 'unknown' });
    return { outcome: 'failed', error: 'preview.failed' };
  }
  const { key } = await files.put(job.org_id, drawn);
  await withContext(db, as, (tx) => tx.execute(sql`select app.set_message_thumbnail(${job.subject_id}, ${key})`));
  return DONE;
}

/**
 * Takes out of storage the files that were let go: of messages, comments and tasks that were removed, and of what was uploaded and
 * never used. It also drops the "Got it" of announcements past their last day (`app.sweep_conversation`, on the worker's own connection). Files
 * removed or stored again within the grace are left for the next sweep, as every removal from storage leaves
 * them (docs/architecture.md section 8): one stored again since it was let go, by an upload that no row then
 * took, is let go anew (`app.let_file_go`). All of it is one transaction, so a file that cannot be removed now
 * is handed over again. Returns how many files went.
 */
export async function sweepConversation(db: Db, files: FileStore, today: string | undefined): Promise<number> {
  const before = new Date(Date.now() - REMOVAL_GRACE_MS);
  const removed = await db.transaction(async (tx) => {
    if (today) await tx.execute(sql`select set_config('app.today', ${today}, true)`);
    const keys = (await tx.execute<{ file_key: string }>(sql`select file_key from app.sweep_conversation(${before.toISOString()}::timestamptz)`)).rows;
    let gone = 0;
    for (const { file_key } of keys) {
      if (await files.remove(file_key, before)) gone += 1;
      else if (await files.has(file_key)) await tx.execute(sql`select app.let_file_go(${file_key})`);
    }
    return gone;
  });
  if (removed > 0) log('info', 'files.removed', { files: removed });
  return removed;
}
