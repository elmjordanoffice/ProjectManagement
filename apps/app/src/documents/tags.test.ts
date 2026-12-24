import { describe, expect, it } from 'vitest';
import { MAX_TAG_LENGTH, MAX_TAGS } from '@almodeer/domain';
import { tagsOf, tagStops, tagWaits } from './tags';

const ten = Array.from({ length: MAX_TAGS }, (_, i) => `tag ${i + 1}`);

describe('a tag that is typed and not added', () => {
  it('goes along when the form is saved', () => {
    expect(tagsOf({ tags: ['permits'], tag: ' ministry ' })).toEqual(['permits', 'ministry']);
    expect(tagsOf({ tags: ['permits'], tag: '  ' })).toEqual(['permits']);
  });

  it('is added once, however it is written', () => {
    expect(tagStops(['Permits'], 'permits ')).toBe('duplicateTag');
    expect(tagsOf({ tags: ['Permits'], tag: 'permits' })).toEqual(['Permits']);
    expect(tagWaits({ tags: ['Permits'], tag: 'permits' })).toBeNull();
  });

  it('is never dropped without a word where it can’t be added', () => {
    expect(tagWaits({ tags: [], tag: 'x'.repeat(MAX_TAG_LENGTH + 1) })).toBe('tagTooLong');
    expect(tagWaits({ tags: ten, tag: 'one more' })).toBe('tooManyTags');
    expect([tagWaits({ tags: ten, tag: '' }), tagWaits({ tags: ten, tag: 'tag 3' })]).toEqual([null, null]);
  });
});
