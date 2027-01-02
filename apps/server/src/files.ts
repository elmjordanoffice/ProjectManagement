/**
 * Uploaded files: stored encrypted at rest under their SHA-256, per organisation, so the same file
 * uploaded twice is stored once. Downloads go through links signed for one person and one
 * document that expire after five minutes (docs/architecture.md section 8).
 */
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, open, readdir, readFile, rename, rm, stat, utimes, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { letGo } from './memory';
import { PlainError } from './plain';

/** Something wrong with where files are kept. */
export class StorageError extends PlainError {}

/** No file is stored under the key. Only this says a file is gone: any other failure to read one says nothing of it, and passes. */
export class FileGone extends Error {
  constructor() {
    super('No file is stored under this key');
  }
}

/** A stored file that is not what was stored: cut short, altered, or sealed with a key that isn't here. */
export class NotWhole extends Error {}

/** A stored file that a key doesn't open: another key sealed it, or it was altered. */
class NotOpened extends NotWhole {
  constructor() {
    super('A stored file does not open with this key');
  }
}

/** A file as it goes out: its size, its first bytes, which say what kind of file it is, and its content piece by piece. */
export interface Outgoing {
  bytes: number;
  start: Uint8Array;
  body: ReadableStream<Uint8Array<ArrayBuffer>>;
}

export interface FileStore {
  put(orgId: string, bytes: Uint8Array): Promise<{ key: string; sha256: string }>;
  /** A file's content. Throws FileGone when none is stored under the key. */
  get(key: string): Promise<Uint8Array>;
  /**
   * A file's content to send to somebody, who may take minutes over it: a piece is at hand at a time and never all of
   * it. It is checked to its end before its first piece goes out, so nothing altered is ever sent. Throws as `get` does.
   */
  read(key: string): Promise<Outgoing>;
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
  /**
   * Stores a file that the other key sealed anew, sealed with the one in use. Says whether it had to: one that is sealed
   * with it already, or that was removed meanwhile, is left. Throws FileGone when none is stored under the key, and what
   * `get` throws of a damaged one.
   */
  sealAgain(key: string): Promise<boolean>;
}

/**
 * How long a file no row uses any more must have gone unstored before it is removed: longer than any
 * upload takes between storing its bytes and saving the row that uses them (docs/architecture.md section 8).
 */
export const REMOVAL_GRACE_MS = 15 * 60 * 1000;

const KEY_PATTERN = /^([0-9a-f-]{36})\/([0-9a-f]{64})$/;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const HEAD_BYTES = IV_BYTES + TAG_BYTES;
/** How much of a file is sealed, opened or sent at a time. */
const PIECE_BYTES = 512 * 1024;
/** A file as it is stored: how many bytes, all of them as they come, and those from one place to another. */
export interface Stored {
  stored: number;
  all: () => AsyncIterable<Buffer>;
  piece: (from: number, to: number) => Promise<Buffer>;
  /** The copy of the same content that took its place, where a file stored again is another one. */
  successor?: () => Promise<Stored>;
}
/** How many of a file's first bytes tell its kind. */
const START_BYTES = 16;

export const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

/** The organisation and the hash a file key names. A key of any other form is refused, so it never becomes a path. */
export function keyParts(key: string): { orgId: string; hash: string } {
  const m = KEY_PATTERN.exec(key);
  if (!m) throw new Error('Invalid file key');
  return { orgId: m[1]!, hash: m[2]! };
}

export const isFileKey = (key: string) => KEY_PATTERN.test(key);

/** The content of a file, once it is what its key says. */
export function whole(key: string, bytes: Uint8Array): Uint8Array {
  if (sha256(bytes) !== keyParts(key).hash) throw new NotWhole('A stored file is not what its name says');
  return bytes;
}

/**
 * How every store encrypts a file before it is kept: AES-256-GCM, a random IV for each file, and the
 * file's key bound to the ciphertext as associated data, so a file copied under another organisation's
 * key fails to decrypt. What is stored is the IV, the tag, then the ciphertext, the same in both stores.
 * While the key is being changed there is a second one, which opens what it sealed and seals nothing.
 */
export class Sealer {
  private readonly secret: Buffer;
  private readonly other: Buffer | null;

