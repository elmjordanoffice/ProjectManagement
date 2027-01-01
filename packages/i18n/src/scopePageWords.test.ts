import { describe, expect, it } from 'vitest';
import { aroundClause, changesHeadline, changeStands, checkSaid, deliverableStands, feeShare, handedOverSaid, inMarks, offerDone, offerSaid, offerTitle, quotesMatched, requestName, scopeCount, scopeHeadline, scopePageWords, scopeWithin, weighBy, type DeliverableStanding } from './scopePageWords';

const TODAY = '2027-03-10';
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replace(/[\u2066-\u2069]/g, '');
const EN = { locale: 'en', today: TODAY } as const;
const AR = { locale: 'ar', today: TODAY } as const;
const RELEASES = ['Release for user acceptance testing', 'Production release'];

describe('the words of Scope and quality', () => {
  it('lead with the deliverables that nothing says how to accept', () => {
    const said = (of: Parameters<typeof scopeHeadline>[1]) => plain(scopeHeadline(EN, of).lines.join(' '));
    expect(said({ total: 5, lacking: 3, excused: 0, accepted: 1, found: 0 })).toBe('3 deliverables lack acceptance criteria');
    expect(said({ total: 5, lacking: 0, excused: 0, accepted: 1, found: 0 })).toBe('One deliverable accepted so far');
    expect(said({ total: 5, lacking: 0, excused: 0, accepted: 0, found: 0 })).toBe('Every deliverable has acceptance criteria');
    expect(said({ total: 5, lacking: 0, excused: 1, accepted: 0, found: 0 })).toBe('No deliverable lacks acceptance criteria');
    expect(said({ total: 0, lacking: 0, excused: 0, accepted: 0, found: 5 })).toBe('5 deliverables in the contract');
    expect(said({ total: 0, lacking: 0, excused: 0, accepted: 0, found: 0 })).toBe('No deliverables yet');
    expect(said({ total: 0, lacking: 0, excused: 0, accepted: 0, found: 0, handed: 1 })).toBe('No deliverables are listed');
  });

  it('say what was delivered where the contract gave no deliverable to list', () => {
    const live = { name: 'Go-live', on: '2026-10-28', status: 'accepted', acceptedOn: '2026-11-03' } as const;
    expect(plain(handedOverSaid(EN, [live])!)).toBe('Go-live was delivered on 28 October 2026 and accepted on 3 November 2026.');
    expect(plain(handedOverSaid(AR, [live])!)).toBe('سُلّم «Go-live» في 28 أكتوبر 2026، وقُبل في 3 نوفمبر 2026.');
    expect(plain(handedOverSaid(EN, [{ ...live, status: 'delivered', acceptedOn: null }])!)).toBe('Go-live was delivered on 28 October 2026, and no answer is recorded yet.');
    expect(plain(handedOverSaid(EN, [{ ...live, status: 'defects', acceptedOn: null }])!)).toBe('Go-live was delivered on 28 October 2026 and came back with defects.');
    expect(plain(handedOverSaid(EN, [live, { ...live, acceptedOn: null }])!)).toBe('2 deliveries are recorded in the plan, 1 of them accepted.');
    expect(plain(handedOverSaid(AR, [live, { ...live, acceptedOn: null }])!)).toBe('سُجّل في الخطة تسليمان، والمقبول منهما 1.');
    expect(handedOverSaid(EN, [])).toBeNull();
  });

  it('call a request by its number, in its page’s head and wherever it is spoken of', () => {
    expect([requestName('en', 'CR-3'), requestName('ar', 'CR-3')].map(plain)).toEqual(['Request CR-3', 'الطلب CR-3']);
  });

  it('offer the contract’s own test by name to one deliverable, and by count to several', () => {
    expect(offerTitle('en', RELEASES, false)).toBe('The contract already gives two of these a test');
    expect(offerTitle('en', RELEASES, true)).toBe('Two of these have the contract’s own test');
    expect(offerTitle('en', ['Production release'], false)).toBe('The contract already gives Production release a test');
    expect(offerDone('en', RELEASES)).toBe('Set for these two');
    expect(plain(offerTitle('ar', RELEASES, false))).toBe('في العقد معيار جاهز لاثنين منها');
    expect(plain(offerDone('ar', RELEASES))).toBe('حُدّد لهذين المُخرَجين');
    expect(offerSaid('en', RELEASES)).toBe('Use it for these two: Release for user acceptance testing and Production release');
    expect(plain(offerSaid('ar', RELEASES))).toMatch(/^اعتماده لهذين المُخرَجين: /);
  });

  it('count milestones in a word, and in the noun itself in Arabic', () => {
    const { link } = scopePageWords('ar');
    expect([1, 2, 5, 12].map((n) => scopeCount('ar', link.linked, n))).toEqual(['رُبط مَعلَم واحد', 'رُبط المَعلَمان', 'رُبطت المعالم الخمسة', 'رُبط 12 مَعلَمًا']);
    expect([1, 2, 5, 12].map((n) => scopeCount('en', scopePageWords('en').link.all, n))).toEqual(['Link this milestone', 'Link these two milestones', 'Link these five milestones', 'Link these 12 milestones']);
  });

  it('say how far a deliverable has come by its last step', () => {
    const none: DeliverableStanding = { checks: 1, passed: 0, failed: 0, settled: false, deliveredOn: null, reviewEnds: null, acceptedOn: null, bySilence: false, returned: false, openWhenAccepted: 0 };
    const said = (of: Partial<DeliverableStanding>) => plain(deliverableStands(EN, { ...none, ...of }));
    expect(said({})).toBe('Criteria set');
    expect(said({ checks: 3, passed: 1 })).toBe('1 of 3 checks passed');
    expect(said({ checks: 3, passed: 1, failed: 1 })).toBe('1 check failed');
    expect(said({ checks: 3, passed: 3, settled: true })).toBe('Its checks passed');
    expect(said({ deliveredOn: '2027-03-09' })).toBe('Delivered 9 Mar');
    expect(said({ deliveredOn: '2027-03-09', reviewEnds: '2027-03-23' })).toBe('Delivered 9 Mar, they answer by 23 Mar');
    expect(said({ deliveredOn: '2027-03-01', returned: true })).toBe('Came back with defects');
    expect(said({ deliveredOn: '2027-03-01', acceptedOn: '2027-03-09' })).toBe('Accepted 9 Mar');
    expect(said({ deliveredOn: '2027-02-01', acceptedOn: '2027-03-09', bySilence: true })).toBe('Accepted by silence 9 Mar');
    expect(said({ acceptedOn: '2027-03-09', openWhenAccepted: 2 })).toBe('Accepted with 2 checks not passed');
    expect(plain(deliverableStands(AR, { ...none, deliveredOn: '2027-03-09', reviewEnds: '2027-03-23' }))).toBe('سُلّم في 9 مارس، وموعد ردهم 23 مارس');
  });

  it('say how a check went with its day and whoever looked', () => {
    const looked = { state: 'Passed', on: '2027-03-08', by: 'Layla Haddad' };
    expect(plain(checkSaid(EN, looked))).toBe('Passed, 8 March, by Layla Haddad');
    expect(plain(checkSaid(AR, { ...looked, state: 'اجتاز' }))).toBe('اجتاز في 8 مارس، بحسب Layla Haddad');
    expect(plain(checkSaid(EN, { ...looked, by: null }))).toBe('Passed, 8 March');
    expect(checkSaid(EN, { state: 'Not checked yet', on: null, by: null })).toBe('Not checked yet');
  });

  it('say a share of the fee as exactly as the contract gives it, and how long someone has', () => {
    expect([20, 12.5, 0].map((share) => feeShare('en', share))).toEqual(['20%', '12.5%', '0%']);
    expect(scopeWithin('en', { n: 10, unit: 'working_days' })).toBe('10 working days');
    expect([1, 2, 10, 11].map((n) => scopeWithin('ar', { n, unit: 'working_days' }))).toEqual(['يوم عمل واحد', 'يومَي عمل', '10 أيام عمل', '11 يوم عمل']);
  });

  it('quote a request in the marks of its own language', () => {
    expect([inMarks('Can patients book?'), inMarks('أضيفوا خيار الدفع')]).toEqual(['“Can patients book?”', '«أضيفوا خيار الدفع»']);
  });

  it('put a clause where its sentence has it', () => {
    expect(aroundClause(scopePageWords('en').state.gives)).toEqual(['', ' gives a test']);
    expect(aroundClause(scopePageWords('ar').state.gives)).toEqual(['في ', ' معيار جاهز']);
  });
});

