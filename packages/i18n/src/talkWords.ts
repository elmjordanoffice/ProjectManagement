/**
 * What the Conversation page says (docs/ui/pages/sheets-states.md section 14; docs/conversation.md): its own words, and its
 * counts, days and names put into them. A time is the project's. Nothing here counts anyone's messages.
 */
import { conversationRefusal, type SaidPlace } from './conversationWords';
import { conversationRecordRefusal, fromChannelLine, type RecordKindWord } from './conversationRecordWords';
import { dayWords } from './dayWords';
import { formatNumber, interpolate, intlTag, pluralise, type Locale } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { talkAr } from './messages/talkAr';
import { talkEn } from './messages/talkEn';
import { firstName, isolateName, names, personName } from './names';

const dayBefore = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** What the conversation has for the reader, on their own Today. */
export function todayTalkWords(locale: Locale, today: string) {
  const { onToday, announced } = locale === 'ar' ? talkAr : talkEn;
  const { conversation } = locale === 'ar' ? ar : en;
  return {
    name: onToday.name,
    /** What waits there, after its own number. */
    waitsOf: (kind: 'mentions' | 'waits' | 'yours', n: number) => pluralise(locale, onToday[kind], n),
    /** The same as a line of its own. Arabic's one and two are in the word. */
    lineOf: (kind: 'mentions' | 'waits' | 'yours', n: number) => (locale === 'ar' && n < 3 ? pluralise(locale, onToday[kind], n) : `${formatNumber(locale, n)}\u00a0${pluralise(locale, onToday[kind], n)}`),
    nothing: onToday.nothing,
    announcement: conversation.announcement.name,
    announcedBy: (name: string | null, until: string) => interpolate(announced.by, { name: personName(locale, name ?? conversation.message.formerPerson), date: dayWords(locale, today).date(until) }),
    gotIt: conversation.announcement.gotIt,
  };
}

/** What a record's own page says of the team channel, to whoever reads both. */
export function saidOfWords(locale: Locale, today: string) {
  const { onRecord } = locale === 'ar' ? talkAr : talkEn;
  const { conversation, conversationRecords } = locale === 'ar' ? ar : en;
  const { date, comma } = dayWords(locale, today);
  return {
    ...conversationRecords.from,
    ...onRecord,
    title: conversation.mentions.inConversation,
    unread: conversation.states.failed,
    closed: conversation.message.closedRecord,
    asked: conversationRecords.waiting.asked,
    reason: conversationRecords.waiting.reason,
    from: (on: string) => fromChannelLine(locale, on),
    /** The same in a few words, for a fold that isn't open. */
    fromShort: (on: string) => interpolate(conversationRecords.from.line, { date: date(on) }),
    by: (name: string | null, on: string) => `${personName(locale, name ?? conversation.message.formerPerson)}${comma}${date(on)}`,
  };
}

export type SaidOfWords = ReturnType<typeof saidOfWords>;

export function talkWords(locale: Locale, today: string, timeZone: string) {
  const w: typeof talkEn = locale === 'ar' ? talkAr : talkEn;
  const { conversation, conversationRecords } = locale === 'ar' ? ar : en;
  const { date, day, comma } = dayWords(locale, today);
  const clock = new Intl.DateTimeFormat(intlTag(locale), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone });
  const nameOf = (name: string | null) => personName(locale, name ?? conversation.message.formerPerson);
  const time = (at: string) => clock.format(new Date(at));
  return {
    ...w,
    conversation,
    records: conversationRecords,
    comma,
    date,
    day,
    /** "Thursday", «الخميس». */
    weekday: (on: string) => new Intl.DateTimeFormat(intlTag(locale), { weekday: 'long', timeZone: 'UTC' }).format(new Date(on)),
    /** A day's own line: today and yesterday by their names, any other with its weekday. */
    dayLine: (on: string) => (on === today ? w.today : on === dayBefore(today) ? w.yesterday : day(on)),
    nameOf,
    time,
    /** After the name on a message: its time, with its day where the row above it is of another. */
    when: (at: string, on: string, under: string) => (on === under ? time(at) : `${on === today ? w.today : on === dayBefore(today) ? w.yesterday : date(on)}${comma}${time(at)}`),
    /** After the name of who said it, for words added by hand. */
    elsewhere: (where: SaidPlace, on: string, by: string | null) => interpolate(w.elsewhere[where], { date: date(on), by: nameOf(by) }),
    /** What waits, as the page's line says it to a manager, or to somebody of their own words. */
    waitLine: (n: number, does: 'record' | 'propose' | null, short: boolean) => (n === 0 ? w.noneWaits : pluralise(locale, does === 'propose' ? (short ? w.yoursShort : w.yours) : short ? w.waitsShort : w.waits, n)),
    kindOf: (kind: RecordKindWord, proposedBy: string | null) => (proposedBy ? interpolate(w.proposed[kind], { name: nameOf(proposedBy) }) : w.kinds[kind]),
    byDay: (on: string) => interpolate(w.by, { date: day(on) }),
    announcedBy: todayTalkWords(locale, today).announcedBy,
    announcedUntil: (until: string) => interpolate(w.announced.line, { date: date(until) }),
    announcedMark: (until: string | null) => (until === null ? w.announced.past : interpolate(w.announced.mark, { date: date(until) })),
    /** What a message became: a commitment with the day it is due, and a decision that nobody has made yet as open. */
    becameWords: (kind: RecordKindWord, { due, open }: { due: string | null; open: boolean }) =>
      kind === 'commitment' && due ? interpolate(w.became.due, { date: date(due) }) : kind === 'decision' && open ? w.became.open : w.became[kind],
    /** Who reads the channel: by first name beside the writing box, since the page's readers all know one another. */
    readers: (people: readonly string[], deputy: boolean) =>
      [people.length === 0 ? null : interpolate(people.length === 1 ? w.readBy.one : w.readBy.names, { people: names(locale, people.map(firstName)) }), deputy ? w.readBy.deputyToo : null].filter(Boolean).join(' '),
    waysOf: (name: string | null, at: string | null) => interpolate(w.ways, { name: nameOf(name), time: at ? time(at) : '' }),
    replyingTo: (name: string | null) => interpolate(conversation.box.replyingTo, { name: nameOf(name) }),
    earlierReplies: conversation.showEarlierReplies,
    lettersLeft: (n: number) => pluralise(locale, n < 0 ? conversation.box.over : conversation.box.left, Math.abs(n)),
    under: (phase: string | null) => (phase === null ? w.turn.linked : interpolate(w.turn.under, { phase: isolateName(locale, phase) })),
    inFile: (name: string) => interpolate(w.find.inFile, { name: isolateName(locale, name) }),
    named: (text: string, name: string) => interpolate(text, { name: isolateName(locale, name) }),
    /** The way from a record back to what was said. */
    theWords: (on: string) => interpolate(w.menu.words, { date: date(on) }),
    /** Why the server refused, in the conversation's own words. Null for what the app's common words say. */
    refused: (code: string | null) => conversationRefusal(locale, code) ?? conversationRecordRefusal(locale, code),
  };
}

export type TalkWords = ReturnType<typeof talkWords>;
