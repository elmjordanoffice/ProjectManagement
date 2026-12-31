import { describe, expect, it } from 'vitest';
import { dayNumber } from '../time';
import { layWaiting, type WaitingData, type WaitingRow } from './waiting';

const day = dayNumber;
const row = (id: string, from: string, to: string, over: Partial<WaitingRow> = {}): WaitingRow => ({ id, from: day(from), to: day(to), milestone: false, done: 0, late: false, due: [], says: [220, 90], ...over });
const data: WaitingData = {
  today: day('2027-03-10'),
  contract: day('2027-08-31'),
  rows: [
    row('design', '2027-02-01', '2027-02-14', { late: true, due: [day('2027-02-14')] }),
    row('review', '2027-02-15', '2027-02-28', { late: true, due: [day('2027-02-28')] }),
    row('accepted', '2027-02-28', '2027-02-28', { milestone: true, late: true, due: [day('2027-03-07')] }),
    row('booking', '2027-03-01', '2027-04-11', { due: [day('2027-04-11')] }),
    row('handover', '2027-08-20', '2027-09-20', { due: [day('2027-09-20')] }),
  ],
  links: [
    { from: 'design', to: 'review', ends: 'FS' },
    { from: 'review', to: 'accepted', ends: 'FS' },
    { from: 'accepted', to: 'booking', ends: 'FS' },
    { from: 'gone', to: 'booking', ends: 'FS' },
  ],
  monthWidth: () => 24,
};
const room = { width: 750, head: 40, row: 36 };

describe('what waits behind a late piece', () => {
  it('stands each row under the last, with nothing past the edge', () => {
    const laid = layWaiting(room, data);
    expect(laid.height).toBe(40 + 5 * 36);
    expect(laid.rows.map((r) => r.y)).toEqual([58, 94, 130, 166, 202]);
    for (const { words } of laid.rows) {
      const [s, e] = words!.a === 'start' ? [words!.s, words!.s + words!.w] : [words!.s - words!.w, words!.s];
      expect(s).toBeGreaterThanOrEqual(0);
      expect(e).toBeLessThanOrEqual(room.width);
    }
  });

  it('puts a row’s words before its bar where they would run through the contract’s day', () => {
    const laid = layWaiting(room, data);
    expect(laid.rows[0]!.words).toMatchObject({ say: 0, a: 'start' });
    expect(laid.rows[4]!.words).toMatchObject({ a: 'end' });
    expect(laid.contractAt! > laid.todayAt).toBe(true);
  });

  it('draws the days lost in red only for what is late', () => {
    const reds = (d: WaitingData) => layWaiting(room, d).over.filter((s) => s.fill === 'late' || s.line === 'late').length;
    expect(reds(data)).toBe(3);
    expect(reds({ ...data, rows: data.rows.map((r) => ({ ...r, late: false })) })).toBe(0);
  });

  it('draws a link once, and none from a piece that isn’t here', () => {
    const arrows = layWaiting(room, { ...data, links: [...data.links, data.links[1]!] }).under.filter((s) => s.round).length;
    expect(arrows).toBe(3);
  });

  it('shortens the words before it leaves them out, and never loses them', () => {
    const laid = layWaiting({ ...room, width: 330 }, data);
    expect(laid.rows.every((r) => r.words !== null)).toBe(true);
    expect(laid.rows.some((r) => r.words!.say === 1)).toBe(true);
  });

  it('says that it is crowded where a row’s shortest words would lie over its own bar', () => {
    const crowded = (least: number, width: number) => layWaiting({ ...room, width }, { ...data, rows: data.rows.map((r) => ({ ...r, says: [least] })) }).crowded;
    expect([crowded(90, 750), crowded(90, 330), crowded(280, 750), crowded(280, 330)]).toEqual([false, false, false, true]);
  });
});
