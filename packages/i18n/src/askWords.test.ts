import { describe, expect, it } from 'vitest';
import { askKeptDropped } from './askWords';
import { pluralise } from './format';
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
    expect([1, 2, 3, 12, 100].map((n) => pluralise('ar', ar.ask.fromSources, n).split('.')[0])).toEqual([
      'من مصدر واحد يمكنك قراءته',
      'من مصدرين يمكنك قراءتهما',
      'من 3 مصادر يمكنك قراءتها',
      'من 12 مصدرًا يمكنك قراءتها',
      'من 100 مصدر يمكنك قراءتها',
    ]);
    expect(pluralise('en', en.ask.fromSources, 1)).toBe('From 1 source you can read. Check the quotes: Deputy can be wrong.');
  });

  it('gives no number of sources while it reads, since it searches again with its own terms', () => {
    expect([en.ask.reading, ar.ask.reading]).toEqual(['Reading what was found…', 'جارٍ قراءة ما عُثر عليه…']);
  });

  it('words the refusals and nothing found as section 18 gives them', () => {
    expect(en.ask.notFound).toBe('Nothing in the records you can read supports an answer.');
    expect(en.ask.refusals.person).toBe('Almodeer does not compare or rate people.');
    expect(en.ask.refusals.not_a_question).toBe('Ask answers questions about the records. Drafts are made where they are sent from.');
    expect(ar.ask.refusals.person).toBe('لا يقارن تطبيق «المدير» بين الأشخاص ولا يقيّمهم.');
    expect(ar.ask.ask).toBe('طرح السؤال');
    expect(ar.ask.archived).toBe('مؤرشف');
  });
});
