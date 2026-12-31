import { describe, expect, it } from 'vitest';
import type { WorkRoom } from '../work';
import { duesSpan, layDues, type DueRow, type DuesLayout } from './dues';

const sizes = (key: string) => (key.startsWith('name:') ? { width: 170, height: 44 } : { width: key === 'today' ? 36 : 150, height: 18 });
const room = (width: number): WorkRoom => ({ width, scale: 1, note: 21, small: 18, sizeOf: sizes });
const today = 20_887; // 10 March 2027
const one: DueRow = { id: 'one', due: today + 50, likely: today + 43, delivered: null };
const two: DueRow = { id: 'two', due: null, likely: today + 85, delivered: null };
const lay = (width: number, rows: readonly DueRow[]) => layDues(room(width), { today, rows, nameWidth: () => 30 });
const place = (laid: DuesLayout, key: string) => laid.places.find((p) => p.key === key)!;
const late = (laid: DuesLayout) => [...laid.under, ...laid.over].filter(({ line }) => line === 'late');

describe('releases on one line of time', () => {
  it('says the likely day over the line and the due one under it, however close they are', () => {
    for (const width of [350, 1100])
      for (const apart of [-60, -7, 0, 7, 60]) {
        const laid = lay(width, [{ ...one, likely: one.due! + apart }]);
        expect(place(laid, 'at:one').y + 18).toBeLessThan(place(laid, 'due:one').y);
      }
  });

  it('keeps every word inside the drawing and clear of today', () => {
    for (const width of [350, 700, 1100]) {
      const laid = lay(width, [{ ...one, likely: today + 2, due: today - 20 }, two]);
      const line = Number(/^M([\d.]+)/.exec(laid.over.find(({ line }) => line === 'today')!.d)![1]);
      for (const { key, s } of laid.places.filter(({ key }) => /^(at|due):/.test(key))) {
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s + 150).toBeLessThanOrEqual(width);
        if (key !== 'due:one') expect(s).toBeGreaterThan(line);
      }
    }
  });

  it('passes under the names on a phone, and never through a month’s', () => {
    const laid = lay(350, [one, two]);
    const lines = laid.over.filter(({ line }) => line === 'today').map(({ d }) => /^M([\d.]+) ([\d.]+)V([\d.]+)/.exec(d)!.slice(1).map(Number));
    for (const { y } of laid.places.filter(({ key }) => key.startsWith('name:'))) expect(lines.every(([, from, to]) => to! <= y || from! >= y + 44)).toBe(true);
    for (const { s } of laid.places.filter(({ key }) => key.startsWith('month:'))) expect(lines.every(([x]) => x! < s || x! > s + 30)).toBe(true);
  });

  it('keeps what the days rest on over the first name, on two lines too', () => {
    const large: WorkRoom = { ...room(1100), scale: 1.5, small: 27, sizeOf: (key) => (key === 'basis' ? { width: 180, height: 54 } : key.startsWith('name:') ? { width: 180, height: 96 } : { width: 200, height: 27 }) };
    const laid = layDues(large, { today, rows: [one, two], nameWidth: () => 45 });
    const [basis, name] = [place(laid, 'basis'), place(laid, 'name:one')];
    expect(basis.y + 54).toBeLessThanOrEqual(laid.rows[0]!.y);
    expect(basis.y + 54).toBeLessThan(name.y - 48);
  });

  it('is red only past the day it is due', () => {
    expect(late(lay(1100, [one, two]))).toEqual([]);
    expect(late(lay(1100, [{ ...one, likely: one.due }]))).toEqual([]);
    expect(late(lay(1100, [{ ...one, likely: one.due! + 7 }])).length).toBeGreaterThan(0);
    // What was handed over is not late, and its mark is full: it has happened.
    const filled = (rows: readonly DueRow[]) => lay(1100, rows).over.filter(({ d, fill }) => fill === 'ink' && d.startsWith('M') && d.endsWith('Z')).length;
    expect(filled([{ ...one, likely: null, delivered: one.due! }])).toBe(1);
    expect(filled([one])).toBe(0);
    expect(late(lay(1100, [{ ...one, likely: null, delivered: one.due! + 7 }]))).toEqual([]);
  });

  it('says after today why there is no likely day yet, over the line, however soon it is due', () => {
    for (const width of [350, 1100])
      for (const apart of [-20, 0, 7, 50]) {
        const laid = lay(width, [{ ...one, likely: null, due: today + apart }]);
        expect(place(laid, 'none:one').y + 18).toBeLessThan(place(laid, 'due:one').y);
        expect(place(laid, 'none:one').s + 150).toBeLessThanOrEqual(width);
        expect(laid.places.some(({ key }) => key === 'at:one')).toBe(false);
      }
  });

  it('stands each row under the one before it, and all of them on one scale', () => {
    const laid = lay(1100, [one, two]);
    expect(laid.rows[1]!.y).toBe(laid.rows[0]!.y + laid.rows[0]!.height);
    expect(laid.height).toBeGreaterThan(laid.rows[1]!.y + laid.rows[1]!.height);
    expect(duesSpan(today, [one, two])).toEqual({ from: 20_878, to: today + 99 });
  });
});
