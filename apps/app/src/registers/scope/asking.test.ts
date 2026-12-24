import { describe, expect, it } from 'vitest';
import { askedBy } from './asking';
import type { Asker } from './contract';

const ASKERS: Asker[] = [
  { id: 'layla', name: 'Layla Haddad', party: 'Rafid Digital', side: 'internal' },
  { id: 'omar', name: 'Omar Al Harbi', party: 'Rafid Digital board', side: 'sponsor' },
  { id: 'salma', name: 'Salma Rahman', party: 'Qamar Health Cluster', side: 'client' },
  { id: 'khalid', name: 'Khalid Mansour', party: 'Qamar Health Cluster', side: 'client' },
  { id: 'rami', name: 'Rami Aoun', party: 'Bayan Hosting', side: 'vendor' },
];
const at = (more: Partial<Parameters<typeof askedBy>[0]>) => {
  const { offered, named, takenOut } = askedBy({ askers: ASKERS, origin: 'client', picked: null, was: null, ...more });
  return { offered: offered.map(({ id }) => id), named, takenOut: takenOut?.name ?? null };
};

describe('who a request can come from', () => {
  it('is the client’s people alone where it is the client’s, and anyone where it is ours', () => {
    expect(at({})).toEqual({ offered: ['salma', 'khalid'], named: null, takenOut: null });
    expect(at({ origin: 'our_side' }).offered).toEqual(['layla', 'omar', 'salma', 'khalid', 'rami']);
  });

  it('takes out someone picked while it was ours once it is said to be the client’s, and gives them back when it is ours again', () => {
    expect(at({ origin: 'our_side', picked: 'rami' })).toMatchObject({ named: 'rami', takenOut: null });
    expect(at({ picked: 'rami' })).toEqual({ offered: ['salma', 'khalid'], named: null, takenOut: 'Rami Aoun' });
    expect(at({ picked: 'layla' })).toMatchObject({ named: null, takenOut: 'Layla Haddad' });
    expect(at({ picked: 'salma' })).toMatchObject({ named: 'salma', takenOut: null });
  });

  it('keeps whom an older request names among the choices, though it is a vendor’s person or the list of people is missing', () => {
    const was = { id: 'rami', name: 'Rami Aoun' };
    expect(at({ was, picked: 'rami' })).toEqual({ offered: ['salma', 'khalid', 'rami'], named: 'rami', takenOut: null });
    expect(at({ was, picked: 'khalid' })).toMatchObject({ named: 'khalid', takenOut: null });
    expect(at({ askers: [], was, picked: 'rami' })).toEqual({ offered: ['rami'], named: 'rami', takenOut: null });
  });
});
