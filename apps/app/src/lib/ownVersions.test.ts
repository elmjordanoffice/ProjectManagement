import { describe, expect, it } from 'vitest';
import { ownVersions } from './ownVersions';

describe('ownVersions', () => {
  it('sends what the page read, until a press of their own has changed the record', () => {
    const own = ownVersions();
    expect(own.of('task', 7)).toBe(7);
    own.keep('task', { version: 8 });
    own.keep('task', { version: 9 });
    expect(own.of('task', 7)).toBe(9);
    expect(own.of('another', 7)).toBe(7);
  });

  it('goes by what is read once that is newer', () => {
    const own = ownVersions();
    own.keep('task', { version: 9 });
    expect(own.of('task', 12)).toBe(12);
  });
});
