/**
 * Reads what people send apart from the server's own work (docs/architecture.md section 9). Taking a file
 * to pieces keeps a processor busy from the first byte to the last, and a made-up file can ask for minutes
 * and gigabytes. So it is done in a thread of its own, one file at a time: everybody else is answered
 * meanwhile, and a reading that takes more time or memory than any true file needs is ended alone.
 */
import { createRequire } from 'node:module';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { inTurns } from '../conversation/turns';
import { log } from '../logger';
import { readers, UNREAD, type Answer, type Readers } from './readers';

const MB = 1024 * 1024;
/** The memory this server has: its container's, where one sets less than the machine holds. */
const ROOM = Math.min(os.totalmem(), process.constrainedMemory() || Infinity) / MB;
const between = (least: number, n: number, most: number) => Math.round(Math.min(most, Math.max(least, n)));

export const READING = {
  /** 600 pages take some ten seconds, and a small server may give the thread a tenth of a processor. */
  ms: 3 * 60_000,
  /** What the thread may hold of its own, and what the server may grow by meanwhile, which counts the files unpacked too. */
  heapMb: between(160, ROOM / 3, 768),
  growsMb: between(256, ROOM / 2, 1536),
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
  made.once('exit', () => {
    if (kept === made) kept = null;
  });
  return (kept = made);
}

/** Keeps a thread for the next file without keeping the server up for it, or ends it. */
async function leave(at: Worker, light: boolean): Promise<void> {
  if (light && kept === at) {
    at.unref();
    idle = setTimeout(() => void at.terminate(), IDLE_MS);
    idle.unref();
    return;
  }
  if (kept === at) kept = null;
  await at.terminate();
}

type Said<K extends keyof Readers> = { answer: Answer<K>; grew: number } | { failed: { error: string; code?: string } };
const oneAtATime = inTurns(1);

/** Reads a file with one of the readers. One that had to be stopped is answered as one that can't be read. */
export function readApart<K extends keyof Readers>(reader: K, ...given: Parameters<Readers[K]>): Promise<Answer<K> | (typeof UNREAD)[K]> {
  return oneAtATime(async (): Promise<Answer<K> | (typeof UNREAD)[K]> => {
    const began = performance.now();
    const held = process.memoryUsage.rss();
    const at = thread();
    at.ref();
    let look: NodeJS.Timeout | undefined;
    let done: (said: Said<K>) => void = () => undefined;
    const broke = (error: Error & { code?: string }) => done({ failed: { error: error.name, code: error.code } });
    const left = () => done({ failed: { error: 'Ended' } });
    let light = false;
    try {
      const said = await new Promise<Said<K>>((resolve) => {
        done = resolve;
        at.once('message', done);
        at.once('error', broke);
        at.once('exit', left);
        look = setInterval(() => {
          const holds = process.memoryUsage.rss();
          const over = performance.now() - began > READING.ms ? 'time' : holds - held > READING.growsMb * MB || holds > READING.mostMb * MB ? 'memory' : null;
          if (over) done({ failed: { error: 'Stopped', code: over } });
        }, LOOK_MS);
        at.postMessage({ reader, given });
      });
      if ('answer' in said) {
        light = said.grew < LIGHT_MB * MB;
        return said.answer;
      }
      log('warn', 'file.not_read', { reader, size: given[0] instanceof Uint8Array ? given[0].byteLength : undefined, ms: Math.round(performance.now() - began), ...said.failed });
      return UNREAD[reader];
    } finally {
      clearInterval(look);
      at.off('message', done);
      at.off('error', broke);
      at.off('exit', left);
      await leave(at, light);
    }
  });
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
