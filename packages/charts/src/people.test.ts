import { describe, expect, it } from 'vitest';
import { layoutPeople, orderPeople } from './people';
import { layoutThumbnails, PAGE_RATIO } from './thumbnails';

describe('people who need me', () => {
  const people = [
    { id: 'rami', attention: 0 },
    { id: 'layla', attention: 1 },
    { id: 'sami', attention: 0 },
    { id: 'huda', attention: 3 },
  ];

  it('puts those who need attention first, most first, and keeps the rest in order', () => {
    expect(orderPeople(people).map((p) => p.id)).toEqual(['huda', 'layla', 'rami', 'sami']);
    expect(orderPeople([])).toEqual([]);
  });

  it('draws those who need attention larger, by drawing', () => {
    const phone = layoutPeople({ people, width: 318, drawing: 'phone' });
    expect(phone.people.map((p) => [p.id, p.size])).toEqual([
      ['huda', 64],
      ['layla', 64],
      ['rami', 48],
      ['sami', 48],
    ]);
    const desktop = layoutPeople({ people, width: 1016, drawing: 'desktop' });
    expect(desktop.people[0]!.size).toBe(80);
    expect(desktop.people[3]!.size).toBe(56);
  });

  it('wraps onto more rows rather than shrinking', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ id: `p${i}`, attention: 0 }));
    const layout = layoutPeople({ people: many, width: 318, drawing: 'phone' });
    expect(layout.rows).toBe(3);
    expect(layout.people.every((p) => p.size === 48)).toBe(true);
    for (const p of layout.people) expect(p.x + p.width).toBeLessThanOrEqual(318);
  });

  it('runs from the right in Arabic', () => {
    const layout = layoutPeople({ people, width: 318, drawing: 'phone', dir: 'rtl' });
    expect(layout.people[0]!.x).toBe(318 - 80);
    expect(layoutPeople({ people: [], width: 318, drawing: 'phone' })).toEqual({ people: [], rows: 0, used: 0 });
  });
});

describe('the thumbnail grid', () => {
  it('fits as many columns as the drawing’s smallest tile allows', () => {
    expect(layoutThumbnails({ count: 5, width: 318, drawing: 'phone' }).columns).toBe(2);
    expect(layoutThumbnails({ count: 5, width: 628, drawing: 'tablet' }).columns).toBe(3);
    expect(layoutThumbnails({ count: 5, width: 1016, drawing: 'desktop' }).columns).toBe(5);
    expect(layoutThumbnails({ count: 1, width: 100, drawing: 'phone' }).columns).toBe(1);
  });

  it('places tiles in rows, mirrored in Arabic, with a page-shaped preview', () => {
    const ltr = layoutThumbnails({ count: 3, width: 318, drawing: 'phone' });
    expect(ltr.tileWidth).toBe(153);
    expect(ltr.tiles.map((t) => [t.row, t.column, t.x])).toEqual([
      [0, 0, 0],
      [0, 1, 165],
      [1, 0, 0],
    ]);
    expect(ltr.pageHeight).toBeCloseTo((153 * PAGE_RATIO) / 2, 1);
    const rtl = layoutThumbnails({ count: 3, width: 318, drawing: 'phone', dir: 'rtl' });
    expect(rtl.tiles.map((t) => t.x)).toEqual([165, 0, 165]);
    expect(layoutThumbnails({ count: 0, width: 318, drawing: 'phone' }).tiles).toEqual([]);
  });
});