describe('the words of a request', () => {
  it('lead with the requests that wait for an answer', () => {
    expect(plain(changesHeadline(EN, { total: 3, waiting: 1 }).lines.join(' '))).toBe('One request waits for your answer');
    expect(plain(changesHeadline(EN, { total: 3, waiting: 0 }).lines.join(' '))).toBe('Every request has its answer');
    expect(plain(changesHeadline(EN, { total: 0, waiting: 0 }).lines.join(' '))).toBe('No change asked for yet');
  });

  it('say the day it is to be weighed by and how it was counted, or by how much it has passed', () => {
    const within = { n: 10, unit: 'working_days' as const };
    const now = weighBy(EN, { by: '2027-03-24', receivedOn: TODAY, within });
    expect([now.words, plain(now.day), now.late, now.counted]).toEqual(['To be weighed by {day}', '24 March', null, '10 working days from today']);
    expect(weighBy(EN, { by: '2027-03-22', receivedOn: '2027-03-08', within }).counted).toBe('10 working days from the day it came');
    expect(weighBy(EN, { by: '2027-03-22', receivedOn: '2027-03-08', within: null }).counted).toBeNull();
    const past = weighBy(EN, { by: '2027-03-07', receivedOn: '2027-02-21', within });
    expect([past.words, plain(past.late ?? ''), past.counted]).toEqual(['It was to be weighed by {day}, {late}', '3 days late', null]);
  });

  it('say how many of the quotes Deputy relies on are in the contract', () => {
    expect(quotesMatched('en', 3, 1)).toBe('3 quotes match the contract, 1 left out');
    expect(quotesMatched('en', 1, 0)).toBe('1 quote matches the contract');
    expect(quotesMatched('ar', 3, 1)).toBe('3 اقتباسات تطابق العقد، واستُبعد واحد');
    expect(quotesMatched('ar', 2, 2)).toBe('اقتباسان يطابقان العقد، واستُبعد اثنان');
  });

  it('name where one stands on its own page', () => {
    const said = (of: Parameters<typeof changeStands>[1], at: typeof EN | typeof AR = EN) => {
      const { words, more } = changeStands(at, of);
      return plain(`${words}${more ?? ''}`);
    };
    const daysLeft = { n: 10, unit: 'working_days' } as const;
    expect(said({ is: 'yours', by: '2027-03-24', daysLeft })).toBe('Your answer by 24 March, 10 working days left');
    expect(said({ is: 'yours', by: '2027-03-24', daysLeft }, AR)).toBe('ردك مطلوب بحلول 24 مارس، بقيت 10 أيام عمل');
    expect(said({ is: 'yours', by: '2027-03-11', daysLeft: { n: 1, unit: 'calendar_days' } })).toBe('Your answer by 11 March, 1 day left');
    expect(said({ is: 'yours', by: null, daysLeft: null })).toBe('It waits for your answer');
    expect(said({ is: 'past', days: 3, by: '2027-03-07' })).toBe('Your answer is 3 days late, due 7 March');
    expect(said({ is: 'past', days: 3, by: '2027-03-07' }, AR)).toBe('تأخر ردك 3 أيام، وكان موعده 7 مارس');
    expect([changeStands(EN, { is: 'past', days: 3, by: '2027-03-07' }).late, changeStands(EN, { is: 'today' }).late]).toEqual([true, false]);
    expect(said({ is: 'draft' })).toBe('Its change request isn’t whole yet');
    expect(said({ is: 'signed', on: '2027-03-09' })).toBe('Signed on 9 March');
    expect(said({ is: 'signed', on: '2027-03-09' }, AR)).toBe('وُقّع في 9 مارس');
  });
});
