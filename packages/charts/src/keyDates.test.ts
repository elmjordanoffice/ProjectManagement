import { describe, expect, it } from 'vitest';
import { layoutKeyDates } from './keyDates';

const rows = [
  { id: 'asIs', earliest: '2027-09-26', likely: '2027-12-08' },
  { id: 'overlap', earliest: '2027-08-31', likely: '2027-11-03' },
  { id: 'none', earliest: '2027-08-20', likely: null },
];

describe('the key date of each option on one axis', () => {
  it('draws each band from its earliest to its likely date, the part past the contract date red when the dot is past it', () => {
    const l = layoutKeyDates({ rows, today: '2027-03-10', contract: '2027-08-31', width: 400 });
    const [asIs, overlap, none] = l.rows;
    expect(asIs!.state).toBe('after');
    expect(asIs!.band!.x).toBe(asIs!.earliest);
    expect(asIs!.band!.x + asIs!.band!.width).toBe(asIs!.likely);
    // The whole band is past the contract date, from its earliest date.
    expect(asIs!.past).toMatchObject({ x: asIs!.earliest, red: true });
    // From the contract date on.
    expect(overlap!.past).toMatchObject({ x: l.contract!.x, red: true });
    expect(none).toMatchObject({ band: null, past: null, likely: null, state: 'before' });
    expect(l.today.x).toBe(8);
    expect(l.ticks.length).toBeGreaterThan(3);
  });

  it('runs right to left in Arabic, and places today and the contract date above the rows', () => {
    const ltr = layoutKeyDates({ rows, today: '2027-03-10', contract: '2027-08-31', width: 400, labelWidths: { today: 30, contract: 120 } });
    const rtl = layoutKeyDates({ rows, today: '2027-03-10', contract: '2027-08-31', width: 400, dir: 'rtl', labelWidths: { today: 30, contract: 120 } });
    expect(rtl.today.x).toBe(400 - ltr.today.x);
    expect(rtl.rows[0]!.likely).toBe(400 - ltr.rows[0]!.likely!);
    expect(ltr.contract!.label).not.toBeNull();
    expect(ltr.today.label).not.toBeNull();
    expect(ltr.topRows).toBeGreaterThanOrEqual(1);
  });

  it('with no contract date, reads no state and draws nothing amber or red', () => {
    const l = layoutKeyDates({ rows, today: '2027-03-10', contract: null, width: 300 });
    expect(l.contract).toBeNull();
    expect(l.rows.every((r) => r.state === 'unknown' && r.past === null)).toBe(true);
  });
});
