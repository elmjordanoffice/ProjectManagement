import { describe, expect, it } from 'vitest';
import { MOST, NOTHING, withOffer, withoutOffer, type Answering } from './answering';

const offer = { id: 'd1', percent: 60, note: 'The interfaces are agreed; two are left to write.' };
const typed = (words: string): Answering => ({ ...NOTHING, on: '2026-01-20', words });

describe('Deputy’s sentence in an answer', () => {
  it('comes after what the person typed, and taken out again leaves their own as they were', () => {
    for (const [words, both] of [
      ['', offer.note],
      ['I wait for Dana. ', `I wait for Dana.\n${offer.note}`],
    ] as const) {
      const was = typed(words);
      const used = { ...was, ...withOffer(was, offer) };
      expect(used).toMatchObject({ words: both, on: '2026-01-20', used: { id: 'd1', percent: 60 } });
      expect({ ...used, ...withoutOffer(used) }).toEqual(was);
    }
  });

  it('is only let go where the person has written into it or in its place', () => {
    const used = { ...typed('I wait for Dana.'), ...withOffer(typed('I wait for Dana.'), offer) };
    for (const words of [`${used.words} One by Sunday.`, 'Dana has answered.', '']) expect(withoutOffer({ ...used, words })).toEqual({ words, used: null });
  });

  it('never pushes the person’s own words out of the room there is', () => {
    const long = 'a'.repeat(MOST - 10);
    expect(withOffer(typed(long), offer).words).toBe(`${long}\n${offer.note.slice(0, 9)}`);
  });
});
