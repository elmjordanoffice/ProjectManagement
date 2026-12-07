import { describe, expect, it } from 'vitest';
import { presetClientParty } from './contract';

describe('the client party in About the contract', () => {
  it('is pre-set when the project has exactly one client party', () => {
    expect(presetClientParty(null, [{ id: 'qamar' }])).toBe('qamar');
    expect(presetClientParty(undefined, [{ id: 'qamar' }])).toBe('qamar');
  });

  it('is left for the project manager to choose among several, and empty with none', () => {
    expect(presetClientParty(null, [{ id: 'qamar' }, { id: 'ministry' }])).toBeNull();
    expect(presetClientParty(null, [])).toBeNull();
  });

  it('keeps the party confirmed before', () => {
    expect(presetClientParty('ministry', [{ id: 'qamar' }, { id: 'ministry' }])).toBe('ministry');
  });
});
