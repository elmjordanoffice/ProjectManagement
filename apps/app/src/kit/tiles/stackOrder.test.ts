import { describe, expect, it } from 'vitest';
import { turned } from './stackOrder';

const cards = ['bayan', 'dates', 'annex', 'reviewers'].map((id) => ({ id }));
const ids = (first: string | null, of = cards) => turned(of, first).map((card) => card.id);

describe('a stack of cards', () => {
  it('stands in its own order until one is brought forward', () => {
    expect(ids(null)).toEqual(['bayan', 'dates', 'annex', 'reviewers']);
  });

  it('brings a card forward and sends those before it to the back, so that every card is reached', () => {
    expect(ids('dates')).toEqual(['dates', 'annex', 'reviewers', 'bayan']);
    expect(ids('annex')).toEqual(['annex', 'reviewers', 'bayan', 'dates']);
  });

  it('goes on with the one behind when the front one has been answered', () => {
    const left = cards.filter((card) => card.id !== 'annex');
    expect(turned(left, 'annex', 'reviewers').map((card) => card.id)).toEqual(['reviewers', 'bayan', 'dates']);
    // An answer that wasn't saved leaves its card where it is.
    expect(turned(cards, 'annex', 'reviewers').map((card) => card.id)).toEqual(['annex', 'reviewers', 'bayan', 'dates']);
    expect(ids('annex', [])).toEqual([]);
  });
});
