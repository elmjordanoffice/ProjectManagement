import { describe, expect, it } from 'vitest';
import { askKeptDropped, askSource } from './askWords';
import { pluralise } from './format';
import { frameWords } from './frameWords';
import { ar } from './messages/ar';
import { en } from './messages/en';

describe('Ask’s words', () => {
  it('says how many sentences were kept and dropped, only when one was dropped', () => {
    expect(askKeptDropped('en', 1, 1)).toBe('Kept 1, dropped 1');
    expect(askKeptDropped('en', 3, 2)).toBe('Kept 3, dropped 2');
    expect(askKeptDropped('ar', 1, 1)).toBe('أُبقيت جملة واحدة وحُذفت جملة واحدة');
    expect(askKeptDropped('ar', 2, 1)).toBe('أُبقيت جملتان وحُذفت جملة واحدة');
    expect(askKeptDropped('ar', 3, 2)).toBe('أُبقيت 3 جمل وحُذفت جملتان');
    expect(askKeptDropped('en', 2, 0)).toBeNull();
  });

  it('counts sources in the plural forms of section 2', () => {
    const [arabic, english] = [frameWords('ar').search.sources, frameWords('en').search.sources];
    expect([1, 2, 3, 12, 100].map((n) => pluralise('ar', arabic, n).split('.')[0])).toEqual([
      'من مصدر واحد يمكنك قراءته',
      'من مصدرين يمكنك قراءتهما',
      'من 3 مصادر يمكنك قراءتها',
      'من 12 مصدرًا يمكنك قراءتها',
      'من 100 مصدر يمكنك قراءتها',
    ]);
    expect(pluralise('en', english, 1)).toBe('1 source you can read. Deputy can be wrong.');
  });

  it('gives no number of sources while it reads, since it searches again with its own terms', () => {
    expect([frameWords('en').search.reading, frameWords('ar').search.reading]).toEqual(['Reading what was found…', 'جارٍ قراءة ما عُثر عليه…']);
  });

  it('words the refusals and nothing found as section 18 gives them', () => {
    expect(en.ask.notFound).toBe('Nothing in the records you can read supports an answer.');
    // Over lines that were found all the same, it is never said that there is nothing.
    expect([1, 2].map((n) => pluralise('en', en.ask.matching, n))).toEqual(['Deputy didn’t answer, but this line matches', 'Deputy didn’t answer, but these lines match']);
    expect([1, 2, 3].map((n) => pluralise('ar', ar.ask.matching, n))).toEqual(['لم يُجب النائب، لكن هذا السطر يتصل بالسؤال', 'لم يُجب النائب، لكن هذين السطرين يتصلان بالسؤال', 'لم يُجب النائب، لكن هذه السطور تتصل بالسؤال']);
    const [arabic, english] = [frameWords('ar').search.refused, frameWords('en').search.refused];
    expect(english.person).toEqual({ words: 'Almodeer doesn’t compare people', why: 'It can say what is late and what waits on it, for everyone alike.' });
    expect(english.not_a_question).toEqual({ words: 'Deputy drafts mail on the page it is sent from', why: null });
    expect(arabic.person.words).toBe('لا يقارن التطبيق بين الأشخاص');
    expect(ar.ask.archived).toBe('مؤرشف');
  });

  it('says where a quote is from in one line, and gives a name in the other script a line of its own', () => {
    const lesson = { kind: 'Lesson', name: 'Hosting approval took seven weeks', day: '23 Nov', project: 'Qamar lab results app', archived: null };
    expect(askSource('en', lesson)).toEqual({ where: 'Lesson · Hosting approval took seven weeks · 23 Nov · Qamar lab results app', names: [] });
    const arabic = askSource('ar', { ...lesson, kind: 'درس', day: '23 نوفمبر', archived: 'مؤرشف' });
    expect(arabic.where.replace(/[\u2066-\u2069]/g, '')).toBe('درس · 23 نوفمبر · مؤرشف');
    expect(arabic.names).toEqual(['Hosting approval took seven weeks', 'Qamar lab results app']);
    expect(askSource('en', { ...lesson, name: 'اعتماد الاستضافة' })).toEqual({ where: 'Lesson · 23 Nov · Qamar lab results app', names: ['اعتماد الاستضافة'] });
    // A clause has no day, and a question about one project doesn't say which.
    expect(askSource('en', { kind: 'Clause 4.1', name: 'Agreement', day: null, project: null, archived: null })).toEqual({ where: 'Clause 4.1 · Agreement', names: [] });
  });
});
