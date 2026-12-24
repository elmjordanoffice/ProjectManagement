/**
 * "Turn into…" (docs/conversation.md section 6.1): what the panel holds of a message, from what the server filled in and
 * what the person changed since. Pure: the panel draws from this and works nothing out itself.
 */
import { addCalendarDays, draftGap, type RecordDraft, type RecordKind } from '@almodeer/domain';
import type { Prefill } from './data';

/** What the person gave in place of what was filled in. What isn't here stands as it came. */
export interface Typed {
  what?: string;
  who?: string | null;
  due?: string | null;
  decided?: boolean;
  chosen?: string;
  reason?: string;
}

/** What the panel shows, whoever it came from. */
export interface Shown {
  what: string;
  who: string | null;
  /** The day it is due, or, of a decision nobody has made, the day it is to be made by. */
  due: string | null;
  /** The sprint sets the date of work in the backlog. */
  dated: boolean;
  decided: boolean;
  chosen: string;
  reason: string;
}

/** The kinds that belong to somebody. A lesson has no one, and a request keeps who asked. */
export const OWNED: ReadonlySet<RecordKind> = new Set<RecordKind>(['commitment', 'task', 'risk', 'issue']);

type From = Pick<Prefill, 'draft' | 'place' | 'date'>;

const filled = ({ draft }: From): Omit<Shown, 'dated'> => {
  const none = { who: null, due: null, decided: false, chosen: '', reason: '' };
  switch (draft.kind) {
    case 'commitment':
    case 'task':
      return { ...none, what: draft.fields.title, who: draft.fields.ownerPersonId, due: draft.fields.due };
    case 'decision':
      return { ...none, what: draft.fields.question, due: draft.fields.decideBy, decided: draft.fields.decided, chosen: draft.fields.chosen ?? '', reason: draft.fields.reason ?? '' };
    case 'request':
      return { ...none, what: draft.fields.request, who: draft.fields.fromPersonId };
    default:
      return { ...none, what: draft.fields.title, who: draft.fields.ownerPersonId };
  }
};

export function shownOf(from: From, typed: Typed): Shown {
  const { kind } = from.draft;
  const now = { ...filled(from), ...typed };
  return { ...now, dated: kind === 'commitment' || kind === 'task' ? from.place?.in !== 'backlog' : kind === 'decision' && !now.decided };
}

const orNull = (words: string) => words.trim() || null;

export type Missing = 'what' | 'whom' | 'when' | 'why';

/** What the panel would save, or the first thing it still needs. `decides`: only from the project manager does a made decision need its reason. */
export function draftOf(from: From, typed: Typed, decides: boolean): { draft: RecordDraft; missing: null } | { draft: null; missing: Missing } {
  const { what, who, due, decided, chosen, reason } = shownOf(from, typed);
  const { draft } = from;
  const title = what.trim();
  if (!title) return { draft: null, missing: 'what' };
  // The words a day was read from stay with it, and only with it.
  const words = 'dateWords' in draft.fields && due !== null && due === draft.fields.due ? draft.fields.dateWords : null;
  const next = ((): RecordDraft | null => {
    switch (draft.kind) {
      case 'commitment':
        return who === null ? null : { kind: 'commitment', fields: { ...draft.fields, title, ownerPersonId: who, due, dateWords: words } };
      case 'task':
        return { kind: 'task', fields: { ...draft.fields, title, ownerPersonId: who, due, dateWords: words } };
      case 'decision':
        return { kind: 'decision', fields: { ...draft.fields, question: title, decided, decideBy: decided ? null : due, chosen: decided ? orNull(chosen) : null, reason: decided ? orNull(reason) : null } };
      case 'request':
        return { kind: 'request', fields: { ...draft.fields, request: title } };
      case 'risk':
        return { kind: 'risk', fields: { ...draft.fields, title, ownerPersonId: who } };
      case 'issue':
        return { kind: 'issue', fields: { ...draft.fields, title, ownerPersonId: who } };
      case 'lesson':
        return { kind: 'lesson', fields: { ...draft.fields, title } };
    }
  })();
  if (!next) return { draft: null, missing: 'whom' };
  const gap = draftGap(next, { place: from.place?.in ?? 'plan', decides });
  return gap === 'dueNeeded' ? { draft: null, missing: 'when' } : gap === 'reasonNeeded' ? { draft: null, missing: 'why' } : { draft: next, missing: null };
}

/**
 * The days a panel offers before "another day": the one the words name, the last working day of this week, the first of the
 * next, and a week from today. Three of them, each once and after today, in their order.
 */
export function daysOffered(today: string, named: string | null, calendar: { isWorkday: (day: string) => boolean } | null): string[] {
  const works = (day: string) => calendar?.isWorkday(day) ?? true;
  const ahead = Array.from({ length: 14 }, (_, i) => addCalendarDays(today, i + 1));
  const week = addCalendarDays(today, 7);
  const working = ahead.filter(works);
  // The week ends where the working days stop, and the next begins with the one after.
  const ends = working.find((day) => !works(addCalendarDays(day, 1)));
  const begins = working.find((day) => ends !== undefined && day > ends);
  const offered = [named, week, ends, begins, ...working].filter((day): day is string => day !== null && day !== undefined && day > today);
  return [...new Set(offered)].slice(0, 3).sort();
}
