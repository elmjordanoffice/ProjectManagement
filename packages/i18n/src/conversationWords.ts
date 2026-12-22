/**
 * The conversation's lines that code fills in (docs/conversation.md sections 4, 5 and 16): who reads the
 * channel, who said what was said elsewhere, and the counts of replies and of messages that mention the
 * reader. In an Arabic line a name keeps its own direction and «و» stands apart before Latin letters.
 */
import { detachWaw } from './arabicJoin';
import { formatDate, interpolate, isolate, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { nameList } from './registerWords';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).conversation;
const own = (locale: Locale, name: string) => (locale === 'ar' ? isolate(name) : name);

/** The line at the channel's top. `deputy`: the channel's switch is on and Deputy is on for the project. */
export function channelReadersLine(locale: Locale, readers: readonly string[], deputy: boolean): string {
  const w = words(locale);
  // «و» comes to a name written in Latin letters with a space of its own: «و Hana Aziz».
  const people = locale === 'ar' ? nameList(locale, readers).replace(/(^|\s)و(?=\u2068[A-Za-z])/g, '$1و ') : nameList(locale, readers);
  return interpolate(deputy ? w.readByWithDeputy : w.readBy, { people });
}

export type SaidPlace = keyof ReturnType<typeof words>['said']['line'];

/** Over words added by hand: who said them, where and on which day, and who added them. `by` is null for someone nobody names any more. */
export function saidElsewhereLine(locale: Locale, s: { name: string | null; where: SaidPlace; on: string; by: string | null }): string {
  const w = words(locale);
  return interpolate(w.said.line[s.where], {
    name: own(locale, s.name ?? w.message.formerPerson),
    date: formatDate(locale, s.on, 'long'),
    by: own(locale, s.by ?? w.message.formerPerson),
  });
}

/** How a screen reader names that message, so it is never taken for the person's own post. */
export function saidElsewhereName(locale: Locale, s: { name: string | null; by: string | null }): string {
  const w = words(locale);
  return interpolate(w.said.accessibleName, { name: own(locale, s.name ?? w.message.formerPerson), by: own(locale, s.by ?? w.message.formerPerson) });
}

/** "2 replies" under a message. */
export const repliesPhrase = (locale: Locale, count: number) => pluralise(locale, words(locale).replies, count);

/** The reader's own line on Today: "1 message mentions you." */
export const mentionsLine = (locale: Locale, count: number) => pluralise(locale, words(locale).mentions.today, count);

/** What stands in a removed message's place. The person it quoted removing it reads as any removal: nobody is told that it was them. */
export function removedMessageLine(locale: Locale, how: 'writer' | 'quoted' | 'manager'): string {
  const w = words(locale).message;
  return how === 'manager' ? w.removedByManager : w.removed;
}

export type ConversationRefusalWord = keyof ReturnType<typeof words>['refusals'];

/** A refusal in words, or null for a code that is not the conversation's own, which the app's common words say. */
export function conversationRefusal(locale: Locale, code: string | null | undefined): string | null {
  const said = words(locale).refusals;
  return code && Object.hasOwn(said, code) ? detachWaw(said[code as ConversationRefusalWord]) : null;
}
