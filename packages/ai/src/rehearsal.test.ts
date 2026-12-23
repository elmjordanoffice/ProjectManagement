import { describe, expect, it } from 'vitest';
import type { RehearsalSign } from '@almodeer/domain';
import { blamesOrRates, checkRehearsal, renderRehearsal, wayValuesMissing, type RehearsalOutput, type RehearseFailuresInput } from './rehearsal';

const sign = (key: RehearsalSign['key'], facts: RehearsalSign['facts']): RehearsalSign => ({ key, facts, sources: [] });

const input: RehearseFailuresInput = {
  stage: 'executing',
  language: 'en',
  signs: [
    { ref: 'S1', sign: sign('dependency_soon', { entryIds: ['d1'], taskIds: ['t1'], date: '2027-03-15', workingDays: 3 }), words: 'D1 “Hosting approval.” is needed by 15 March 2027, 3 working days from today, with nothing recorded since it was raised.' },
    { ref: 'S2', sign: sign('lesson_offered', { title: 'Hosting approval took seven weeks, not ten working days.' }), words: 'A lesson from QLR: “Hosting approval took seven weeks, not ten working days.”' },
    { ref: 'S3', sign: sign('no_room_before_date', { side: 'after', date: '2027-08-31', taskIds: ['t9'] }), words: 'Go-live finishes on 26 September 2027 if the rest goes to plan, 18 working days after its date of 31 August 2027 (Clause 4.4).' },
    { ref: 'S4', sign: sign('one_person_many_critical', { name: 'Yousef Karim', count: 6, taskIds: ['t2'] }), words: 'If Yousef Karim is away, 6 critical tasks wait.' },
  ],
  options: [
    { ref: 'O1', signRef: 'S1', words: 'Ask for word now', tries: null },
    { ref: 'O2', signRef: 'S1', words: 'Hold the task in the time machine to see the effect', tries: 'dependency' },
    { ref: 'O3', signRef: 'S3', words: 'Try running tasks side by side', tries: 'side_by_side' },
  ],
  people: ['Yousef Karim', 'Layla Haddad', 'Salma Rahman'],
};

type Way = RehearsalOutput['ways'][number];
const change = (over: Partial<Way['changes'][number]> = {}): Way['changes'][number] => ({ text: 'Ask for word now', moves: 'Moves the approval onto a date', refs: ['O1'], tries: 'none', trySign: null, ...over });
const way = (over: Partial<Way> = {}): Way => ({
  title: 'Hosting approval takes weeks, not days.',
  how: 'The approval is needed by 15 March 2027 and an earlier project waited seven weeks for it.',
  signs: ['S1', 'S2'],
  changes: [change(), change({ text: 'Hold the task', moves: 'Shows what moves', refs: ['O2'], tries: 'dependency', trySign: 'S1' })],
  ...over,
});
const check = (...ways: Way[]) => checkRehearsal({ ways }, input);

