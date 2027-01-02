/**
 * A record as the conversation shows it: what it is called, how it stands, where it opens (docs/conversation.md section
 * 5.3). Pure. A record the reader can't open says so and nothing more: not its title, its kind or its id.
 */
import { calendarDaysBetween, plainWords, titleFrom } from '@almodeer/domain';
import type { StoneState } from '@almodeer/charts';
import { decisionQuestion, deliveryWords, isolateName, names, type Locale, type Messages, type TalkWords } from '@almodeer/i18n';
import { ENTRY_PLACE, registerHref } from '../registers/registerHref';
import type { RecordCard, RecordView } from './data';
import type { Said } from './hold';

export function recordTitle(locale: Locale, record: RecordCard | RecordView, closed: string): string {
  if (!record.open) return closed;
  switch (record.type) {
    case 'plan_task':
      return record.name;
    case 'decision':
      return decisionQuestion(locale, { kind: record.decisionKind, question: record.question });
    case 'change_request':
      return titleFrom(record.request);
    default:
      return record.title;
  }
}

export interface Stands {
  stone: StoneState;
  words: string | null;
  /** In red before the rest: the work is late, never whoever has it. */
  late: string | null;
}

/** How it stands, by whoever keeps it and its date. */
export function recordStands(locale: Locale, m: Messages, w: TalkWords, record: Extract<RecordCard | RecordView, { open: true }>, today: string, lateBy: (days: number, milestone: boolean) => string): Stands {
  const line = (...parts: (string | null)[]) => parts.filter(Boolean).join(' · ') || null;
  switch (record.type) {
    case 'plan_task': {
      const who = record.owners.length ? names(locale, record.owners) : null;
      if (record.status === 'done') return { stone: 'done', words: line(who, w.stands.done), late: null };
      if (record.delivered) return { stone: 'open', words: line(who, deliveryWords(locale, today, record.delivered).on), late: null };
      if (record.overdue && record.due) return { stone: 'late', words: who, late: lateBy(calendarDaysBetween(record.due, today), record.milestone) };
      return { stone: 'open', words: line(who, record.due && w.named(w.stands.due, w.date(record.due))), late: null };
    }
    case 'decision':
      return { stone: record.decided ? 'done' : 'open', words: record.decided ? w.stands.decided : line(w.stands.open, record.decideBy && w.named(w.stands.due, w.date(record.decideBy))), late: null };
    case 'register_entry':
      return { stone: 'open', words: line([m.memory.entryKinds[record.entryKind], record.label].filter(Boolean).join(' '), record.owner && isolateName(locale, record.owner)), late: null };
    case 'change_request':
      return { stone: record.decided ? 'done' : 'open', words: line(w.kinds.request, record.from && isolateName(locale, record.from)), late: null };
    case 'source_document':
      return { stone: 'open', words: m.documentKinds[record.documentKind], late: null };
    case 'outgoing':
      return { stone: 'open', words: record.sentOn ? w.named(w.stands.sent, w.date(record.sentOn)) : null, late: null };
  }
}

/** Where a record opens: a task over the page, anything else on its own. `manages`: a client's request has a page for the managers alone. */
export function recordOpens(record: Extract<RecordCard | RecordView, { open: true }>, manages: boolean): { task: string } | { href: string } | null {
  switch (record.type) {
    case 'plan_task':
      return { task: record.id };
    case 'decision':
      return { href: `/run/decisions/${record.id}` };
    case 'register_entry':
      return { href: registerHref(ENTRY_PLACE[record.entryKind], record.id) };
    case 'change_request':
      return manages ? { href: `/plan/scope/changes/${record.id}` } : null;
    case 'source_document':
      return { href: `/plan/documents/${record.id}` };
    case 'outgoing':
      if (record.outgoingKind === 'report') return { href: `/report/reports/${record.id}` };
      if (record.outgoingKind === 'closure_pack') return { href: `/report/stages/closure/${record.id}` };
      return { href: record.changeRequestId ? `/plan/scope/changes/${record.changeRequestId}` : `/plan/documents/outgoing/${record.id}` };
  }
}

/** A message's words on one line, each record it names by its title: under an answer, in a list, in an announcement's line. */
export const lineOf = (locale: Locale, said: Pick<Said, 'words' | 'records' | 'files'>, closed: string): string =>
  said.words === null
    ? said.files.map((f) => f.name).join(locale === 'ar' ? '، ' : ', ')
    : plainWords(said.words, (place) => recordTitle(locale, said.records[place] ?? { open: false }, closed)).replace(/\s+/gu, ' ');
