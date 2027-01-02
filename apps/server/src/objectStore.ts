/**
 * Uploaded files in object storage (s3.ts), for a host without a disk that lasts, or with more than one
 * server. A file is encrypted before it leaves the server, exactly as on disk (Sealer in files.ts).
 *
 * Each time a file is stored it is written under a name of its own, `{organisation}/{hash}/{time}.bin`,
 * and the older ones are then deleted. That is what keeps the promise of `remove` on every store: object
 * stores can't move a file aside, and only some of them delete on a condition, but a removal that names
 * the copies it has seen can never take one that is written meanwhile.
 */
import { randomBytes } from 'node:crypto';
import { uuidv7 } from '@almodeer/domain';
import { FileGone, isFileKey, keyParts, Sealer, sha256, StorageError, type Outgoing, type ServerFileStore, type Stored, whole } from './files';
import { inTheRoom, letGo, MB } from './memory';
import { S3Error, type Listed, type S3 } from './s3';

/** The time in a UUID version 7, in milliseconds. */
const timeOf = (id: string) => parseInt(id.replace('-', '').slice(0, 12), 16);

/** What to do about a store's refusal, by its code. The first line of the answer to "why won't it start". */
const REFUSALS: Record<string, string> = {
  NoSuchBucket: 'There is no bucket of the name in S3_BUCKET at this address. Make the bucket, or correct the name.',
  InvalidAccessKeyId: 'The store does not know the key in AWS_ACCESS_KEY_ID.',
  SignatureDoesNotMatch: 'The secret in AWS_SECRET_ACCESS_KEY does not belong to the key in AWS_ACCESS_KEY_ID, or S3_REGION is not the bucket’s region.',
  AuthorizationHeaderMalformed: 'S3_REGION is not the region of the bucket.',
  PermanentRedirect: 'S3_REGION is not the region of the bucket.',
  IllegalLocationConstraintException: 'S3_REGION is not the region of the bucket.',
  AccessDenied: 'The key, or the role this server runs with, may not use the bucket. It needs to list the bucket, and to read, write and delete what is in it (s3:ListBucket, s3:GetObject, s3:PutObject and s3:DeleteObject).',
  ExpiredToken: 'The temporary credentials in AWS_SESSION_TOKEN have run out.',
  RequestTimeTooSkewed: 'This server’s clock is wrong.',
};

/** How long a large file waits for room on its way in. */
const WAIT_MS = 2 * 60_000;

export class ObjectStore implements ServerFileStore {
  private readonly sealer: Sealer;

  constructor(
    private readonly s3: S3,
    keyBase64: string,
    /** Goes before every name in the bucket, with its slash, when the bucket holds other things too. */
    private readonly prefix = '',
    otherBase64?: string,
  ) {
    this.sealer = new Sealer(keyBase64, otherBase64);
  }

  private folder(key: string): string {
    const { orgId, hash } = keyParts(key);
    return `${this.prefix}${orgId}/${hash}/`;
  }

  /** The copies stored under a key, oldest first. There is one, but for the moment between storing a new one and deleting the old. */
  private async copies(key: string): Promise<Listed[]> {
    const found: Listed[] = [];
    for await (const one of this.s3.list(this.folder(key))) found.push(one);
    return found.sort((a, b) => (a.name < b.name ? -1 : 1));
  }

  async put(orgId: string, bytes: Uint8Array): Promise<{ key: string; sha256: string }> {
    const hash = sha256(bytes);
    const key = `${orgId}/${hash}`;
    const name = await this.stores(orgId, key, bytes);
    // The new copy is whole and in its place. One that can't be tidied away now goes with the file, or at the next put.
    await this.tidy(key, name).catch(() => undefined);
    return { key, sha256: hash };
  }

  /** Stores a new copy of a file, and gives its name. */
  private async stores(orgId: string, key: string, bytes: Uint8Array): Promise<string> {
    const name = `${this.folder(key)}${uuidv7()}.bin`;
    const send = async () => {
      const sealed = this.sealer.seal(key, bytes);
      await this.s3.put(name, sealed);
      // The store has answered that it holds all of it.
      letGo(sealed);
    };
    // The store asks for a file's size and hash first, so a large one is at hand once more until it is there.
    await (bytes.byteLength > MB ? inTheRoom('storing', orgId, bytes.byteLength / MB, WAIT_MS, send) : send());
    return name;
  }

