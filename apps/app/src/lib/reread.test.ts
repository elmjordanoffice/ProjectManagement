import { MutationCache, notifyManager, QueryCache, QueryClient, QueryObserver, type MutationKey, type QueryKey } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { describe, expect, it } from 'vitest';
import { rereadMatters, staysRead } from './reread';

/** What a page holds, the matters where nothing else is said, after a change under this name was kept. */
async function askedAgainAfter(mutationKey: MutationKey | undefined, held = ['matters', 'list']): Promise<boolean> {
  const qc: QueryClient = new QueryClient({ mutationCache: new MutationCache({ onSuccess: (_data, _sent, _context, change) => void rereadMatters(qc, change.options.mutationKey) }) });
  const key = [held, { type: 'query' }];
  qc.setQueryData(key, []);
  await qc.getMutationCache().build(qc, { mutationKey, mutationFn: async () => null }).execute(undefined);
  return qc.getQueryState(key)?.isInvalidated ?? false;
}

describe('what a change that is kept reads again', () => {
  it('asks again what needs the person, since almost anything they do can settle a matter or bring one', async () => {
    expect(await askedAgainAfter([['plan', 'updateTask']])).toBe(true);
    expect(await askedAgainAfter([['matters', 'putOff']])).toBe(true);
    expect(await askedAgainAfter(undefined)).toBe(true);
  });

  it('asks again what each project says of itself on a page of all of them', async () => {
    expect(await askedAgainAfter([['plan', 'updateTask']], ['today', 'project'])).toBe(true);
    expect(await askedAgainAfter([['today', 'ask']], ['today', 'project'])).toBe(true);
  });

  it('leaves what opening them all prepared to the page that is told where something was recorded', async () => {
    expect(await askedAgainAfter([['today', 'prepare']])).toBe(false);
    expect(await askedAgainAfter([['today', 'prepare']], ['today', 'project'])).toBe(false);
  });

  it('asks nothing after a change to the person’s own language, appearance or name', async () => {
    expect(await askedAgainAfter([['me', 'updatePreferences']])).toBe(false);
    expect(await askedAgainAfter([['me', 'updateProfile']])).toBe(false);
  });
});

describe('a page that is read again and gets no answer', () => {
  const refusal = (httpStatus: number) => new TRPCClientError('no', { result: { error: { message: 'no', code: -32000, data: { httpStatus } } } } as never);
  /** What a page on screen is told, in turn, while its question brings these answers one after another. */
  async function toldOf(answers: (string | Error)[], queryKey: QueryKey = ['standup']) {
    const qc = new QueryClient({ queryCache: new QueryCache({ onError: staysRead }) });
    const asks = answers[Symbol.iterator]();
    const page = new QueryObserver(qc, {
      queryKey,
      retry: false,
      queryFn: async () => {
        const answer = asks.next().value!;
        if (answer instanceof Error) throw answer;
        return answer;
      },
    });
    const told: string[] = [];
    // As `useQuery` hears it: a page looks at what stands once the change that it was told of is over.
    const look = () => {
      const { status, data, isFetching } = page.getCurrentResult();
      if (!isFetching) told.push(`${status}: ${data}`);
    };
    const stop = page.subscribe(notifyManager.batchCalls(look));
    for (const _ of answers) {
      await page.refetch();
      await new Promise((heard) => setTimeout(heard));
    }
    const { isStale } = page.getCurrentResult();
    stop();
    return { told, isStale };
  }

  it('stays as it is, never for a moment an error, and is asked again at the next look', async () => {
    const { told, isStale } = await toldOf(['Layla is stuck', new TypeError('Failed to fetch'), refusal(503), refusal(429)]);
    expect(new Set(told)).toEqual(new Set(['success: Layla is stuck']));
    expect(isStale).toBe(true);
    expect((await toldOf(['Layla is stuck', new TypeError('Failed to fetch'), 'Nobody is stuck'])).told.at(-1)).toBe('success: Nobody is stuck');
  });

  it('is an error where it never had an answer, and where the server now refuses it', async () => {
    expect((await toldOf([new TypeError('Failed to fetch')])).told.at(-1)).toBe('error: undefined');
    expect((await toldOf(['Layla is stuck', refusal(404)])).told.at(-1)).toBe('error: Layla is stuck');
    expect((await toldOf(['Layla is stuck', refusal(403)])).told.at(-1)).toBe('error: Layla is stuck');
  });

  it('hears that nobody could say who is signed in, whoever it was before', async () => {
    const who = [['me', 'get'], { type: 'query' }];
    expect((await toldOf(['Layla', refusal(503)], who)).told.at(-1)).toBe('error: Layla');
    expect((await toldOf(['Layla', new TypeError('Failed to fetch')], who)).told.at(-1)).toBe('error: Layla');
    expect((await toldOf(['Layla', refusal(503), 'Hana'], who)).told.at(-1)).toBe('success: Hana');
  });
});
