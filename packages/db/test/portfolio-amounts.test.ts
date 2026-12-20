/**
 * The portfolio's figures at the database, as the review of Phase 5 found them wanting (migration 0110; finding 6):
 * the budget's three totals are amounts in the currency's smallest unit, signed, since credits may take a total
 * below nought; every other key stays a count of 0 or more.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Conn, DEMO, U, prepareTestDatabase } from './harness';

let app: Conn;

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
}, 60_000);
afterAll(async () => {
  await app?.close();
});

describe('the budget’s amounts in the portfolio’s figures (review finding 6)', () => {
  it('admits signed whole numbers for the three budget keys, and refuses a negative count or a fraction of an amount', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const valid = async (figures: unknown) => (await q('select app.valid_portfolio_figures($1::jsonb) as ok', [JSON.stringify(figures)]))[0]!.ok as boolean;
      expect(await valid({ budgetSpentMinor: -59_350_000, budgetWorkDoneMinor: 0, budgetForecastMinor: -1 })).toBe(true);
      for (const bad of [{ risksOpen: -1 }, { readyTotal: -3 }, { budgetSpentMinor: -1.5 }, { budgetSpentMinor: '-1' }]) expect([bad, await valid(bad)]).toEqual([bad, false]);
      // The project's manager records them as they are.
      const recorded = await q("select app.record_portfolio_figures($1, '2027-03-10', $2::jsonb, $3, null) as ok", [DEMO.project, JSON.stringify({ risksOpen: 1, budgetSpentMinor: -59_350_000 }), 'c'.repeat(64)]);
      expect(recorded).toEqual([{ ok: true }]);
    });
  });
});
