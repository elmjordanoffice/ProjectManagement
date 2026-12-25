/**
 * Uploaded files: stored encrypted at rest under their SHA-256, per organisation, so the same file
 * uploaded twice is stored once. Downloads go through links signed for one person and one
 * document that expire after five minutes (docs/architecture.md section 8).
 */
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, utimes, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PlainError } from './plain';

/** Something wrong with where files are kept. */
export class StorageError extends PlainError {}

/** No file is stored under the key. Only this says a file is gone: any other failure to read one says nothing of it, and passes. */
export class FileGone extends Error {
  constructor() {
    super('No file is stored under this key');
  }
}

export interface FileStore {
  put(orgId: string, bytes: Uint8Array): Promise<{ key: string; sha256: string }>;
  /** A file's content. Throws FileGone when none is stored under the key. */
  get(key: string): Promise<Uint8Array>;
  /** Whether a file is stored under a key. Throws when that can't be found out. */
  has(key: string): Promise<boolean>;
  /**
   * Removes a stored file; one already gone is not an error. With `untouchedSince`, only if it was not
   * stored again since then: identical bytes share one key, so a file put again while no row used it is
   * about to be used by a new row and stays. Returns whether it was removed.
   */
  remove(key: string, untouchedSince?: Date): Promise<boolean>;
}

/** A store a server keeps its files in: on disk (LocalEncryptedStore) or in object storage (ObjectStore, objectStore.ts). */
export interface ServerFileStore extends FileStore {
  /** Writes, reads and removes a file of its own, as a server does before it starts. Throws a StorageError when it can't. */
  check(): Promise<void>;
  /** The key of every file stored, each once. */
  keys(): AsyncIterable<string>;
  /** How large a file is there, encrypted, and when it was last stored; null when none is. */
  about(key: string): Promise<{ bytes: number; stored: Date } | null>;
}

/**
 * How long a file no row uses any more must have gone unstored before it is removed: longer than any
 * upload takes between storing its bytes and saving the row that uses them (docs/architecture.md section 8).
 */
export const REMOVAL_GRACE_MS = 15 * 60 * 1000;

const KEY_PATTERN = /^([0-9a-f-]{36})\/([0-9a-f]{64})$/;
const IV_BYTES = 12;
const TAG_BYTES = 16;

export const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

/** The organisation and the hash a file key names. A key of any other form is refused, so it never becomes a path. */
export function keyParts(key: string): { orgId: string; hash: string } {
  const m = KEY_PATTERN.exec(key);
  if (!m) throw new Error('Invalid file key');
  return { orgId: m[1]!, hash: m[2]! };
}

export const isFileKey = (key: string) => KEY_PATTERN.test(key);

/**
 * How every store encrypts a file before it is kept: AES-256-GCM, a random IV for each file, and the
 * file's key bound to the ciphertext as associated data, so a file copied under another organisation's
 * key fails to decrypt. What is stored is the IV, the tag, then the ciphertext, the same in both stores.
 */
export class Sealer {
  private readonly secret: Buffer;

  constructor(keyBase64: string) {
    this.secret = Buffer.from(keyBase64, 'base64');
    if (this.secret.length !== 32) throw new Error('The file encryption key must be 32 bytes.');
  }

