/**
 * Not heard yet's lines (docs/foresight.md section 8.2; E101): each kind's threshold on a Sunday-to-
 * Thursday week, a party's lines beneath its own, the answers, and that no line carries a person.
 */
import { describe, expect, it } from 'vitest';
import { expectedNext, notHeardCount, notHeardGroup, notHeardLines, notHeardMessageRecords, notHeardMoreThanToday, notHeardOnToday, type NotHeardInput } from './notHeard';
import { saudiCalendar } from './test/saudiCalendar';
import { lastWordFrom } from './notHeard';

const cal = saudiCalendar();
const TODAY = '2027-03-10';
const QAMAR = 'party-qamar';

const base = (over: Partial<NotHeardInput> = {}): NotHeardInput => ({
  today: TODAY,
  calendar: cal,
  readerPersonId: 'p-layla',
  commitments: [],
  parties: [],
  reviews: [],
  replies: [],
  dependencies: [],
  duties: [],
  risks: [],
  answers: [],
  ...over,
});

const yousef = { personId: 'p-yousef', ourSide: true, hasAccount: true };
const salma = { personId: 'p-salma', ourSide: false, hasAccount: true };

/** QPP on 10 March 2027, as section 1.2 item 21 reads it. */
const qpp = (today = TODAY): NotHeardInput =>
  base({
    today,
    commitments: [
      { taskId: 'review', name: 'Client review of the design', due: '2027-03-07', start: '2027-02-21', partyId: QAMAR, owners: [salma], lastCheckin: '2027-02-17', heldUp: false },
      { taskId: 'sdd', name: 'Write the solution design document', due: '2027-03-14', start: '2027-01-26', partyId: null, owners: [yousef], lastCheckin: '2027-03-02', heldUp: false },
      { taskId: 'm2', name: 'Solution design accepted', due: '2027-03-07', start: '2027-03-07', partyId: null, owners: [{ personId: 'p-layla', ourSide: true, hasAccount: true }], lastCheckin: null, heldUp: false },
    ],
    parties: [
      { id: QAMAR, name: 'Qamar Health Cluster', lastWord: '2027-02-17' },
      { id: 'party-bayan', name: 'Bayan Hosting', lastWord: '2027-03-03' },
    ],
    dependencies: [{ id: 'dep', title: 'The client’s written approval of the hosting company.', neededBy: '2027-03-15', raisedOn: '2027-02-24', lastReviewedOn: null, ownerPartyId: QAMAR }],
    duties: [{ ruleId: 'rule-52', label: 'Give access to test environments', on: '2027-02-07', clause: '5.2', partyId: QAMAR }],
  });

