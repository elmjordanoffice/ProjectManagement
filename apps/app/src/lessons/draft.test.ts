import { describe, expect, it } from 'vitest';
import type { Entry } from '../registers/data';
import { asSent, draftOf } from './draft';

const cost = { kind: 'cost' as const, amountMinor: 1_200_000, currency: 'SAR', how: null };
const lesson = { title: 'One workshop settles it', description: null, owner: null, tags: ['design', 'review'], fields: { whatHappened: null, learned: 'Bring everyone', nextTime: null, costOrSaving: cost } } as unknown as Entry;

describe('a lesson as its panel holds it', () => {
  it('reads what was written, what it cost and its tags on one line', () => {
    expect(draftOf(lesson, (tags) => tags.join(', '))).toEqual({ title: 'One workshop settles it', happened: '', learned: 'Bring everyone', next: '', about: '', cost: { kind: 'cost', amount: '12000.00', how: '' }, tags: 'design, review', owner: null, scope: 'organisation' });
  });

  it('sends what was set and nothing else', () => {
    expect(asSent({ next: ' Book the room early ' }, cost)).toEqual({ entry: {}, fields: { nextTime: 'Book the room early' } });
    expect(asSent({ cost: { kind: 'none', amount: '', how: '' }, tags: '' }, null)).toEqual({ entry: {}, fields: { costOrSaving: null }, tags: [] });
    expect(asSent({ owner: null, about: '' }, cost)).toEqual({ entry: { ownerPersonId: null, description: null }, fields: {} });
  });
});
