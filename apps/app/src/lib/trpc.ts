import { createTRPCClient, httpBatchLink, splitLink, TRPCClientError } from '@trpc/client';
import { createTRPCContext } from '@trpc/tanstack-react-query';
import superjson from 'superjson';
import type { AppRouter } from '@almodeer/server/router';
import { CALLS_AT_ONCE } from '@almodeer/domain/callsAtOnce';
import { felt } from './felt';
import { heard } from './heard';
import { FileRefused, refusals } from './refusal';
import { request } from './request';

export const { TRPCProvider, useTRPC, useTRPCClient } = createTRPCContext<AppRouter>();

/** The organisation every request acts in. Kept outside React so the link can read it synchronously. */
let currentOrg: string | null = null;
export function setRequestOrg(orgId: string | null): void {
  currentOrg = orgId;
}

/** The organisation that is open, also for whoever asks long after a page was drawn. */
export const openOrg = (): string | null => currentOrg;

/** Headers that name the organisation, for plain HTTP requests made outside tRPC (uploads): `org`, or else the one that is open. */
export function orgHeaders(org = currentOrg): Record<string, string> {
  return org ? { 'x-almodeer-org': org } : {};
}

/** What the frame asks for round every page: the number beside Today, and where each project's go-live lands. */
const FRAME_ASKS: ReadonlySet<string> = new Set(['matters.list', 'status.finishes']);

/** Says of a request that nobody waits for it: the page stands there, and is brought up to what changed elsewhere (`catchUp.ts`). The server answers a few of these at a time, so that whoever opens or presses something goes before them. */
const NOBODY_WAITS = { 'x-almodeer-again': '1' };
let nobodyWaits = false;
/** Asks for what nobody waits for. */
export function askingAgain<T>(ask: () => T): T {
  nobodyWaits = true;
  try {
    return ask();
  } finally {
    nobodyWaits = false;
  }
}

/** What is asked for at once goes in one request, and no answer in it comes before the slowest. So the frame's go in a request of their own, and what nobody waits for in another, and a page never waits for them. `org` is for what belongs to one organisation, whichever is open. */
export function createClient(org?: string) {
  const together = (more?: Record<string, string>) =>
    httpBatchLink({
      url: '/trpc',
      maxItems: CALLS_AT_ONCE.person,
      transformer: superjson,
      headers: () => ({ ...orgHeaders(org), ...more }),
      fetch: (path, init) => request(String(path), init as RequestInit),
    });
  const theFrame = splitLink<AppRouter>({ condition: ({ path }) => FRAME_ASKS.has(path), true: together(), false: together() });
  return createTRPCClient<AppRouter>({ links: [felt(), heard(), refusals(), splitLink({ condition: () => nobodyWaits, true: together(NOBODY_WAITS), false: theFrame })] });
}

/** The API's error code for a failed request, for choosing the right message. */
export function errorCode(error: unknown): string | null {
  if (error instanceof FileRefused) return error.message;
  if (error instanceof TRPCClientError) {
    const data = error.data as { code?: string } | undefined;
    return error.message && /^[a-zA-Z]+$/.test(error.message) ? error.message : (data?.code ?? null);
  }
  return null;
}

export function httpStatus(error: unknown): number | null {
  if (error instanceof FileRefused) return error.status;
  if (error instanceof TRPCClientError) return (error.data as { httpStatus?: number } | undefined)?.httpStatus ?? null;
  return null;
}

/** Nothing was decided about what was asked: it took too long, or there was too much at once. */
const UNDECIDED: ReadonlySet<number> = new Set([408, 425, 429]);

/** The server heard what was asked and said no: the record is gone, it isn't the person's, or it can't be done. Asked once more, it says no again. */
export function refused(error: unknown): boolean {
  const status = httpStatus(error);
  return status !== null && status >= 400 && status < 500 && !UNDECIDED.has(status);
}
