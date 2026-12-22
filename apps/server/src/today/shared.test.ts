import { describe, expect, it } from 'vitest';
import { sharedLoad, withSharedLoads } from './shared';

const LAYLA = { userId: 'layla', orgId: 'demo' };

/** A load that counts how often it was made, and gives each making its own answer. */
function counted() {
  let made = 0;
  return {
    load: () => Promise.resolve({ made: ++made }),
    get made() {
      return made;
    },
  };
}

describe('loads shared within one digest (docs/one-today.md section 8.2)', () => {
  it('a load read as the scope’s person is made once in the scope, and the same value handed to each caller', async () => {
    const plan = counted();
    const [a, b] = await withSharedLoads(LAYLA, async () => [await sharedLoad({ userId: 'layla' }, 'plan:qpp', plan.load), await sharedLoad({ userId: 'layla' }, 'plan:qpp', plan.load)]);
    expect(plan.made).toBe(1);
    expect(b).toBe(a);
  });

  it('is never shared with another person, nor in another organisation', async () => {
    const plan = counted();
    await withSharedLoads(LAYLA, async () => {
      const mine = await sharedLoad({ userId: 'layla' }, 'plan:qpp', plan.load);
      // The same key read as Hana, or as Layla in another organisation, is made afresh each time and never kept.
      const hanas = await sharedLoad({ userId: 'hana' }, 'plan:qpp', plan.load);
      const again = await sharedLoad({ userId: 'hana' }, 'plan:qpp', plan.load);
      const elsewhere = await sharedLoad({ userId: 'layla', orgId: 'other' }, 'plan:qpp', plan.load);
      expect([mine.made, hanas.made, again.made, elsewhere.made]).toEqual([1, 2, 3, 4]);
      // And what Hana's read made is not what Layla is handed next.
      expect(await sharedLoad({ userId: 'layla' }, 'plan:qpp', plan.load)).toBe(mine);
      expect(await sharedLoad({ userId: 'layla', orgId: 'demo' }, 'plan:qpp', plan.load)).toBe(mine);
    });
  });

  it('a scope of another person’s or organisation’s, even inside one, shares nothing with it', async () => {
    const plan = counted();
    await withSharedLoads(LAYLA, async () => {
      const mine = await sharedLoad({ userId: 'layla' }, 'plan:qpp', plan.load);
      const inside = await withSharedLoads({ userId: 'layla', orgId: 'other' }, () => sharedLoad({ userId: 'layla' }, 'plan:qpp', plan.load));
      const hana = await withSharedLoads({ userId: 'hana', orgId: 'demo' }, () => sharedLoad({ userId: 'hana' }, 'plan:qpp', plan.load));
      expect([mine.made, inside.made, hana.made]).toEqual([1, 2, 3]);
    });
  });

  it('nothing outlives a scope: the next digest, and every read outside one, loads afresh', async () => {
    const plan = counted();
    const first = await withSharedLoads(LAYLA, () => sharedLoad({ userId: 'layla' }, 'plan:qpp', plan.load));
    const second = await withSharedLoads(LAYLA, () => sharedLoad({ userId: 'layla' }, 'plan:qpp', plan.load));
    const outside = [await sharedLoad({ userId: 'layla' }, 'plan:qpp', plan.load), await sharedLoad({ userId: 'layla' }, 'plan:qpp', plan.load)];
    expect([first.made, second.made, ...outside.map((x) => x.made)]).toEqual([1, 2, 3, 4]);
  });

  it('two digests composed at once share nothing between them', async () => {
    const plan = counted();
    const both = await Promise.all([
      withSharedLoads(LAYLA, () => sharedLoad({ userId: 'layla' }, 'plan:qpp', plan.load)),
      withSharedLoads(LAYLA, () => sharedLoad({ userId: 'layla' }, 'plan:qpp', plan.load)),
    ]);
    expect(both.map((x) => x.made).sort()).toEqual([1, 2]);
  });

  it('a load that failed is forgotten, so the next caller tries again', async () => {
    let tries = 0;
    const flaky = () => (++tries === 1 ? Promise.reject(new Error('lost')) : Promise.resolve(tries));
    await withSharedLoads(LAYLA, async () => {
      await expect(sharedLoad({ userId: 'layla' }, 'due:qpp', flaky)).rejects.toThrow('lost');
      expect(await sharedLoad({ userId: 'layla' }, 'due:qpp', flaky)).toBe(2);
      expect(await sharedLoad({ userId: 'layla' }, 'due:qpp', flaky)).toBe(2);
    });
  });
});
