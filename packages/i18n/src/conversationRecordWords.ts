/**
 * The lines code fills in about what is said in the conversation and becomes a record (docs/conversation.md
 * sections 3.2, 6, 8.1 and 16): each screen's first sentence, the sheet's, a message's own line, and the
 * refusals. Counts are of what waits and of records, never of anyone's messages.
 */
import { detachWaw } from './arabicJoin';
import { formatDate, interpolate, intlTag, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { nameList } from './registerWords';
import { weekdayDate } from './reportingWords';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).conversationRecords;
const own = (locale: Locale, name: string) => (locale === 'ar' ? isolate(name) : name);

export type RecordKindWord = keyof ReturnType<typeof words>['kinds'];
export type RecordedPart = keyof ReturnType<typeof words>['recorded']['parts'];

/**
 * The team channel's first sentence. For the managers, what waits to be recorded; for a team member, what
 * Deputy read in their own words; and with nothing waiting, how many records came from the channel.
 */
export function thingsSaidLine(locale: Locale, s: { does: 'record' | 'propose' | null; waiting: number; recorded: number }): string {
  const w = words(locale);
  if (s.waiting > 0) return pluralise(locale, s.does === 'propose' ? w.waiting.yours : w.waiting.lead, s.waiting);
  const recorded = s.recorded > 0 ? pluralise(locale, w.recorded.count, s.recorded) : null;
  // Once archived nothing waits for anyone, so the sentence is what came of the channel.
  if (s.does !== 'record') return recorded ?? w.recorded.none;
  return recorded ? `${w.waiting.none} ${recorded}` : w.waiting.none;
}

/** The managers' row on Today, among what waits for their decision; null when nothing does. */
export const thingsSaidOnToday = (locale: Locale, waiting: number): string | null => (waiting > 0 ? pluralise(locale, words(locale).waiting.today, waiting) : null);

/** "Recorded": how many of each came from the channel, any with none left out. */
export function cameFromChannelLine(locale: Locale, counts: Record<RecordedPart, number>): string {
  const w = words(locale).recorded;
  const order: readonly RecordedPart[] = ['tasks', 'decisions', 'risksAndIssues', 'lessons', 'requests'];
  const parts = order.filter((part) => counts[part] > 0).map((part) => pluralise(locale, w.parts[part], counts[part]));
  if (parts.length === 0) return w.none;
  return locale === 'ar' ? detachWaw(interpolate(w.lead, { parts: parts.join('، و') })) : interpolate(w.lead, { parts: nameList(locale, parts) });
}

/** The sheet's first sentence: what this is, and for a commitment who owes it and by when. */
export function sheetLead(locale: Locale, s: { kind: RecordKindWord; name: string | null; due: string | null; inBacklog: boolean }): string {
  const w = words(locale).sheet.lead;
  const name = s.name === null ? '' : own(locale, s.name);
  switch (s.kind) {
    case 'commitment':
      if (s.name === null) return w.commitmentUnowned;
      if (s.inBacklog) return interpolate(w.commitmentInBacklog, { name });
      return s.due ? interpolate(w.commitment, { name, date: formatDate(locale, s.due, 'full') }) : interpolate(w.commitmentUndated, { name });
    case 'task':
      return s.name === null ? w.taskUnowned : interpolate(w.task, { name });
    case 'request':
      return interpolate(w.request, { name });
    default:
      return w[s.kind];
  }
}

/** The words a date was read from, and the day they were said: “by Thursday”, said on 8 March 2027. */
export const dateFromLine = (locale: Locale, s: { words: string; on: string }) =>
  interpolate(words(locale).sheet.dateFrom, { words: own(locale, s.words), date: formatDate(locale, s.on, 'long') });

/** Under one's own message, while a commitment Deputy read in it waits. */
export function yourCommitmentLine(locale: Locale, s: { title: string; due: string | null }): string {
  const w = words(locale).yours;
  const title = own(locale, s.title);
  return s.due ? interpolate(w.dated, { title, date: formatDate(locale, s.due, 'full') }) : interpolate(w.undated, { title });
}

/** "Thursday 11 March", with its year when it is not this one. */
export function recordDayWords(locale: Locale, date: string, today: string): string {
  if (date.slice(0, 4) !== today.slice(0, 4)) return weekdayDate(locale, date);
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlTag(locale), { ...options, timeZone: 'UTC' }).format(new Date(date));
  return `${part({ weekday: 'long' })} ${part({ day: 'numeric', month: 'long' })}`;
}

type Added = { kind: RecordKindWord; inBacklog: boolean; due: string | null; today: string };

/** What the sheet's button says: where the record goes, and the day it is due, so that nobody saves a day they have not read. */
export function addButton(locale: Locale, s: Added): string {
  const { save } = words(locale).sheet;
  switch (s.kind) {
    case 'commitment':
    case 'task':
      if (s.inBacklog) return save.backlog;
      return s.due ? interpolate(save.planDue, { date: recordDayWords(locale, s.due, s.today) }) : save.plan;
    case 'decision':
      return save.decision;
    case 'request':
      return save.request;
    default:
      return save.register;
  }
}

/** A waiting card's button. One press records a card that says all it would record; any other opens the sheet, with what is there. */
export function cardButton(locale: Locale, s: Added & { needsTitle: boolean; gap: string | null }): { opensSheet: boolean; words: string } {
  const opensSheet = s.needsTitle || s.gap !== null;
  return { opensSheet, words: opensSheet ? words(locale).waiting.check : addButton(locale, s) };
}

/** Above what the same person said later that names a time. */
export const saidLaterLine = (locale: Locale, on: string) => interpolate(words(locale).waiting.saidLater, { date: formatDate(locale, on, 'long') });

/** The mark on the managers' card once the person has said that Deputy read them right. */
export const speakerAgreedLine = (locale: Locale, name: string) => interpolate(words(locale).waiting.agreed, { name: own(locale, name) });

/** Beneath a message: what it became, a commitment with its date. */
export function becameLine(locale: Locale, s: { kind: RecordKindWord; due: string | null }): string {
  const w = words(locale);
  return s.kind === 'commitment' && s.due ? interpolate(w.recorded.commitmentDue, { date: formatDate(locale, s.due, 'long') }) : w.kinds[s.kind];
}

/** On a record's own page: "From the team channel · 8 March 2027". */
export const fromChannelLine = (locale: Locale, on: string) => interpolate(words(locale).from.line, { date: formatDate(locale, on, 'long') });

/** Under an empty list, with Deputy on: how far it has read. */
export const deputyReadLine = (locale: Locale, upTo: string) => interpolate(words(locale).waiting.readUpTo, { date: formatDate(locale, upTo, 'long') });

/** Asked before removing a message that became something: the record stays, with the words its managers keep. */
export function removingRecordLine(locale: Locale, s: { kind: RecordKindWord; title: string }): string {
  // A title that ends its own sentence, a question's above all, takes no full stop after it.
  const template = /[.!?؟…]$/u.test(s.title) ? words(locale).removing[s.kind].replace('{title}.', '{title}') : words(locale).removing[s.kind];
  return interpolate(template, { title: own(locale, s.title) });
}

export type ConversationRecordRefusalWord = keyof ReturnType<typeof words>['refusals'];

/** A refusal in words, or null for a code that is not one of these, which the conversation's or the app's common words say. */
export function conversationRecordRefusal(locale: Locale, code: string | null | undefined): string | null {
  const said = words(locale).refusals;
  return code && Object.hasOwn(said, code) ? detachWaw(said[code as ConversationRecordRefusalWord]) : null;
}
