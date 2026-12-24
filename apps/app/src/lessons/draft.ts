/** A lesson as its panel holds it, and what of it goes to the server. */
import { DEFAULT_LESSON_SCOPE, type CostOrSaving, type LessonScope } from '@almodeer/domain';
import type { AppRouterInputs } from '@almodeer/server/router';
import { costDraftOf, type CostDraft } from '../knowledge/costDraft';
import { tagsFrom } from '../knowledge/words';
import type { Entry } from '../registers/data';
import { costOf, written } from './read';

export interface LessonDraft {
  title: string;
  happened: string;
  learned: string;
  next: string;
  about: string;
  cost: CostDraft;
  /** One line, with commas between them. */
  tags: string;
  owner: string | null;
  /** Who may read a new one once it is confirmed. One that is there is shared by itself, not here. */
  scope: LessonScope;
}

export const draftOf = (e: Entry | null, joined: (tags: readonly string[]) => string): LessonDraft => ({
  title: e?.title ?? '',
  happened: e ? written(e, 'whatHappened') : '',
  learned: e ? written(e, 'learned') : '',
  next: e ? written(e, 'nextTime') : '',
  about: e?.description ?? '',
  cost: costDraftOf(e && costOf(e)),
  tags: joined(e?.tags ?? []),
  owner: e?.owner?.id ?? null,
  scope: DEFAULT_LESSON_SCOPE,
});

type Sent = Omit<AppRouterInputs['registers']['change'], 'entryId' | 'version'>;

/** What the panel set of a lesson, as the server takes it; `sum` is the cost as it was read from what was typed. */
export function asSent(set: Partial<LessonDraft>, sum: CostOrSaving | null): Required<Pick<Sent, 'entry' | 'fields'>> & Pick<Sent, 'tags'> {
  const entry: NonNullable<Sent['entry']> = {};
  const fields: Record<string, unknown> = {};
  if (set.title !== undefined) entry.title = set.title.trim();
  if (set.about !== undefined) entry.description = set.about.trim() || null;
  if (set.owner !== undefined) entry.ownerPersonId = set.owner;
  if (set.happened !== undefined) fields.whatHappened = set.happened.trim() || null;
  if (set.learned !== undefined) fields.learned = set.learned.trim() || null;
  if (set.next !== undefined) fields.nextTime = set.next.trim() || null;
  if (set.cost !== undefined) fields.costOrSaving = sum;
  return { entry, fields, ...(set.tags === undefined ? null : { tags: tagsFrom(set.tags) }) };
}
