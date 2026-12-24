import { describe, expect, it } from 'vitest';
import { laySilence } from './silence';

const ticksOf = (d: string) => [...d.matchAll(/M([\d.]+) /g)].map((m) => Number(m[1]));

describe('the days since the last word', () => {
  it('are a tick each, and end at today, whichever row they are in', () => {
    const [client] = laySilence(240, 21, false).shapes;
    const [vendor] = laySilence(240, 7, false).shapes;
    expect(ticksOf(client!.d)).toHaveLength(21);
    expect(ticksOf(vendor!.d)).toHaveLength(7);
    expect(ticksOf(client!.d).at(-1)).toBe(ticksOf(vendor!.d).at(-1));
  });

  it('stand closer together before they leave their room', () => {
    const at = ticksOf(laySilence(150, 40, false).shapes[0]!.d);
    expect(at[0]).toBeGreaterThanOrEqual(0);
    expect(at.at(-1)).toBeLessThanOrEqual(150);
  });

  it('are one bar once nobody would count them', () => {
    const { shapes } = laySilence(240, 90, false);
    expect(shapes).toHaveLength(1);
    expect(shapes[0]!.fill).toBe('ink');
  });

  it('bring a line of today with them where no column draws it', () => {
    const { shapes } = laySilence(300, 7, true);
    expect(ticksOf(shapes[0]!.d)[0]).toBeLessThan(3);
    expect(shapes.map((s) => s.line)).toEqual(['ink', 'today']);
  });

  it('are nothing on the day of the word itself', () => {
    expect(laySilence(240, 0, false).shapes).toEqual([]);
  });
});
