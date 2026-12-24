import { describe, expect, it } from 'vitest';
import { says, type Said } from './change';

const file: Said = { title: 'Server hosting offer', kind: 'correspondence', datedOn: '2027-03-04', description: 'Prices for a year.', stage: 'planning', lifecycle: 'approved', tags: ['hosting', 'offers'], sharing: { roles: ['team', 'sponsor'], parties: ['p1'] } };

describe('whether a file still says what a change of it said', () => {
  it('looks only at the details that change was of', () => {
    expect(says(file, { is: 'details', title: 'Server hosting offer' })).toBe(true);
    expect(says({ ...file, description: 'Prices for two years.' }, { is: 'details', title: 'Server hosting offer' })).toBe(true);
    expect(says({ ...file, title: 'Hosting offer, signed' }, { is: 'details', title: 'Server hosting offer' })).toBe(false);
    expect(says(file, { is: 'details', datedOn: null })).toBe(false);
  });

  it('takes tags and readers in any order, and none missing', () => {
    expect(says(file, { is: 'tags', tags: ['offers', 'hosting'] })).toBe(true);
    expect(says(file, { is: 'tags', tags: ['offers'] })).toBe(false);
    expect(says(file, { is: 'sharing', roles: ['sponsor', 'team'], parties: ['p1'] })).toBe(true);
    expect(says({ ...file, sharing: null }, { is: 'sharing', roles: ['sponsor', 'team'], parties: ['p1'] })).toBe(false);
  });

  it('knows its state', () => {
    expect(says(file, { is: 'state', lifecycle: 'approved' })).toBe(true);
    expect(says({ ...file, lifecycle: 'draft' }, { is: 'state', lifecycle: 'approved' })).toBe(false);
  });
});
