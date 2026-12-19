import { describe, expect, it } from 'vitest';
import { QueryClient, type QueryKey } from '@tanstack/react-query';
import { createTRPCClient, httpLink, TRPCClientError } from '@trpc/client';
import superjson from 'superjson';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';
import type { AppRouter } from '@almodeer/server/router';
import { refreshFromPlan } from './refresh';
import { rereadAfterConflict } from '../lib/conflict';

const qc = new QueryClient();
const client = createTRPCClient<AppRouter>({ links: [httpLink({ url: 'http://localhost/trpc', transformer: superjson })] });
const trpc = createTRPCOptionsProxy<AppRouter>({ client, queryClient: qc });
const projectId = '01a2309e-27e8-727b-948b-9670cde03c71';

/** The pages of work in sprints, as each keeps its answer. */
const AGILE: QueryKey[] = [
  trpc.backlog.page.queryKey({ projectId }),
  trpc.sprints.current.queryKey({ projectId }),
  trpc.flow.board.queryKey({ projectId }),
  trpc.flow.charts.queryKey({ projectId }),
  trpc.releases.get.queryKey({ projectId, number: 1 }),
  trpc.standup.summary.queryKey({ projectId }),
  trpc.sprintReview.get.queryKey({ projectId, number: 4 }),
  trpc.retrospective.get.queryKey({ projectId, number: 4 }),
  trpc.agileCharts.releases.queryKey({ projectId }),
  trpc.sprintMoments.today.queryKey({ projectId }),
];

describe('a change on the server, announced on the plan’s channel', () => {
  it('reads the pages of work in sprints again, with the plan', async () => {
    const keys: QueryKey[] = [...AGILE, trpc.plan.get.queryKey({ projectId })];
    for (const key of keys) qc.setQueryData(key, { kept: true });
    await refreshFromPlan(qc, trpc);
    for (const key of keys) expect(qc.getQueryState(key)?.isInvalidated, JSON.stringify(key)).toBe(true);
  });

  it('reads again how the work runs, so a conversion made by someone else changes the pages offered and How the work runs at once', async () => {
    const keys: QueryKey[] = [trpc.projects.get.queryKey({ projectId }), trpc.approach.get.queryKey({ projectId })];
    for (const key of keys) qc.setQueryData(key, { kept: true });
    await refreshFromPlan(qc, trpc);
    for (const key of keys) expect(qc.getQueryState(key)?.isInvalidated, JSON.stringify(key)).toBe(true);
  });
});

describe('a change refused because someone changed the record meanwhile', () => {
  const board = trpc.sprints.board.queryKey({ projectId }) as unknown as QueryKey;
  const refusal = (code: string, httpStatus: number) =>
    new TRPCClientError(code, { result: { error: { code: -32000, message: code, data: { code, httpStatus } } } } as never);

  it('reads what is on screen again, so it shows what changed', async () => {
    const fresh = new QueryClient();
    fresh.setQueryData(board, { kept: true });
    await rereadAfterConflict(fresh, refusal('changedElsewhere', 409));
    expect(fresh.getQueryState(board)?.isInvalidated).toBe(true);
  });

  it('leaves the page as it is after any other refusal', async () => {
    const fresh = new QueryClient();
    fresh.setQueryData(board, { kept: true });
    await rereadAfterConflict(fresh, refusal('notAllowed', 403));
    expect(fresh.getQueryState(board)?.isInvalidated).toBe(false);
  });
});
