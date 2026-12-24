import { describe, expect, it } from 'vitest';
import { listState, searchState } from './searchState';

const waiting = { data: undefined, isError: false, fetchStatus: 'fetching' } as const;
const found = { data: { hits: [] }, isError: false, fetchStatus: 'idle' } as const;

describe('what search knows of what it was asked for', () => {
  it('is still looking while the person types and until the answer comes', () => {
    expect(searchState({ typed: 'hosting', looked: 'host', answer: found })).toBe('looking');
    expect(searchState({ typed: 'hosting', looked: 'hosting', answer: waiting })).toBe('looking');
    expect(searchState({ typed: 'hosting', looked: 'hosting', answer: found })).toBe('done');
  });

  it('has failed when the request failed, and when it waits for a connection', () => {
    expect(searchState({ typed: 'hosting', looked: 'hosting', answer: { ...waiting, isError: true, fetchStatus: 'idle' } })).toBe('failed');
    expect(searchState({ typed: 'hosting', looked: 'hosting', answer: { ...waiting, fetchStatus: 'paused' } })).toBe('failed');
  });

  it('keeps what it found when asking for it again fails', () => {
    expect(searchState({ typed: 'hosting', looked: 'hosting', answer: { ...found, isError: true } })).toBe('done');
  });

  it('looks for no record by one letter, but does by the number of a row', () => {
    expect(searchState({ typed: 'h', looked: 'h', answer: waiting })).toBe('short');
    expect(searchState({ typed: '7', looked: '7', row: true, answer: found })).toBe('done');
  });
});

describe('what search knows of a list it looks through itself', () => {
  it('is that it is still coming, that it failed or that it is there, so that it never says nothing was found in one it hasn’t seen', () => {
    expect(listState(waiting)).toBe('looking');
    expect(listState({ ...waiting, isError: true, fetchStatus: 'idle' })).toBe('failed');
    expect(listState({ ...waiting, fetchStatus: 'paused' })).toBe('failed');
    expect(listState(found)).toBe('done');
    expect(listState({ ...found, isError: true })).toBe('done');
  });

  it('is nothing where this reader has no such list', () => {
    expect(listState({ data: undefined, isError: false, fetchStatus: 'idle' })).toBe('done');
  });
});
