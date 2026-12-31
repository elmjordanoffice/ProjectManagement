import { describe, expect, it } from 'vitest';
import { interpolate, messages, reportPaperWords } from '@almodeer/i18n';
import { keysOf, partName, sinceSays, type ChangedSince } from './parts';

const rows = (...blocks: string[]) => ({ kind: 'pieces' as const, blocks, heading: '', lead: null, pieces: [] });

describe('a report’s parts on its paper', () => {
  it('are in the order they stand there, each once, and those with nothing to say come last', () => {
    expect(keysOf({ parts: [rows('you_owe'), rows('status', 'budget'), rows('sprint'), rows('milestones', 'we_owe'), rows('sprint')], quiet: [{ blocks: ['changes', 'payments'], words: { text: 'Nothing this period.' } }] })).toEqual(['you_owe', 'status', 'budget', 'sprint', 'milestones', 'we_owe', 'changes', 'payments']);
  });

  it('are called as the reader’s own language calls them', () => {
    expect([partName(messages('en'), 'milestones'), partName(messages('ar'), 'milestones')]).toEqual(['Milestones', messages('ar').reports.blocks.milestones]);
  });
});

describe('a fact that has changed since a report was approved', () => {
  const facts: ChangedSince[] = [
    { how: 'changed', was: '30 April', now: '6 May' },
    { how: 'changed', was: null, now: 'Done 12 March' },
    { how: 'changed', was: 'Not done yet', now: null },
    { how: 'changed', was: null, now: null },
    { how: 'new', was: null, now: '6 May' },
    { how: 'new', was: null, now: null },
    { how: 'gone', was: null, now: null },
  ];
  const said = (locale: 'en' | 'ar') => facts.map((f) => interpolate(reportPaperWords(locale).since[sinceSays(f)], { was: f.was ?? '', now: f.now ?? '' }));

  it('is said with what the paper says and how it is now, as far as either can be said', () => {
    expect(said('en')).toEqual([
      'the paper says 30 April, and today it would say 6 May.',
      'today the paper would say Done 12 March.',
      'the paper says Not done yet, and that no longer holds.',
      'the records say more of it than fits here, and it isn’t what the paper says.',
      'it isn’t on the paper. Today it would be there, with 6 May.',
      'it isn’t on the paper.',
      'it is on the paper, and no longer belongs there.',
    ]);
  });

  it('is never said with a gap where a word should be, in either language', () => {
    for (const line of [...said('en'), ...said('ar')]) {
      expect(line).not.toMatch(/\{|\s[.,،]|\s{2}/u);
      expect(line).toMatch(/\S\.$/u);
    }
    expect(new Set(said('ar')).size).toBe(facts.length);
  });
});
