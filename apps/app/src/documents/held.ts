/**
 * The files of a project as the Documents page shows them (docs/ui/pages/paper.md section 8). What each file is, its state
 * and its day are the server's (`archive.items`); this names it, says which shelf it stands on and orders the shelves.
 */
import { FILE_LIFECYCLES, filesOrder, foldTag, foldText } from '@almodeer/domain';
import { documentsPageWords, formatMoneyMinor, interpolate, isolate, paperNamed, type FileState, type Locale, type Messages } from '@almodeer/i18n';
import type { ArchiveItem } from '../archive/data';
import type { CoverLine, CoverOf } from '../kit/sheet';

export type Shelf = 'agreed' | 'paid' | 'plans' | 'out' | 'other' | 'talk';
export type Order = 'kind' | 'stage' | 'new';
type What = keyof ReturnType<typeof documentsPageWords>['what'];

/** A file on its shelf. */
export interface Held {
  /** Its record's id. A plan's versions and a task's files have ids of their own too. */
  id: string;
  shelf: Shelf;
  what: string;
  name: string;
  /** Somebody typed the name, so it keeps its own language's direction. */
  record: boolean;
  /** What a paper that is only numbered is for: the sum a payment request asks for, and the milestone it is due by. */
  about: string | null;
  state: FileState;
  /** It was approved and hasn't gone yet: how that is said of it. */
  toGo: 'toSend' | 'toGive' | null;
  /** The day its state names. */
  on: string;
  /** Where it opens; null for a task's file, which its task or `KeepTaskFile` opens. */
  href: string | null;
  taskId: string | null;
  shared: boolean;
  photo: boolean;
  item: ArchiveItem;
}

/** The covers' first words, as `shelf.covers` has them. */
export interface FirstWords extends CoverOf {
  about?: string | undefined;
  sum?: { minor: string; digits: number; currency: string } | undefined;
}

const SHELF_OF: Record<string, Shelf> = {
  signed_copy: 'agreed', correspondence: 'agreed', approval: 'out', deliverable: 'out', drawing: 'out', photo: 'other', other: 'other',
  change_request: 'agreed', payment_request: 'paid', report: 'out', word_request: 'out', closure_pack: 'out',
};
/** The order of the shelves; a tablet has less room beside Payments, so Delivery comes before our plans there. */
export const SHELVES: Record<'wide' | 'narrow', readonly Shelf[]> = { wide: ['agreed', 'paid', 'plans', 'out', 'other', 'talk'], narrow: ['agreed', 'paid', 'out', 'plans', 'other', 'talk'] };
const STAGES = ['initiating', 'planning', 'executing', 'closing'] as const;

/** What its own page has a person give to its readers. Anything else that goes out is sent. */
const GIVEN = new Set(['report', 'closure_pack']);

const bare = (sentence: string) => sentence.replace(/[.\s]+$/, '');

/** "CR-2", as the paper itself is numbered. */
export const changeCode = (label: string | null | undefined): string => `CR-${label ?? ''}`;

function nameOf(locale: Locale, m: Messages, i: ArchiveItem, cover: FirstWords | undefined): { name: string; record: boolean } {
  if (i.type === 'plan') {
    const plan = m.planKinds[i.subKind as keyof Messages['planKinds']] ?? i.title;
    return { name: (i.versions ?? 1) > 1 ? `${plan} ${i.version}` : plan, record: false };
  }
  if (i.type === 'outgoing') {
    if (i.subKind === 'payment_request') return { name: paperNamed(locale, { kind: i.subKind, sequence: i.label, title: i.title }), record: false };
    if (i.subKind === 'change_request') return { name: cover?.about ? `${changeCode(i.label)}: ${bare(cover.about)}` : changeCode(i.label), record: true };
    if (i.subKind === 'closure_pack') return { name: interpolate(m.archive.outgoingLabels.closure_pack, { n: i.label ?? '' }), record: false };
  }
  // As on its own page: a file is called what it calls itself, where its name only adds the project to that.
  const calls = i.type === 'source' && cover?.lines[0]?.as === 'title' ? cover.lines[0].text : null;
  if (calls && i.title.startsWith(calls)) return { name: calls, record: true };
  return { name: (i.type === 'task_file' || i.type === 'conversation_file' ? i.fileName : null) ?? i.title, record: true };
}

function hrefOf(i: ArchiveItem): string | null {
  if (i.type === 'file' || i.type === 'source') return `/plan/documents/${i.id}`;
  if (i.type === 'plan') return `/plan/plans/${i.subKind}`;
  // A file sent in the conversation has no page of its own: it is read at its message.
  if (i.type === 'conversation_file') return `/run/conversation?message=${i.linkedId}`;
  if (i.type !== 'outgoing') return null;
  // A report's home is Report, a closure pack's its stage, and a change request's its own request, for the managers who hold it.
  if (i.subKind === 'report') return `/report/reports/${i.id}`;
  if (i.subKind === 'closure_pack') return `/report/stages/closure/${i.id}`;
  return i.subKind === 'change_request' && i.linkedId ? `/plan/scope/changes/${i.linkedId}` : `/plan/documents/outgoing/${i.id}`;
}

/** A picture fills its cover; anything else shows its first page. */
const isPicture = (i: ArchiveItem) => !!i.contentType?.startsWith('image/') || /\.(png|jpe?g|heic)$/i.test(i.fileName ?? '');

