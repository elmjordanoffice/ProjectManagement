/**
 * The deletion sweep (docs/knowledge-and-archive.md section 10.6): a project listed as due, then restored or
 * its deletion cancelled before the sweep reached it, is refused by app.delete_project as not due, and the
 * sweep goes on to the next one instead of stopping.
 */
import { describe, expect, it } from 'vitest';
import type { Db } from '@almodeer/db';
import type { FileStore } from '../files';
import { deleteDueProjects } from './retention';

describe('the deletion sweep', () => {
  it('skips a project no longer due when it reaches it, and deletes the next', async () => {
    const removed: string[] = [];
    let calls = 0;
    const db = {
      execute: async () => ({ rows: [{ project_id: 'restored' }, { project_id: 'due' }] }),
      transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
        calls += 1;
        // As the driver reports it: the database's refusal is the cause of a failed query.
        if (calls === 1) throw Object.assign(new Error('Failed query: select file_key from app.delete_project($1, $2)'), { cause: Object.assign(new Error('notDue'), { code: '22023' }) });
        return fn({ execute: async () => ({ rows: [{ file_key: 'org/abc' }] }) });
      },
    } as unknown as Db;
    const files = { remove: async (key: string) => (removed.push(key), true) } as unknown as FileStore;
    expect(await deleteDueProjects(db, files, '2034-04-10')).toBe(1);
    expect(removed).toEqual(['org/abc']);
  });
});
