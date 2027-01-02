import { afterEach, describe, expect, it } from 'vitest';
import { emptyDraft } from './draft';
import { goingOf, isWatched, keepGoing, sentOf, shownContract, watch, type Going } from './going';
import type { KeptContract } from './kept';

/** A project that was asked for goes on when its page is left, and what came of it is kept until that has been seen. */
const KEY = 'org person';
const sent = { draft: emptyDraft('Sarab Systems'), kept: null };
const onItsWay: Going = { state: 'going', ...sent };
const refused: Going = { state: 'refused', error: new Error('offline') };

describe('a project that was asked for', () => {
  afterEach(() => keepGoing(KEY, null));

  it('is still on its way when its page is left, and nobody is there to see what comes of it', () => {
    const leave = watch(KEY);
    keepGoing(KEY, onItsWay);
    expect(isWatched(KEY)).toBe(true);
    leave();
    expect(isWatched(KEY)).toBe(false);
    expect(goingOf(KEY)).toBe(onItsWay);
  });

  it('keeps what came of it for whoever comes back, and forgets it once they have seen it and gone', () => {
    watch(KEY)();
    keepGoing(KEY, refused);
    const leave = watch(KEY);
    expect(goingOf(KEY)).toBe(refused);
    leave();
    expect(goingOf(KEY)).toBeUndefined();
  });

  it('has what was sent to show until its own page is open, and nothing of it once that is left', () => {
    const leave = watch(KEY);
    keepGoing(KEY, onItsWay);
    expect(sentOf(KEY)).toMatchObject(sent);
    keepGoing(KEY, { state: 'opens', ...sent });
    expect(sentOf(KEY)).toMatchObject(sent);
    leave();
    expect(sentOf(KEY)).toBeNull();
    keepGoing(KEY, refused);
    expect(sentOf(KEY)).toBeNull();
  });

  it('keeps showing its contract from the moment it is sent until its page is left', () => {
    const contract = { files: [{ id: 'agreement' }] } as unknown as KeptContract;
    expect(shownContract(KEY, contract, true)).toBe(contract);
    keepGoing(KEY, { state: 'going', ...sent, kept: contract });
    // The project has it now, and the draft is let go a moment later.
    expect(shownContract(KEY, null, true)).toBe(contract);
    expect(shownContract(KEY, null, false)).toBe(contract);
    keepGoing(KEY, null);
    expect(shownContract(KEY, null, true)).toBeNull();
  });

  it('is seen as long as one of its pages is open', () => {
    const [first, second] = [watch(KEY), watch(KEY)];
    first();
    expect(isWatched(KEY)).toBe(true);
    second();
    expect(isWatched(KEY)).toBe(false);
  });
});
