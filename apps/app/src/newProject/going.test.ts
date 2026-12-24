import { afterEach, describe, expect, it } from 'vitest';
import { held } from '../lib/renew';
import { emptyDraft } from './draft';
import { goingOf, isWatched, keepGoing, watch, type Going, type Started } from './going';

/** A project that was asked for goes on when its page is left, and what came of it is kept until that has been seen. */
const KEY = 'org person';
const onItsWay: Going = { state: 'going', draft: emptyDraft('Sarab Systems') };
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

  it('keeps the app from loading itself again while something was left out of it', () => {
    const file = { key: '1', kind: 'annex' as const, name: 'scope.pdf', file: { name: 'scope.pdf', size: 1, uri: '', mimeType: null } };
    const started = (notUploaded: (typeof file)[]): Started => ({
      made: { id: 'p', name: 'Refill app', joined: true, invited: [], notInvited: [], uploaded: 0, notUploaded },
      form: emptyDraft('Sarab Systems').form,
      way: null,
      sprints: false,
      manager: { name: 'Layla Haddad', side: 'internal' },
    });
    keepGoing(KEY, { state: 'started', started: started([file]) });
    expect(held()).toBe(true);
    keepGoing(KEY, { state: 'started', started: started([]) });
    expect(held()).toBe(false);
  });

  it('is seen as long as one of its pages is open', () => {
    const [first, second] = [watch(KEY), watch(KEY)];
    first();
    expect(isWatched(KEY)).toBe(true);
    second();
    expect(isWatched(KEY)).toBe(false);
  });
});
