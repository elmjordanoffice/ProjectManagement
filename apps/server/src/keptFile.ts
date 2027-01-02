/**
 * The files that are kept of what was approved (docs/architecture.md section 3.15, decision E184): the first one made of an approval,
 * in one format and language, is given again from then on, whatever the organisation, the project or whoever approved it is called by
 * then. And what becomes of a file that was made and that nothing keeps: it leaves storage.
 */
import { createHash } from 'node:crypto';
import { sql, type Db, type Tx } from '@almodeer/db';
import { FileGone, type FileStore } from './files';
import { log } from './logger';

export interface StoredFile {
  key: string;
  sha256: string;
}

/** In a transaction acting for no one: what a live link's token opens is the only key. */
export const asNoOne = <T>(db: Db, fn: (tx: Tx) => Promise<T>): Promise<T> =>
  db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.user_id', '', true), set_config('app.org_id', '', true)`);
    return fn(tx);
  });

/**
 * Stores a file that was just made and has its row take it. `take` says which file the row holds then: none where the row was overtaken
 * while the file was made. A file that no row took leaves storage again, by the worker's sweep, which first asks whether another row
 * holds the same bytes.
 */
export async function storeTaken(db: Db, files: FileStore, orgId: string, bytes: Uint8Array, take: (made: StoredFile) => Promise<string | null>): Promise<{ made: StoredFile; taken: string | null }> {
  const made = await files.put(orgId, bytes);
  let taken: string | null = null;
  try {
    taken = await take(made);
  } finally {
    if (taken !== made.key) await asNoOne(db, (tx) => tx.execute(sql`select app.let_file_go(${made.key})`));
  }
  return { made, taken };
}

/**
 * The file that is kept of an approval. `keep` writes down the one just made and says which is kept: another, where two were asked for
 * at once, and none where the approval stands no more. A kept file that storage has lost is made again, and that is an error of ours.
 */
export async function keptFile(
  db: Db,
  files: FileStore,
  orgId: string,
  kept: string | null,
  make: () => Promise<Uint8Array>,
  keep: (made: StoredFile) => Promise<string | null>,
): Promise<{ bytes: Uint8Array; stands: boolean }> {
  if (kept) {
    try {
      return { bytes: await files.get(kept), stands: true };
    } catch (error) {
      if (!(error instanceof FileGone)) throw error;
      log('error', 'files.kept_file_gone', { org: orgId });
      return { bytes: await make(), stands: true };
    }
  }
  const bytes = await make();
  const { made, taken } = await storeTaken(db, files, orgId, bytes, keep);
  return { bytes: taken && taken !== made.key ? await files.get(taken) : bytes, stands: taken !== null };
}

/** A file of a payment request, a change request, a request for word or a closure pack: whose it is, by its id or a live link's token, and which. */
export interface Paper {
  id: string | null;
  token?: string;
  format: 'pdf' | 'docx';
  language: 'en' | 'ar' | 'both';
  /** What the file says of the answer, where a closure pack was answered: then it is another paper than the one that was sent. */
  answer?: object | null;
}

const answerOf = ({ answer }: Paper) => (answer ? createHash('sha256').update(JSON.stringify(answer)).digest('hex') : null);

/**
 * The approval of a paper that stands and the file kept of it, as whoever `tx` acts for may take it along. Asked before the paper itself
 * is read: what is read after it can only be newer, and a file made of a newer approval is then not kept under this one.
 */
export async function keptPaper(tx: Tx, paper: Paper): Promise<{ approval: string; key: string | null } | null> {
  const row = (
    await tx.execute<{ approval_id: string; file_key: string | null }>(
      sql`select approval_id, file_key from app.kept_paper(${paper.id}::uuid, ${paper.token ?? null}, ${paper.format}, ${paper.language}::document_language, ${answerOf(paper)})`,
    )
  ).rows[0];
  return row ? { approval: row.approval_id, key: row.file_key } : null;
}

/** That paper's file: the one kept, or the one `make` makes, kept from here on. `stands` is false where its approval ended while it was made. */
export const paperFile = (
  db: Db,
  files: FileStore,
  orgId: string,
  as: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>,
  paper: Paper,
  kept: { approval: string; key: string | null },
  make: () => Promise<Uint8Array>,
): Promise<{ bytes: Uint8Array; stands: boolean }> =>
  keptFile(db, files, orgId, kept.key, make, ({ key, sha256 }) =>
    as(
      async (tx) =>
        (
          await tx.execute<{ kept: string | null }>(
            sql`select app.keep_paper(${paper.id}::uuid, ${paper.token ?? null}, ${kept.approval}::uuid, ${paper.format}, ${paper.language}::document_language, ${answerOf(paper)}, ${key}, ${sha256}) as kept`,
          )
        ).rows[0]!.kept,
    ),
  );
