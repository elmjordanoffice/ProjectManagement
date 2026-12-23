import { describe, expect, it } from 'vitest';
import { ar } from './index';

/**
 * A typed example in an Arabic string, such as a month as 2027-02 or a date as 2027-03-24, shows in the
 * order a person types it. After Arabic letters its digits read as Arabic numbers and the hyphen between
 * them takes the line's direction, so without an isolate "2027-02" shows as "02-2027" and a person who
 * copies it is refused (Unicode's bidirectional algorithm, rules W2 and N1). Each example is held in a
 * left-to-right isolate, U+2066 to U+2069, exactly round it.
 */
function leaves(obj: unknown, prefix = ''): [string, string][] {
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return typeof v === 'string' ? [[key, v] as [string, string]] : leaves(v, key);
  });
}

const LRI = '\u2066';
const PDI = '\u2069';
/** Digits joined by a hyphen: a date, a month, a quarter written as typed. */
const TYPED = /\d+(?:-(?:\d+|Q[1-4]))+/g;

/** The typed examples of a string that are not held left to right. */
function loose(value: string): string[] {
  return [...value.matchAll(TYPED)].filter((m) => value[m.index - 1] !== LRI || value[m.index + m[0].length] !== PDI).map((m) => m[0]);
}

describe('typed examples in Arabic', () => {
  it('holds every one left to right, so it reads in the order it is typed', () => {
    const found = leaves(ar).flatMap(([key, value]) => loose(value).map((example) => `${key}: ${example}`));
    expect(found).toEqual([]);
  });

  it('holds the import’s month as 2027-02', () => {
    expect(ar.benefitPage.import.cells.for).toContain(`${LRI}2027-02${PDI}`);
    expect(loose('بالصيغة 2027-02،')).toEqual(['2027-02']);
  });
});
