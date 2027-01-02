/**
 * Reads what people send apart from the server's own work (docs/architecture.md section 9). Taking a file
 * to pieces keeps a processor busy from the first byte to the last, and a made-up file can ask for minutes
 * and gigabytes. So it is done in a thread of its own, one file at a time: everybody else is answered
 * meanwhile, and a reading that takes more time or memory than any true file needs is ended alone.
 */
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import type { Tx } from '@almodeer/db';
import { MAX_BYTES } from '@almodeer/documents';
import { inTurns } from '../conversation/turns';
import { Busy } from '../line';
import { log } from '../logger';
import type { FileStore } from '../files';
import { between, IN_ITS_TIME_MS, inTheRoom, keptFor, letGo, MB, ROOM_MB as ROOM } from '../memory';
import { readers, UNREAD, type Answer, type Readers } from './readers';

export const READING = {
  /** 600 pages take some ten seconds, and a small server may give the thread a tenth of a processor. */
  ms: 3 * 60_000,
  /** And how much of a processor's time the longest true file needs. A thread that came to less in all that while was kept from its work by others. */
  worksMs: 10_000,
  /** What the thread may hold of its own, and what the server may grow by meanwhile, which counts the files unpacked too. */
  heapMb: between(160, ROOM / 3, 768),
  growsMb: between(256, ROOM / 2, 1536),
  /** What a thread takes beside the file it reads, which it has a copy of. */
  takesMb: 120,
  /** And what the server may hold altogether, wherever it began: a little less than what its host ends it for. */
  mostMb: Math.round(ROOM * 0.9),
};
/** How often a reading under way is looked at. */
const LOOK_MS = 50;
/** A thread is kept this long for the next file, unless a file has made it hold more than this: then it ends at once and gives all of it back. */
const IDLE_MS = 30_000;
const LIGHT_MB = 48;

let kept: Worker | null = null;
let idle: NodeJS.Timeout | undefined;

/** From its source in development and in tests, and beside the server's own bundle in the image (scripts/build.ts). */
function thread(): Worker {
  clearTimeout(idle);
  if (kept) return kept;
  const source = import.meta.url.endsWith('.ts');
  const made = new Worker(new URL(source ? './thread.ts' : './apart.js', import.meta.url), {
    resourceLimits: { maxOldGenerationSizeMb: READING.heapMb, maxYoungGenerationSizeMb: 24 },
    ...(source ? { execArgv: ['--import', pathToFileURL(createRequire(import.meta.url).resolve('tsx')).href] } : {}),
  });
  const given = keptFor('reading', async () => void (reading || (await end(made))));
  made.once('exit', () => {
    given();
    if (kept === made) kept = null;
  });
  return (kept = made);
}

/** Ends a thread. It takes a moment to be gone, and the next file gets one of its own from now on. */
function end(at: Worker): Promise<number> {
  if (kept === at) kept = null;
  return at.terminate();
}

/** What a thread has had of a processor so far, in milliseconds. Null where it doesn't say at once. */
async function workedMs(at: Worker): Promise<number | null> {
  try {
    const used = await Promise.race([at.cpuUsage(), new Promise<null>((resolve) => setTimeout(() => resolve(null), 500).unref())]);
    return used && (used.user + used.system) / 1000;
  } catch {
    return null;
  }
}

/** Keeps a thread for the next file without keeping the server up for it, or ends it. */
async function leave(at: Worker, light: boolean): Promise<void> {
  if (light && kept === at) {
    at.unref();
    idle = setTimeout(() => void end(at), IDLE_MS);
    idle.unref();
    return;
  }
  await end(at);
}

type Said<K extends keyof Readers> = { answer: Answer<K>; grew: number } | { failed: { error: string; code?: string } };
const oneAtATime = inTurns(1);
/** Whether the kept thread is reading. */
let reading = false;
const WAIT_MS = 2 * 60_000;

/** Reads a file with one of the readers. One that had to be stopped for what it took is answered as one that can't be read. Throws Busy where the server had no room or no time for it. */
export function readApart<K extends keyof Readers>(reader: K, ...given: Parameters<Readers[K]>): Promise<Answer<K> | (typeof UNREAD)[K]> {
  const [file] = given;
  const takes = READING.takesMb + (file instanceof Uint8Array ? file.byteLength / MB : 0);
  const read = () => oneAtATime(() => readNow(reader, given, takes));
  // Words take little, and are often read with a connection to the database at hand.
  return file instanceof Uint8Array ? inTheRoom('reading', 'reading', takes, WAIT_MS, read) : read();
}

