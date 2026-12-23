/**
 * The archive (docs/knowledge-and-archive.md sections 4 to 6): what each item in the index is, its
 * lifecycle, its tags, and how the Files view orders and groups it. Code reads every lifecycle from the
 * record's own state, or from a manager for a file people add (decision E65); nothing here is drafted.
 */
import { z } from 'zod';
import type { Stage } from './path';

export const ARCHIVE_FILE_KINDS = ['deliverable', 'correspondence', 'approval', 'signed_copy', 'drawing', 'photo', 'other'] as const;
export type ArchiveFileKind = (typeof ARCHIVE_FILE_KINDS)[number];

/** Every lifecycle word of the index; `on_task`, `in_conversation` and `cancelled` are read from their records, never set. */
export const FILE_LIFECYCLES = ['received', 'draft', 'approved', 'sent', 'signed', 'replaced', 'on_task', 'in_conversation', 'cancelled'] as const;
export type FileLifecycle = (typeof FILE_LIFECYCLES)[number];
/** What a manager sets on a file; Replaced comes from adding its next version. */
export const FILE_LIFECYCLES_SET = ['received', 'draft', 'approved', 'sent', 'signed'] as const;
export type SettableLifecycle = (typeof FILE_LIFECYCLES_SET)[number];

/** The lifecycle a new file starts with (section 5.1): Received for correspondence, Draft for a deliverable. */
export function defaultLifecycle(kind: ArchiveFileKind): SettableLifecycle {
  if (kind === 'deliverable' || kind === 'drawing') return 'draft';
  if (kind === 'signed_copy') return 'signed';
  if (kind === 'approval') return 'approved';
  return 'received';
}

/** The index's kinds (section 4.1), in the order the "By kind" group shows them. */
export const ARCHIVE_GROUP_KINDS = ['sources', 'plans', 'outgoing', 'files', 'task_files', 'conversation_files'] as const;
export type ArchiveGroupKind = (typeof ARCHIVE_GROUP_KINDS)[number];

/** `conversation_file`: a file sent in the project's conversation, for the people who read it (docs/conversation.md section 7.2). */
export type ArchiveItemType = 'source' | 'file' | 'plan' | 'outgoing' | 'task_file' | 'conversation_file';
export const groupKindOf: Record<ArchiveItemType, ArchiveGroupKind> = {
  source: 'sources', plan: 'plans', outgoing: 'outgoing', file: 'files', task_file: 'task_files', conversation_file: 'conversation_files',
};

export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 40;
export const MAX_DESCRIPTION = 500;

/** Text folded as search folds Arabic (the database's app.fold): marks and tatweel removed, letter forms joined, digits Western, lower case. */
export function foldText(text: string): string {
  return text
    .trim()
    .normalize('NFKC')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .toLowerCase();
}

/** A tag folded as text is, with the definite article dropped, as the database's app.fold_tag does. */
export function foldTag(tag: string): string {
  return foldText(tag).replace(/^ال(?=...)/, '');
}

/** Up to ten tags, each 1 to 40 characters, none twice once folded (section 5.4). */
export const FileTagsSchema = z
  .array(z.string().trim().min(1).max(MAX_TAG_LENGTH))
  .max(MAX_TAGS)
  .refine((tags) => new Set(tags.map(foldTag)).size === tags.length, { message: 'duplicateTag' });

/** The project's own tags first, then the organisation's, each once, for the tag field's suggestions. */
export function suggestTags(typed: string, project: string[], organisation: string[], current: string[]): string[] {
  const want = foldTag(typed);
  const have = new Set(current.map(foldTag));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of [...project, ...organisation]) {
    const f = foldTag(t);
    if (have.has(f) || seen.has(f) || (want && !f.includes(want))) continue;
    seen.add(f);
    out.push(t);
  }
  return out.slice(0, 8);
}

/** One item of the index as the Files view reads it. */
export interface ArchiveItem {
  type: ArchiveItemType;
  id: string;
  lifecycle: FileLifecycle;
  stage: Stage;
  /** The day its lifecycle names: received, approved, sent or signed; the day it was added for a task's file. */
  datedOn: string;
  addedOn: string;
  tags: string[];
  /** For the managers: whether it waits for them (section 4.2). */
  waits: boolean;
  title: string;
}

/**
 * The Files view's order (section 4.2): what waits for the person first, then the newest. A phone shows
 * 6 before "Show all", a larger screen 12.
 */
export function filesOrder<T extends Pick<ArchiveItem, 'waits' | 'datedOn' | 'addedOn' | 'title' | 'id'>>(items: T[]): T[] {
  return [...items].sort(
    (a, b) =>
      Number(b.waits) - Number(a.waits) || b.datedOn.localeCompare(a.datedOn) || b.addedOn.localeCompare(a.addedOn) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id),
  );
}

export type ArchiveGrouping = 'kind' | 'stage' | 'month';

/** Groups items so each appears exactly once: by kind in the index's order, by stage in the project's order, by month newest first. */
export function groupItems<T extends Pick<ArchiveItem, 'type' | 'stage' | 'datedOn'>>(items: T[], by: ArchiveGrouping): { key: string; items: T[] }[] {
  const keyOf = (i: T) => (by === 'kind' ? groupKindOf[i.type] : by === 'stage' ? i.stage : i.datedOn.slice(0, 7));
  const groups = new Map<string, T[]>();
  for (const i of items) {
    const k = keyOf(i);
    groups.set(k, [...(groups.get(k) ?? []), i]);
  }
  const order =
    by === 'kind'
      ? [...ARCHIVE_GROUP_KINDS]
      : by === 'stage'
        ? (['initiating', 'planning', 'executing', 'closing'] as string[])
        : [...groups.keys()].sort((a, b) => b.localeCompare(a));
  return order.filter((k) => groups.has(k)).map((k) => ({ key: k, items: groups.get(k)! }));
}

/** Whether an item matches the Files view's filters: a tag, a lifecycle, who added it, and words. */
export function matchesFilters(
  item: { tags: string[]; lifecycle: string; addedBy: string | null; searchable: string },
  f: { tag?: string | null; lifecycle?: string | null; addedBy?: string | null; words?: string | null },
): boolean {
  if (f.tag && !item.tags.some((t) => foldTag(t) === foldTag(f.tag!))) return false;
  if (f.lifecycle && item.lifecycle !== f.lifecycle) return false;
  if (f.addedBy && item.addedBy !== f.addedBy) return false;
  if (f.words) {
    const hay = foldText(item.searchable);
    if (!f.words.split(/\s+/).filter(Boolean).every((w) => hay.includes(foldTag(w)))) return false;
  }
  return true;
}
