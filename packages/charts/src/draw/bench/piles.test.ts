import { describe, expect, it } from 'vitest';
import type { WorkRoom } from '../work';
import { layPiles, type PilesData } from './piles';

const room = (width: number): WorkRoom => ({ width, scale: 1, note: 21, small: 18, sizeOf: () => ({ width: 110, height: 21 }) });
const columns = [
  { id: 'todo', category: 'not_started' as const },
  { id: 'doing', category: 'in_progress' as const },
  { id: 'done', category: 'done' as const },
];
/** The working days, Sunday to Thursday, of the eight weeks to Wednesday 10 March 2027. */
const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2027, 0, 10 + i)))
  .filter((d) => d.getUTCDay() < 5)
  .map((d, i) => ({ day: d.toISOString().slice(0, 10), counts: [12 - Math.floor(i / 5), 3, Math.floor(i / 3)] }));
const data: PilesData = { columns, days, since: null, today: '2027-03-10' };

describe('work in flow over time', () => {
  it('has a part for each column on each day it shows: done full, in progress an outline, to do light', () => {
    const laid = layPiles(room(900), data, 360);
    expect(laid.days.at(-1)).toBe('2027-03-10');
    const of = (look: (s: (typeof laid.shapes)[number]) => boolean) => laid.shapes.filter(look).length;
    const held = (i: number) => days.filter((d) => laid.days.includes(d.day) && d.counts[i]! > 0).length;
    expect(of((s) => s.fill === 'ink')).toBe(held(2));
    expect(of((s) => s.line === 'ink')).toBe(held(1));
    expect(of((s) => s.fill === 'hair')).toBe(held(0));
    expect(laid.shapes.some((s) => s.line === 'today')).toBe(true);
  });

  it('names each column beside the last day, inside the drawing', () => {
    for (const width of [340, 700, 1100]) {
      const laid = layPiles(room(width), data, 360);
      const names = laid.places.filter((p) => p.key.startsWith('pile:'));
      expect(names.map((p) => p.key).sort()).toEqual(['pile:doing', 'pile:done', 'pile:todo']);
      for (const p of names) expect(p.s + p.w).toBeLessThanOrEqual(width + 0.5);
      const tops = names.map((p) => p.y).sort((a, b) => a - b);
      for (let i = 1; i < tops.length; i++) expect(tops[i]! - tops[i - 1]!).toBeGreaterThanOrEqual(20);
    }
  });

  it('keeps names that take several lines off each other and off the days, and grows where they need more than the bars do', () => {
    for (const tallest of [84, 126, 220]) {
      const heights: Record<string, number> = { 'pile:todo': 42, 'pile:doing': tallest, 'pile:done': 42 };
      const own: WorkRoom = { ...room(280), scale: 2, note: 42, small: 36, sizeOf: (key) => ({ width: 120, height: heights[key] ?? 36 }) };
      const laid = layPiles(own, data, 260);
      const days = laid.places.find((p) => p.key === 'today')!.y;
      const names = laid.places.filter((p) => p.key.startsWith('pile:')).sort((a, b) => a.y - b.y);
      expect(names[0]!.y).toBeGreaterThanOrEqual(0);
      names.forEach((p, i) => expect(p.y + heights[p.key]!).toBeLessThanOrEqual((names[i + 1]?.y ?? days) + 0.01));
    }
  });

  it('shows the last weeks alone on a phone', () => {
    const [phone, desktop] = [layPiles(room(340), data, 300), layPiles(room(1100), data, 360)];
    expect(phone.days.length).toBeLessThan(desktop.days.length);
    expect(phone.days.at(-1)).toBe(desktop.days.at(-1));
  });

  it('names the days inside the drawing at large text, Today first, and none over another', () => {
    const large = { ...room(280), scale: 2, note: 42, small: 36, sizeOf: () => ({ width: 100, height: 36 }) };
    for (const own of [large, room(340), room(1100)]) {
      const named = layPiles(own, data, 360).places.filter((p) => !p.key.startsWith('pile:'));
      expect(named.map((p) => p.key)).toContain('today');
      const half = own.sizeOf('today')!.width / 2;
      const at = named.map((p) => p.s).sort((a, b) => a - b);
      expect(at[0]).toBeGreaterThanOrEqual(half);
      expect(at.at(-1)).toBeLessThanOrEqual(own.width - half);
      for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeGreaterThan(2 * half);
    }
  });

  it('is empty before anything was in flow, and still stands', () => {
    const laid = layPiles(room(700), { ...data, days: [] }, 300);
    expect(laid.places.filter((p) => p.key.startsWith('pile:'))).toEqual([]);
    expect(laid.height).toBeGreaterThan(200);
  });
});