const turnForKept = <T>(waitMs: number, work: () => Promise<T>): Promise<T> => inTheRoom('reading', 'reading', READING.takesMb + 2 * (MAX_BYTES / MB), waitMs, work);

/** As `ctx.run`, for work that reads a kept file on its way. Its turn comes first and its connection to the database after it, or whoever waits for a turn would hold one. */
export const runReading = <T>(ctx: { run: <R>(work: (tx: Tx) => Promise<R>) => Promise<R> }, work: (tx: Tx) => Promise<T>): Promise<T> => turnForKept(WAIT_MS, () => ctx.run(work));

/** As readApart, for a file that is kept: it is taken out of the store when its turn has come, and given back once it is read. */
export const readKept = <K extends 'document' | 'archived'>(reader: K, files: FileStore, key: string): Promise<Answer<K> | (typeof UNREAD)[K]> =>
  turnForKept(IN_ITS_TIME_MS, async () => {
    const bytes = await files.get(key);
    try {
      return await (readApart as (reader: K, bytes: Uint8Array) => Promise<Answer<K> | (typeof UNREAD)[K]>)(reader, bytes);
    } finally {
      letGo(bytes);
    }
  });

async function readNow<K extends keyof Readers>(reader: K, given: Parameters<Readers[K]>, takes: number): Promise<Answer<K> | (typeof UNREAD)[K]> {
  reading = true;
  const began = performance.now();
  const held = process.memoryUsage.rss();
  const at = thread();
  at.ref();
  let look: NodeJS.Timeout | undefined;
  let done: (said: Said<K>) => void = () => undefined;
  // What a file does to a thread comes as an error. One that never began, or is gone without a word, is the server's own doing.
  const broke = (error: Error & { code?: string }) => done({ failed: { error: error.name, code: error.code === 'ERR_WORKER_INIT_FAILED' ? 'busy' : error.code } });
  const left = () => done({ failed: { error: 'Ended', code: 'busy' } });
  const workedBefore = workedMs(at);
  let light = false;
  let late = false;
  try {
    const said = await new Promise<Said<K>>((resolve) => {
      done = resolve;
      at.once('message', done);
      at.once('error', broke);
      at.once('exit', left);
      look = setInterval(() => {
        const holds = process.memoryUsage.rss();
        const grew = (holds - held) / MB;
        const full = holds > READING.mostMb * MB;
        const over = grew > READING.growsMb || (full && grew > takes) ? 'memory' : full ? 'busy' : null;
        if (over) done({ failed: { error: 'Stopped', code: over } });
        else if (!late && performance.now() - began > READING.ms) {
          late = true;
          void Promise.all([workedMs(at), workedBefore]).then(([now, before]) => done({ failed: { error: 'Stopped', code: now !== null && now - (before ?? 0) < READING.worksMs ? 'busy' : 'time' } }));
        }
      }, LOOK_MS);
      // The thread's own copy of a file, which it gives to whoever reads it.
      const own = given.map((one) => (one instanceof Uint8Array ? new Uint8Array(one) : one));
      at.postMessage({ reader, given: own }, own.flatMap((one) => (one instanceof Uint8Array ? [one.buffer] : [])));
    });
    if ('answer' in said) {
      light = said.grew < LIGHT_MB * MB;
      return said.answer;
    }
    log('warn', 'file.not_read', { reader, size: given[0] instanceof Uint8Array ? given[0].byteLength : undefined, ms: Math.round(performance.now() - began), ...said.failed });
    // A file isn't to blame for a full server when it took no more than its turn has room for, nor for a thread that had no time to read it: whoever sent it may try again.
    if (said.failed.code === 'busy') throw new Busy();
    return UNREAD[reader];
  } finally {
    clearInterval(look);
    at.off('message', done);
    at.off('error', broke);
    at.off('exit', left);
    await leave(at, light);
    reading = false;
  }
}

/** Words up to these letters, some thirty pages, are looked through at once: it takes less than handing them over. */
const SHORT = 100_000;
type Words = 'contract' | 'dates';

/** Said where looking through the words had to be stopped. */
export class NotLookedThrough extends Error {}

/** Looks through the words of a contract with one of the readers, apart where they are long. */
export async function lookThrough<K extends Words>(reader: K, letters: number, ...given: Parameters<Readers[K]>): Promise<Extract<Answer<K>, { ok: true }>['says']> {
  const read = letters > SHORT ? await readApart(reader, ...given) : (readers[reader] as (...given: unknown[]) => Answer<K>)(...given);
  if (!read.ok) throw new NotLookedThrough(reader);
  return read.says;
}
