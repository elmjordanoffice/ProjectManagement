import { describe, expect, it } from 'vitest';
import type { Rehearsal, Sign } from '../data';
import { clauseNamed, leadOf, optionsByRef, signsOf, waysOf } from './items';

const sign = (ref: string, key: string, facts: object = {}): Sign => ({ id: ref.toLowerCase(), ref, key, facts, sources: [], options: [], tryChange: null, answer: null }) as unknown as Sign;
const signs = [
  sign('S1', 'no_room_before_date', { date: '2027-03-07', task: 'Solution design accepted' }),
  sign('S2', 'party_task_on_critical_path', { task: 'Client review', finish: '2027-04-04' }),
  sign('S3', 'two_dates', { date: '2027-06-15', altDate: '2027-06-22' }),
];

describe('what the room asks about', () => {
  it('bites when the soonest of its signs with a date does', () => {
    expect(leadOf([signs[1]!, signs[0]!])!.ref).toBe('S1');
    expect(leadOf([signs[2]!, signs[0]!])!.ref).toBe('S1');
    expect(leadOf([signs[1]!])!.ref).toBe('S2');
    expect(leadOf([])).toBeNull();
  });

  it('finds the fixed thing to change behind the number Deputy cites', () => {
    const options = optionsByRef(signs);
    expect([options.get('O1'), options.get('O3'), options.get('O4'), options.get('O7')].map((o) => [o!.sign.ref, o!.key])).toEqual([
      ['S1', 'side_by_side'],
      ['S1', 'raise_with_sponsor'],
      ['S2', 'agree_dates_in_writing'],
      ['S3', 'ask_which_governs'],
    ]);
  });

  it('keeps Deputy’s words as they are recorded, each with the sign it comes from', () => {
    const way = { id: 'w1', title: 'Acceptance slips.', how: 'It waits.', signs: ['S2', 'S1'], changes: [{ text: 'Agree the dates now', moves: 'Moves the review', refs: ['O4'], tryChange: null }, { text: 'Plan for the earlier date', moves: 'Keeps it safe', refs: ['S3'], tryChange: null }], tryChange: null, answer: null };
    const [item] = waysOf({ ways: [way], signs } as unknown as Rehearsal);
    expect(item!.lead!.ref).toBe('S1');
    expect(item!.signs.map((s) => s.ref)).toEqual(['S2', 'S1']);
    expect(item!.changes).toMatchObject([
      { words: 'Agree the dates now', moves: 'Moves the review', option: 'agree_dates_in_writing', sign: { ref: 'S2' } },
      { words: 'Plan for the earlier date', option: null, sign: { ref: 'S3' } },
    ]);
  });

  it('says both dates of what the contract gives two, on every sign about it, also in a rehearsal held before', () => {
    const both = [
      sign('S1', 'no_room_before_date', { taskIds: ['m4'], date: '2027-06-15' }),
      sign('S2', 'no_room_before_date', { taskIds: ['m5'], date: '2027-08-03' }),
      sign('S3', 'two_dates', { taskIds: ['m4'], date: '2027-06-15', altDate: '2027-06-22' }),
    ];
    expect(signsOf({ signs: both } as unknown as Rehearsal, 'en').map((item) => item.lead!.facts.altDate)).toEqual(['2027-06-22', undefined, '2027-06-22']);
  });

  it('asks about the signs themselves in code’s own words, never by the name Deputy was given', () => {
    const [item] = signsOf({ signs: [{ ...sign('S1', 'holidays_missing'), options: [{ key: 'try_holidays', tryChange: { kind: 'days_off' } }] }] } as unknown as Rehearsal, 'en');
    expect(item).toMatchObject({ way: null, changes: [{ words: 'Try them in What if…', moves: null, tries: { kind: 'days_off' } }] });
  });
});

describe('where a clause named by a record is read', () => {
  const contract = { documentId: 'd1', documentTitle: 'Services agreement: patient portal' };
  const annex = { documentId: 'd2', documentTitle: 'Annex B: delivery schedule' };
  const quotes = [
    { ...contract, passageId: 'p1', clause: '4.3', quote: 'is due on 15 June 2027' },
    { ...annex, passageId: 'p2', clause: 'B.1', quote: 'M2 Solution design document accepted: 7 March 2027' },
    { ...annex, passageId: 'p3', clause: 'B.5', quote: 'ready by 15 May 2027' },
  ];
  it('is the quote of its number, or of the row of an annex it names', () => {
    expect(clauseNamed('Clause 4.3', quotes)?.passageId).toBe('p1');
    expect(clauseNamed('Annex B, B.5', quotes)?.passageId).toBe('p3');
    expect(clauseNamed('Annex B, M2', quotes)).toMatchObject({ passageId: 'p2', clause: 'M2' });
  });
  it('is nowhere for what no quote holds', () => {
    expect([clauseNamed('Annex B, M9', quotes), clauseNamed('Annex C, M2', quotes), clauseNamed('A letter of 3 March', quotes), clauseNamed(null, quotes)]).toEqual([null, null, null, null]);
  });
});