  constructor(keyBase64: string, otherBase64?: string) {
    const secretOf = (base64: string) => {
      const secret = Buffer.from(base64, 'base64');
      if (secret.length !== 32) throw new Error('The file encryption key must be 32 bytes.');
      return secret;
    };
    this.secret = secretOf(keyBase64);
    this.other = otherBase64 ? secretOf(otherBase64) : null;
  }

  /** A file sealed piece by piece, each with its place in what is stored. Its head, which is known at the end, comes last. */
  *sealed(key: string, bytes: Uint8Array): Generator<{ at: number; piece: Buffer }, void> {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.secret, iv);
    cipher.setAAD(Buffer.from(key));
    for (let at = 0; at < bytes.byteLength; at += PIECE_BYTES) yield { at: HEAD_BYTES + at, piece: cipher.update(bytes.subarray(at, at + PIECE_BYTES)) };
    cipher.final();
    yield { at: 0, piece: Buffer.concat([iv, cipher.getAuthTag()]) };
  }

  /** All of a sealed file. */
  seal(key: string, bytes: Uint8Array): Buffer {
    const whole = Buffer.allocUnsafeSlow(HEAD_BYTES + bytes.byteLength);
    for (const { at, piece } of this.sealed(key, bytes)) piece.copy(whole, at);
    return whole;
  }

  /** Opens a file as its stored bytes come, in pieces of any size. At its end it throws if anything was altered. */
  private async *opening(key: string, stored: AsyncIterable<Buffer>, secret: Buffer): AsyncGenerator<Buffer<ArrayBuffer>, void> {
    let head = Buffer.alloc(0);
    let decipher: ReturnType<typeof createDecipheriv> | null = null;
    for await (const piece of stored) {
      if (decipher) {
        yield decipher.update(piece);
        continue;
      }
      head = Buffer.concat([head, piece]);
      if (head.length < HEAD_BYTES) continue;
      decipher = createDecipheriv('aes-256-gcm', secret, head.subarray(0, IV_BYTES)).setAAD(Buffer.from(key)).setAuthTag(head.subarray(IV_BYTES, HEAD_BYTES));
      yield decipher.update(head.subarray(HEAD_BYTES));
    }
    if (!decipher) throw new NotWhole('A stored file is cut short');
    try {
      decipher.final();
    } catch {
      throw new NotOpened();
    }
  }

  /** The key that opens the whole of a file: the one in use, or else the other. `told` has its content piece by piece, and is asked for anew with each key. */
  private async itsKey(key: string, file: Stored, told: () => (piece: Buffer) => void = () => () => undefined): Promise<Buffer> {
    const opens = async (secret: Buffer) => {
      const tell = told();
      for await (const piece of this.opening(key, file.all(), secret)) tell(piece);
      return secret;
    };
    try {
      return await opens(this.secret);
    } catch (error) {
      if (!(error instanceof NotOpened) || !this.other) throw error;
      return opens(this.other);
    }
  }

  /** Opens a file as it is taken. Where another copy took its place meanwhile, it goes on in that one from the byte it had come to. */
  private async *asTaken(key: string, file: Stored, itsKey: Buffer): AsyncGenerator<Buffer<ArrayBuffer>, void> {
    let sent = 0;
    let secret: Buffer | null = itsKey;
    for (let copy = file; ; ) {
      const pieces = async function* () {
        for (let at = 0; at < copy.stored; at += PIECE_BYTES) yield await copy.piece(at, Math.min(copy.stored, at + PIECE_BYTES));
      };
      let at = 0;
      try {
        secret ??= await this.itsKey(key, copy);
        for await (const piece of this.opening(key, pieces(), secret)) {
          const more = piece.subarray(Math.max(0, sent - at));
          at += piece.length;
          if (!more.length) continue;
          sent += more.length;
          yield more;
        }
        return;
      } catch (error) {
        if (!(error instanceof FileGone) || !copy.successor) throw error;
        copy = await copy.successor();
        // While the key is being changed, the copy that took its place is most likely sealed with the other one.
        if (this.other) secret = null;
      }
    }
  }

  /** All of a file, and whether the key in use sealed it. */
  async look(key: string, file: Stored): Promise<{ bytes: Uint8Array; current: boolean }> {
    const opened = Buffer.allocUnsafeSlow(Math.max(0, file.stored - HEAD_BYTES));
    const secret = await this.itsKey(key, file, () => {
      let at = 0;
      return (piece) => void (at += piece.copy(opened, at));
    });
    return { bytes: new Uint8Array(opened.buffer, opened.byteOffset, opened.byteLength), current: secret === this.secret };
  }

  /** All of a file. */
  async open(key: string, file: Stored): Promise<Uint8Array> {
    return (await this.look(key, file)).bytes;
  }

  /** A file as it goes out, once it is checked. A small one is opened once, and a large one again as it is taken. */
  async send(key: string, file: Stored, done: () => Promise<void> = async () => undefined): Promise<Outgoing> {
    const bytes = file.stored - HEAD_BYTES;
    const body = (from: AsyncIterator<Buffer<ArrayBuffer>, void>) =>
      new ReadableStream<Uint8Array<ArrayBuffer>>(
        {
          pull: async (to) => {
            try {
              const next = await from.next();
              if (!next.done) return to.enqueue(next.value);
            } catch (error) {
              await done();
              throw error;
            }
            await done();
            to.close();
          },
          cancel: done,
        },
        { highWaterMark: 0 },
      );
    try {
      if (file.stored <= PIECE_BYTES) {
        const whole = Buffer.from(await this.open(key, file));
        return { bytes, start: whole.subarray(0, START_BYTES), body: body((async function* () {
          yield whole;
        })()) };
      }
      let start = Buffer.alloc(0);
      const secret = await this.itsKey(key, file, () => {
        start = Buffer.alloc(0);
        return (piece) => {
          if (start.length < START_BYTES) start = Buffer.concat([start, piece.subarray(0, START_BYTES)]);
        };
      });
      return { bytes, start: start.subarray(0, START_BYTES), body: body(this.asTaken(key, file, secret)) };
    } catch (error) {
      await done();
      throw error;
    }
  }
}

