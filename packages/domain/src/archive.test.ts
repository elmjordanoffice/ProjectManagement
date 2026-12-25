import { describe, expect, it } from 'vitest';
import { ARCHIVE_GROUP_KINDS, defaultLifecycle, filesOrder, foldTag, groupKindOf, suggestTags, FileTagsSchema } from './archive';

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

  it('gives every kind of item one of the kinds the export and the covers name', () => {
    expect([...new Set(Object.values(groupKindOf))].sort()).toEqual([...ARCHIVE_GROUP_KINDS].sort());
  });

  it('starts correspondence as Received and a deliverable as Draft', () => {
    expect([defaultLifecycle('correspondence'), defaultLifecycle('deliverable'), defaultLifecycle('signed_copy')]).toEqual(['received', 'draft', 'signed']);
  });
});