describe('rehearse_failures’ checks (section 13.1)', () => {
  it('keeps a way that rests on its signs, with the time machine change pointing at the sign’s record', () => {
    const out = check(way());
    expect([out.kept, out.dropped]).toEqual([1, 0]);
    expect(out.ways[0]!.changes[1]!.tryChange).toEqual({ kind: 'dependency', entryId: 'd1', taskId: 't1', on: '2027-03-15' });
  });

  it('drops a way holding a figure no sign it cites holds, in digits or in words, in either language', () => {
    expect(check(way({ title: 'The hosting company is approved six weeks late.' })).drops).toEqual(['unsupported_value']);
    expect(check(way({ how: 'The approval is needed by 22 March 2027.' })).drops).toEqual(['unsupported_value']);
    expect(check(way({ signs: ['S1'], how: 'An earlier project waited seven weeks for it.' })).drops).toEqual(['unsupported_value']);
    expect(check(way({ how: 'تتأخر الموافقة ستة أسابيع.' })).drops).toEqual(['unsupported_value']);
    expect(wayValuesMissing('waited seven weeks', 'took seven weeks')).toEqual([]);
  });

  it('reads no figure from the ids of the records a sign points at', () => {
    const withIds: RehearseFailuresInput = {
      ...input,
      signs: input.signs.map((x) => (x.ref === 'S1' ? { ...x, sign: { ...x.sign, facts: { ...x.sign.facts, entryIds: ['01a28f17-6e46-7b50-bf69-000000000006'], taskIds: ['01a28f17-9ea0-7b50-bf69-f95d536e46eb'] } } } : x)),
    };
    expect(checkRehearsal({ ways: [way({ title: 'The hosting company is approved six weeks late.', signs: ['S1'], how: 'The approval is needed by 15 March 2027.' })] }, withIds).drops).toEqual(['unsupported_value']);
  });

  it('drops a way that speaks of a chance or a likelihood', () => {
    for (const how of ['The approval is likely to be late.', 'There is a 70% chance the approval is late.', 'يُرجَّح أن تتأخر الموافقة.', 'احتمال تأخر الموافقة كبير.']) {
      expect([how, check(way({ how })).drops]).toEqual([how, ['chance']]);
    }
  });

  it('drops a way that names someone its signs do not, or blames or rates a person', () => {
    expect(check(way({ how: 'Salma Rahman has not answered about the approval.' })).drops).toEqual(['person']);
    expect(check(way({ signs: ['S4'], title: 'Critical work waits while Yousef Karim is away.', how: 'Six critical tasks wait on one person.', changes: [change({ refs: ['S4'] }), change({ refs: ['S4'], text: 'Plan cover' })] })).kept).toBe(1);
    expect(check(way({ signs: ['S4'], how: 'Yousef Karim is the weakest member and it is his fault.', changes: [change({ refs: ['S4'] }), change({ refs: ['S4'], text: 'Plan cover' })] })).drops).toEqual(['person']);
  });

  it('drops a way citing what does not exist, citing no sign, too long, with the wrong number of changes, or a time machine change it cannot point', () => {
    expect(check(way({ signs: ['S9'] })).drops).toEqual(['unknown_ref']);
    expect(check(way({ signs: [] })).drops).toEqual(['no_sign']);
    expect(check(way({ title: 'Hosting approval takes weeks and weeks and weeks and weeks, not days at all.' })).drops).toEqual(['too_long']);
    expect(check(way({ how: 'One. Two. Three.' })).drops).toEqual(['too_long']);
    expect(check(way({ changes: [change()] })).drops).toEqual(['changes']);
    expect(check(way({ changes: [change(), change({ tries: 'assumption', trySign: 'S1' })] })).drops).toEqual(['try']);
    expect(check(way({ changes: [change(), change({ tries: 'side_by_side', trySign: 'S3' })] })).drops).toEqual(['try']);
  });

  it('keeps at most five, in code’s order, whatever Deputy’s', () => {
    const late = way({ title: 'Go-live lands after its date.', how: 'Go-live finishes after 31 August 2027.', signs: ['S3'], changes: [change({ refs: ['O3'] }), change({ refs: ['S3'], text: 'Raise it with the sponsor' })] });
    const out = check(way(), way(), way(), way(), way(), late);
    expect([out.kept, out.dropped]).toEqual([5, 1]);
    expect(out.ways[0]!.title).toBe('Go-live lands after its date.');
  });

  it('gives Deputy the signs and options by number, never the people it checks names against', () => {
    const text = renderRehearsal(input);
    expect(text).toContain('S1: D1 “Hosting approval.” is needed by 15 March 2027');
    expect(text).toContain('O2 (for S1): Hold the task in the time machine to see the effect [time machine: dependency]');
    expect(text).not.toContain('Layla Haddad');
  });
});

describe('words that blame a person', () => {
  it('are whole words in Arabic, so «لوم» inside «المعلومات» blames no one, while blame itself still does', () => {
    expect(blamesOrRates('تتأخر لوحات المعلومات عن موعدها.')).toBe(false);
    for (const text of ['اللوم على فريق الاختبار.', 'بسبب تقصيره تأخر التسليم.', 'والإهمال واضح في المراجعة.', 'The delay was their fault.']) expect([text, blamesOrRates(text)]).toEqual([text, true]);
  });
});
