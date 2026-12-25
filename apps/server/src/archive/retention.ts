/**
 * Deleting archived projects (docs/knowledge-and-archive.md section 10.6) and expired exports (section 12).
 * Only an owner asks for a deletion, which waits 30 days; then the worker's own connection, which acts for
 * no one, finds each deletion due (`app.projects_to_delete`), deletes the project with everything in it
 * (`app.delete_project`, which locks the project and checks again that it is due, and leaves a tombstone),
 * and removes from storage every file no remaining row uses. An export's ZIP goes after its seven days.
 *
 * A file is removed after the commit only if it was not stored again since shortly before the deletion
 * began (REMOVAL_GRACE_MS): identical bytes share one stored file, so the same bytes uploaded again while
 * the deletion ran, for a row about to use them, stay.
 */
import { sql, type Db } from '@almodeer/db';
import { REMOVAL_GRACE_MS, type FileStore } from '../files';
import { log } from '../logger';
import { takeOut } from '../takeOut';

/** The database's refusal of a deletion no longer due, as the driver reports it: itself or the cause of a failed query. */
const notDue = (error: unknown) => {
  const e = error as { message?: string; cause?: { message?: string } } | undefined;
  return /\bnotDue\b/.test(e?.message ?? '') || /\bnotDue\b/.test(e?.cause?.message ?? '');
};

export async function deleteDueProjects(db: Db, files: FileStore, today: string | undefined): Promise<number> {
  const due = (await db.execute<{ project_id: string }>(sql`select project_id from app.projects_to_delete(${today ?? null}::date)`)).rows;
  let deleted = 0;
  for (const d of due) {
    const since = new Date(Date.now() - REMOVAL_GRACE_MS);
    let keys: { file_key: string }[];
    try {
      keys = await db.transaction(async (tx) => (await tx.execute<{ file_key: string }>(sql`select file_key from app.delete_project(${d.project_id}, ${today ?? null}::date)`)).rows);
    } catch (error) {
      // Restored, or its deletion cancelled, since the list was read.
      if (!notDue(error)) throw error;
      log('info', 'archive.deletion_not_due', { project: d.project_id });
      continue;
    }
    const removed = await takeOut(db, files, keys.map((k) => k.file_key), since);
    log('info', 'archive.project_deleted', { project: d.project_id, files: removed });
    deleted += 1;
  }
  return deleted;
}

/** Export ZIPs past their seven days: marked expired, and their files removed. Returns how many expired. */
export async function expireExports(db: Db, files: FileStore): Promise<number> {
  const since = new Date(Date.now() - REMOVAL_GRACE_MS);
  const gone = await db.transaction(async (tx) => (await tx.execute<{ export_id: string; file_key: string | null }>(sql`select export_id, file_key from app.expire_archive_exports(now())`)).rows);
  await takeOut(db, files, gone.flatMap((g) => g.file_key ?? []), since);
  if (gone.length) log('info', 'archive.exports_expired', { exports: gone.length });
  return gone.length;
}
