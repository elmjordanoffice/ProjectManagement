import { createTRPCClient, httpBatchLink, TRPCClientError } from '@trpc/client';
import { createTRPCContext } from '@trpc/tanstack-react-query';
import superjson from 'superjson';
import type { AppRouter } from '@almodeer/server/router';
import { API_URL } from './config';

export const { TRPCProvider, useTRPC, useTRPCClient } = createTRPCContext<AppRouter>();

/** The organisation every request acts in. Kept outside React so the link can read it synchronously. */
let currentOrg: string | null = null;
export function setRequestOrg(orgId: string | null): void {
  currentOrg = orgId;
}

/** Headers that name the organisation, for plain HTTP requests made outside tRPC (uploads). */
export function orgHeaders(): Record<string, string> {
  return currentOrg ? { 'x-almodeer-org': currentOrg } : {};
}

export function createClient() {
  return createTRPCClient<AppRouter>({
    links: [
      httpBatchLink({
        url: `${API_URL}/trpc`,
        transformer: superjson,
        headers: orgHeaders,
        fetch: (url, init) => fetch(url, { ...(init as RequestInit), credentials: 'include' }),
      }),
    ],
  });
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
