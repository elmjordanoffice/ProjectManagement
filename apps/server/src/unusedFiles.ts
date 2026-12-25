/**
 * Stored files that nothing in this database names, for an operator who asks with the command `unused-files` (start.ts;
 * docs/architecture.md section 3.15). The worker never takes such a file out by itself: that this database doesn't know a file
 * doesn't make it nobody's. It may be another copy's, such as the real one of a copy that was started from a backup.
 */
import { sql, type Db } from '@almodeer/db';
import type { ServerFileStore } from './files';

/** How many files the database is asked about at once. */
const PART = 5000;

/** How many it is asked about again just before they go. */
const AGAIN = 100;

/** A file stored this short a time ago is left out: it may be waiting for the row that will name it. */
export const UNUSED_AFTER_MS = 24 * 60 * 60 * 1000;

export interface Unused {
  /** How many files are stored in all. */
  stored: number;
  /** Those that nothing names, stored before `before`, with their size there. */
  unused: { key: string; bytes: number }[];
  /** Stored files of organisations that this database doesn't hold: another copy's. */
  strangers: number;
}

const unheld = async (db: Db, keys: string[]) => (await db.execute<{ file_key: string; ours: boolean }>(sql`select file_key, ours from app.unheld_file_keys(${sql.param(keys)}::text[])`)).rows;

export async function findUnused(db: Db, files: ServerFileStore, before: Date): Promise<Unused> {
  const found: Unused = { stored: 0, unused: [], strangers: 0 };
  const ask = async (keys: string[]) => {
    found.stored += keys.length;
    for (const { file_key: key, ours } of await unheld(db, keys)) {
      if (!ours) found.strangers += 1;
      else {
        const file = await files.about(key);
        if (file && file.stored < before) found.unused.push({ key, bytes: file.bytes });
      }
    }
  };
  let part: string[] = [];
  for await (const key of files.keys()) {
    if (part.push(key) < PART) continue;
    await ask(part);
    part = [];
  }
  if (part.length > 0) await ask(part);
  return found;
}

/** Removes what `findUnused` found, asking about them again a few at a time as it goes. Returns how many went, and their size. */
export async function removeUnused(db: Db, files: ServerFileStore, unused: Unused['unused'], before: Date): Promise<{ files: number; bytes: number }> {
  const gone = { files: 0, bytes: 0 };
  for (let at = 0; at < unused.length; at += AGAIN) {
    const part = unused.slice(at, at + AGAIN);
    const still = new Set((await unheld(db, part.map(({ key }) => key))).map((row) => row.file_key));
    for (const { key, bytes } of part) {
      // One stored again since stays, as every removal leaves it.
      if (!still.has(key) || !(await files.remove(key, before))) continue;
      gone.files += 1;
      gone.bytes += bytes;
    }
  }
  return gone;
}

const number = (n: number) => n.toLocaleString('en');
const many = (n: number) => `${number(n)} ${n === 1 ? 'file' : 'files'}`;
const size = (bytes: number) => (bytes < 1_000_000 ? `${Math.ceil(bytes / 1000)} KB` : bytes < 1_000_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${(bytes / 1_000_000_000).toFixed(1)} GB`);

/** What the command says. `remove` is whether it was told to remove them, and it is refused where another copy keeps its files too. */
export async function unusedFiles(db: Db, files: ServerFileStore, remove: boolean, now = Date.now()): Promise<{ words: string; refused: boolean }> {
  const before = new Date(now - UNUSED_AFTER_MS);
  const { stored, unused, strangers } = await findUnused(db, files, before);
  if (strangers > 0) {
    return {
      words: `Another copy of Almodeer keeps its files here too. Files of organisations that this database doesn't hold: ${number(strangers)} of ${number(stored)}. None was removed, and none can be while that is so. Give each copy a place of its own, as docs/deploy.md says.`,
      refused: remove,
    };
  }
  if (unused.length === 0) return { words: `${many(stored)} stored, and each is in use, or was stored within the last day.`, refused: false };
  if (remove) {
    const gone = await removeUnused(db, files, unused, before);
    return { words: `${many(gone.files)}, ${size(gone.bytes)}, removed.`, refused: false };
  }
  return {
    words: `Stored more than a day ago and named by nothing in this database: ${number(unused.length)} of ${many(stored)}, ${size(unused.reduce((sum, { bytes }) => sum + bytes, 0))}. None was removed.\nIf this copy was started from a backup, or shares this place with another copy, they may be that copy's, and what is removed can't be brought back. If it is the only one, remove them with: unused-files remove`,
    refused: false,
  };
}
