import { describe, expect, it } from 'vitest';
import { findMentions, mentionMatches, mentionQuery, mentionRuns } from './mentions';

const people = [
  { id: 'sara', name: 'Sara' },
  { id: 'sara-odeh', name: 'Sara Odeh' },
  { id: 'tariq', name: 'Tariq Habib' },
  { id: 'huda', name: 'هدى الشمري' },
];

describe('findMentions', () => {
  it('finds each person named after an @, the longer name winning', () => {
    const body = '@Sara Odeh and @Sara, please check with @Tariq Habib.';
    expect(findMentions(body, people).map((m) => [m.personId, body.slice(m.start, m.end)])).toEqual([
      ['sara-odeh', '@Sara Odeh'],
      ['sara', '@Sara'],
      ['tariq', '@Tariq Habib'],
    ]);
  });

  it('reads Arabic names and ignores an @ inside a word or a name that runs on', () => {
    expect(findMentions('شكراً @هدى الشمري', people).map((m) => m.personId)).toEqual(['huda']);
    expect(findMentions('mail sara@Sara.com', people)).toEqual([]);
    expect(findMentions('@Sarah is not Sara', people)).toEqual([]);
    expect(findMentions('@Nobody here', people)).toEqual([]);
  });

  it('splits a comment into plain text and mentions', () => {
    expect(mentionRuns('Ask @Tariq Habib today', people)).toEqual([
      { text: 'Ask ', personId: null },
      { text: '@Tariq Habib', personId: 'tariq' },
      { text: ' today', personId: null },
    ]);
  });
});

describe('mentionQuery and mentionMatches', () => {
  it('knows when the caret is in a mention being typed', () => {
    expect(mentionQuery('Ask @Ta', 7)).toEqual({ start: 4, query: 'Ta' });
    expect(mentionQuery('Ask @', 5)).toEqual({ start: 4, query: '' });
    expect(mentionQuery('a@b', 3)).toBeNull();
    expect(mentionQuery('Ask Ta', 6)).toBeNull();
    expect(mentionQuery('@Ta\nnext', 8)).toBeNull();
  });

  it('offers people whose name or a word of it starts with what was typed', () => {
    expect(mentionMatches(people, 'sa').map((p) => p.id)).toEqual(['sara', 'sara-odeh']);
    expect(mentionMatches(people, 'hab').map((p) => p.id)).toEqual(['tariq']);
    expect(mentionMatches(people, '').length).toBe(4);
    expect(mentionMatches(people, 'zz')).toEqual([]);
  });
});
