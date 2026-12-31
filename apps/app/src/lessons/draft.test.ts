import { describe, expect, it } from 'vitest';
import type { Entry } from '../registers/data';
import { asSent, draftOf } from './draft';
import { lessonsHeadline } from './read';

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

describe('the one large thing over the lessons', () => {
  const said = (count: { waiting: number; kept: number }, archived = false, locale: 'en' | 'ar' = 'en') => lessonsHeadline({ locale, today: '2027-03-10' }, count, archived).lines.join(' ').replaceAll('\u00a0', ' ');

  it('is what waits to be confirmed, then what was kept, then that there is none yet', () => {
    expect([said({ waiting: 2, kept: 3 }), said({ waiting: 0, kept: 3 }), said({ waiting: 0, kept: 0 })]).toEqual(['Two lessons wait to be confirmed', '3 lessons from this project', 'No lessons yet']);
  });

  it('says of an archived project that none was recorded, since none is to come', () => {
    expect([said({ waiting: 0, kept: 0 }, true), said({ waiting: 0, kept: 0 }, true, 'ar')]).toEqual(['No lessons were recorded', 'لم يُسجَّل أي درس']);
    expect(said({ waiting: 0, kept: 3 }, true)).toBe('3 lessons from this project');
  });
});
