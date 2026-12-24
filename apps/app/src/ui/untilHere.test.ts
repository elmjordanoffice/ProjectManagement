import { describe, expect, it, vi } from 'vitest';

vi.mock('../kit', () => ({ Loading: () => null, NotLoaded: () => null }));
const { stateOf } = await import('./untilHere');

const asked = (over: Partial<{ data: unknown; isError: boolean }>) => ({ data: undefined, isError: false, error: null, refetch: () => undefined, ...over });

describe('what stands where something asked for is to be', () => {
  it('is here once all of it is, an empty list too', () => {
    expect(stateOf([asked({ data: [] }), asked({ data: { tasks: [] } })])).toBe('here');
  });
  it('is on its way while any of it is missing and none was refused', () => {
    expect(stateOf([asked({ data: [] }), asked({})])).toBe('coming');
  });
  it('says that it didn’t come as soon as a part of it is lost', () => {
    expect(stateOf([asked({ isError: true }), asked({})])).toBe('lost');
  });
  it('keeps what came before when asking again fails', () => {
    expect(stateOf([asked({ data: ['a date'], isError: true })])).toBe('here');
  });
});
