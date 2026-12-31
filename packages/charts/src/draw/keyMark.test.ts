import { describe, expect, it } from 'vitest';
import { keyMark, type KeyMark } from './keyMark';
import { contractDay, diamond } from './marks';
import { isContractDay } from './test/laws';

const ALL: KeyMark[] = ['contract', 'planned', 'done', 'left', 'lands', 'baseline'];

describe('a mark of a key', () => {
  it('is the mark that the drawings have, inside its own box', () => {
    expect(keyMark('contract').shapes.every(isContractDay)).toBe(true);
    expect(isContractDay(contractDay(40, 20))).toBe(true);
    expect(keyMark('lands').shapes).toEqual(diamond('forecast', 7, 8));
    for (const one of ALL) {
      const { width, height, shapes } = keyMark(one);
      for (const { d } of shapes) {
        const [x, y] = (/^M([\d.-]+) ([\d.-]+)/.exec(d) ?? []).slice(1).map(Number);
        expect(x, one).toBeGreaterThanOrEqual(0);
        expect(x, one).toBeLessThanOrEqual(width);
        expect(y, one).toBeGreaterThanOrEqual(0);
        expect(y, one).toBeLessThanOrEqual(height);
      }
    }
  });

  it('looks like no other', () => {
    expect(new Set(ALL.map((one) => JSON.stringify(keyMark(one).shapes))).size).toBe(ALL.length);
  });
});
