import { describe, expect, it } from 'vitest';
import { leftOrganisation, movedFrom, placeOf } from './place';

const QPP = { id: 'qpp', name: 'Qamar patient portal', myRole: 'co_manager' as const };
const WGR = { id: 'wgr', name: 'Wadi Ghaim refill app', myRole: 'manager' as const };
const open = placeOf('sarab', QPP);

describe('what became of somebody’s place on the project that is open', () => {
  it('is nothing while they are still on it in the same role, whatever else the list says', () => {
    expect(movedFrom(open, 'sarab', [WGR, { ...QPP, name: 'Qamar portal' }])).toBeNull();
    // Opened for the first time, with no project, or in another organisation that they chose themselves.
    expect(movedFrom(null, 'sarab', [WGR])).toBeNull();
    expect(movedFrom(placeOf('sarab', null), 'sarab', [WGR])).toBeNull();
    expect(movedFrom(open, 'other', [])).toBeNull();
  });

  it('is that it isn’t theirs any more, by the name it had', () => {
    expect(movedFrom(open, 'sarab', [WGR])).toEqual({ kind: 'gone', id: 'qpp', name: 'Qamar patient portal' });
  });

  it('is another role, or none', () => {
    expect(movedFrom(open, 'sarab', [{ ...QPP, myRole: 'observer' }])).toEqual({ kind: 'role', id: 'qpp', name: 'Qamar patient portal', role: 'observer' });
    expect(movedFrom(open, 'sarab', [{ ...QPP, myRole: null }])).toEqual({ kind: 'role', id: 'qpp', name: 'Qamar patient portal', role: null });
  });
});

describe('the organisation that somebody was taken out of', () => {
  const layla = { user: { id: 'layla' }, organisations: [{ id: 'sarab', name: 'Sarab Systems' }, { id: 'own', name: 'Layla' }] };
  const without = { ...layla, organisations: layla.organisations.slice(1) };

  it('is named where it was the one open', () => {
    expect(leftOrganisation(layla, without, 'sarab')).toBe('Sarab Systems');
    expect(leftOrganisation(layla, { ...layla, organisations: [] }, 'sarab')).toBe('Sarab Systems');
  });

  it('is nobody else’s to hear, and isn’t said where another one is open', () => {
    expect(leftOrganisation(null, without, 'sarab')).toBeNull();
    expect(leftOrganisation(layla, layla, 'sarab')).toBeNull();
    expect(leftOrganisation(layla, without, 'own')).toBeNull();
    expect(leftOrganisation(layla, { ...without, user: { id: 'yousef' } }, 'sarab')).toBeNull();
  });
});
