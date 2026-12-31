import { createTRPCClient, httpBatchLink, splitLink, TRPCClientError } from '@trpc/client';
import { createTRPCContext } from '@trpc/tanstack-react-query';
import superjson from 'superjson';
import type { AppRouter } from '@almodeer/server/router';
import { API_URL } from './config';
import { felt } from './felt';
import { heard } from './heard';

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

/** What is asked for at once goes in one request, and no answer in it comes before the slowest. So the frame's go in a request of their own, and a page never waits for them. `org` is for what belongs to one organisation, whichever is open. */
export function createClient(org?: string) {
  const together = () =>
    httpBatchLink({
      url: `${API_URL}/trpc`,
      transformer: superjson,
      headers: () => orgHeaders(org),
      fetch: (url, init) => fetch(url, { ...(init as RequestInit), credentials: 'include' }),
    });
  return createTRPCClient<AppRouter>({ links: [felt(), heard(), splitLink({ condition: ({ path }) => FRAME_ASKS.has(path), true: together(), false: together() })] });
}

/** The API's error code for a failed request, for choosing the right message. */
export function errorCode(error: unknown): string | null {
  if (error instanceof TRPCClientError) {
    const data = error.data as { code?: string } | undefined;
    return error.message && /^[a-zA-Z]+$/.test(error.message) ? error.message : (data?.code ?? null);
  }
  return null;
}

export function httpStatus(error: unknown): number | null {
  if (error instanceof TRPCClientError) return (error.data as { httpStatus?: number } | undefined)?.httpStatus ?? null;
  return null;
}
