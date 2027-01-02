import { describe, expect, it } from 'vitest';
import { dayNumber } from '../../time';
import { crossed, isContractDay, outside, overlapping, settle, setWords, type Said } from '../test/laws';
import { layFinishes, type FinishesRow } from './finishes';

const d = dayNumber;
const row = (id: string, start: string | null, due: string | null, more: { lands?: string; met?: string; delivered?: string; lost?: boolean } = {}): FinishesRow => ({
  id,
  start: start ? d(start) : null,
  due: due ? d(due) : null,
  lands: more.lands ? d(more.lands) : null,
  met: more.met ? d(more.met) : null,
  ...(more.delivered ? { delivered: d(more.delivered) } : {}),
  ...(more.lost ? { lost: true } : {}),
});
const QAMAR = row('qpp', '2027-01-10', '2027-08-31', { lands: '2027-12-08' });
const WADI = row('wgr', '2027-01-03', '2027-07-29', { lands: '2027-07-15' });
const LAB = row('qlr', '2026-03-01', '2026-09-30', { met: '2026-10-28' });
const say = (key: string): Said =>
  key === 'today'
    ? [{ text: 'Today', size: 13, line: 18 }]
    : key.startsWith('quarter:')
      ? [{ text: key.endsWith('year') ? 'Apr 2027' : 'Jul', size: 13, line: 18 }]
      : key.startsWith('due:')
        ? [{ text: '31 Aug 2026', size: 13, line: 18 }]
        : key.startsWith('end:')
          ? [{ text: '8 December', size: 20, line: 27 }, { text: '99 days late at the pace so far' }]
          : [{ text: 'Wadi Ghaim refill app', size: 16, line: 22 }, { text: 'On track' }, { text: 'Changes since your last visit' }];
const lay = (width: number, scale: number, rows: readonly FinishesRow[], alone = false) => settle(width, scale, say, (r) => layFinishes(r, { today: d('2027-03-10'), rows, alone, quarterName: (_, year) => (year ? 'Apr 2027' : 'Jul') }));

describe('several projects on one calendar', () => {
  it.each([[1064, 1], [756, 1], [700, 1], [350, 1], [320, 1], [1064, 2], [350, 2]])('keeps its words apart, off its marks and on the page at %i and text %i', (width, scale) => {
    for (const rows of [[QAMAR, WADI], [WADI, LAB], [QAMAR, WADI, LAB, row('new', null, null)], [QAMAR, row('gone', null, null, { lost: true })], [QAMAR, row('soon', '2027-01-05', '2027-03-14', { lands: '2027-03-20' }), row('past', '2026-11-05', '2027-03-02', { lands: '2027-04-20' })]]) {
      const { laid, room } = lay(width, scale, rows);
      const all = setWords(laid.places, room);
      const named = rows.map((r) => r.id).join(' ');
      expect(outside(all, width, laid.height), named).toEqual([]);
      expect(overlapping(all), named).toEqual([]);
      expect(crossed(all, laid.over), named).toEqual([]);
    }
  });

  it.each([[1064, 1], [756, 1], [350, 1], [320, 1], [1064, 2], [350, 2]])('gives one project the place of its name where the page says it, at %i and text %i', (width, scale) => {
    for (const one of [QAMAR, WADI, LAB]) {
      const { laid, room } = lay(width, scale, [one], true);
      const all = setWords(laid.places, room);
      expect(laid.places.some((p) => p.key.startsWith('name:')), one.id).toBe(false);
      expect(outside(all, width, laid.height), one.id).toEqual([]);
      expect(overlapping(all), one.id).toEqual([]);
      expect(crossed(all, laid.over), one.id).toEqual([]);
      expect(laid.height, one.id).toBeLessThanOrEqual(lay(width, scale, [one]).laid.height);
    }
  });

  it('draws nothing for a project that couldn’t be read, and no press on it', () => {
    const alone = lay(1064, 1, [row('gone', null, null, { lost: true })]).laid;
    expect([alone.under, alone.over, alone.rows]).toEqual([[], [], []]);
    expect(lay(1064, 1, [QAMAR, row('gone', null, null, { lost: true })]).laid.rows.map((r) => r.id)).toEqual(['qpp']);
  });

  it('is red only past the contract, whether it is still to come or has happened', () => {
    const red = (rows: FinishesRow[]) => lay(1064, 1, rows).laid.over.filter((s) => s.line === 'late' || s.fill === 'late').length;
    expect(red([QAMAR])).toBeGreaterThan(1);
    expect(red([WADI])).toBe(0);
    expect(red([LAB])).toBe(1);
    expect(red([row('intime', '2026-03-01', '2026-09-30', { met: '2026-09-28' })])).toBe(0);
  });

  it('stops at the day the last milestone was delivered while that waits, and is neither red nor solid there', () => {
    const { over } = lay(1064, 1, [row('waits', '2026-03-01', '2026-09-30', { lands: '2027-05-01', delivered: '2026-10-28' })]).laid;
    expect(over.filter((s) => s.line === 'late' || s.fill === 'late')).toEqual([]);
    expect(over.filter((s) => s.fill === 'ground')).toHaveLength(1);
    expect(over.filter(isContractDay)).toHaveLength(1);
  });

  it('names the quarters evenly, with the year where one begins', () => {
    const keys = lay(1064, 1, [WADI, LAB]).laid.places.filter((p) => p.key.startsWith('quarter:')).map((p) => p.key);
    expect(keys).toEqual(['quarter:2026-04-01:year', 'quarter:2026-07-01:', 'quarter:2026-10-01:', 'quarter:2027-01-01:year', 'quarter:2027-04-01:', 'quarter:2027-07-01:']);
  });

  it('says the year of the first quarter named in it where its January isn’t', () => {
    // Names this wide leave room for every second one.
    const wide = (key: string): Said => (key.startsWith('quarter:') ? [{ text: key.endsWith('year') ? 'September 2027' : 'September', size: 13, line: 18 }] : say(key));
    const { laid } = settle(1064, 1, wide, (r) => layFinishes(r, { today: d('2027-03-10'), rows: [WADI, LAB], quarterName: () => 'September 2027' }));
    const keys = laid.places.filter((p) => p.key.startsWith('quarter:')).map((p) => p.key);
    expect(keys).toEqual(['quarter:2026-04-01:year', 'quarter:2026-10-01:', 'quarter:2027-04-01:year']);
  });

  it('leaves the rest for the list past eight, and never one alone', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => ({ ...WADI, id: `p${i}` }));
    expect(lay(1064, 1, many(9)).laid.left).toBe(0);
    expect(lay(1064, 1, many(12)).laid.left).toBe(4);
    expect(lay(350, 1, many(12)).laid.left).toBe(5);
  });
});
