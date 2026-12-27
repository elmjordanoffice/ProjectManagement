/**
 * The lines code fills in about what is said in the conversation and becomes a record (docs/conversation.md
 * sections 3.2, 6, 8.1 and 16): each screen's first sentence, the sheet's, a message's own line, and the
 * refusals. Counts are of what waits and of records, never of anyone's messages.
 */
import { detachWaw } from './arabicJoin';
import { formatDate, interpolate, intlTag, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { weekdayDate } from './reportingWords';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).conversationRecords;
const own = (locale: Locale, name: string) => (locale === 'ar' ? isolate(name) : name);

export type RecordKindWord = keyof ReturnType<typeof words>['kinds'];

/** The managers' row on Today, among what waits for their decision; null when nothing does. */
export const thingsSaidOnToday = (locale: Locale, waiting: number): string | null => (waiting > 0 ? pluralise(locale, words(locale).waiting.today, waiting) : null);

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

/** On a record's own page, for those who read both: where it came from. */
export const fromChannelLine = (locale: Locale, on: string) => interpolate(words(locale).from.line, { date: formatDate(locale, on, 'long') });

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
