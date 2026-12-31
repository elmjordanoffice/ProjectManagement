import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { dropFetch, freshen } from './freshen';

describe('fetching again after a change on the server', () => {
  it('replaces a first fetch already on its way, which read the data before the change', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let server: string[] = [];
    // The answer is read at once but arrives late, as a batch of queries sent while a page opens does.
    const queryFn = () => {
      const read = [...server];
      return new Promise<string[]>((resolve) => setTimeout(() => resolve(read), 30));
    };
    const observer = new QueryObserver(qc, { queryKey: ['outgoing', 'list'], queryFn });
    const unsubscribe = observer.subscribe(() => undefined);
    // The server composes a draft while the page's first answer is on its way, and says so.
    server = ['draft'];
    await freshen(qc, [{ queryKey: ['outgoing'] }]);
    await vi.waitFor(() => expect(qc.getQueryState(['outgoing', 'list'])?.fetchStatus).toBe('idle'));
    expect(qc.getQueryData(['outgoing', 'list'])).toEqual(['draft']);
    unsubscribe();
  });
});

describe('putting the answer to a change in the place of what a query holds', () => {
  /** A page that opens while something goes up: its first question was answered before that arrived, and the answer comes after. */
  const opens = (held?: string[]) => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    if (held) qc.setQueryData(['kept'], held);
    let late!: (read: string[] | null) => void;
    const observer = new QueryObserver<string[] | null>(qc, { queryKey: ['kept'], queryFn: () => new Promise((resolve) => (late = resolve)), staleTime: 0 });
    const close = observer.subscribe(() => undefined);
    return { qc, close, says: () => observer.getCurrentResult().data, late: async (read: string[] | null) => (late(read), new Promise<void>((then) => setTimeout(then, 5))) };
  };

  it.each([['its first question', undefined], ['a question asked again', ['contract']]])('keeps the answer when %s is answered after it, with what was so before', async (_, held) => {
    const page = opens(held);
    dropFetch(page.qc, ['kept']);
    page.qc.setQueryData(['kept'], ['contract', 'annex']);
    expect(page.says()).toEqual(['contract', 'annex']);
    await page.late(held ?? null);
    expect(page.says()).toEqual(['contract', 'annex']);
    expect(page.qc.getQueryState(['kept'])).toMatchObject({ status: 'success', fetchStatus: 'idle' });
    page.close();
  });
});