/** Files on local disk, encrypted (Sealer). */
export class LocalEncryptedStore implements ServerFileStore {
  private readonly sealer: Sealer;

  constructor(
    private readonly dir: string,
    keyBase64: string,
    otherBase64?: string,
  ) {
    this.sealer = new Sealer(keyBase64, otherBase64);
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
      await rename(await this.written(key, bytes), file);
    }
    return { key, sha256: hash };
  }

  /** A file written whole beside its place, which is then renamed into it, so a reader never sees half a file. */
  private async written(key: string, bytes: Uint8Array): Promise<string> {
    const temp = `${this.location(key)}.${randomBytes(6).toString('hex')}.tmp`;
    const to = await open(temp, 'wx');
    try {
      for (const { at, piece } of this.sealer.sealed(key, bytes)) await to.write(piece, 0, piece.length, at);
    } finally {
      await to.close();
    }
    return temp;
  }

  async sealAgain(key: string): Promise<boolean> {
    const { file, done } = await this.opened(key);
    const { bytes, current } = await this.sealer.look(key, file).finally(done);
    if (current) return false;
    const temp = await this.written(key, whole(key, bytes));
    letGo(bytes);
    // Its time is now, so a removal under way leaves it and comes again (remove below). One that was faster has its way.
    if (await this.has(key)) {
      await rename(temp, this.location(key));
      return true;
    }
    await rm(temp, { force: true });
    return false;
  }

  /** A file held open until `done`, so it is the same one to the last piece even where it is stored again or removed meanwhile. */
  private async opened(key: string): Promise<{ file: Stored; done: () => Promise<void> }> {
    const at = await open(this.location(key)).catch((error: NodeJS.ErrnoException) => {
      throw error.code === 'ENOENT' ? new FileGone() : error;
    });
    const done = () => at.close();
    try {
      const { size } = await at.stat();
      // Each piece is read into the same place as the one before, which has been opened by then.
      const place = Buffer.allocUnsafeSlow(Math.min(size, PIECE_BYTES));
      const piece = async (from: number, to: number) => place.subarray(0, (await at.read(place, 0, to - from, from)).bytesRead);
      const all = async function* () {
        for (let from = 0; from < size; from += PIECE_BYTES) yield await piece(from, Math.min(size, from + PIECE_BYTES));
      };
      return { file: { stored: size, all, piece }, done };
    } catch (error) {
      await done();
      throw error;
    }
  }

  async get(key: string): Promise<Uint8Array> {
    const { file, done } = await this.opened(key);
    try {
      return await this.sealer.open(key, file);
    } finally {
      await done();
    }
  }

  async read(key: string): Promise<Outgoing> {
    const { file, done } = await this.opened(key);
    return this.sealer.send(key, file, done);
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
