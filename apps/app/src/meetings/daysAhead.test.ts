import { describe, expect, it } from 'vitest';
import { daysAhead, isWide, layAhead, nextFrom, soonerFrom, type AheadItem } from './daysAhead';

const week = { days: [0, 1, 2, 3, 4], from: '08:00', to: '16:00' };
const zone = 'Asia/Riyadh';
const item = (id: string, startsAt: string, endsAt: string, more: Partial<AheadItem> = {}): AheadItem => ({ id, name: `Meeting ${id}`, startsAt, endsAt, is: 'booked', href: `/run/meetings/${id}`, note: 'In Teams', ...more });
const at = (day: string, time: string) => new Date(`${day}T${time}:00+03:00`).toISOString();
const widthOf = (text: string) => text.length * 7;

describe('the days ahead', () => {
  it('are the working days from a day on, with a gap where the days off were', () => {
    const { days, from, to } = daysAhead([], { from: '2027-03-10', count: 5, zone, week });
    expect(days.map((d) => [d.on, d.after])).toEqual([['2027-03-10', false], ['2027-03-11', false], ['2027-03-14', true], ['2027-03-15', false], ['2027-03-16', false]]);
    expect([from, to]).toEqual([480, 960]);
  });

  it('hold a day off that something lies on, beside the working days and not in the place of one', () => {
    const { days } = daysAhead([item('a', at('2027-03-13', '10:00'), at('2027-03-13', '11:00'))], { from: '2027-03-11', count: 2, zone, week });
    expect(days.map((d) => [d.on, d.after, d.items.length])).toEqual([['2027-03-11', false, 0], ['2027-03-13', true, 1], ['2027-03-14', false, 0]]);
  });

  it('read a time in the project’s zone, and grow past the working hours where a meeting does', () => {
    const { days, from, to } = daysAhead([item('a', '2027-03-10T22:30:00Z', '2027-03-10T23:15:00Z'), item('b', at('2027-03-11', '17:30'), at('2027-03-11', '18:10'))], { from: '2027-03-10', count: 2, zone, week });
    expect(days[1]!.items.map((i) => [i.id, i.from, i.to])).toEqual([['a', 90, 135], ['b', 1050, 1090]]);
    expect([from, to]).toEqual([60, 1140]);
  });

  it('go on to the next days and back, and never before today', () => {
    const first = daysAhead([], { from: '2027-03-10', count: 10, zone, week });
    expect(nextFrom(first)).toBe('2027-03-24');
    expect(soonerFrom('2027-03-24', '2027-03-10', 10, week)).toBe('2027-03-10');
    expect(soonerFrom('2027-03-12', '2027-03-10', 10, week)).toBe('2027-03-10');
  });

  it('end for a week that has no working day', () => {
    expect(daysAhead([], { from: '2027-03-10', count: 10, zone, week: { ...week, days: [] } }).days).toEqual([]);
  });
});

describe('where everything lies', () => {
  const lay = (items: AheadItem[], width: number, scale = 1) => layAhead(daysAhead(items, { from: '2027-03-10', count: 3, zone, week }), { width, scale, widthOf });

  it('a meeting is as long as it lasts and begins at its hour', () => {
    const { rows, hours } = lay([item('a', at('2027-03-10', '10:00'), at('2027-03-10', '11:00'))], 800);
    expect(rows[0]!.items[0]!.mark).toMatchObject({ x: 200, w: 100, says: true });
    expect(hours.map((h) => h.x)).toEqual([0, 100, 200, 300, 400, 500, 600, 700, 800]);
    expect(rows[1]!.h).toBeLessThan(rows[0]!.h);
  });

  it('a name stands after its time, or before it where the day ends', () => {
    const { rows } = lay([item('a', at('2027-03-10', '08:00'), at('2027-03-10', '09:00')), item('b', at('2027-03-11', '15:00'), at('2027-03-11', '16:00'))], 800);
    expect(rows[0]!.items[0]!.label.side).toBe('after');
    const late = rows[1]!.items[0]!;
    expect(late.label.side).toBe('before');
    expect(late.label.x + late.label.w).toBeLessThan(late.mark.x);
  });

  it('two at once, or one whose name the next would cover, lie under each other', () => {
    const both = lay([item('a', at('2027-03-10', '10:00'), at('2027-03-10', '11:00')), item('b', at('2027-03-10', '10:30'), at('2027-03-10', '11:30'))], 800);
    const [a, b] = both.rows[0]!.items;
    expect(b!.mark.y).toBeGreaterThan(a!.mark.y + a!.mark.h - 1);
    const apart = lay([item('a', at('2027-03-10', '08:00'), at('2027-03-10', '08:30')), item('b', at('2027-03-10', '13:00'), at('2027-03-10', '13:30'))], 800);
    expect(apart.rows[0]!.items.map((i) => i.mark.y)).toEqual([apart.rows[0]!.items[0]!.mark.y, apart.rows[0]!.items[0]!.mark.y]);
  });

  it('nothing leaves the drawing at any width, and names stand under the marks in a narrow one', () => {
    for (const width of [240, 300, 480, 700, 1100])
      for (const scale of [1, 1.5, 2]) {
        const { rows, height } = lay([item('a', at('2027-03-10', '08:00'), at('2027-03-10', '08:15')), item('b', at('2027-03-10', '15:30'), at('2027-03-10', '16:00')), item('c', at('2027-03-10', '11:45'), at('2027-03-10', '12:30'))], width, scale);
        for (const { items, y, h } of rows)
          for (const { mark, label } of items) {
            expect(mark.x).toBeGreaterThanOrEqual(0);
            expect(label.x).toBeGreaterThanOrEqual(0);
            expect(label.x + label.w).toBeLessThanOrEqual(width + 0.01);
            expect(mark.y + mark.h).toBeLessThanOrEqual(y + h);
            expect(label.side === 'under').toBe(!isWide({ width, scale }));
          }
        expect(height).toBeGreaterThan(0);
      }
  });

  it('hours are named as often as they have room', () => {
    expect(lay([], 280).hours.map((h) => h.at / 60)).toEqual([8, 10, 12, 14, 16]);
    expect(lay([], 280, 2).hours.map((h) => h.at / 60)).toEqual([8, 11, 14]);
  });
});