export function heldOf(locale: Locale, m: Messages, i: ArchiveItem, cover?: FirstWords): Held {
  const what: What = i.type === 'plan' ? 'plan' : i.type === 'task_file' || i.type === 'conversation_file' ? i.type : ((i.subKind ?? 'other') as What);
  const given = i.type === 'outgoing' && GIVEN.has(i.subKind ?? '');
  return {
    id: i.id,
    shelf: i.type === 'source' ? 'agreed' : i.type === 'plan' ? 'plans' : i.type === 'conversation_file' ? 'talk' : i.type === 'task_file' ? 'other' : (SHELF_OF[i.subKind ?? ''] ?? 'other'),
    what: documentsPageWords(locale).what[what],
    ...nameOf(locale, m, i, cover),
    about: i.type === 'outgoing' && i.subKind === 'payment_request' ? [cover?.sum && formatMoneyMinor(locale, cover.sum.minor, cover.sum.digits, cover.sum.currency), isolate(bare(i.title))].filter(Boolean).join(' · ') : null,
    state: given && i.lifecycle === 'sent' ? 'given' : i.lifecycle,
    toGo: i.type === 'outgoing' && i.lifecycle === 'approved' ? (given ? 'toGive' : 'toSend') : null,
    on: i.datedOn,
    href: hrefOf(i),
    taskId: i.taskId,
    shared: i.access === 'content',
    photo: isPicture(i),
    item: i,
  };
}

/** What waits for the reader first, then the newest. */
export const inOrder = (files: readonly Held[]): Held[] => filesOrder(files.map((f) => f.item)).map((i) => files.find((f) => f.item === i)!);

/** The files on their shelves, or by the project's stages with the empty ones said. */
export function shelvesOf(files: readonly Held[], by: 'kind' | 'stage', narrow = false): { id: string; files: Held[] }[] {
  const all = inOrder(files);
  if (by === 'stage') return STAGES.map((id) => ({ id, files: all.filter((f) => f.item.stage === id) }));
  return SHELVES[narrow ? 'narrow' : 'wide'].map((id) => ({ id, files: all.filter((f) => f.shelf === id) })).filter((s) => s.files.length);
}

/** The files by the month they are of, the newest month first; in each, what waits first and then the newest. `month` is "2027-02". */
export function monthsOf(files: readonly Held[]): { month: string; files: Held[] }[] {
  const all = inOrder(files);
  const months = [...new Set(all.map((f) => f.on.slice(0, 7)))].sort().reverse();
  return months.map((month) => ({ month, files: all.filter((f) => f.on.startsWith(month)) }));
}

/** How many files are shown at first: `most`, and the rest of their last month where that is no more than a line. */
export function upTo(months: readonly { files: readonly Held[] }[], most: number, line: number): number {
  let end = 0;
  for (const { files } of months) if (end < most) end += files.length;
  return end - most > line ? most : end;
}

export interface Narrowing {
  state: FileState | null;
  tag: string | null;
  by: string | null;
}
export const WHOLE: Narrowing = { state: null, tag: null, by: null };
export const isNarrowed = (n: Narrowing): boolean => !!(n.state || n.tag || n.by);

export const narrowed = (files: readonly Held[], n: Narrowing): Held[] =>
  files.filter((f) => (!n.state || f.state === n.state) && (!n.tag || f.item.tags.some((t) => foldTag(t) === foldTag(n.tag!))) && (!n.by || f.item.addedBy === n.by));

/** Files whose name, words about them, tags or first author hold every word that was typed. */
export function named(files: readonly Held[], typed: string): Held[] {
  const words = typed.split(/\s+/).filter(Boolean).map(foldTag);
  if (!words.length) return [];
  return files.filter((f) => {
    const all = foldText([f.name, f.what, f.item.title, f.item.description, f.item.fileName, f.item.taskName, f.item.addedBy, ...f.item.tags].filter(Boolean).join(' '));
    return words.every((w) => all.includes(w));
  });
}

/** A paper that was given stands beside one that was sent. */
const STATES: readonly FileState[] = FILE_LIFECYCLES.flatMap((state) => (state === 'sent' ? [state, 'given' as const] : [state]));

/** What can be narrowed by: every state, tag and author that some file has. */
export function waysToNarrow(files: readonly Held[]): { states: FileState[]; tags: string[]; people: string[] } {
  const once = <T,>(all: readonly T[]) => [...new Set(all)];
  return { states: STATES.filter((state) => files.some((f) => f.state === state)), tags: once(files.flatMap((f) => f.item.tags)), people: once(files.flatMap((f) => (f.item.addedBy ? [f.item.addedBy] : []))) };
}

export type SortBy = 'name' | 'date';
/** The table's rows. The newest first until its reader says otherwise. */
export function sorted(locale: Locale, files: readonly Held[], by: SortBy, up: boolean): Held[] {
  const way = up ? 1 : -1;
  const names = new Intl.Collator(locale, { numeric: true });
  return [...files].sort((a, b) => way * (by === 'name' ? names.compare(a.name, b.name) : a.on.localeCompare(b.on)) || names.compare(a.name, b.name));
}

/** What stands on a cover whose first words aren't known: its own name. */
export function plainCover(locale: Locale, f: Pick<Held, 'name'>): CoverOf {
  const line: CoverLine = { as: 'title', text: f.name };
  return { language: /[\u0600-\u06ff]/.test(f.name) ? 'ar' : /[a-z]/i.test(f.name) ? 'en' : locale, lines: [line] };
}
