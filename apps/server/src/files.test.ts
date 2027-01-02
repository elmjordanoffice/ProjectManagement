/**
 * One contract for every store files are kept in: on disk, in object storage as the stand-in speaks it,
 * and, when S3_TEST_ENDPOINT names one, in a real S3-compatible store (CI runs Versity's).
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readdir, readFile, readlink, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ObjectStandIn } from '../test/objectStandIn';
import { copyFiles, sealFilesAgain } from './fileStore';
import { FileGone, LocalEncryptedStore, Sealer, sha256, StorageError, type ServerFileStore } from './files';
import { ObjectStore } from './objectStore';
import { credentialsFrom, S3, sign, type Credentials } from './s3';

const KEY = randomBytes(32).toString('base64');
const KEYS: Credentials = { accessKeyId: 'standin', secretAccessKey: randomBytes(20).toString('hex'), sessionToken: 'a+token/with=signs' };
const ASIDE = { bucket: 'files', region: 'me-central-1' };

let dir: string;
let standIn: ObjectStandIn;
/** Nowhere until the stand-in has started: a client that is given no address asks Amazon itself. */
let address = 'http://127.0.0.1:9';
const s3 = (credentials: Credentials = KEYS, settings = {}) => new S3({ ...ASIDE, endpoint: address, pathStyle: true, ...settings }, async () => credentials, 1);

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'files-'));
  standIn = new ObjectStandIn({ ...ASIDE, ...KEYS, page: 2 });
  address = await standIn.start();
});
afterAll(async () => {
  await standIn.stop();
  await rm(dir, { recursive: true, force: true });
});

interface Place {
  /** A store on a place of its own, or on the same place with another encryption key, or with a second one beside it. */
  open: (key?: string, place?: string, other?: string) => ServerFileStore;
  /** What is stored there, as it is stored. */
  raw: () => Promise<Buffer[]>;
  /** Puts what is stored under one key where another key's file would be. */
  move: (from: string, to: string) => Promise<void>;
  /** Alters the last byte of what is stored under a key. */
  damage: (key: string) => Promise<void>;
}

const damaged = (stored: Buffer) => Buffer.concat([stored.subarray(0, -1), Buffer.from([stored.at(-1)! ^ 1])]);

const disk = (): Place => {
  const at = path.join(dir, randomUUID());
  const file = (key: string) => path.join(at, `${key}.bin`);
  return {
    open: (key = KEY, place = at, other) => new LocalEncryptedStore(place, key, other),
    raw: async () => Promise.all((await readdir(at, { recursive: true })).filter((f) => f.endsWith('.bin')).map((f) => readFile(path.join(at, f)))),
    move: async (from, to) => writeFile(file(to), await readFile(file(from))),
    damage: async (key) => writeFile(file(key), damaged(await readFile(file(key)))),
  };
};

const objects = (made: () => S3): (() => Place) => () => {
  const prefix = `test/${randomUUID()}/`;
  const list = async (under: string) => {
    const names: string[] = [];
    for await (const { name } of made().list(under)) names.push(name);
    return names;
  };
  return {
    open: (key = KEY, place = prefix, other) => new ObjectStore(made(), key, place, other),
    raw: async () => Promise.all((await list(prefix)).map(async (n) => (await made().get(n))!)),
    move: async (from, to) => {
      const s = made();
      for (const n of await list(`${prefix}${from}/`)) await s.put(n.replace(from, to), (await s.get(n))!);
    },
    damage: async (key) => {
      const s = made();
      for (const n of await list(`${prefix}${key}/`)) await s.put(n, damaged((await s.get(n))!));
    },
  };
};

const real = process.env.S3_TEST_ENDPOINT;
const places: [string, () => Place][] = [
  ['on disk', disk],
  ['in object storage', objects(() => s3())],
  ...(real ? ([['in a real S3-compatible store', objects(() => new S3({ bucket: process.env.S3_TEST_BUCKET!, region: process.env.S3_TEST_REGION ?? 'us-east-1', endpoint: real, pathStyle: true }, credentialsFrom(process.env)))]] as [string, () => Place][]) : []),
];

const MB = 1024 * 1024;
const ORG = randomUUID();
const OTHER = randomUUID();
const text = (words: string) => new TextEncoder().encode(words);
const later = (ms: number) => new Date(Date.now() + ms);
const all = async (store: ServerFileStore) => {
  const keys: string[] = [];
  for await (const key of store.keys()) keys.push(key);
  return keys.sort();
};

