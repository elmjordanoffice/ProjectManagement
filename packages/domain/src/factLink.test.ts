import { describe, expect, it } from 'vitest';
import { FactLinkSchema, resolveFactLink, worstState, type FactLink } from './factLink';

const hash = (c: string) => c.repeat(64);
const link: FactLink = { id: '01a2309f-0000-7000-8000-000000000101', key: 'payment_term:20% on acceptance', hash: hash('a'), label: '20% on acceptance' };

describe('fact links', () => {
  it('is current while the same fact is unchanged', () => {
    const fact = { id: link.id, key: link.key, hash: link.hash };
    expect(resolveFactLink(link, [fact])).toEqual({ state: 'current', fact });
  });

  it('is changed when the same fact was corrected', () => {
    const corrected = { id: link.id, key: 'payment_term:25% on acceptance', hash: hash('b') };
    expect(resolveFactLink(link, [corrected])).toEqual({ state: 'changed', fact: corrected });
  });

  it('follows a new reading by key: current when unchanged, changed when its fields differ', () => {
    const reread = { id: '01a2309f-0000-7000-8000-000000000202', key: link.key, hash: link.hash };
    expect(resolveFactLink(link, [reread])).toEqual({ state: 'current', fact: reread });
    const differs = { ...reread, hash: hash('c') };
    expect(resolveFactLink(link, [differs])).toEqual({ state: 'changed', fact: differs });
    // Among facts sharing the key, the unchanged one is chosen.
    expect(resolveFactLink(link, [differs, { ...reread, id: '01a2309f-0000-7000-8000-000000000203' }]).state).toBe('current');
  });

  it('is gone when no confirmed fact has its id or its key', () => {
    expect(resolveFactLink(link, [{ id: '01a2309f-0000-7000-8000-000000000303', key: 'other', hash: link.hash }])).toEqual({ state: 'gone', fact: null });
    expect(resolveFactLink(link, [])).toEqual({ state: 'gone', fact: null });
  });

  it('takes the worst of several states', () => {
    expect(worstState([])).toBe('current');
    expect(worstState(['current', 'current'])).toBe('current');
    expect(worstState(['current', 'changed'])).toBe('changed');
    expect(worstState(['changed', 'gone', 'current'])).toBe('gone');
  });

  it('stores ids, keys and fingerprints only, and refuses anything else', () => {
    expect(FactLinkSchema.parse(link)).toEqual(link);
    expect(FactLinkSchema.safeParse({ ...link, hash: 'not-a-hash' }).success).toBe(false);
    expect(FactLinkSchema.safeParse({ ...link, quote: '20% on acceptance of the solution design document' }).success).toBe(false);
  });
});
