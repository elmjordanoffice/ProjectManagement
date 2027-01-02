/** The thread that files are read in: one file at a time, as `readApart` (./index.ts) hands them over. */
import { parentPort } from 'node:worker_threads';
import { fault } from '../logger';
import { readers, type Readers } from './readers';

const began = process.memoryUsage().heapTotal;

parentPort!.on('message', async ({ reader, given }: { reader: keyof Readers; given: unknown[] }) => {
  try {
    const answer = await (readers[reader] as (...given: unknown[]) => unknown)(...given);
    // What this thread has come to hold beside what it began with: its own, whatever the rest of the server holds.
    parentPort!.postMessage({ answer, grew: process.memoryUsage().heapTotal - began });
  } catch (error) {
    parentPort!.postMessage({ failed: fault(error) });
  }
});
