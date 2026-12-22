import { describe, expect, it } from 'vitest';
import { askKeptDropped } from './askWords';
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
    expect(pluralise('en', en.ask.reading, 24)).toBe('Reading 24 sources…');
    expect(pluralise('ar', ar.ask.reading, 24)).toBe('جارٍ قراءة 24 مصدرًا…');
    // Nothing counted yet: what it reads, not "0 sources".
    expect([en.ask.reading.zero, pluralise('ar', ar.ask.reading, 0)]).toEqual(['Reading the records you can read…', 'جارٍ قراءة السجلات التي يمكنك قراءتها…']);
  });

  it('words the refusals and nothing found as section 18 gives them', () => {
    expect(en.ask.notFound).toBe('Nothing in the records you can read supports an answer.');
    const [arabic, english] = [frameWords('ar').search.refused, frameWords('en').search.refused];
    expect(english.person).toEqual({ words: 'Almodeer doesn’t compare people', why: 'It can say what is late and what waits on it, for everyone alike.' });
    expect(english.not_a_question).toEqual({ words: 'Ask answers questions about the records', why: 'Drafts are made where they are sent from.' });
    expect(arabic.person.words).toBe('لا يقارن التطبيق بين الأشخاص');
    expect(ar.ask.archived).toBe('مؤرشف');
  });
});
