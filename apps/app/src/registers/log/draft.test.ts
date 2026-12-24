import { describe, expect, it } from 'vitest';
import type { Entry } from '../data';
import { asNew, asSent, draftOf } from './draft';

const typed = (day: string) => `on ${day}`;
const risk = {
  title: 'Hosting is late',
  description: null,
  reviewOn: '2027-03-15',
  closedOn: null,
  sharing: 'internal',
  status: 'open',
  owner: { id: 'layla', name: 'Layla Haddad', onProject: true },
  verifier: null,
  fields: { response: 'Ask Rami', earlySign: null, cause: null, effect: null, likelihood: 'high', impact: 4 },
} as unknown as Entry;

describe('an entry as its panel holds it', () => {
  it('reads each kind’s own fields, a rating on five points alone, and its day where the kind keeps it', () => {
    expect(draftOf('risk', risk, 'task', typed)).toMatchObject({ title: 'Hosting is late', about: '', response: 'Ask Rami', earlySign: '', rating: { likelihood: null, impact: 4 }, owner: 'layla', day: '2027-03-15', status: 'open', closedOn: '', task: 'task' });
    const dependency = { ...risk, reviewOn: null, closedOn: '2027-03-02', status: 'met', fields: { direction: 'they_wait', onPartyId: 'bayan', neededBy: '2027-04-01', needed: null } } as unknown as Entry;
    expect(draftOf('dependency', dependency, null, typed)).toMatchObject({ direction: 'they_wait', party: 'bayan', day: '2027-04-01', closedOn: 'on 2027-03-02' });
    expect(draftOf('issue', null, null, typed)).toMatchObject({ title: '', status: 'open', direction: 'we_wait', day: null, sharing: 'internal' });
  });

  it('sends what was set and nothing else, under the server’s names', () => {
    expect(asSent('risk', { response: ' Write to the client ' })).toEqual({ entry: {}, fields: { response: 'Write to the client' } });
    expect(asSent('risk', { day: null, owner: null, about: '' })).toEqual({ entry: { reviewOn: null, ownerPersonId: null, description: null }, fields: {} });
    expect(asSent('risk', { rating: { likelihood: 2, impact: null } })).toEqual({ entry: {}, fields: { likelihood: 2, impact: null } });
    expect(asSent('assumption', { day: '2027-04-01', checker: 'salma', owner: 'hana' })).toEqual({ entry: { ownerPersonId: 'hana' }, fields: { confirmBy: '2027-04-01', whoCanConfirm: 'salma' } });
    expect(asSent('dependency', { party: null, direction: 'we_wait' })).toEqual({ entry: {}, fields: { onPartyId: null, direction: 'we_wait' } });
    // Set while the panel asked for another kind.
    expect(asSent('issue', { response: 'Ask', checker: 'salma', rating: { likelihood: 1, impact: 1 } })).toEqual({ entry: {}, fields: {} });
  });

  it('writes a new entry whole', () => {
    const { entry, fields } = asNew('risk', { ...draftOf('risk', null, null, typed), title: 'Hosting is late ' });
    expect(entry).toEqual({ title: 'Hosting is late', description: null, ownerPersonId: null, reviewOn: null, sharing: 'internal', namedPersonIds: [] });
    expect(fields).toMatchObject({ response: null, likelihood: null, impact: null });
  });
});