  async sealAgain(key: string): Promise<boolean> {
    const { bytes, current, newest } = await this.newestCopy(key, async (copy) => ({ ...(await this.sealer.look(key, this.stored(key, copy))), newest: copy.name }));
    if (current) {
      // Stopped between storing the new copy and deleting the old one, it would have left that behind.
      await this.tidy(key, newest);
      return false;
    }
    const name = await this.stores(keyParts(key).orgId, key, whole(key, bytes));
    letGo(bytes);
    // No copy beside the new one: the file was removed on the way, and isn't to come back with this.
    if (!(await this.copies(key)).some((copy) => copy.name !== name)) {
      await this.s3.delete(name);
      return false;
    }
    // A copy that can't be tidied away is still sealed with the other key, so here that is a failure.
    await this.tidy(key, name);
    return true;
  }

  /** Deletes the copies older than `name`, never a newer one, so of two puts at once the later copy stays. */
  private async tidy(key: string, name: string): Promise<void> {
    for (const older of await this.copies(key)) if (older.name < name) await this.s3.delete(older.name);
  }

  private stored(key: string, { name, bytes }: Listed): Stored {
    const { s3 } = this;
    const there = <T>(found: T | null): T => {
      if (found === null) throw new FileGone();
      return found;
    };
    return {
      stored: bytes,
      all: async function* () {
        yield* there(await s3.stream(name));
      },
      piece: async (from, to) => there(await s3.get(name, { from, to })),
      successor: () => this.newestCopy(key, async (copy) => this.stored(key, copy)),
    };
  }

  async get(key: string): Promise<Uint8Array> {
    return this.newestCopy(key, (copy) => this.sealer.open(key, this.stored(key, copy)));
  }

  async read(key: string): Promise<Outgoing> {
    return this.newestCopy(key, (copy) => this.sealer.send(key, this.stored(key, copy)));
  }

  /** A copy can be replaced between being listed and being read; its successor is then listed. */
  private async newestCopy<T>(key: string, use: (copy: Listed) => Promise<T>): Promise<T> {
    for (let look = 1; ; look++) {
      const newest = (await this.copies(key)).at(-1);
      if (!newest) throw new FileGone();
      try {
        return await use(newest);
      } catch (error) {
        if (!(error instanceof FileGone) || look === 5) throw error;
      }
    }
  }

  async has(key: string): Promise<boolean> {
    return (await this.copies(key)).length > 0;
  }

  /** When the newest of a key's copies was stored: by this server's clock or by the store's, which counts whole seconds, whichever is later. */
  private newest(key: string, copies: Listed[]): number {
    return Math.max(...copies.map((c) => Math.max(timeOf(c.name.slice(this.folder(key).length)), c.modified + 999)));
  }

  async about(key: string): Promise<{ bytes: number; stored: Date } | null> {
    const copies = await this.copies(key);
    return copies.length === 0 ? null : { bytes: copies.reduce((sum, c) => sum + c.bytes, 0), stored: new Date(this.newest(key, copies)) };
  }

  async remove(key: string, untouchedSince?: Date): Promise<boolean> {
    const copies = await this.copies(key);
    if (untouchedSince && (copies.length === 0 || this.newest(key, copies) >= untouchedSince.getTime())) return false;
    for (const copy of copies) await this.s3.delete(copy.name);
    return true;
  }

  async check(): Promise<void> {
    const name = `${this.prefix}check-${randomBytes(6).toString('hex')}`;
    try {
      await this.s3.put(name, Buffer.from('ok'));
      for await (const _one of this.s3.list(name)) await this.s3.get(name);
      await this.s3.delete(name);
    } catch (error) {
      if (!(error instanceof S3Error)) {
        const cause = (error as { cause?: { code?: string } }).cause?.code ?? (error as Error).message;
        throw new StorageError(`The object store for uploaded files can't be reached (${cause}). Check S3_ENDPOINT and S3_REGION, and that this server may reach the store.`);
      }
      throw new StorageError(`The object store for uploaded files refused this server (${error.status} ${error.code}). ${REFUSALS[error.code] ?? 'Check S3_BUCKET, S3_REGION, S3_ENDPOINT and the key.'}`);
    }
  }

  async *keys(): AsyncIterable<string> {
    let last = '';
    for await (const { name } of this.s3.list(this.prefix)) {
      const key = name.slice(this.prefix.length).split('/').slice(0, 2).join('/');
      if (key === last || !isFileKey(key)) continue;
      last = key;
      yield key;
    }
  }
}
