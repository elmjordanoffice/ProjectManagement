import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver, type QueryKey } from '@tanstack/react-query';
import { createTRPCClient, httpLink, TRPCClientError } from '@trpc/client';
import superjson from 'superjson';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';
import type { AppRouter } from '@almodeer/server/router';
import { freshenFromPlan, refreshFromPlan } from './refresh';
import { rereadAfterConflict, rereadMatters } from '../lib/reread';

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

  it('reads again who is on the project and who was invited, so somebody added by a colleague can be given work at once', async () => {
    const keys: QueryKey[] = [trpc.projects.people.queryKey({ projectId }), trpc.invitations.list.queryKey({ projectId })];
    for (const key of keys) qc.setQueryData(key, { kept: true });
    await refreshFromPlan(qc, trpc);
    for (const key of keys) expect(qc.getQueryState(key)?.isInvalidated, JSON.stringify(key)).toBe(true);
  });
});

describe('two changes one after the other, as when Undo is pressed twice', () => {
  it('leaves what stands after the second, though an answer from between them comes last', async () => {
    const own = new QueryClient();
    let people = ['Yousef', 'Tariq'];
    const late: (() => void)[] = [];
    // The server reads at once, and its first two answers arrive after all others.
    const queryFn = () => {
      const read = [...people];
      return late.length < 2 ? new Promise<string[]>((resolve) => late.push(() => resolve(read))) : Promise.resolve(read);
    };
    const queryKey = trpc.tasks.pathKey();
    const stop = new QueryObserver<string[]>(own, { queryKey, queryFn }).subscribe(() => undefined);
    people = ['Yousef', 'Sami'];
    void freshenFromPlan(own, trpc);
    await vi.waitFor(() => expect(late).toHaveLength(2));
    people = ['Yousef'];
    await freshenFromPlan(own, trpc);
    for (const come of late) come();
    await new Promise((over) => setTimeout(over, 20));
    expect(own.getQueryData(queryKey)).toEqual(['Yousef']);
    stop();
  });
});

describe('what needs the person, whose number stands in the frame', () => {
  const matters = trpc.matters.list.queryKey({ projectId });

  it('is read again when the plan’s channel says that the project changed', async () => {
    qc.setQueryData(matters as QueryKey, { kept: true });
    await refreshFromPlan(qc, trpc);
    expect(qc.getQueryState(matters)?.isInvalidated).toBe(true);
  });

  it('is read again after a change of the person’s own, and nothing else is', async () => {
    const fresh = new QueryClient();
    const plan = trpc.plan.get.queryKey({ projectId });
    for (const key of [matters, plan] as QueryKey[]) fresh.setQueryData(key, { kept: true });
    await rereadMatters(fresh);
    expect(fresh.getQueryState(matters)?.isInvalidated).toBe(true);
    expect(fresh.getQueryState(plan)?.isInvalidated).toBe(false);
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
