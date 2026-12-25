/**
 * The conversation's lines that code fills in (docs/conversation.md sections 4, 5 and 16): who reads the
 * channel, who said what was said elsewhere, and the counts of replies and of messages that mention the
 * reader. In an Arabic line a name keeps its own direction and «و» stands apart before Latin letters.
 */
import { detachWaw } from './arabicJoin';
import { interpolate, isolate, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';

const words = (locale: Locale) => (locale === 'ar' ? ar : en).conversation;
const own = (locale: Locale, name: string) => (locale === 'ar' ? isolate(name) : name);

export type SaidPlace = keyof ReturnType<typeof words>['said']['line'];

/** How a screen reader names that message, so it is never taken for the person's own post. */
export function saidElsewhereName(locale: Locale, s: { name: string | null; by: string | null }): string {
  const w = words(locale);
  return interpolate(w.said.accessibleName, { name: own(locale, s.name ?? w.message.formerPerson), by: own(locale, s.by ?? w.message.formerPerson) });
}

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
