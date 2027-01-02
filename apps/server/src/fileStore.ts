/** Where this copy keeps its uploaded files, as FILE_STORAGE says: on disk, or in S3-compatible object storage. */
import type { Env } from './env';
import { FileGone, LocalEncryptedStore, NotWhole, sha256, type ServerFileStore } from './files';
import { ObjectStore } from './objectStore';
import { credentialsFrom, S3 } from './s3';

type StorageSettings = Pick<Env, 'FILE_STORAGE' | 'FILE_STORAGE_DIR' | 'FILE_ENCRYPTION_KEY' | 'FILE_ENCRYPTION_OTHER_KEY' | 'S3_BUCKET' | 'S3_REGION' | 'S3_ENDPOINT' | 'S3_PATH_STYLE' | 'S3_PREFIX'>;

/** The disk store, whatever FILE_STORAGE says: the one files are moved from. */
export const diskStore = (env: StorageSettings) => new LocalEncryptedStore(env.FILE_STORAGE_DIR, env.FILE_ENCRYPTION_KEY, env.FILE_ENCRYPTION_OTHER_KEY);

/** The object store. The key, or the role that stands in for one, is read from the process's own environment, as AWS's own tools do. */
export function objectStore(env: StorageSettings, source: Record<string, string | undefined> = process.env): ObjectStore {
  const bucket = env.S3_BUCKET ?? '';
  const region = env.S3_REGION ?? source.AWS_REGION ?? '';
  // AWS wants the bucket in the host, except where a dot in its name would break the certificate's match.
  const pathStyle = env.S3_PATH_STYLE ? env.S3_PATH_STYLE === '1' : Boolean(env.S3_ENDPOINT) || bucket.includes('.');
  return new ObjectStore(new S3({ bucket, region, endpoint: env.S3_ENDPOINT, pathStyle }, credentialsFrom(source)), env.FILE_ENCRYPTION_KEY, env.S3_PREFIX, env.FILE_ENCRYPTION_OTHER_KEY);
}

export const fileStoreFrom = (env: StorageSettings, source?: Record<string, string | undefined>): ServerFileStore =>
  env.FILE_STORAGE === 's3' ? objectStore(env, source) : diskStore(env);

export interface Copied {
  copied: number;
  already: number;
  /** Files that could not be read whole from the first store: damaged, or encrypted with another key. */
  unreadable: string[];
}

/**
 * Copies every file of one store into another, and deletes none. It can be stopped and run again, also
 * while the server is in use: a file already there is left as it is. Each file is opened and its hash
 * compared with its name first, so a damaged one is named, not copied.
 */
export async function copyFiles(from: ServerFileStore, to: ServerFileStore, told: (done: Copied) => void = () => undefined): Promise<Copied> {
  const done: Copied = { copied: 0, already: 0, unreadable: [] };
  for await (const key of from.keys()) {
    if (await to.has(key)) done.already += 1;
    else {
      const [orgId, hash] = key.split('/') as [string, string];
      const bytes = await from.get(key).catch(() => null);
      if (!bytes || sha256(bytes) !== hash) {
        // Gone since it was listed, as a file no row uses any more goes, is no damage.
        if (await from.has(key)) done.unreadable.push(key);
        continue;
      }
      await to.put(orgId, bytes);
      done.copied += 1;
    }
    told(done);
  }
  return done;
}

export interface SealedAgain {
  sealed: number;
  already: number;
  /** Files that neither key opens, or that are not what their name says. */
  unreadable: string[];
}

/**
 * Seals every stored file that the other key sealed with the one in use. It can be stopped and run again, also while the
 * server is in use: the file it was at is whole before and after, and the next run passes over those that are done.
 */
export async function sealFilesAgain(files: ServerFileStore, told: (done: SealedAgain) => void = () => undefined): Promise<SealedAgain> {
  const done: SealedAgain = { sealed: 0, already: 0, unreadable: [] };
  for await (const key of files.keys()) {
    try {
      if (await files.sealAgain(key)) done.sealed += 1;
      else done.already += 1;
    } catch (error) {
      if (error instanceof NotWhole) done.unreadable.push(key);
      // Gone since it was listed, as a file no row uses any more goes. Anything else is the store's, which ends the run.
      else if (!(error instanceof FileGone)) throw error;
    }
    told(done);
  }
  return done;
}
