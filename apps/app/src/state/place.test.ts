import { afterEach, describe, expect, it, vi } from 'vitest';
import { didItThemselves, leftOrganisation, movedFrom, onProjectGone, placeChanged, placeOf, projectGone } from './place';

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

describe('whose doing it was', () => {
  afterEach(() => void vi.useRealTimers());

  it('is somebody else’s, whatever the page saved by itself or the person saved of their work a moment before', () => {
    for (const path of ['commitments.prepareDrafts', 'people.refresh', 'plan.updateTask']) placeChanged(path, null);
    placeChanged('invitations.accept', new Error('noLongerValid'));
    expect(didItThemselves()).toBe(false);
  });

  it('is their own where they have just taken that place, and not for long', () => {
    vi.useFakeTimers();
    placeChanged('invitations.accept', null);
    expect(didItThemselves()).toBe(true);
    vi.advanceTimersByTime(60_000);
    expect(didItThemselves()).toBe(false);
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

it('closes what was opened in a project that is gone, and nothing that has closed already', () => {
  const closed: string[] = [];
  const ends = ['a task', 'a person'].map((what) => onProjectGone(() => closed.push(what)));
  projectGone();
  expect(closed).toEqual(['a task', 'a person']);
  ends[0]!();
  projectGone();
  expect(closed).toEqual(['a task', 'a person', 'a person']);
  ends[1]!();
});
