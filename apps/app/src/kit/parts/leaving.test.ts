import { describe, expect, it } from 'vitest';
import { hold } from './leaving';

const of = (...ids: string[]) => ids.map((id) => ({ id }));
const read = (held: ReturnType<typeof hold<{ id: string }>>) => held.map(({ item, leaving }) => (leaving ? `(${item.id})` : item.id)).join(' ');
const held = (...ids: string[]) => of(...ids).map((item) => ({ item, leaving: false }));

describe('hold', () => {
  it('keeps what has gone in its place until it has left', () => {
    expect(read(hold(held('a', 'b', 'c'), of('a', 'c')))).toBe('a (b) c');
    expect(read(hold(held('a', 'b', 'c'), of('b', 'c')))).toBe('(a) b c');
    expect(read(hold(held('a', 'b', 'c'), of('a', 'b')))).toBe('a b (c)');
    expect(read(hold(held('a', 'b', 'c'), of()))).toBe('(a) (b) (c)');
  });

  it('puts what comes where the page has it, and takes back what was leaving', () => {
    expect(read(hold(held('a', 'c'), of('a', 'b', 'c')))).toBe('a b c');
    expect(read(hold(hold(held('a', 'b', 'c'), of('a', 'c')), of('a', 'b', 'c')))).toBe('a b c');
  });

  it('keeps one that is still leaving while another goes', () => {
    expect(read(hold(hold(held('a', 'b', 'c', 'd'), of('a', 'c', 'd')), of('a', 'd')))).toBe('a (b) (c) d');
  });

  it('holds the newest of what stays', () => {
    const [first] = hold([{ item: { id: 'a', n: 1 }, leaving: false }], [{ id: 'a', n: 2 }]);
    expect(first!.item.n).toBe(2);
  });
});
