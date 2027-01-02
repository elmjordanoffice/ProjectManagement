/**
 * The server's memory, and the work that takes much of it (docs/architecture.md section 9). A page that is printed, a
 * file that is looked into and a preview that is drawn each take a hundred megabytes or more for a moment. Together they
 * could take more than the server has, and its host would end it, with everybody in it. So they share one line.
 */
import os from 'node:os';
import { Line } from './line';

export const MB = 1024 * 1024;

/** The memory this server has, in megabytes: its container's, where one sets less than the machine holds. */
export const ROOM_MB = Math.min(os.totalmem(), process.constrainedMemory() || Infinity) / MB;

/** A share of it, within what the work needs at the least and what it can use at the most. */
export const between = (least: number, n: number, most: number) => Math.round(Math.min(most, Math.max(least, n)));

/** What is left for such work beside the server itself and the files that are on their way in (received.ts). */
export const HEAVY_MB = between(190, ROOM_MB - 320, 4096);
const line = new Line({ room: HEAVY_MB, each: 30, all: 200 });

export type Heavy = 'paper' | 'reading' | 'preview' | 'package' | 'storing';
/** What a kind of work keeps for the next of its kind, a browser or a thread, and how it is ended. */
const kept = new Map<() => Promise<void>, Heavy>();
/** Says that something is kept from now on. What it gives says that it is no more. */
export function keptFor(kind: Heavy, end: () => Promise<void>): () => void {
  kept.set(end, kind);
  return () => void kept.delete(end);
}

/** How long work waits that nobody stands by for. */
export const IN_ITS_TIME_MS = 15 * 60_000;

/**
 * Does work that takes `mb` megabytes in its turn. Work that needs half of the room or more first has what other kinds
 * keep given up. Throws Busy when its turn doesn't come within `waitMs`.
 */
export const inTheRoom = <T>(kind: Heavy, who: string, mb: number, waitMs: number, work: () => Promise<T>): Promise<T> =>
  line.take(who, mb, waitMs, async () => {
    if (mb >= HEAVY_MB / 2) await Promise.all([...kept].map(([end, its]) => (its === kind ? undefined : end())));
    return work();
  });

/** Gives the bytes of a file back at once. They would be found to be unused only some time later, and a few large files fill the server until then. */
export function letGo(bytes: Uint8Array): void {
  if (bytes.byteLength > 0 && bytes.byteLength === bytes.buffer.byteLength) (bytes.buffer as ArrayBuffer & { transfer: (length: number) => ArrayBuffer }).transfer(0);
}