  seal(key: string, bytes: Uint8Array): Buffer {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.secret, iv);
    cipher.setAAD(Buffer.from(key));
    const body = Buffer.concat([cipher.update(bytes), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]);
  }

  open(key: string, data: Buffer): Uint8Array {
    const decipher = createDecipheriv('aes-256-gcm', this.secret, data.subarray(0, IV_BYTES));
    decipher.setAAD(Buffer.from(key));
    decipher.setAuthTag(data.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return new Uint8Array(Buffer.concat([decipher.update(data.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]));
  }
}

/** Files on local disk, encrypted (Sealer). */
export class LocalEncryptedStore implements ServerFileStore {
  private readonly sealer: Sealer;

  constructor(
    private readonly dir: string,
    keyBase64: string,
  ) {
    this.sealer = new Sealer(keyBase64);
  }

  private location(key: string): string {
    const { orgId, hash } = keyParts(key);
    return path.join(this.dir, orgId, `${hash}.bin`);
  }

  async put(orgId: string, bytes: Uint8Array): Promise<{ key: string; sha256: string }> {
    const hash = sha256(bytes);
    const key = `${orgId}/${hash}`;
    const file = this.location(key);
    // Stored again: its time moves on, so a removal deciding from an older time leaves it (remove below).
    const exists = await utimes(file, new Date(), new Date()).then(
      () => true,
      () => false,
    );
    if (!exists) {
      await mkdir(path.dirname(file), { recursive: true });
      // Written whole, then renamed into place, so a reader never sees half a file.
      const temp = `${file}.${randomBytes(6).toString('hex')}.tmp`;
      await writeFile(temp, this.sealer.seal(key, bytes));
      await rename(temp, file);
    }
    return { key, sha256: hash };
  }

  async get(key: string): Promise<Uint8Array> {
    const data = await readFile(this.location(key)).catch((error: NodeJS.ErrnoException) => {
      throw error.code === 'ENOENT' ? new FileGone() : error;
    });
    return this.sealer.open(key, data);
  }

  async has(key: string): Promise<boolean> {
    return stat(this.location(key)).then(
      () => true,
      (error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return false;
        throw error;
      },
    );
  }

  async remove(key: string, untouchedSince?: Date): Promise<boolean> {
    const file = this.location(key);
    if (!untouchedSince) {
      await rm(file, { force: true });
      return true;
    }
    // Moved aside first, so a put from here on finds it missing and writes it anew; then its time decides.
    const aside = `${file}.${randomBytes(6).toString('hex')}.removing`;
    const moved = await rename(file, aside).then(
      () => true,
      () => false,
    );
    if (!moved) return false;
    const { mtime } = await stat(aside);
    if (mtime >= untouchedSince) {
      // Stored again since: put back, unless a put has already written the same bytes in its place.
      const back = await stat(file).then(
        () => false,
        () => true,
      );
      if (back) await rename(aside, file);
      else await rm(aside, { force: true });
      return false;
    }
    await rm(aside, { force: true });
    return true;
  }

  async check(): Promise<void> {
    const file = path.join(this.dir, `check-${randomBytes(6).toString('hex')}.tmp`);
    try {
      await mkdir(this.dir, { recursive: true });
      await writeFile(file, 'ok');
      await readFile(file);
      await rm(file);
    } catch (error) {
      const code = (error as { code?: string }).code ?? 'unknown';
      throw new StorageError(
        `Uploaded files can't be kept in ${path.resolve(this.dir)} (${code}). FILE_STORAGE_DIR must name a folder this server may write to, on a disk that lasts when the server is replaced.`,
      );
    }
  }

  async about(key: string): Promise<{ bytes: number; stored: Date } | null> {
    return stat(this.location(key)).then(
      ({ size, mtime }) => ({ bytes: size, stored: mtime }),
      (error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return null;
        throw error;
      },
    );
  }

  async *keys(): AsyncIterable<string> {
    const orgs = await readdir(this.dir, { withFileTypes: true }).catch((error: { code?: string }) => {
      if (error.code === 'ENOENT') return [];
      throw error;
    });
    for (const org of orgs) {
      if (!org.isDirectory()) continue;
      for (const file of await readdir(path.join(this.dir, org.name))) {
        const key = `${org.name}/${file.replace(/\.bin$/, '')}`;
        if (file.endsWith('.bin') && isFileKey(key)) yield key;
      }
    }
  }
}

export const LINK_LIFETIME_MS = 5 * 60 * 1000;

export interface FileGrant {
  documentId: string;
  userId: string;
  orgId: string;
}

function signature(secret: string, grant: FileGrant, expires: number): Buffer {
  return createHmac('sha256', secret).update(`file:${grant.documentId}:${grant.userId}:${grant.orgId}:${expires}`).digest();
}

/** The path of a download link for one person and one document, valid for five minutes. */
export function signFileLink(secret: string, grant: FileGrant, now = Date.now()): string {
  const expires = now + LINK_LIFETIME_MS;
  const params = new URLSearchParams({ u: grant.userId, o: grant.orgId, e: String(expires), s: signature(secret, grant, expires).toString('base64url') });
  return `/api/files/${grant.documentId}?${params}`;
}

/** The grant a link carries, or null if it was altered or has expired. */
export function verifyFileLink(secret: string, documentId: string, query: Record<string, string | undefined>, now = Date.now()): FileGrant | null {
  const { u, o, e, s } = query;
  if (!u || !o || !e || !s || !/^\d{1,15}$/.test(e)) return null;
  const expires = Number(e);
  if (expires < now || expires > now + LINK_LIFETIME_MS) return null;
  const grant = { documentId, userId: u, orgId: o };
  const expected = signature(secret, grant, expires);
  const given = Buffer.from(s, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return grant;
}
