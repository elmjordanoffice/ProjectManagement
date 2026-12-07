import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { freshen } from './freshen';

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
