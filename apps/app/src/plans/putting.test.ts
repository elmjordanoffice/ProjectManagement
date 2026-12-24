import { describe, expect, it } from 'vitest';
import type { ListItem, SectionValue } from '@almodeer/domain';
import { without, withWords } from './putting';

let made = 0;
const item = (text: string): ListItem => ({ id: `n${++made}`, text, origin: 'manager', refs: [], why: null, check: null });
const list = (...texts: string[]): SectionValue => ({ block: 'list', items: texts.map((text, i) => ({ ...item(text), id: `i${i}` })) });
const text = (words: string): SectionValue => ({ block: 'text', text: words, origin: 'manager', refs: [], why: null, check: null });
const said = (value: SectionValue | undefined) => (value?.block === 'list' ? value.items.map((i) => i.text) : value?.block === 'text' ? value.text : null);

describe('words added for a point', () => {
  const line = 'The client names who signs.';

  it('are put in once, however often they are pressed until the answer is kept', () => {
    const first = withWords('risks', list('One'), line, item)!;
    expect(said(first.value)).toEqual(['One', line]);
    const again = withWords('risks', first.value, line, item, first.put!)!;
    expect(said(again.value)).toEqual(['One', line]);
    expect(again.put).toEqual(first.put);
  });

  it('are written anew where they were changed before the second press', () => {
    const first = withWords('risks', list('One'), line, item)!;
    const again = withWords('risks', first.value, 'The client names who signs, by 9 March.', item, first.put!)!;
    expect(said(again.value)).toEqual(['One', 'The client names who signs, by 9 March.']);
  });

  it('are known by what they say once the page was left, and a line that was there before is never taken out by taking the answer back', () => {
    const again = withWords('risks', list('One', `${line} `), line, item)!;
    expect(said(again.value)).toEqual(['One', line]);
    expect(again.put).toBeNull();
  });

  it('go on from a text in the same way', () => {
    const first = withWords('purpose', text('One portal. '), line, item)!;
    expect(said(first.value)).toBe(`One portal. ${line}`);
    expect(said(withWords('purpose', first.value, line, item, first.put!)!.value)).toBe(`One portal. ${line}`);
    expect(said(withWords('purpose', first.value, 'The client signs.', item, first.put!)!.value)).toBe('One portal. The client signs.');
    expect(withWords('purpose', first.value, line, item)).toEqual({ value: first.value, put: null });
    expect(said(withWords('purpose', text(''), line, item)!.value)).toBe(line);
  });
});

describe('a line that was taken out', () => {
  it('goes back where it was, and what was written in the others since stays', () => {
    const out = without(list('One', 'Two', 'Three'), 'i1');
    expect(said(out.value)).toEqual(['One', 'Three']);
    const now = out.value.block === 'list' ? { ...out.value, items: out.value.items.map((i) => (i.id === 'i2' ? { ...i, text: 'Three, changed' } : i)) } : out.value;
    expect(said(out.back(now))).toEqual(['One', 'Two', 'Three, changed']);
    expect(said(out.back(out.back(now)))).toEqual(['One', 'Two', 'Three, changed']);
  });
});
