/**
 * Uploaded files: stored encrypted at rest under their SHA-256, per organisation, so the same file
 * uploaded twice is stored once. Downloads go through links signed for one person and one
 * document that expire after five minutes (docs/architecture.md section 8).
 */
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface FileStore {
  put(orgId: string, bytes: Uint8Array): Promise<{ key: string; sha256: string }>;
  get(key: string): Promise<Uint8Array>;
  /** Removes a stored file; one already gone is not an error. */
  remove(key: string): Promise<void>;
}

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
    const exists = await stat(file).then(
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

  async remove(key: string): Promise<void> {
    await rm(this.location(key), { force: true });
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
