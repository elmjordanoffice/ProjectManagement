import { MutationCache, QueryClient, type MutationKey } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { rereadMatters } from './reread';

/** The matters a page holds, after a change under this name was kept. */
async function askedAgainAfter(mutationKey: MutationKey | undefined): Promise<boolean> {
  const qc: QueryClient = new QueryClient({ mutationCache: new MutationCache({ onSuccess: (_data, _sent, _context, change) => void rereadMatters(qc, change.options.mutationKey) }) });
  const key = [['matters', 'list'], { type: 'query' }];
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

  it('asks nothing after a change to the person’s own language, appearance or name', async () => {
    expect(await askedAgainAfter([['me', 'updatePreferences']])).toBe(false);
    expect(await askedAgainAfter([['me', 'updateProfile']])).toBe(false);
  });
});