describe.each(places)('files kept %s', (_where, place) => {
  it('gives back what was put, under the organisation and the hash of the content', async () => {
    const store = place().open();
    const bytes = new Uint8Array(randomBytes(300_000));
    const { key, sha256: hash } = await store.put(ORG, bytes);
    expect(hash).toBe(sha256(bytes));
    expect(key).toBe(`${ORG}/${hash}`);
    expect(await store.has(key)).toBe(true);
    expect(Buffer.compare(await store.get(key), bytes)).toBe(0);
    const empty = await store.put(ORG, new Uint8Array());
    expect(await store.get(empty.key)).toHaveLength(0);
  });

  it('sends a file piece by piece, whole, with its size and its first bytes', async () => {
    const store = place().open();
    for (const size of [0, 5, 512 * 1024 - 28, 512 * 1024 - 27, 2 * MB + 5]) {
      const bytes = new Uint8Array(randomBytes(size));
      const { key } = await store.put(ORG, bytes);
      const out = await store.read(key);
      expect([out.bytes, Buffer.compare(out.start, bytes.subarray(0, 16))]).toEqual([size, 0]);
      const pieces: Uint8Array[] = [];
      for await (const piece of out.body) pieces.push(piece);
      expect(Math.max(0, ...pieces.map((p) => p.length))).toBeLessThanOrEqual(512 * 1024);
      expect(Buffer.compare(Buffer.concat(pieces), bytes)).toBe(0);
    }
    await expect(store.read(`${ORG}/${'a'.repeat(64)}`)).rejects.toBeInstanceOf(FileGone);
    await expect(store.read('../../etc/passwd')).rejects.toThrow('Invalid file key');
  });

  it('sends nothing of a file that was altered, however far in', async () => {
    const at = place();
    const store = at.open();
    for (const size of [1000, 2 * MB]) {
      const { key } = await store.put(ORG, new Uint8Array(randomBytes(size)));
      await at.damage(key);
      await expect(store.read(key)).rejects.toThrow();
      await expect(store.get(key)).rejects.toThrow();
    }
  });

  it('sends the whole of a file that is stored again while somebody takes it, and lets go of one that nobody takes to its end', async () => {
    const store = place().open();
    const bytes = new Uint8Array(randomBytes(3 * MB));
    const { key } = await store.put(ORG, bytes);
    const pieces: Uint8Array[] = [];
    for await (const piece of (await store.read(key)).body) {
      pieces.push(piece);
      if (pieces.length === 2 || pieces.length === 4) await store.put(ORG, bytes);
    }
    expect(Buffer.compare(Buffer.concat(pieces), bytes)).toBe(0);
    const open = async () => (await Promise.all((await readdir('/proc/self/fd')).map((f) => readlink(`/proc/self/fd/${f}`).catch(() => '')))).filter((at) => at.startsWith(dir)).length;
    for (let i = 0; i < 3; i++) {
      const reader = (await store.read(key)).body.getReader();
      await reader.read();
      await reader.cancel();
    }
    if (process.platform === 'linux') expect(await open()).toBe(0);
  });

  it('encrypts before anything is stored, and keeps one copy of the same content', async () => {
    const at = place();
    const store = at.open();
    const words = 'The contractor shall deliver the design within 40 days.';
    const a = await store.put(ORG, text(words));
    expect(await store.put(ORG, text(words))).toEqual(a);
    const kept = await at.raw();
    expect(kept).toHaveLength(1);
    expect(kept[0]!.includes('contractor')).toBe(false);
    // The IV, the tag, then as many bytes as the content: the same on disk and in object storage.
    expect(kept[0]).toHaveLength(12 + 16 + words.length);
  });

  it('opens with its own key only, and never as another organisation’s file', async () => {
    const at = place();
    const store = at.open();
    const { key, sha256: hash } = await store.put(ORG, text('ours'));
    await expect(at.open(randomBytes(32).toString('base64')).get(key)).rejects.toThrow();
    const theirs = await store.put(OTHER, text('theirs'));
    expect(theirs.key.startsWith(OTHER)).toBe(true);
    // Our stored bytes under their key: the key is bound to the ciphertext.
    await store.put(OTHER, text('ours'));
    await store.remove(`${OTHER}/${hash}`);
    await at.move(theirs.key, `${ORG}/${theirs.sha256}`).catch(() => undefined);
    await expect(store.get(`${ORG}/${theirs.sha256}`)).rejects.toThrow();
  });

  it('does not say a file is gone when it is there and can’t be read', async () => {
    const at = place();
    const { key } = await at.open().put(ORG, text('still here'));
    const other = at.open(randomBytes(32).toString('base64'));
    expect(await other.get(key).catch((error: unknown) => error instanceof FileGone)).toBe(false);
  });

  it('refuses a key that is not one of its own', async () => {
    const store = place().open();
    for (const key of ['../../etc/passwd', `${ORG}/../x`, ORG, `${ORG}/${'g'.repeat(64)}`, `${ORG}/${'a'.repeat(64)}/x`]) {
      await expect(store.get(key)).rejects.toThrow('Invalid file key');
      await expect(store.has(key)).rejects.toThrow('Invalid file key');
      await expect(store.remove(key)).rejects.toThrow('Invalid file key');
    }
  });

  it('says a file is not there, and removes one twice without an error', async () => {
    const store = place().open();
    const { key } = await store.put(ORG, text('gone soon'));
    expect(await store.remove(key)).toBe(true);
    expect(await store.has(key)).toBe(false);
    await expect(store.get(key)).rejects.toBeInstanceOf(FileGone);
    expect(await store.remove(key)).toBe(true);
    expect(await store.remove(key, later(60_000))).toBe(false);
  });

  it('removes a file untouched since a time, and keeps one put again since, though nothing uses it yet', async () => {
    const store = place().open();
    const { key } = await store.put(ORG, text('used twice'));
    // Not touched since a moment that is still to come.
    expect(await store.remove(key, later(60_000))).toBe(true);
    await store.put(ORG, text('used twice'));
    const since = new Date();
    await new Promise((r) => setTimeout(r, 20));
    await store.put(ORG, text('used twice'));
    expect(await store.remove(key, since)).toBe(false);
    expect(new TextDecoder().decode(await store.get(key))).toBe('used twice');
    expect(await store.remove(key)).toBe(true);
  });

  it('never loses a file that is put while it is being removed', async () => {
    const store = place().open();
    for (let round = 0; round < 15; round++) {
      const words = text(`round ${round}`);
      const { key } = await store.put(ORG, words);
      const since = later(60_000);
      const [, putAgain] = await Promise.all([store.remove(key), store.put(ORG, words)]);
      expect(putAgain.key).toBe(key);
      await store.put(ORG, words);
      await Promise.all([store.put(ORG, words), store.put(ORG, words), store.remove(key, new Date(since.getTime() - 120_000))]);
      expect(await store.has(key)).toBe(true);
      expect(Buffer.compare(await store.get(key), words)).toBe(0);
    }
  });

  it('reads a file while it is put again and again', async () => {
    const store = place().open();
    const bytes = new Uint8Array(randomBytes(20_000));
    const { key } = await store.put(ORG, bytes);
    let putting = true;
    const puts = (async () => {
      for (let i = 0; i < 20; i++) await store.put(ORG, bytes);
      putting = false;
    })();
    while (putting) expect(Buffer.compare(await store.get(key), bytes)).toBe(0);
    await puts;
  });

  it('names every file it holds, each once, and nothing else', async () => {
    const store = place().open();
    const keys: string[] = [];
    for (let i = 0; i < 5; i++) keys.push((await store.put(i % 2 ? ORG : OTHER, text(`file ${i}`))).key);
    await store.put(ORG, text('file 1'));
    await store.check();
    expect(await all(store)).toEqual(keys.sort());
    expect(await all(place().open())).toEqual([]);
  });

  it('gives its files to another store, once, and names a damaged one', async () => {
    const from = place().open();
    const words = Array.from({ length: 5 }, (_, i) => text(`moved ${i}`));
    const keys = [];
    for (const w of words) keys.push((await from.put(ORG, w)).key);
    for (const to of [disk().open(), objects(() => s3())().open()]) {
      await to.put(ORG, words[0]!);
      expect(await copyFiles(from, to)).toEqual({ copied: 4, already: 1, unreadable: [] });
      expect(await copyFiles(from, to)).toEqual({ copied: 0, already: 5, unreadable: [] });
      expect(await all(to)).toEqual([...keys].sort());
      for (const [i, key] of keys.entries()) expect(await to.get(key)).toEqual(words[i]);
      // Nothing is taken from the first store.
      expect(await all(from)).toEqual([...keys].sort());
    }
  });

  it('is given a new key while people work, and then opens with that alone', async () => {
    const NEW = randomBytes(32).toString('base64');
    const at = place();
    const before = at.open();
    const small = text('small');
    const large = new Uint8Array(randomBytes(MB + 7));
    const keys = [(await before.put(ORG, small)).key, (await before.put(OTHER, large)).key];
    const both = at.open(NEW, undefined, KEY);
    const taken = async (store: ServerFileStore, key: string) => {
      const { start, body } = await store.read(key);
      const content = new Uint8Array(await new Response(body).arrayBuffer());
      expect([...start]).toEqual([...content.subarray(0, start.length)]);
      return content;
    };
    for (const [i, bytes] of [small, large].entries()) {
      expect(await both.get(keys[i]!)).toEqual(bytes);
      expect(await taken(both, keys[i]!)).toEqual(bytes);
    }
    // What comes in meanwhile has the new key, and nobody but the two of them opens a thing.
    const fresh = await both.put(ORG, text('fresh'));
    expect(await at.open(NEW).get(fresh.key)).toEqual(text('fresh'));
    await expect(at.open(randomBytes(32).toString('base64'), undefined, randomBytes(32).toString('base64')).get(keys[0]!)).rejects.toThrow();

    // Somebody is taking the large one while it is sealed again.
    const reader = (await both.read(keys[1]!)).body.getReader();
    const pieces = [(await reader.read()).value!];
    expect(await sealFilesAgain(both)).toEqual({ sealed: 2, already: 1, unreadable: [] });
    for (let next = await reader.read(); !next.done; next = await reader.read()) pieces.push(next.value);
    expect(new Uint8Array(Buffer.concat(pieces))).toEqual(large);

    const after = at.open(NEW);
    for (const [i, bytes] of [small, large].entries()) expect(await taken(after, keys[i]!)).toEqual(bytes);
    await expect(before.get(keys[0]!)).rejects.toThrow();
    expect(await at.raw()).toHaveLength(3);
    expect(await sealFilesAgain(both)).toEqual({ sealed: 0, already: 3, unreadable: [] });
  });

  it('keeps a file that neither key opens as it is, names it, and seals the others', async () => {
    const NEW = randomBytes(32).toString('base64');
    const at = place();
    const good = await at.open().put(ORG, text('good'));
    const bad = await at.open().put(ORG, text('bad'));
    const foreign = await at.open(randomBytes(32).toString('base64')).put(ORG, text('a third key'));
    await at.damage(bad.key);
    const stored = (await at.raw()).map(sha256).sort();
    const done = await sealFilesAgain(at.open(NEW, undefined, KEY));
    expect(done).toMatchObject({ sealed: 1, already: 0 });
    expect(done.unreadable.sort()).toEqual([bad.key, foreign.key].sort());
    expect((await at.raw()).map(sha256).filter((hash) => stored.includes(hash))).toHaveLength(2);
    expect(await at.open(NEW).get(good.key)).toEqual(text('good'));
  });
});

