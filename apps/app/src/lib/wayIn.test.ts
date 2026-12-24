import { beforeEach, describe, expect, it } from 'vitest';
import { local } from './local';
import { justSignedIn, lastWayIn, signingIn } from './wayIn';

describe('the way in used last on this device', () => {
  beforeEach(() => local.set('lastWayIn', null));

  it('is the one that worked, from the moment it did', () => {
    signingIn('microsoft');
    // Still at the other company's page, or back from it with nothing.
    expect(lastWayIn()).toBeNull();
    expect(justSignedIn()).toBe(true);
    expect(lastWayIn()).toBe('microsoft');
  });

  it('is said once: the next visit is no sign-in', () => {
    signingIn('google');
    justSignedIn();
    expect(justSignedIn()).toBe(false);
  });

  it('isn’t changed by the development sign-in, or by a word it doesn’t know', () => {
    signingIn('google');
    justSignedIn();
    signingIn('dev');
    expect(justSignedIn()).toBe(true);
    expect(lastWayIn()).toBe('google');
    local.set('lastWayIn', 'elsewhere');
    expect(lastWayIn()).toBeNull();
  });
});
