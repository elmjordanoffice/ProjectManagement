import { describe, expect, it } from 'vitest';
import { layoutFinishBars, layoutFinishRows } from './finishRows';

const ROWS = [
  { id: 'QPP', contract: '2027-08-31', likely: '2027-12-08', doneOn: null },
  { id: 'QLR', contract: '2026-09-30', likely: '2026-04-30', doneOn: '2026-11-03' },
  { id: 'WGR', contract: '2027-07-29', likely: '2027-07-15', doneOn: null },
  { id: 'NEW', contract: '2027-10-01', likely: null, doneOn: null },
];

describe('finish against the contract date, on one axis', () => {
  const layout = layoutFinishRows({ rows: ROWS, today: '2027-03-10', width: 800 });
  const row = (id: string) => layout.rows.find((r) => r.id === id)!;

  it('places each row’s contract tick and its likely dot, or the diamond of the day it was done', () => {
    expect(row('QPP')).toMatchObject({ state: 'after', mark: { kind: 'likely' } });
    expect(row('QLR')).toMatchObject({ state: 'after', mark: { kind: 'done' } });
    // The done day stands against the contract date whatever the likely date said (E132): done early reads before.
    const early = layoutFinishRows({ rows: [{ id: 'EARLY', contract: '2027-07-29', likely: '2027-09-01', doneOn: '2027-07-20' }], today: '2027-08-10', width: 600 });
    expect(early.rows[0]).toMatchObject({ state: 'before', mark: { kind: 'done' } });
    expect(row('WGR')).toMatchObject({ state: 'before', mark: { kind: 'likely' } });
    // With no likely finish, the tick alone.
    expect(row('NEW')).toMatchObject({ state: 'unknown', mark: null, stretch: null });
    expect(row('NEW').contract).not.toBeNull();
  });

  it('draws the stretch between the contract date and the finish, red after it and muted before', () => {
    const qpp = row('QPP');
    expect(qpp.stretch).toMatchObject({ x: qpp.contract, after: true });
    expect(qpp.stretch!.width).toBeCloseTo(qpp.mark!.x - qpp.contract!, 1);
    expect(row('WGR').stretch!.after).toBe(false);
    expect(row('WGR').stretch!.x).toBe(row('WGR').mark!.x);
  });

  it('shares one axis: the earliest date at the reading start, today between, and every mark inside the width', () => {
    expect(row('QLR').mark!.x).toBeLessThan(layout.today);
    expect(layout.today).toBeLessThan(row('QPP').mark!.x);
    for (const r of layout.rows) for (const x of [r.contract, r.mark?.x].filter((v): v is number => typeof v === 'number')) expect(x >= 0 && x <= 800).toBe(true);
    expect(layout.ticks.length).toBeGreaterThan(3);
  });

  it('runs right to left in Arabic', () => {
    const rtl = layoutFinishRows({ rows: ROWS, today: '2027-03-10', width: 800, dir: 'rtl' });
    const qpp = rtl.rows.find((r) => r.id === 'QPP')!;
    expect(qpp.mark!.x).toBeLessThan(qpp.contract!);
    expect(qpp.mark!.x).toBe(800 - row('QPP').mark!.x);
  });
});

describe('the phone’s short bars', () => {
  const bars = layoutFinishBars({ rows: ROWS, width: 300 });
  const bar = (id: string) => bars.find((b) => b.id === id)!;

  it('puts every card’s contract date at the same place, with bars on one scale of days from it', () => {
    expect(new Set(bars.map((b) => b.contract)).size).toBe(1);
    // QPP is 99 days after; QLR, done, 34 days after; WGR 14 days before.
    expect(bar('QPP').bar).toMatchObject({ after: true });
    expect(bar('QLR').bar!.width).toBeLessThan(bar('QPP').bar!.width);
    expect(bar('WGR').bar).toMatchObject({ after: false });
    expect(bar('WGR').bar!.x + bar('WGR').bar!.width).toBe(bar('WGR').contract);
    expect(bar('NEW')).toMatchObject({ bar: null, mark: null, state: 'unknown' });
  });

  it('never draws a bar narrower than it can be seen', () => {
    const near = layoutFinishBars({ rows: [...ROWS, { id: 'NEAR', contract: '2027-07-29', likely: '2027-07-30', doneOn: null }], width: 300 });
    expect(near.find((b) => b.id === 'NEAR')!.bar!.width).toBeGreaterThanOrEqual(8);
  });

  it('mirrors in Arabic', () => {
    const rtl = layoutFinishBars({ rows: ROWS, width: 300, dir: 'rtl' });
    expect(rtl.find((b) => b.id === 'QPP')!.mark!.x).toBe(300 - bar('QPP').mark!.x);
  });
});