describe('sealing files again', () => {
  const NEW = randomBytes(32).toString('base64');

  it('doesn’t bring back a file that was removed on the way', async () => {
    for (const at of [disk(), objects(() => s3())()]) {
      const { key } = await at.open().put(ORG, text('on its way out'));
      const both = at.open(NEW, undefined, KEY);
      const look = vi.spyOn(Sealer.prototype, 'look').mockImplementationOnce(async function (this: Sealer, ...given) {
        const found = await this.look(...given);
        await at.open().remove(key);
        return found;
      });
      expect(await both.sealAgain(key)).toBe(false);
      look.mockRestore();
      expect(await at.raw()).toEqual([]);
      await expect(both.sealAgain(key)).rejects.toBeInstanceOf(FileGone);
    }
  });

  it('takes away the copy it had no time to delete when it was stopped', async () => {
    const prefix = 'stopped/';
    const before = new ObjectStore(s3(), KEY, prefix);
    const { key } = await before.put(ORG, text('once'));
    const both = new ObjectStore(s3(), NEW, prefix, KEY);
    const stopped = vi.spyOn(S3.prototype, 'delete').mockRejectedValueOnce(new Error('stopped'));
    await expect(sealFilesAgain(both)).rejects.toThrow('stopped');
    stopped.mockRestore();
    expect(await sealFilesAgain(both)).toEqual({ sealed: 0, already: 1, unreadable: [] });
    expect(await new ObjectStore(s3(), NEW, prefix).get(key)).toEqual(text('once'));
    const left = [];
    for await (const one of s3().list(prefix)) left.push(one.name);
    expect(left).toHaveLength(1);
  });
});