describe('the lines', () => {
  it('on QPP on 10 March 2027: the client’s line with its records beneath, and nothing yet for the milestone that fell due on 7 March', () => {
    const { lines } = notHeardLines(qpp());
    expect(lines.map((l) => [l.key, l.parentKey, l.lastWordOn])).toEqual([
      // The party's line is needed by the soonest work it owes, and its records follow it, the soonest first.
      [`party:${QAMAR}`, null, '2027-02-17'],
      ['duty:rule-52:2027-02-07', `party:${QAMAR}`, null],
      ['commitment:review', `party:${QAMAR}`, '2027-02-17'],
      ['dependency:dep', `party:${QAMAR}`, '2027-02-24'],
    ]);
    // Yousef checked in on 2 March: six working days, fewer than ten.
    expect(lines.some((l) => l.recordId === 'sdd')).toBe(false);
    expect(lines.find((l) => l.kind === 'duty')).toMatchObject({ clause: '5.2', party: { id: QAMAR, name: 'Qamar Health Cluster' }, ask: 'party' });
  });

  it('on 24 March 2027, the 2 March check-in is more than 10 working days old, and the line asks the owner on our side', () => {
    const { lines } = notHeardLines(qpp('2027-03-24'));
    expect(lines.find((l) => l.recordId === 'sdd')).toMatchObject({ kind: 'commitment', lastWordOn: '2027-03-02', due: '2027-03-14', ask: 'owner', parentKey: null });
    // The project manager's own milestone, with no check-in since it fell due on 7 March, shows too; she reads it, so nobody is asked.
    expect(lines.find((l) => l.recordId === 'm2')).toMatchObject({ kind: 'commitment', lastWordOn: null, due: '2027-03-07', ask: null });
  });

  it('a dependency never reviewed reads its last word from the day it was raised, and has no line on that very day: "nothing recorded since" never names today', () => {
    const input = qpp();
    // Raised on 24 February 2027, as the demo has it: the line names that day, not today.
    expect(notHeardLines(input).lines.find((l) => l.kind === 'dependency')).toMatchObject({ lastWordOn: '2027-02-24', neededOn: '2027-03-15' });
    // Raised today, it has had no time to go quiet.
    const today = notHeardLines({ ...input, dependencies: input.dependencies.map((d) => ({ ...d, raisedOn: TODAY })) }).lines;
    expect(today.some((l) => l.kind === 'dependency')).toBe(false);
    expect(today.every((l) => l.lastWordOn !== TODAY)).toBe(true);
    // Raised yesterday and needed soon, it shows, naming yesterday.
    const yesterday = notHeardLines({ ...input, dependencies: input.dependencies.map((d) => ({ ...d, raisedOn: '2027-03-09' })) }).lines;
    expect(yesterday.find((l) => l.kind === 'dependency')).toMatchObject({ lastWordOn: '2027-03-09' });
  });

  it('a party with word in the last 15 working days, or owing nothing soon, has no line', () => {
    const input = qpp();
    const recent = notHeardLines({ ...input, parties: [{ id: QAMAR, name: 'Qamar Health Cluster', lastWord: '2027-02-18' }] }).lines;
    expect(recent.some((l) => l.kind === 'party')).toBe(false);
    const owesLater = notHeardLines({ ...input, commitments: input.commitments.map((c) => ({ ...c, due: '2027-06-01' })) }).lines;
    expect(owesLater.some((l) => l.kind === 'party')).toBe(false);
  });

  it('review periods, replies and risks follow their thresholds', () => {
    const { lines } = notHeardLines(
      base({
        reviews: [
          { id: 'acc1', taskId: 't', taskName: 'Solution design', partyId: QAMAR, partyName: 'Qamar Health Cluster', reviewDue: '2027-03-15', silenceAccepts: true, silenceClause: 'Clause 7.3' },
          { id: 'acc2', taskId: 't2', taskName: 'Release', partyId: QAMAR, partyName: 'Qamar Health Cluster', reviewDue: '2027-03-16', silenceAccepts: false, silenceClause: null },
        ],
        replies: [
          { id: 'cr', documentKind: 'change_request', title: 'CR-1', sequence: 1, partyId: QAMAR, sentOn: '2027-02-24', dueOn: null },
          { id: 'cr2', documentKind: 'change_request', title: 'CR-2', sequence: 2, partyId: QAMAR, sentOn: '2027-02-25', dueOn: null },
          { id: 'pay', documentKind: 'payment_request', title: 'Payment request 1', sequence: 1, partyId: QAMAR, sentOn: '2027-03-08', dueOn: '2027-03-09' },
        ],
        risks: [
          { id: 'r1', title: 'Late hosting approval', reviewOn: '2027-03-02', lastReviewedOn: null },
          { id: 'r2', title: 'Clinicians unavailable', reviewOn: '2027-03-03', lastReviewedOn: null },
          { id: 'r3', title: 'Reviewed', reviewOn: '2027-02-01', lastReviewedOn: '2027-02-01' },
        ],
      }),
    );
    // Within 3 working days of 10 March is 15 March; ten working days after 24 February is 10 March; five back is 3 March,
    // and a review date five working days past or more shows, as every threshold counts.
    expect(lines.map((l) => l.key).sort()).toEqual(['reply:cr', 'reply:pay', 'review:acc1', 'risk:r1', 'risk:r2'].sort());
    expect(lines.find((l) => l.key === 'review:acc1')).toMatchObject({ silenceAccepts: true, clause: 'Clause 7.3' });
  });

  it('counts every threshold the same way: a silence of N working days or more shows, one day less does not', () => {
    // Ten working days before Wednesday 10 March 2027 is Wednesday 24 February; fifteen is Wednesday 17 February.
    const commitment = (lastCheckin: string) => ({ taskId: `c-${lastCheckin}`, name: lastCheckin, due: '2027-03-14', start: '2027-01-26', partyId: null, owners: [yousef], lastCheckin, heldUp: false });
    const { lines } = notHeardLines(
      base({
        commitments: [commitment('2027-02-24'), commitment('2027-02-25')],
        dependencies: [
          { id: 'd15', title: 'Fifteen', neededBy: '2027-03-15', raisedOn: '2027-01-10', lastReviewedOn: '2027-02-17', ownerPartyId: null },
          { id: 'd14', title: 'Fourteen', neededBy: '2027-03-15', raisedOn: '2027-01-10', lastReviewedOn: '2027-02-18', ownerPartyId: null },
        ],
      }),
    );
    expect(lines.map((l) => l.key).sort()).toEqual(['commitment:c-2027-02-24', 'dependency:d15']);
  });

  it('asks nobody for word on a milestone that was delivered and waits for its party (E168)', () => {
    const owed = { taskId: 'm2', name: 'Solution design accepted', due: '2027-03-07', start: '2027-02-21', partyId: null, owners: [yousef], lastCheckin: null, heldUp: false };
    expect(notHeardLines(base({ commitments: [owed] })).lines.map((l) => l.key)).toEqual(['commitment:m2']);
    expect(notHeardLines(base({ commitments: [{ ...owed, delivered: true }] })).lines).toEqual([]);
  });

  it('shows the project manager’s own commitments as anyone’s, and asks only someone other than the reader', () => {
    const layla = { personId: 'p-layla', ourSide: true, hasAccount: true };
    const own = { taskId: 'm2', name: 'Solution design accepted', due: '2027-03-07', start: '2027-02-21', partyId: null, owners: [layla], lastCheckin: null, heldUp: false };
    const read = (reader: string) => notHeardLines(base({ readerPersonId: reader, commitments: [own] })).lines;
    expect(read('p-layla').map((l) => [l.key, l.ask])).toEqual([['commitment:m2', null]]);
    // The co-manager reading may ask the project manager for word.
    expect(read('p-hana').map((l) => [l.key, l.ask])).toEqual([['commitment:m2', 'owner']]);
  });

  it('offers a party’s word only for a client or vendor with a name: a sponsor’s or partner’s work asks its owner on our side, or no one', () => {
    const sponsorParty = 'party-sponsor';
    const sponsorPerson = { personId: 'p-sponsor', ourSide: false, hasAccount: true };
    const work = (taskId: string, owners: (typeof yousef)[]) => ({ taskId, name: taskId, due: '2027-03-14', start: '2027-01-26', partyId: sponsorParty, owners, lastCheckin: '2027-02-01', heldUp: false });
    const { lines } = notHeardLines(base({ commitments: [work('alone', [sponsorPerson]), work('shared', [sponsorPerson, yousef])] }));
    expect(lines.map((l) => [l.key, l.party, l.ask])).toEqual([
      ['commitment:alone', null, null],
      ['commitment:shared', null, 'owner'],
    ]);
  });

  it('asks no one for word on work that waits for something late, and counts none of it in what a party owes soon', () => {
    const input = qpp();
    const held = { ...input, commitments: input.commitments.map((c) => (c.taskId === 'review' ? { ...c, heldUp: true } : c)) };
    const { lines } = notHeardLines(held);
    // The client cannot start its review: it owes nothing it could give, so its duty and the dependency stand alone.
    expect(lines.map((l) => [l.key, l.parentKey])).toEqual([
      ['duty:rule-52:2027-02-07', null],
      ['dependency:dep', null],
    ]);
  });

  it('counts the lines standing alone once, with a party’s records under its one line', () => {
    const result = notHeardLines(qpp());
    expect(result.lines).toHaveLength(4);
    expect(notHeardCount(result.lines)).toBe(1);
    expect(notHeardMoreThanToday(result.lines)).toBe(0);
    const later = notHeardLines(qpp('2027-03-24'));
    expect(notHeardMoreThanToday(later.lines)).toBe(notHeardCount(later.lines) - notHeardOnToday(later.lines).length);
  });

  it('carries no person: no line holds an owner’s id, and Today shows the three soonest standing alone', () => {
    const result = notHeardLines(qpp('2027-03-24'));
    expect(JSON.stringify(result)).not.toMatch(/p-yousef|p-salma|p-layla/);
    expect(notHeardOnToday(result.lines).every((l) => l.parentKey === null)).toBe(true);
    expect(notHeardOnToday(result.lines).length).toBeLessThanOrEqual(3);
  });
});

