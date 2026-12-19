/**
 * Deleting archived projects (docs/knowledge-and-archive.md section 10.6). Only an owner asks for a
 * deletion, which waits 30 days; then the worker's own connection, which acts for no one, finds each
 * deletion due (`app.projects_to_delete`), deletes the project with everything in it (`app.delete_project`,
 * which leaves a tombstone), and removes from storage every file no remaining row uses.
 */
import { sql, type Db } from '@almodeer/db';
import type { FileStore } from '../files';
import { log } from '../logger';

export async function deleteDueProjects(db: Db, files: FileStore, today: string | undefined): Promise<number> {
  const due = (await db.execute<{ project_id: string }>(sql`select project_id from app.projects_to_delete(${today ?? null}::date)`)).rows;
  let deleted = 0;
  for (const d of due) {
    const keys = await db.transaction(async (tx) => (await tx.execute<{ file_key: string }>(sql`select file_key from app.delete_project(${d.project_id}, ${today ?? null}::date)`)).rows);
    // The database has let go of them; removing them from storage after the commit leaves nothing it still uses.
    for (const k of keys) await files.remove(k.file_key);
    log('info', 'archive.project_deleted', { project: d.project_id, files: keys.length });
    deleted += 1;
  }
  return deleted;
}
