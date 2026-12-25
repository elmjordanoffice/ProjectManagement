/** Taking files out of storage once the rows that held them are gone (docs/architecture.md section 3.15). */
import { sql, type Db } from '@almodeer/db';
import type { FileStore } from './files';
import { log } from './logger';

/**
 * Removes the files, each only if it was not stored again since `since`. One that stays, because it was stored again or because
 * storage doesn't answer now, is written down as let go: the worker's sweep asks later whether a row holds it, and removes it if
 * none does (conversation/sweep.ts). Returns how many went.
 */
export async function takeOut(db: Db, files: FileStore, keys: string[], since: Date): Promise<number> {
  let taken = 0;
  let answers = true;
  const left: string[] = [];
  for (const key of keys) {
    try {
      if (answers && (await files.remove(key, since))) taken += 1;
      else if (!answers || (await files.has(key))) left.push(key);
    } catch (error) {
      answers = false;
      left.push(key);
      log('warn', 'files.removal_waits', { error: error instanceof Error ? error.name : 'unknown' });
    }
  }
  for (const key of left) await db.execute(sql`select app.let_file_go(${key})`);
  return taken;
}
