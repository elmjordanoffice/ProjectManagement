import { describe, expect, it } from 'vitest';
import { anySent, becameOf, ended, sent } from './changeOf';

const [refused, lost] = [new Error('changedElsewhere'), new Error('Failed to fetch')];
const nothing = { isPending: false, error: null };

describe('what became of a change, for each record by itself', () => {
  it('is said of the record it was of, and of no other', () => {
    const first = ended(sent({}, 'one', 1), 'one', 1, refused);
    expect(becameOf(first, 'one')).toMatchObject({ isPending: false, error: refused });
    expect(becameOf(first, 'two')).toEqual(nothing);
  });

  it('stays with that record while another one is changed, and each waits for its own answer', () => {
    const both = sent(sent({}, 'one', 1), 'two', 2);
    expect([becameOf(both, 'one').isPending, becameOf(both, 'two').isPending]).toEqual([true, true]);
    expect([both, ended(both, 'one', 1, lost), ended(ended(both, 'one', 1, lost), 'two', 2), {}].map(anySent)).toEqual([true, true, false, false]);
    const [failed, kept] = [ended(both, 'one', 1, lost), ended(both, 'one', 1)];
    expect(becameOf(ended(failed, 'two', 2), 'one').error).toBe(lost);
    expect(becameOf(ended(kept, 'two', 2, refused), 'one')).toMatchObject(nothing);
  });

  it('goes with the next press for it, and an answer to the press before says nothing of that one', () => {
    const again = sent(ended(sent({}, 'one', 1), 'one', 1, refused), 'one', 2);
    expect(becameOf(again, 'one')).toMatchObject({ isPending: true, error: null });
    expect(ended(again, 'one', 1, lost)).toBe(again);
    expect(becameOf(ended(again, 'one', 2), 'one')).toMatchObject(nothing);
  });
});
