import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver, type QueryKey } from '@tanstack/react-query';
import { createTRPCClient, httpLink, TRPCClientError } from '@trpc/client';
import superjson from 'superjson';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';
import type { AppRouter } from '@almodeer/server/router';
import { freshenFromPlan, refreshFromPlan } from './refresh';
import { FileRefused } from '../lib/refusal';
import { rereadAfterRefusal, rereadMatters } from '../lib/reread';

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

describe('a change to the plan', () => {
  it('reads the pages of work in sprints again, with the plan', async () => {
    const keys: QueryKey[] = [...AGILE, trpc.plan.get.queryKey({ projectId })];
    for (const key of keys) qc.setQueryData(key, { kept: true });
    await refreshFromPlan(qc, trpc);
    for (const key of keys) expect(qc.getQueryState(key)?.isInvalidated, JSON.stringify(key)).toBe(true);
  });

  it('reads again how the work runs, so a conversion changes the pages offered and How the work runs at once', async () => {
    const keys: QueryKey[] = [trpc.projects.get.queryKey({ projectId }), trpc.approach.get.queryKey({ projectId })];
    for (const key of keys) qc.setQueryData(key, { kept: true });
    await refreshFromPlan(qc, trpc);
    for (const key of keys) expect(qc.getQueryState(key)?.isInvalidated, JSON.stringify(key)).toBe(true);
  });

  it('reads again who is on the project and who was invited, so somebody added can be given work at once', async () => {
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

  it('is read again after a change to the plan', async () => {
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

describe('a change that the server refused', () => {
  const board = trpc.sprints.board.queryKey({ projectId }) as unknown as QueryKey;
  const refusal = (code: string, httpStatus: number) =>
    new TRPCClientError(code, { result: { error: { code: -32000, message: code, data: { code, httpStatus } } } } as never);
  const readAgain = async (error: unknown, change?: string) => {
    const fresh = new QueryClient();
    fresh.setQueryData(board, { kept: true });
    await rereadAfterRefusal(fresh, error, change);
    return fresh.getQueryState(board)?.isInvalidated;
  };

  it.each([['changedElsewhere', 409], ['notAllowed', 403], ['notFound', 404], ['notWaiting', 400]])('reads what is on screen again, so it shows what is (%s)', async (code, status) => {
    expect(await readAgain(refusal(code, status))).toBe(true);
  });

  it('leaves the page as it is where the refusal is about what was sent, and where the fault is ours', async () => {
    const tooLong = JSON.stringify([{ code: 'too_big', origin: 'string', maximum: 300, path: ['name'], message: 'Too big' }]);
    for (const error of [refusal('signInRequired', 401), refusal('tooManyAtOnce', 429), new FileRefused('too_large', 413), refusal(tooLong, 400), refusal('internal', 500), new TypeError('Failed to fetch')]) {
      expect(await readAgain(error)).toBe(false);
    }
  });

  it('comes to rest where a page sends a change as it reads, and is refused it', async () => {
    for (const change of ['dates.prepare', 'conversation.keepPlace']) expect(await readAgain(refusal('projectArchived', 403), change)).toBe(false);
  });
});
