/**
 * The Contract page of an app that is live and accepted (docs/ui/pages/roles.md section 17), on Qamar lab results app: its contract
 * gives three promises without a day, and none of them has one left to set. Two wait for an event, and the report that closes the
 * project was given on 26 November 2026. The Contract page, Plan and Today count by this one number.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { playedQamarLab, type PlayedQlr } from './qamar-lab-setup';

let p: PlayedQlr;
beforeAll(async () => {
  p = await playedQamarLab();
}, 180_000);
afterAll(async () => p?.close());

const read = async () => {
  const of = { projectId: p.qlr.project };
  const [{ undated }, { toSet }] = await Promise.all([p.api('hana').contractPage.view.query(of), p.api('hana').dates.view.query(of)]);
  return { toSet, undated: Object.fromEntries(undated.map((u) => [u.label, [u.by, u.doneOn, u.asks]])) };
};

describe('the promises of a contract that was kept', () => {
  it('ask for no date: two wait for an event, and the closing report was given', async () => {
    expect(await read()).toEqual({
      toSet: 0,
      undated: {
        'Approve the hosting environment': ['waits', null, false],
        'Return the signed acceptance certificate': ['waits', null, false],
        'Send the Customer a milestone and closure report': ['bare', '2026-11-26', false],
      },
    });
  });

  it('ask for the closing report’s day while it wasn’t given to the client', async () => {
    const given = async (audience: 'sponsor' | 'client') => {
      // A report that was given never changes, so the test steps round the guard to have one that the sponsor alone was given.
      await p.owner.query('alter table report disable trigger user');
      try {
        return (await p.owner.query("update report set audience = $2 where kind = 'milestone_closure' and project_id = $1", [p.qlr.project, audience])).rowCount;
      } finally {
        await p.owner.query('alter table report enable trigger user');
      }
    };
    expect(await given('sponsor')).toBe(1);
    try {
      expect(await read()).toMatchObject({ toSet: 1, undated: { 'Send the Customer a milestone and closure report': ['bare', null, true] } });
    } finally {
      await given('client');
    }
  });
});

describe('the contract’s line', () => {
  it('has the day go-live was met beside the day the contract gives', async () => {
    const { groups } = await p.api('hana').dates.view.query({ projectId: p.qlr.project });
    const live = Object.values(groups).flat().find((r) => r.label === 'Go-live')!;
    expect(live.occurrence).toMatchObject({ on: '2026-09-30', mark: { status: 'done', on: '2026-10-28' } });
  });
});
