import { describe, expect, it } from 'vitest';
import type { Item, StakeholderRow } from '../registers/data';
import { beganAt, set, toSend } from '../registers/correction';
import { GROUP, messageDraftOf, messageFrom, placeDraftOf, ratingsFrom } from './draft';

const words = { week: 'Every week', two: 'Every two weeks', month: 'Every month' };
const report = { what: 'The weekly report', audiencePartyId: 'qamar', audienceGroup: null, frequency: 'weekly, on Sundays', owner: { id: 'layla' }, kind: 'report', purpose: null, channel: 'Email', language: 'en', sharing: 'internal', named: [{ id: 'yousef' }] } as unknown as Item;
const asks = { rhythm: 'week', duty: 'duty-1', to: null } as const;

describe('a message as its panel holds it', () => {
  it('goes back as it came where nothing was set, with the words of its rhythm and whom it names', () => {
    expect(messageFrom(messageDraftOf(report, asks), report, 'week', words)).toEqual({
      what: 'The weekly report',
      audiencePartyId: 'qamar',
      audienceGroup: null,
      purpose: null,
      frequency: 'weekly, on Sundays',
      channel: 'Email',
      ownerPersonId: 'layla',
      namedPersonIds: ['yousef'],
      kind: 'report',
      language: 'en',
      obligationFactId: 'duty-1',
      sharing: 'internal',
    });
  });

  it('takes a group in words, and another rhythm', () => {
    const d = { ...messageDraftOf(report, asks), to: { party: GROUP, group: ' Clinic managers ' }, often: { every: 'month' as const, words: '' } };
    expect(messageFrom(d, report, 'week', words)).toMatchObject({ audiencePartyId: null, audienceGroup: 'Clinic managers', frequency: 'Every month' });
    expect(messageFrom({ ...d, often: { every: 'own', words: ' After each release ' } }, report, 'week', words).frequency).toBe('After each release');
    expect(messageFrom({ ...d, often: { every: null, words: '' } }, report, 'week', words).frequency).toBeNull();
  });

  it('keeps what somebody else changed while it was corrected', () => {
    const before = messageDraftOf(report, asks);
    const mine = set(beganAt(3, before), { what: 'The report on Sundays' }, before);
    const theirs = { ...report, channel: 'Teams', frequency: 'After each release' } as Item;
    const now = messageDraftOf(theirs, { ...asks, rhythm: null });
    expect(messageFrom({ ...now, ...toSend(mine, now) }, theirs, null, words)).toMatchObject({ what: 'The report on Sundays', channel: 'Teams', frequency: 'After each release' });
  });

  it('starts empty, for the party it was asked for', () => {
    expect(messageDraftOf(null, { rhythm: null, duty: null, to: 'bayan' })).toMatchObject({ what: '', to: { party: 'bayan', group: '' }, often: { every: null, words: '' }, sharing: 'internal' });
  });
});

it('a person’s place goes back as it came, without the spaces around their part', () => {
  const row = { influence: 'high', interest: null, role: 'Sponsor', relationshipOwner: { id: 'layla' } } as unknown as StakeholderRow;
  expect(ratingsFrom(placeDraftOf(row))).toEqual({ role: 'Sponsor', influence: 'high', interest: null, relationshipOwnerId: 'layla' });
  expect(ratingsFrom({ ...placeDraftOf(null), part: '  ' })).toEqual({ role: null, influence: null, interest: null, relationshipOwnerId: null });
});
