import { describe, expect, it } from 'vitest';
import { ARCHIVE_GROUP_KINDS, defaultLifecycle, filesOrder, foldTag, groupItems, groupKindOf, matchesFilters, suggestTags, FileTagsSchema, type ArchiveItemType } from './archive';

describe('tags', () => {
  it('folds Arabic as search does, so «موافقات» and «الموافقات» are one tag', () => {
    expect(foldTag('الموافقات')).toBe(foldTag('موافقات'));
    expect(foldTag(' Hosting ')).toBe('hosting');
    expect(FileTagsSchema.safeParse(['موافقات', 'الموافقات']).success).toBe(false);
    expect(FileTagsSchema.safeParse(Array.from({ length: 11 }, (_, i) => `t${i}`)).success).toBe(false);
    expect(FileTagsSchema.safeParse(['x'.repeat(41)]).success).toBe(false);
    expect(FileTagsSchema.safeParse(['hosting', 'approvals']).success).toBe(true);
  });

  it('suggests the project’s tags first, then the organisation’s, each once and none already on the file', () => {
    expect(suggestTags('', ['hosting', 'approvals'], ['Hosting', 'training'], ['approvals'])).toEqual(['hosting', 'training']);
    expect(suggestTags('tra', ['hosting'], ['training'], [])).toEqual(['training']);
  });
});

describe('the Files view', () => {
  const item = (id: string, datedOn: string, waits = false, type: 'file' | 'plan' = 'file', stage: 'planning' | 'executing' = 'executing') => ({
    id,
    title: id,
    waits,
    datedOn,
    addedOn: datedOn,
    type,
    stage,
  });
  it('puts what waits first, then the newest', () => {
    expect(filesOrder([item('a', '2026-03-01'), item('b', '2026-11-03'), item('c', '2026-06-09', true)]).map((i) => i.id)).toEqual(['c', 'b', 'a']);
  });

  it('gives every item exactly once in each grouping', () => {
    const items = [item('a', '2026-03-01', false, 'plan', 'planning'), item('b', '2026-11-03'), item('c', '2026-11-20')];
    for (const by of ['kind', 'stage', 'month'] as const) expect(groupItems(items, by).flatMap((g) => g.items.map((i) => i.id)).sort()).toEqual(['a', 'b', 'c']);
    expect(groupItems(items, 'month').map((g) => g.key)).toEqual(['2026-11', '2026-03']);
    expect(groupItems(items, 'kind').map((g) => g.key)).toEqual(['plans', 'files']);
  });

  it('has a group of its own for every kind of item, the conversation’s files last', () => {
    const types = Object.keys(groupKindOf) as ArchiveItemType[];
    const all = types.map((type) => ({ ...item(type, '2027-03-08'), type }));
    expect(groupItems(all, 'kind').map((g) => [g.key, g.items.map((i) => i.id)])).toEqual([
      ['sources', ['source']], ['plans', ['plan']], ['outgoing', ['outgoing']], ['files', ['file']], ['task_files', ['task_file']], ['conversation_files', ['conversation_file']],
    ]);
    expect(groupItems(all, 'kind').map((g) => g.key)).toEqual([...ARCHIVE_GROUP_KINDS]);
  });

  it('filters by tag, lifecycle, who added it and words, folded as search folds them', () => {
    const f = { tags: ['الموافقات'], lifecycle: 'received', addedBy: 'Hana Aziz', searchable: 'Hosting approval letter' };
    expect(matchesFilters(f, { tag: 'موافقات' })).toBe(true);
    expect(matchesFilters(f, { words: 'hosting letter' })).toBe(true);
    expect(matchesFilters(f, { words: 'contract' })).toBe(false);
    expect(matchesFilters(f, { lifecycle: 'signed' })).toBe(false);
  });

  it('starts correspondence as Received and a deliverable as Draft', () => {
    expect([defaultLifecycle('correspondence'), defaultLifecycle('deliverable'), defaultLifecycle('signed_copy')]).toEqual(['received', 'draft', 'signed']);
  });
});
