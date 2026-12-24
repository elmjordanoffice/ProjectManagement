import { describe, expect, it } from 'vitest';
import { acceptanceActions, deemedDateProblem, deliveryStands, isAccepted, isMet, reviewState, unansweredInTime, type AcceptanceView } from './acceptance';

/** The solution design, delivered on 10 March 2027; the review under clause 7.1 ends on 24 March. */
const design: AcceptanceView = { status: 'delivered', reviewDue: '2027-03-24', shared: false, frozen: false, silenceCounts: true, round: 1, replacesKept: false, answeredInApp: false };
const manager = { manages: true, isProjectManager: true };
const coManager = { manages: true, isProjectManager: false };

describe('what counts as done', () => {
  it('is what the plan marks done, and a milestone its party has accepted before anyone marks it', () => {
    expect(isMet({ status: 'done', owedToParty: false }, false)).toBe(true);
    expect(isMet({ status: 'not_started', owedToParty: true }, true)).toBe(true);
    expect(isMet({ status: 'not_started', owedToParty: true }, false)).toBe(false);
    // Only the party it is owed to can accept it.
    expect(isMet({ status: 'in_progress', owedToParty: false }, true)).toBe(false);
  });
});

describe('delivery and acceptance', () => {
  it('follows the review window week by week', () => {
    expect(reviewState(design, '2027-03-10')).toBe('open');
    expect(reviewState(design, '2027-03-17')).toBe('open');
    expect(reviewState(design, '2027-03-24')).toBe('ends_today');
    expect(reviewState(design, '2027-03-25')).toBe('ended');
    expect(reviewState({ ...design, reviewDue: null }, '2027-04-01')).toBe('no_window');
    expect(reviewState({ ...design, status: 'accepted' }, '2027-03-25')).toBe('answered');
  });

  it('offers "count as accepted" to the project manager only, from the day after the review ended', () => {
    expect(acceptanceActions(design, '2027-03-24', manager).countAsAccepted).toBe(false);
    expect(acceptanceActions(design, '2027-03-31', manager).countAsAccepted).toBe(true);
    expect(acceptanceActions(design, '2027-03-31', coManager).countAsAccepted).toBe(false);
    // Without the clause that says silence counts, it is never offered.
    expect(acceptanceActions({ ...design, silenceCounts: false }, '2027-03-31', manager).countAsAccepted).toBe(false);
  });

  it('needs the counted day after the review ended and no later than today', () => {
    expect(deemedDateProblem('2027-03-24', '2027-03-24', '2027-03-31')).toBe('review_not_ended');
    expect(deemedDateProblem('2027-03-20', '2027-03-24', '2027-03-31')).toBe('review_not_ended');
    expect(deemedDateProblem('2027-04-01', '2027-03-24', '2027-03-31')).toBe('after_today');
    expect(deemedDateProblem('2027-03-31', '2027-03-24', '2027-03-31')).toBeNull();
    expect(deemedDateProblem('2027-03-25', '2027-03-24', '2027-03-31')).toBeNull();
  });

  it('lets only the project manager ask the client, once', () => {
    expect(acceptanceActions(design, '2027-03-10', manager).share).toBe(true);
    expect(acceptanceActions(design, '2027-03-10', coManager).share).toBe(false);
    expect(acceptanceActions({ ...design, shared: true }, '2027-03-10', manager).share).toBe(false);
  });

  it('lets the co-manager record answers received outside the app, and a new delivery after defects', () => {
    expect(acceptanceActions(design, '2027-03-10', coManager)).toEqual({ share: false, record: true, deliverAgain: false, countAsAccepted: false, takeBack: null, remove: false });
    expect(acceptanceActions({ ...design, status: 'defects' }, '2027-03-20', coManager)).toMatchObject({ record: false, deliverAgain: true });
  });

  it('offers nothing once frozen by an approved payment request, or to anyone who does not manage the project', () => {
    const none = { share: false, record: false, deliverAgain: false, countAsAccepted: false, takeBack: null, remove: false };
    expect(acceptanceActions({ ...design, status: 'accepted', frozen: true }, '2027-03-31', manager)).toEqual(none);
    expect(acceptanceActions(design, '2027-03-31', { manages: false, isProjectManager: false })).toEqual(none);
  });

  it('removes a delivery whole only while it is the first and nobody has answered it', () => {
    const removes = (a: Partial<AcceptanceView>) => acceptanceActions({ ...design, ...a }, '2027-03-20', manager).remove;
    expect(removes({})).toBe(true);
    expect(removes({ shared: true })).toBe(true);
    // Changes the client asked for, told us or written in the app, and every delivery after them.
    expect(removes({ status: 'defects' })).toBe(false);
    expect(removes({ status: 'defects', answeredInApp: true })).toBe(false);
    expect(removes({ round: 2, replacesKept: true })).toBe(false);
    expect(acceptanceActions(design, '2027-03-20', coManager).remove).toBe(false);
  });

  it('takes back a delivery made again while nobody has answered it or was asked about it, for whoever may record one', () => {
    const again: AcceptanceView = { ...design, round: 2, replacesKept: true };
    const takes = (a: Partial<AcceptanceView>, who = coManager) => acceptanceActions({ ...again, ...a }, '2027-03-20', who).takeBack;
    expect(takes({})).toBe('delivery');
    expect(takes({}, manager)).toBe('delivery');
    expect(takes({ shared: true })).toBeNull();
    expect(takes({ status: 'accepted' })).toBeNull();
    // A release that was delivered gave this round, and still says so.
    expect(takes({ replacesKept: false })).toBeNull();
    expect(acceptanceActions(again, '2027-03-20', { manages: false, isProjectManager: false }).takeBack).toBeNull();
  });

  it('takes back an answer a manager recorded, and never one the client gave in Almodeer', () => {
    const sentBack: AcceptanceView = { ...design, status: 'defects' };
    expect(acceptanceActions(sentBack, '2027-03-20', coManager).takeBack).toBe('answer');
    expect(acceptanceActions({ ...sentBack, round: 2, replacesKept: true }, '2027-03-20', coManager).takeBack).toBe('answer');
    expect(acceptanceActions({ ...sentBack, answeredInApp: true }, '2027-03-20', manager).takeBack).toBeNull();
  });

  it('counts the deliveries the client did not answer in time', () => {
    const list = [design, { ...design, reviewDue: '2027-04-07' }, { ...design, status: 'accepted' as const }];
    expect(unansweredInTime(list, '2027-03-24')).toBe(0);
    expect(unansweredInTime(list, '2027-03-25')).toBe(1);
  });

  it('treats an acceptance counted under the contract as accepted, and a delivery sent back as none', () => {
    expect(['delivered', 'defects', 'accepted', 'deemed'].map((s) => isAccepted(s as AcceptanceView['status']))).toEqual([false, false, true, true]);
    // A delivery the client sent back is no delivery until it is made again.
    expect(['delivered', 'defects', 'accepted', 'deemed'].map((s) => deliveryStands(s as AcceptanceView['status']))).toEqual([true, false, true, true]);
  });
});
