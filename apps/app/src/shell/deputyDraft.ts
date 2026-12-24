/** What Deputy's panel makes of one draft of an entry, before it is drawn: where its words come from, who can own it, and the whole of it with one thing changed. */
import { textDirection, type Locale } from '@almodeer/i18n';
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { toChoose } from '../lib/toChoose';
import type { EntryDetail } from '../registers/data';

export type WaitingDraft = AppRouterOutputs['registers']['drafts']['drafts'][number];
type Entry = EntryDetail['entry'];
type Correction = AppRouterInputs['registers']['correct'];

/** What a person changes of a draft here. Everything else is changed on its own page. */
export interface Change {
  title?: string;
  ownerId?: string | null;
}

/** The whole entry as it stands with this changed, which is how the server takes a correction. */
export function corrected(entry: Entry, { title = entry.title, ownerId = entry.owner?.id ?? null }: Change, version = entry.version): Correction {
  return {
    entryId: entry.id,
    version,
    entry: { title, description: entry.description, ownerPersonId: ownerId, namedPersonIds: entry.named.map(({ id }) => id), reviewOn: entry.reviewOn, sharing: entry.sharing },
    fields: { ...entry.fields },
    status: entry.status,
    closedOn: entry.closedOn,
  };
}

/** What the change was before it, to put it back. */
export const before = (entry: Entry, change: Change): Change => ({
  ...(change.title === undefined ? null : { title: entry.title }),
  ...(change.ownerId === undefined ? null : { ownerId: entry.owner?.id ?? null }),
});

/** Whether the entry still says what a change made it say. */
export const holds = (entry: Entry, { title, ownerId }: Change): boolean => (title === undefined || entry.title === title) && (ownerId === undefined || (entry.owner?.id ?? null) === ownerId);

export type SaidBy =
  | { kind: 'checkin' | 'comment'; person: string; on: string; words: string; language: Locale }
  | { kind: 'quote'; quote: EntryDetail['quotes'][number] }
  /** A plan, a decision or an earlier entry: it is named, and there are no words of its own to read. */
  | { kind: 'named'; label: string };

const languageOf = (words: string): Locale => (textDirection(words, 'ltr') === 'rtl' ? 'ar' : 'en');

/** Where the draft comes from: the person's own words, else the contract's, else what it was made from by name. */
export function saidBy({ checkin, comment, quotes, entry }: EntryDetail): SaidBy | null {
  if (checkin?.note && checkin.person) return { kind: 'checkin', person: checkin.person, on: checkin.checkedOn, words: checkin.note, language: languageOf(checkin.note) };
  if (comment?.body && comment.person) return { kind: 'comment', person: comment.person, on: comment.saidOn, words: comment.body, language: languageOf(comment.body) };
  if (quotes[0]) return { kind: 'quote', quote: quotes[0] };
  return entry.refs[0] ? { kind: 'named', label: entry.refs[0].label } : null;
}

/** The task it is about, where it was said on one. */
export const aboutOf = ({ checkin, comment }: EntryDetail): { id: string; name: string } | null => {
  const said = checkin ?? comment;
  return said ? { id: said.taskId, name: said.task } : null;
};

type Parties = AppRouterOutputs['projects']['people']['parties'];

/** Who can own an entry: people of ours, and the sponsor's, who are on the project. Whoever owns it already stays in the list. */
export function ownersOf(parties: Parties, now: Entry['owner']): { id: string; words: string; record: true }[][] {
  const groups = parties.filter((p) => p.kind === 'internal' || p.kind === 'sponsor').map((p) => toChoose(p.people, [now?.id]).map((x) => ({ id: x.id, words: x.name, record: true as const })));
  return now && !groups.flat().some(({ id }) => id === now.id) ? [[{ id: now.id, words: now.name, record: true }], ...groups] : groups;
}

/** Who a dependency waits for, where it is one of ours that waits. */
export function waitsFor(entry: Entry, parties: Parties): string | null {
  if (entry.kind !== 'dependency') return null;
  const { direction, onPartyId } = entry.fields as { direction?: string | null; onPartyId?: string | null };
  if (direction === 'they_wait') return null;
  return entry.onPerson?.name ?? parties.find((p) => p.id === onPartyId)?.name ?? null;
}

/** The draft to open after this one: the one that stood after it, else the first that is left. */
export function nextOf(drafts: readonly WaitingDraft[], open: string, stood: readonly string[]): WaitingDraft | null {
  const left = drafts.filter(({ id }) => id !== open);
  const after = stood.slice(stood.indexOf(open) + 1);
  return left.find(({ id }) => after.includes(id)) ?? left[0] ?? null;
}