describe('answers', () => {
  const answer = (over: Partial<NotHeardInput['answers'][number]>): NotHeardInput['answers'][number] => ({
    lineKey: 'commitment:sdd',
    answer: 'heard',
    note: 'The draft is with the hospital’s own reviewers.',
    how: 'phone',
    heardOn: null,
    answeredOn: '2027-03-24',
    quietUntil: '2027-04-07',
    recordOn: null,
    outgoingId: null,
    outgoingStatus: null,
    sentOn: null,
    ...over,
  });

  it('"We heard" quiets a line for 10 working days, then it returns', () => {
    const input = { ...qpp('2027-03-24'), answers: [answer({})] };
    expect(notHeardLines(input).lines.some((l) => l.key === 'commitment:sdd')).toBe(false);
    expect(notHeardLines({ ...input, today: '2027-04-08' }).lines.some((l) => l.key === 'commitment:sdd')).toBe(true);
  });

  it('a day the manager heard from a party is its last word, which its line says when it returns', () => {
    const heard = answer({ lineKey: `party:${QAMAR}`, answeredOn: '2027-03-10', quietUntil: '2027-03-24' });
    const input = { ...qpp('2027-03-25'), answers: [heard] };
    expect([lastWordFrom(input, QAMAR), lastWordFrom({ ...input, answers: [] }, QAMAR), lastWordFrom(input, 'party-unknown')]).toEqual(['2027-03-10', '2027-02-17', null]);
    expect(notHeardLines(input).lines.find((l) => l.kind === 'party')).toMatchObject({ recordId: QAMAR, lastWordOn: '2027-03-10' });
    // An ask is our word, not theirs.
    expect(lastWordFrom({ ...input, answers: [answer({ lineKey: `party:${QAMAR}`, answer: 'asked' })] }, QAMAR)).toBe('2027-02-17');
  });

  it('counts the last word from the day it came, and the quiet days from the day it was recorded', () => {
    // A call of 9 March, written down on the 24th.
    const heard = answer({ lineKey: `party:${QAMAR}`, heardOn: '2027-03-09' });
    const input = { ...qpp('2027-03-24'), answers: [heard] };
    expect(lastWordFrom(input, QAMAR)).toBe('2027-03-09');
    expect(notHeardLines(input).lines.some((l) => l.kind === 'party')).toBe(false);
    expect(notHeardLines({ ...input, today: '2027-04-08' }).lines.find((l) => l.kind === 'party')).toMatchObject({ lastWordOn: '2027-03-09', heard: { on: '2027-03-09', how: 'phone', note: heard.note } });
  });

  it('a line that returns says what was heard on it, unless a word came later on the record itself', () => {
    const returned = (heardOn: string) => notHeardLines({ ...qpp('2027-04-08'), answers: [answer({ heardOn })] }).lines.find((l) => l.key === 'commitment:sdd');
    expect(returned('2027-03-23')).toMatchObject({ lastWordOn: '2027-03-23', heard: { on: '2027-03-23' } });
    expect(returned('2027-02-28')).toMatchObject({ lastWordOn: '2027-03-02', heard: { on: '2027-02-28' } });
    // Kept without a day, it reads as the day it was recorded.
    expect(notHeardLines({ ...qpp('2027-04-08'), answers: [answer({ how: null })] }).lines.find((l) => l.key === 'commitment:sdd')).toMatchObject({ lastWordOn: '2027-03-24', heard: { on: '2027-03-24', how: null } });
    expect(notHeardLines(qpp()).lines.every((l) => l.heard === null)).toBe(true);
  });

  it('"Not needed" closes a line until the record’s date changes', () => {
    const input = { ...qpp('2027-03-24'), answers: [answer({ answer: 'not_needed', quietUntil: null, recordOn: '2027-03-14' })] };
    expect(notHeardLines(input).lines.some((l) => l.key === 'commitment:sdd')).toBe(false);
    const moved = { ...input, commitments: input.commitments.map((c) => (c.taskId === 'sdd' ? { ...c, due: '2027-03-21' } : c)) };
    expect(notHeardLines(moved).lines.some((l) => l.key === 'commitment:sdd')).toBe(true);
  });

  it('an ask reads "Asked on" for 10 working days; a message reads as prepared until sent, and a cancelled one asked nothing', () => {
    const owner = notHeardLines({ ...qpp('2027-03-24'), answers: [answer({ answer: 'asked', note: null })] });
    expect(owner.lines.find((l) => l.key === 'commitment:sdd')!.asked).toEqual({ on: '2027-03-24' });
    const key = `party:${QAMAR}`;
    const draft = notHeardLines({ ...qpp('2027-03-24'), answers: [answer({ lineKey: key, answer: 'asked', note: null, outgoingId: 'o1', outgoingStatus: 'draft' })] });
    expect(draft.lines.find((l) => l.key === key)!.asked).toEqual({ prepared: '2027-03-24' });
    const sent = notHeardLines({ ...qpp('2027-03-24'), answers: [answer({ lineKey: key, answer: 'asked', note: null, outgoingId: 'o1', outgoingStatus: 'sent', sentOn: '2027-03-25' })] });
    expect(sent.lines.find((l) => l.key === key)!.asked).toEqual({ on: '2027-03-25' });
    const cancelled = notHeardLines({ ...qpp('2027-03-24'), answers: [answer({ lineKey: key, answer: 'asked', note: null, outgoingId: 'o1', outgoingStatus: 'cancelled' })] });
    expect(cancelled.lines.find((l) => l.key === key)!.asked).toBeNull();
  });

  it('a message to a party names the records beneath its line', () => {
    const result = notHeardLines(qpp());
    expect(notHeardMessageRecords(result, `party:${QAMAR}`).map((l) => l.name)).toEqual([
      'Give access to test environments',
      'Client review of the design',
      'The client’s written approval of the hosting company.',
    ]);
  });
});

