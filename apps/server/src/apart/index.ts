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
import { UNREAD, type Answer, type Readers } from './readers';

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
};
/** How often a reading under way is looked at, and how long the thread is kept for the next file. */
const LOOK_MS = 100;
const IDLE_MS = 30_000;

let thread: Worker | null = null;
let idle: NodeJS.Timeout | undefined;

function opened(): Worker {
  clearTimeout(idle);
  if (thread) return thread;
  // From its source in development and in tests, and beside the server's own bundle in the image (scripts/build.ts).
  const source = import.meta.url.endsWith('.ts');
  const made = new Worker(new URL(source ? './thread.ts' : './apart.js', import.meta.url), {
    resourceLimits: { maxOldGenerationSizeMb: READING.heapMb },
    ...(source ? { execArgv: ['--import', pathToFileURL(createRequire(import.meta.url).resolve('tsx')).href] } : {}),
  });
  made.once('exit', () => {
    if (thread === made) thread = null;
  });
  return (thread = made);
}

const oneAtATime = inTurns(1);

/** Reads a file with one of the readers. One that had to be stopped is answered as one that can't be read. */
export function readApart<K extends keyof Readers>(reader: K, ...given: Parameters<Readers[K]>): Promise<Answer<K>> {
  return oneAtATime(async () => {
    const at = opened();
    at.ref();
    const began = performance.now();
    const held = process.memoryUsage.rss();
    let look: NodeJS.Timeout | undefined;
    let done: (said: { answer: Answer<K> } | { failed: { error: string; code?: string } }) => void = () => undefined;
    const broke = (error: Error) => done({ failed: { error: error.name, code: (error as { code?: string }).code } });
    const left = () => done({ failed: { error: 'Ended' } });
    try {
      const said = await new Promise<Parameters<typeof done>[0]>((resolve) => {
        done = resolve;
        at.once('message', done);
        at.once('error', broke);
        at.once('exit', left);
        look = setInterval(() => {
          const over = performance.now() - began > READING.ms ? 'time' : process.memoryUsage.rss() - held > READING.growsMb * MB ? 'memory' : null;
          if (over) done({ failed: { error: 'Stopped', code: over } });
        }, LOOK_MS);
        at.postMessage({ reader, given });
      });
      if ('answer' in said) return said.answer;
      log('warn', 'file.not_read', { reader, size: given[0].byteLength, ms: Math.round(performance.now() - began), ...said.failed });
      // Whatever it was doing ends with it, and the next file gets a new thread.
      if (thread === at) thread = null;
      await at.terminate();
      return UNREAD[reader];
    } finally {
      clearInterval(look);
      at.off('message', done);
      at.off('error', broke);
      at.off('exit', left);
      at.unref();
      if (thread === at) {
        idle = setTimeout(() => void at.terminate(), IDLE_MS);
        idle.unref();
      }
    }
  });
}
