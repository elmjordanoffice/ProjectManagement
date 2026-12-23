/**
 * Uploaded files: stored encrypted at rest under their SHA-256, per organisation, so the same file
 * uploaded twice is stored once. Downloads go through links signed for one person and one
 * document that expire after five minutes (docs/architecture.md section 8).
 */
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, utimes, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface FileStore {
  put(orgId: string, bytes: Uint8Array): Promise<{ key: string; sha256: string }>;
  get(key: string): Promise<Uint8Array>;
  /** Whether a file is stored under a key. */
  has(key: string): Promise<boolean>;
  /**
   * Removes a stored file; one already gone is not an error. With `untouchedSince`, only if it was not
   * stored again since then: identical bytes share one key, so a file put again while no row used it is
   * about to be used by a new row and stays. Returns whether it was removed.
   */
  remove(key: string, untouchedSince?: Date): Promise<boolean>;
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

/**
 * Files on local disk, encrypted with AES-256-GCM. Each file has its own random IV; the key names
 * the organisation and the hash, and is bound to the ciphertext as associated data, so a file
 * copied under another organisation's key fails to decrypt.
 */
export class LocalEncryptedStore implements FileStore {
  private readonly key: Buffer;

  constructor(
    private readonly dir: string,
    keyBase64: string,
  ) {
    this.key = Buffer.from(keyBase64, 'base64');
    if (this.key.length !== 32) throw new Error('The file encryption key must be 32 bytes.');
  }

  private location(key: string): string {
    const m = KEY_PATTERN.exec(key);
    if (!m) throw new Error('Invalid file key');
    return path.join(this.dir, m[1]!, `${m[2]!}.bin`);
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
      const iv = randomBytes(IV_BYTES);
      const cipher = createCipheriv('aes-256-gcm', this.key, iv);
      cipher.setAAD(Buffer.from(key));
      const body = Buffer.concat([cipher.update(bytes), cipher.final()]);
      await mkdir(path.dirname(file), { recursive: true });
      // Written whole, then renamed into place, so a reader never sees half a file.
      const temp = `${file}.${randomBytes(6).toString('hex')}.tmp`;
      await writeFile(temp, Buffer.concat([iv, cipher.getAuthTag(), body]));
      await rename(temp, file);
    }
    return { key, sha256: hash };
  }

  async get(key: string): Promise<Uint8Array> {
    const data = await readFile(this.location(key));
    const decipher = createDecipheriv('aes-256-gcm', this.key, data.subarray(0, IV_BYTES));
    decipher.setAAD(Buffer.from(key));
    decipher.setAuthTag(data.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return new Uint8Array(Buffer.concat([decipher.update(data.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]));
  }

  async has(key: string): Promise<boolean> {
    return stat(this.location(key)).then(
      () => true,
      () => false,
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