describe('moving files', () => {
  it('names a file that does not open or is not what its name says, and moves the others', async () => {
    const at = disk();
    const from = at.open();
    const good = await from.put(ORG, text('good'));
    const bad = await from.put(ORG, text('bad'));
    const foreign = await at.open(randomBytes(32).toString('base64')).put(ORG, text('another key'));
    await at.move(good.key, bad.key);
    const to = disk().open();
    const done = await copyFiles(from, to);
    expect(done).toMatchObject({ copied: 1, already: 0 });
    expect(done.unreadable.sort()).toEqual([bad.key, foreign.key].sort());
    expect(await all(to)).toEqual([good.key]);
  });
});

it('gives back what a file took on its way to object storage as soon as the store has it', async () => {
  const sealing = vi.spyOn(Sealer.prototype, 'seal');
  const store = new ObjectStore(s3(), KEY, 'large/');
  const large = randomBytes(3 * 1024 * 1024);
  const { key } = await store.put(ORG, large);
  const sealed = sealing.mock.results[0]!.value as Buffer;
  sealing.mockRestore();
  expect(sealed.byteLength).toBe(0);
  expect(Buffer.from(await store.get(key)).equals(large)).toBe(true);
});

describe('removing from object storage', () => {
  it('leaves a copy written between looking and deleting, whatever the store does about conditions', async () => {
    const store = new ObjectStore(s3(), KEY, 'race/');
    const { key } = await store.put(ORG, text('again'));
    let once = true;
    standIn.before = async (method, name) => {
      if (method !== 'DELETE' || !name.startsWith('race/') || !once) return;
      once = false;
      await store.put(ORG, text('again'));
    };
    expect(await store.remove(key, later(60_000))).toBe(true);
    standIn.before = null;
    expect(once).toBe(false);
    expect(new TextDecoder().decode(await store.get(key))).toBe('again');
  });

  it('counts the store’s own clock too, for a server whose clock is behind', async () => {
    const store = new ObjectStore(s3(), KEY, 'clock/');
    const { key } = await store.put(ORG, text('late server'));
    const [name, kept] = [...standIn.objects].find(([n]) => n.startsWith('clock/'))!;
    // Written now, under a name from an hour ago.
    standIn.objects.delete(name);
    standIn.objects.set(name.replace(/[^/]+$/, '018f0000-0000-7000-8000-000000000000.bin'), kept);
    expect(await store.remove(key, later(-15 * 60_000))).toBe(false);
    expect(await store.has(key)).toBe(true);
  });

  it('tries again when the store is busy, and gives up in the end', async () => {
    const store = new ObjectStore(s3(), KEY, 'busy/');
    standIn.busy = 3;
    const { key } = await store.put(ORG, text('patience'));
    expect(await store.has(key)).toBe(true);
    standIn.busy = 4;
    await expect(store.get(key)).rejects.toThrow('503 SlowDown');
    standIn.busy = 4;
    await expect(store.has(key)).rejects.toThrow('503 SlowDown');
    standIn.busy = 0;
  });
});

