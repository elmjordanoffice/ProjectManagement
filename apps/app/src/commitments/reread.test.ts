import { expect, it } from 'vitest';
import { QueryClient, QueryObserver, type QueryKey } from '@tanstack/react-query';
import { createTRPCClient, httpLink } from '@trpc/client';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';
import superjson from 'superjson';
import type { AppRouter } from '@almodeer/server/router';
import { rereadCommitments } from './reread';

it('waits for the commitments that a page draws, and not for the drafts in the frame', async () => {
  const qc = new QueryClient();
  const trpc = createTRPCOptionsProxy<AppRouter>({ client: createTRPCClient<AppRouter>({ links: [httpLink({ url: 'http://localhost/trpc', transformer: superjson })] }), queryClient: qc });
  const projectId = '01a2309e-27e8-727b-948b-9670cde03c71';
  /** How often each was asked for. The drafts come the first time and never again. */
  const asked: string[] = [];
  const watched = (name: string, queryKey: QueryKey, again: () => Promise<unknown>) =>
    new QueryObserver(qc, { queryKey, queryFn: () => (asked.push(name), asked.filter((one) => one === name).length === 1 ? Promise.resolve('first') : again()) }).subscribe(() => undefined);
  const list = trpc.commitments.list.queryKey({ projectId });
  watched('list', list, () => Promise.resolve('second'));
  watched('drafts', trpc.commitments.drafts.queryKey({ projectId }), () => new Promise(() => undefined));
  await expect.poll(() => qc.isFetching()).toBe(0);
  await rereadCommitments(qc, trpc);
  expect(qc.getQueryData(list)).toBe('second');
  expect(asked).toEqual(['list', 'drafts', 'drafts', 'list']);
  qc.clear();
});
