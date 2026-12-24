import { foldTag, MAX_TAG_LENGTH, MAX_TAGS } from '@almodeer/domain';

/** The tags of a form, and one that is typed and not added yet. */
export interface Tagged {
  tags: readonly string[];
  tag: string;
}

/** Why a tag can't be added to these. */
export function tagStops(tags: readonly string[], typed: string): 'tagTooLong' | 'duplicateTag' | 'tooManyTags' | null {
  const tag = typed.trim();
  if (tag.length > MAX_TAG_LENGTH) return 'tagTooLong';
  if (tags.some((t) => foldTag(t) === foldTag(tag))) return 'duplicateTag';
  return tags.length >= MAX_TAGS ? 'tooManyTags' : null;
}

/** What is saved: a tag that is typed goes along, though nobody pressed Enter over it. */
export const tagsOf = ({ tags, tag }: Tagged): string[] => (tag.trim() && !tagStops(tags, tag) ? [...tags, tag.trim()] : [...tags]);

/** Why the form waits for what is typed there. One it has already is as good as added. */
export function tagWaits({ tags, tag }: Tagged): 'tagTooLong' | 'tooManyTags' | null {
  const why = tag.trim() ? tagStops(tags, tag) : null;
  return why === 'duplicateTag' ? null : why;
}
