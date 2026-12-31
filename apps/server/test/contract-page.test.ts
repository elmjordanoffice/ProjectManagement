/**
 * What the Contract page reads beside the dates (docs/ui/pages/roles.md section 17), on the server: the shares
 * of the fee and what releases each, what a delay costs, the promises with no date and what would date each,
 * the files the contract names that nobody holds, and who may read any of it. The contract is read with the
 * HAND-WRITTEN end-to-end answers (apps/e2e/fixtures), never model output.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planId } from '../../../packages/db/seed/plan';
import { OTHER } from '../../../packages/db/test/harness';
import { code } from './helpers';
import { confirmContract, P, readAndConfirm, startLiving, stopLiving, type Living } from './living-setup';

let l: Living;
const view = () => l.api('layla').contractPage.view.query({ projectId: P });

beforeAll(async () => {
  l = await startLiving();
  await readAndConfirm(l);
}, 180_000);

afterAll(() => stopLiving(l));

describe('the Contract page', () => {
  it('gives each share of the fee with its clause and the milestone that releases it', async () => {
    const { shares } = await view();
    expect(shares.map((s) => s.percentage)).toEqual([10, 20, 30, 30, 10]);
    expect(shares.every((s) => s.clause === '8.2' && s.request === null)).toBe(true);
    expect(shares.find((s) => s.trigger.includes('solution design'))?.taskId).toBe(planId('m2'));
    // The signature and the end of the warranty have no milestone in the plan, and none is guessed.
    expect(shares[0]?.taskId).toBeNull();
    expect(shares.at(-1)?.taskId).toBeNull();
    // The signature's day is the one the contract says it was made on, never the day the work starts; no other share has one.
    const signed = { made: { on: '2026-12-01', clause: null }, starts: { on: '2027-01-10', clause: '3.1' } };
    expect(shares.map((s) => [s.happenedOn, s.signed])).toEqual([['2026-12-01', signed], [null, null], [null, null], [null, null], [null, null]]);
  });

  it('gives what a delay costs as the contract words it, and a sum only once the fee is confirmed', async () => {
    const before = (await view()).penalties;
    expect(before).toMatchObject([{ kind: 'delay', ratePercent: 0.5, capPercent: 10, rateClause: '9.1', capClause: '9.2', sums: null }]);
    await confirmContract(l);
    const after = (await view()).penalties;
    expect(after[0]?.sums).toEqual({ each: '2400000', most: '48000000', currency: 'SAR', digits: 2 });
  });

  it('says of each promise with no date what would date it, and the day its own words give', async () => {
    const { undated } = await view();
    const sponsor = undated.find((u) => u.label.startsWith('Name a project sponsor'));
    expect(sponsor).toMatchObject({ by: 'words', on: '2027-01-17', clause: '5.1', owedBy: 'client' });
    expect(undated.find((u) => u.label.startsWith('Release for user acceptance'))).toMatchObject({ twice: true, on: null, rule: null });
    // The rule it offers is one a manager can confirm as it stands, and the promise then has its date.
    await l.api('layla').dates.save.mutate({ projectId: P, rule: sponsor!.rule! });
    expect((await view()).undated.some((u) => u.id === sponsor!.id)).toBe(false);
  });

  it('names the file the contract names that nobody holds, with the clause that names it', async () => {
    const { missing } = await view();
    expect(missing).toMatchObject([{ clause: '1.1' }]);
    expect(await l.api('layla').contractPage.missing.query({ projectId: P })).toEqual(missing);
  });

  it('is the managers’ own: every other role is refused both reads, and so is another organisation’s project', async () => {
    await expect(l.api('hana').contractPage.view.query({ projectId: P })).resolves.toBeDefined();
    for (const who of ['yousef', 'omar', 'salma', 'rami', 'faris', 'maha', 'noura'] as const) {
      for (const read of ['view', 'missing'] as const) {
        const refused = await l.api(who).contractPage[read].query({ projectId: P }).then(() => null, code);
        expect(['FORBIDDEN', 'NOT_FOUND'], `${who} reads contractPage.${read}`).toContain(refused);
      }
    }
    expect(await l.api('layla').contractPage.view.query({ projectId: OTHER.project }).then(() => null, code)).toBe('FORBIDDEN');
  });
});
