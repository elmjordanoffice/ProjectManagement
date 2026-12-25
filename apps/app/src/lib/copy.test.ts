import { QueryClient } from '@tanstack/react-query';
import { persistQueryClientRestore, persistQueryClientSave } from '@tanstack/react-query-persist-client';
import { TRPCClientError } from '@trpc/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

/** The device: what the app keeps on it is there when it is opened again, and all that it holds in memory is not. */
const pages = new Map<string, string>();
const names = new Map<string, string>();
const store = { get length() { return names.size; }, key: (i: number) => [...names.keys()][i] ?? null, getItem: (key: string) => names.get(key) ?? null, setItem: (key: string, value: string) => void names.set(key, value), removeItem: (key: string) => void names.delete(key) };

const WHO = [['me', 'get'], { type: 'query' }];
const PLAN = [['plan', 'get'], { type: 'query' }];
const layla = { user: { id: 'layla' } };
const refusal = (httpStatus: number) => new TRPCClientError('no', { result: { error: { message: 'no', code: -32000, data: { httpStatus } } } } as never);

/** The app is opened. */
async function open() {
  vi.resetModules();
  vi.stubGlobal('localStorage', store);
  vi.doMock('./kv', () => ({ kv: { available: true, getItem: async (key: string) => pages.get(key) ?? null, setItem: async (key: string, value: string) => void pages.set(key, value), removeItem: async (key: string) => void pages.delete(key) } }));
  const { queryClient, persister, shouldPersist, keepFor } = await import('./query');
  const of = { queryClient: queryClient as QueryClient, persister: persister! };
  await persistQueryClientRestore(of);
  return {
    queryClient,
    keepFor,
    ask: (answer: () => Promise<unknown>) => queryClient.fetchQuery({ queryKey: WHO, queryFn: answer, retry: false, staleTime: 0 }).catch(() => undefined),
    keep: () => persistQueryClientSave({ ...of, dehydrateOptions: { shouldDehydrateQuery: shouldPersist } }),
  };
}

beforeEach(() => (pages.clear(), names.clear()));
afterEach(() => vi.unstubAllGlobals());

/** Layla reads the plan, and then the app asks once more who is signed in. What is there when it is opened again. */
async function openedAgainAfter(answer: () => Promise<unknown>) {
  const app = await open();
  await app.ask(async () => layla);
  await app.keepFor('layla');
  app.queryClient.setQueryData(PLAN, { tasks: 164 });
  await app.ask(answer);
  await app.keep();
  const { queryClient } = await open();
  return { who: queryClient.getQueryState(WHO), plan: queryClient.getQueryData(PLAN) };
}

it('opens on the pages it kept, and knows whose they are, after a check of who is signed in that got no answer', async () => {
  for (const lost of [new TypeError('Failed to fetch'), refusal(503)]) {
    const { who, plan } = await openedAgainAfter(() => Promise.reject(lost));
    expect(plan).toEqual({ tasks: 164 });
    // As the server said it last: the failure isn't told once more, before anything was asked.
    expect(who).toMatchObject({ data: layla, status: 'success', error: null });
  }
});

it('doesn’t keep the account once the server has said that nobody is signed in', async () => {
  expect((await openedAgainAfter(() => Promise.reject(refusal(401)))).who).toBeUndefined();
});
