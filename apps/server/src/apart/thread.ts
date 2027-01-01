/** The thread that files are read in: one file at a time, as `readApart` (./index.ts) hands them over. */
import { parentPort } from 'node:worker_threads';
import { fault } from '../logger';
import { readers, type Readers } from './readers';

parentPort!.on('message', async ({ reader, given }: { reader: keyof Readers; given: unknown[] }) => {
  try {
    parentPort!.postMessage({ answer: await (readers[reader] as (...given: unknown[]) => unknown)(...given) });
  } catch (error) {
    parentPort!.postMessage({ failed: fault(error) });
  }
});