describe('one answer for one silence', () => {
  it('settles a party’s line with everything beneath it, and any other line alone', () => {
    const result = notHeardLines(qpp());
    expect(notHeardGroup(result, `party:${QAMAR}`).map((l) => l.key)).toEqual([`party:${QAMAR}`, 'duty:rule-52:2027-02-07', 'commitment:review', 'dependency:dep']);
    expect(notHeardGroup(result, 'commitment:review').map((l) => l.key)).toEqual(['commitment:review']);
    expect(notHeardGroup(result, 'risk:none')).toEqual([]);
  });
});

describe('what others owe us next', () => {
  const ahead = base({
    parties: [{ id: QAMAR, name: 'Qamar Health Cluster', lastWord: '2027-03-08' }],
    dependencies: [
      { id: 'approval', title: 'The client’s written approval of the hosting company.', neededBy: '2027-03-15', raisedOn: TODAY, lastReviewedOn: null, ownerPartyId: null },
      { id: 'open', title: 'With no date', neededBy: null, raisedOn: TODAY, lastReviewedOn: null, ownerPartyId: null },
      { id: 'past', title: 'Its day has passed', neededBy: '2027-03-09', raisedOn: TODAY, lastReviewedOn: null, ownerPartyId: null },
    ],
    commitments: [
      { taskId: 'data', name: 'Anonymised test data from the client', due: '2027-05-23', start: '2027-05-09', partyId: QAMAR, owners: [salma], lastCheckin: null, heldUp: false },
      { taskId: 'late', name: 'Client review of the design', due: '2027-04-01', start: '2027-02-21', partyId: QAMAR, owners: [salma], lastCheckin: null, heldUp: true },
      { taskId: 'ours', name: 'Build test results', due: '2027-04-25', start: '2027-04-01', partyId: null, owners: [yousef], lastCheckin: null, heldUp: false },
    ],
    reviews: [{ id: 'r', taskId: 'handbook', taskName: 'Operations handbook', partyId: QAMAR, partyName: 'Qamar Health Cluster', reviewDue: '2027-06-30', silenceAccepts: false, silenceClause: null }],
  });

  it('is the two soonest of what others owe, from today on, without work that waits for something late or is ours', () => {
    expect(expectedNext(ahead, notHeardLines(ahead).lines)).toEqual([
      { kind: 'dependency', recordId: 'approval', name: 'The client’s written approval of the hosting company.', on: '2027-03-15', party: null },
      { kind: 'commitment', recordId: 'data', name: 'Anonymised test data from the client', on: '2027-05-23', party: 'Qamar Health Cluster' },
    ]);
  });

  it('never repeats a line, and gives a delivery under review by its party', () => {
    const next = expectedNext(ahead, [{ recordId: 'approval' }]);
    expect(next.map((e) => [e.kind, e.name, e.party])).toEqual([
      ['commitment', 'Anonymised test data from the client', 'Qamar Health Cluster'],
      ['review', 'Operations handbook', 'Qamar Health Cluster'],
    ]);
  });
});