describe('a store that can’t be used', () => {
  const refusal = (store: ServerFileStore) => store.check().then(
    () => 'it works',
    (error: Error) => (error instanceof StorageError ? error.message : `not in plain words: ${String(error)}`),
  );

  it('says what is wrong, in words for the person who set it', async () => {
    expect(await refusal(new ObjectStore(s3(), KEY))).toBe('it works');
    expect(await refusal(new ObjectStore(s3(KEYS, { bucket: 'other' }), KEY))).toMatch(/no bucket of the name in S3_BUCKET/);
    expect(await refusal(new ObjectStore(s3({ ...KEYS, accessKeyId: 'nobody' }), KEY))).toMatch(/does not know the key in AWS_ACCESS_KEY_ID/);
    expect(await refusal(new ObjectStore(s3({ ...KEYS, secretAccessKey: 'wrong' }), KEY))).toMatch(/AWS_SECRET_ACCESS_KEY does not belong/);
    expect(await refusal(new ObjectStore(s3(KEYS, { region: 'eu-west-1' }), KEY))).toMatch(/S3_REGION is not the region/);
    expect(await refusal(new ObjectStore(s3(KEYS, { endpoint: 'http://127.0.0.1:65531' }), KEY))).toMatch(/can't be reached \(ECONNREFUSED\)/);
    await writeFile(path.join(dir, 'a-file'), '');
    expect(await refusal(new LocalEncryptedStore(path.join(dir, 'a-file/files'), KEY))).toMatch(/FILE_STORAGE_DIR must name a folder/);
  });
});

describe('the signature', () => {
  // The worked examples in AWS's own description of Signature Version 4 for S3.
  const example = { accessKeyId: 'AKIAIOSFODNN7EXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY' };
  const signature = (request: Omit<Parameters<typeof sign>[0], 'host'>) =>
    /Signature=(.*)$/.exec(sign({ host: 'examplebucket.s3.amazonaws.com', ...request }, example, 'us-east-1', new Date('2013-05-24T00:00:00Z')).headers.authorization!)![1];

  it('is the one AWS works out for its examples', () => {
    expect(signature({ method: 'GET', path: '/test.txt', headers: { range: 'bytes=0-9' } })).toBe('f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41');
    expect(
      signature({ method: 'PUT', path: '/test%24file.text', headers: { date: 'Fri, 24 May 2013 00:00:00 GMT', 'x-amz-storage-class': 'REDUCED_REDUNDANCY' }, body: text('Welcome to Amazon S3.') }),
    ).toBe('98ad721746da40c64f1a55b78f14c238d841ea1380cd77a1b5971af0ece108bd');
    expect(signature({ method: 'GET', path: '/', query: { 'max-keys': '2', prefix: 'J' } })).toBe('34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7');
  });
});

describe('the credentials', () => {
  it('come from the settings when they hold a key', async () => {
    expect(await credentialsFrom({ AWS_ACCESS_KEY_ID: 'a', AWS_SECRET_ACCESS_KEY: 'b' })()).toEqual({ accessKeyId: 'a', secretAccessKey: 'b' });
  });

  it('come from the container’s role otherwise, asked once and again before they run out', async () => {
    let asked = 0;
    let lasts = 60 * 60_000;
    const { createServer } = await import('node:http');
    const role = createServer((req, res) => {
      asked += 1;
      if (req.headers.authorization !== 'Bearer of-the-task') return void res.writeHead(403).end();
      res.end(JSON.stringify({ AccessKeyId: `role-${asked}`, SecretAccessKey: 's', Token: 't', Expiration: new Date(Date.now() + lasts).toISOString() }));
    });
    await new Promise<void>((r) => role.listen(0, '127.0.0.1', r));
    const uri = `http://127.0.0.1:${(role.address() as { port: number }).port}/v1/credentials`;
    try {
      const find = credentialsFrom({ AWS_CONTAINER_CREDENTIALS_FULL_URI: uri, AWS_CONTAINER_AUTHORIZATION_TOKEN: 'Bearer of-the-task' });
      const both = await Promise.all([find(), find()]);
      expect(both.map((c) => c.accessKeyId)).toEqual(['role-1', 'role-1']);
      expect(both[0]).toMatchObject({ sessionToken: 't' });
      expect(asked).toBe(1);
      // Ones that run out within five minutes are renewed at the next request.
      lasts = 60_000;
      const short = credentialsFrom({ AWS_CONTAINER_CREDENTIALS_FULL_URI: uri, AWS_CONTAINER_AUTHORIZATION_TOKEN: 'Bearer of-the-task' });
      expect((await short()).accessKeyId).toBe('role-2');
      expect((await short()).accessKeyId).toBe('role-3');
      await expect(credentialsFrom({ AWS_CONTAINER_CREDENTIALS_FULL_URI: uri })()).rejects.toThrow('403');
    } finally {
      role.close();
    }
    expect(() => credentialsFrom({ AWS_CONTAINER_CREDENTIALS_FULL_URI: 'http://elsewhere.example/credentials' })).toThrow(/must use https/);
  });
});
