import { describe, expect, it } from 'vitest';
import { ar, en } from './index';

function leaves(obj: unknown, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out.set(key, v);
    else for (const [kk, vv] of leaves(v, key)) out.set(kk, vv);
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('messages', () => {
  const e = leaves(en);
  const a = leaves(ar);

  it('Arabic has every English string, and no extra ones apart from plural forms', () => {
    for (const key of e.keys()) {
      const isPluralOther = key.endsWith('.other') || key.endsWith('.one');
      if (!isPluralOther) expect(a.has(key), key).toBe(true);
    }
    for (const key of a.keys()) {
      const pluralForm = /\.(zero|one|two|few|many|other)$/.test(key);
      if (!pluralForm) expect(e.has(key), key).toBe(true);
    }
  });

  it('keeps the same placeholders in both languages', () => {
    for (const [key, value] of e) {
      const arabic = a.get(key);
      if (arabic === undefined) continue;
      expect(placeholders(arabic), key).toEqual(placeholders(value));
    }
  });

  it('has no empty strings and no exclamation marks (Deputy and the product speak calmly)', () => {
    for (const [key, value] of [...e, ...a]) {
      expect(value.trim().length, key).toBeGreaterThan(0);
      expect(value, key).not.toMatch(/!/);
    }
  });

  it('has the quotation marks and apostrophes of print in both languages', () => {
    const typed = (of: Map<string, string>) => [...of].filter(([, words]) => /['"]/.test(words)).map(([key, words]) => `${key}: ${words}`);
    expect(typed(e)).toEqual([]);
    expect(typed(a)).toEqual([]);
  });
});
