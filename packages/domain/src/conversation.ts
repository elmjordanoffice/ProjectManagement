/**
 * The project conversation (step 3g-a, docs/conversation.md; decisions E145 to E163): what a channel and
 * its messages are, who may do what in the team channel, and the rules the server and the screens share.
 * The database decides all of it again (migration 0112), so nothing here is the only guard of anything;
 * packages/db/test/conversation.test.ts holds the two to the same answers.
 *
 * Nothing here says who has read, who is there or how much anyone writes (E152): "Got it" and one's own
 * place in a channel are known to that person alone, so the functions that use them take the reader's own
 * mark and never anyone else's, and nothing counts, sorts, filters or groups messages by person.
 */
import { z } from 'zod';
import { findMentions, type Mentionable } from './mentions';
import type { OrgRole, ProjectRole } from './roles';
import { addCalendarDays } from './workCalendar';

/** `party`, a channel with one client or vendor, is held back at the database until step 3g-b1. */
export const CHANNEL_KINDS = ['team', 'party'] as const;
export type ChannelKind = (typeof CHANNEL_KINDS)[number];

export const CONVERSATION_LIMITS = {
  /** A message's words, in characters. */
  words: 4000,
  files: 10,
  fileBytes: 20 * 1024 * 1024,
  /** Records one message names. */
  records: 20,
  pins: 10,
  /** Announcements standing at once, and their last day: this many days ahead when none is given, and at most. */
  announcements: 3,
  announcementDays: 7,
  announcementDaysAtMost: 14,
  /** Messages one person sends in a minute, counted in the server's memory for that minute and written nowhere. */
  aMinute: 20,
  /** Messages in one page of a channel. */
  page: 50,
} as const;

/** `app`: written here. `added`: said elsewhere and added by hand (E150). */
export const MESSAGE_ORIGINS = ['app', 'added'] as const;
export type MessageOrigin = (typeof MESSAGE_ORIGINS)[number];

/** Where words were said that were added by hand. */
export const SAID_WHERE = ['teams', 'email', 'whatsapp', 'phone', 'in_person', 'other'] as const;
export type SaidWhere = (typeof SAID_WHERE)[number];

/** Who removed a message: the person who wrote it, the person it quotes, or the project manager. */
export const REMOVED_HOW = ['writer', 'quoted', 'manager'] as const;
export type RemovedHow = (typeof REMOVED_HOW)[number];

/** The records a message can name with "#". A commitment is a task of the plan; an outgoing document is one already sent. */
export const MESSAGE_RECORDS = ['plan_task', 'decision', 'register_entry', 'source_document', 'outgoing'] as const;
export type MessageRecord = (typeof MESSAGE_RECORDS)[number];

export const MESSAGE_FILE_KINDS = ['file', 'photo'] as const;
export type MessageFileKind = (typeof MESSAGE_FILE_KINDS)[number];

/**
 * The refusals of the conversation by name, each said in words by packages/i18n: those the database raises
 * (migration 0112) and `tooManyAtOnce`, the server's own. `projectArchived` is the archive's.
 */
export const CONVERSATION_REFUSALS = [
  'channelClosed',
  'messageEmpty',
  'messageTooLong',
  'messageRemoved',
  'messageTaken',
  'replyToReply',
  'tooManyFiles',
  'unknownFile',
  'notAReader',
  'badReferences',
  'recordNotReadable',
  'badSaid',
  'badLastDay',
  'tooManyAnnouncements',
  'notAnAnnouncement',
  'tooManyPins',
  'badTeamsLink',
  'badChange',
  'tooManyAtOnce',
] as const;
export type ConversationRefusal = (typeof CONVERSATION_REFUSALS)[number];

// Who may do what.

export interface ChannelPerson {
  orgRole: OrgRole | null;
  projectRole: ProjectRole | null;
}

/**
 * Whether a person reads the team channel (E147): the project manager, the co-manager and the team members
 * of our organisation. Never a guest, whatever their project role; not the sponsor, an observer, or the
 * organisation's leaders by role alone.
 */
export function readsTeamChannel({ orgRole, projectRole }: ChannelPerson): boolean {
  return orgRole !== null && orgRole !== 'guest' && (projectRole === 'manager' || projectRole === 'co_manager' || projectRole === 'team');
}

export interface TeamChannelMay {
  read: boolean;
  /** Post, reply, attach, pin and add what was said elsewhere. */
  write: boolean;
  /** Announce, end an announcement, change the channel and remove anyone's message. */
  run: boolean;
}

/** What a person may do in the team channel. An archived project's is read-only for every role. */
export function teamChannelMay(person: ChannelPerson, archived: boolean): TeamChannelMay {
  const read = readsTeamChannel(person);
  return { read, write: read && !archived, run: read && !archived && person.projectRole === 'manager' };
}

// A message.

/** A message as the database keeps it, without its files, mentions and records. */
export interface MessageFacts {
  id: string;
  /** Its place in the channel: the order everyone reads it in. Never shown. */
  number: number;
  replyTo: string | null;
  authorId: string;
  /** The person of the project the author was when they wrote it. */
  authorPersonId: string | null;
  /** Null for a message of files alone, and once removed. */
  words: string | null;
  origin: MessageOrigin;
  /** For words added by hand: who said them, where and on which day. */
  said: { personId: string; where: SaidWhere; on: string } | null;
  /** The project's day it was saved on. */
  onDay: string;
  edited: boolean;
  removed: RemovedHow | null;
  pinned: boolean;
  /** An announcement's last day, and whether it was ended before it. */
  announcement: { until: string; ended: boolean } | null;
}

/** The person whose words a message holds: the one it quotes, else the one who wrote it (section 5.6). */
export function speakerOf(m: Pick<MessageFacts, 'authorPersonId' | 'said'>): string | null {
  return m.said ? m.said.personId : m.authorPersonId;
}

/** The day the words were said, from which a date named in them is counted (section 6.5). */
export function saidOnDay(m: Pick<MessageFacts, 'onDay' | 'said'>): string {
  return m.said ? m.said.on : m.onDay;
}

/** The person reading, as the rules below know them. */
export interface ChannelReader extends ChannelPerson {
  userId: string;
  personId: string | null;
}

/** How this person may remove a message, or null when they may not (E153). Their own first, so the project manager's own reads as theirs. */
export function removesMessage(m: Pick<MessageFacts, 'authorId' | 'said' | 'removed'>, reader: ChannelReader, archived: boolean): RemovedHow | null {
  const may = teamChannelMay(reader, archived);
  if (!may.write || m.removed) return null;
  if (m.authorId === reader.userId) return 'writer';
  if (m.said && reader.personId !== null && m.said.personId === reader.personId) return 'quoted';
  return may.run ? 'manager' : null;
}

/** Whether this person may change a message's words: the person who wrote it, while the project is open. */
export function editsMessage(m: Pick<MessageFacts, 'authorId' | 'removed'>, reader: ChannelReader, archived: boolean): boolean {
  return teamChannelMay(reader, archived).write && !m.removed && m.authorId === reader.userId;
}

/**
 * Where the reader's "New" line goes: before the first message after their own place that they did not write
 * themselves. Null when nothing is new, and on a first visit, when all of it is.
 */
export function firstNew(messages: readonly Pick<MessageFacts, 'id' | 'number' | 'authorId'>[], place: number | null, userId: string): string | null {
  if (place === null) return null;
  const after = messages.filter((m) => m.number > place && m.authorId !== userId);
  return after.reduce<(typeof after)[number] | null>((first, m) => (first === null || m.number < first.number ? m : first), null)?.id ?? null;
}

// Announcements (E151).

/** An announcement's last day when none is given: a week after the day it is made. */
export function announcementLastDay(from: string): string {
  return addCalendarDays(from, CONVERSATION_LIMITS.announcementDays);
}

/** Whether a day can be an announcement's last: from the day it is made to fourteen days after. */
export function isAnnouncementLastDay(until: string, from: string): boolean {
  return until >= from && until <= addCalendarDays(from, CONVERSATION_LIMITS.announcementDaysAtMost);
}

/** Whether an announcement still stands: its last day is not past, and it was neither ended nor removed. */
export function announcementStands(m: Pick<MessageFacts, 'announcement' | 'removed'>, today: string): boolean {
  return m.announcement !== null && !m.announcement.ended && m.removed === null && today <= m.announcement.until;
}

/** On top of the channel for this reader, until they press "Got it". `gotIt` is the reader's own mark, the only one there is to know. */
export function announcementOnTop(m: Pick<MessageFacts, 'announcement' | 'removed'>, today: string, gotIt: boolean): boolean {
  return announcementStands(m, today) && !gotIt;
}

/** First on this reader's Today too, for everyone but the person who wrote it, who has nothing to be told. */
export function announcementOnToday(m: Pick<MessageFacts, 'announcement' | 'removed' | 'authorId'>, today: string, gotIt: boolean, userId: string): boolean {
  return announcementOnTop(m, today, gotIt) && m.authorId !== userId;
}

// Words.

/**
 * What stands in a message's words for a record it names (Unicode's object replacement character). The
 * message keeps the records' types and ids in the order of their marks, and never a title, which each
 * reader sees, or not, under their own access (E154).
 */
export const RECORD_MARK = '\uFFFC';
/** How many records some words name. */
export const marksIn = (words: string): number => words.split(RECORD_MARK).length - 1;

/** Words as they are kept: one kind of line end, nothing blank at either end, and no null character, which the database cannot hold. */
export function cleanWords(text: string): string {
  return text.replaceAll('\0', '').replace(/\r\n?/g, '\n').trim();
}

/** A text's length as the database counts it: characters, not the halves some are stored in. */
export function wordsLength(text: string): number {
  return [...text].length;
}

export interface RecordRef {
  type: MessageRecord;
  id: string;
}

/** A record of an edited message: named by its type and id, or kept as the one its writer can no longer open, by its place among the message's marks. */
export type NamedRecord = RecordRef | { keep: number };

export interface MessageDraft {
  words: string;
  /** The records named, in the order of their marks in the words. */
  records: readonly NamedRecord[];
  /** The files waiting to be sent with it. */
  files: readonly string[];
}

/** Why a draft cannot be sent as it stands, or null. The writing box says it before sending; the server and the database refuse it too. */
export function draftRefusal(draft: MessageDraft): ConversationRefusal | null {
  const words = cleanWords(draft.words);
  if (words === '' && draft.files.length === 0) return 'messageEmpty';
  if (wordsLength(words) > CONVERSATION_LIMITS.words) return 'messageTooLong';
  if (draft.files.length > CONVERSATION_LIMITS.files) return 'tooManyFiles';
  if (draft.records.length > CONVERSATION_LIMITS.records || draft.records.length !== marksIn(words)) return 'badReferences';
  return null;
}

export type MessageRun =
  | { kind: 'text'; text: string }
  /** An address, opened in a new tab and marked as leading outside Almodeer. Nothing is fetched from it. */
  | { kind: 'link'; text: string; href: string }
  | { kind: 'person'; text: string; personId: string }
  /** The record named at this place; its card is drawn from what the reader may read of it. */
  | { kind: 'record'; place: number };

const ADDRESS = /https?:\/\/[\p{L}\p{N}][^\s<>"\uFFFC]*/giu;

/** An address without the punctuation of the sentence around it: the full stop after it, or a bracket it did not open. */
function trimAddress(text: string): string {
  let end = text.length;
  for (;;) {
    const last = text[end - 1]!;
    const closes = last === ')' && text.slice(0, end).split(')').length > text.slice(0, end).split('(').length;
    if (!closes && !/[.,;:!?'»،؛؟…]/.test(last)) return text.slice(0, end);
    end--;
  }
}

/** A message's words as they are drawn: plain text, addresses, the people it names and the records it names, in order. */
export function messageRuns(words: string, people: readonly Mentionable[]): MessageRun[] {
  const runs: MessageRun[] = [];
  const text = (from: string) => {
    let at = 0;
    for (const m of findMentions(from, people)) {
      if (m.start > at) runs.push({ kind: 'text', text: from.slice(at, m.start) });
      runs.push({ kind: 'person', text: from.slice(m.start, m.end), personId: m.personId });
      at = m.end;
    }
    if (at < from.length) runs.push({ kind: 'text', text: from.slice(at) });
  };
  words.split(RECORD_MARK).forEach((part, i) => {
    if (i > 0) runs.push({ kind: 'record', place: i - 1 });
    let at = 0;
    for (const found of part.matchAll(ADDRESS)) {
      const address = trimAddress(found[0]);
      if (found.index > at) text(part.slice(at, found.index));
      runs.push({ kind: 'link', text: address, href: address });
      at = found.index + address.length;
    }
    if (at < part.length) text(part.slice(at));
  });
  return runs;
}

/** The people a message names, each once: those among `readers` whose name follows an "@", outside any address. */
export function peopleNamed(words: string, readers: readonly Mentionable[]): string[] {
  return [...new Set(messageRuns(words, readers).flatMap((r) => (r.kind === 'person' ? [r.personId] : [])))];
}

/** A message's words with each record's mark replaced, for a place that draws no cards: a search result, a quotation. */
export function plainWords(words: string, record: (place: number) => string): string {
  return words.split(RECORD_MARK).reduce((out, part, i) => (i === 0 ? part : out + record(i - 1) + part), '');
}

// Files and the Teams link.

/** A picture the channel shows is a photo; anything else is a file, offered only as a download. By the type read from its bytes. */
export function messageFileKind(contentType: string): MessageFileKind {
  return contentType === 'image/png' || contentType === 'image/jpeg' ? 'photo' : 'file';
}

/** A link for "Open in Teams" (E163), as it is kept: `https`, on Teams' own two addresses. Null for anything else. */
export function teamsLink(value: string): string | null {
  const m = /^https:\/\/(teams\.microsoft\.com|teams\.live\.com)(\/[^\s"<>\\]*)?$/i.exec(value.trim());
  if (!m) return null;
  const link = `https://${m[1]!.toLowerCase()}${m[2] ?? '/'}`;
  return link.length <= 2000 ? link : null;
}

// Live updates (E159).

/** What the database announces on `almodeer_talk`: which channel changed, never what, who or how much. `proposal` (migration 0113) marks a change our own side alone is told of. */
const TalkSchema = z.object({ org: z.string(), project: z.string(), channel: z.string(), proposal: z.boolean().optional() });
export type TalkEvent = z.infer<typeof TalkSchema>;

export function talkEvent(payload: string): TalkEvent | null {
  try {
    return TalkSchema.safeParse(JSON.parse(payload)).data ?? null;
  } catch {
    return null;
  }
}

// What the routes take.

export const RecordRefSchema = z.strictObject({ type: z.enum(MESSAGE_RECORDS), id: z.uuid() });
/** Words of any length are taken and refused by name (draftRefusal), so a person who wrote too much is told so; this bound only stops a flood. */
const WordsSchema = z.string().max(CONVERSATION_LIMITS.words * 5);
const DaySchema = z.iso.date();

/** A message to post. `id` is the app's own (uuidv7), so sending it twice keeps it once. `channelId` null is the team's channel. */
export const PostMessageSchema = z.strictObject({
  projectId: z.uuid(),
  channelId: z.uuid().nullable(),
  id: z.uuid(),
  words: WordsSchema,
  replyTo: z.uuid().nullable().default(null),
  files: z.array(z.uuid()).max(50).default([]),
  records: z.array(RecordRefSchema).max(50).default([]),
});

/**
 * A message's words as its writer changes them. A record it named already that the writer can no longer open
 * reads as "A record you can't open.", with no type and no id, so it is kept by its place.
 */
export const EditMessageSchema = z.strictObject({
  messageId: z.uuid(),
  words: WordsSchema,
  records: z
    .array(z.union([RecordRefSchema, z.strictObject({ keep: z.number().int().min(0).max(CONVERSATION_LIMITS.records - 1) })]))
    .max(50)
    .default([]),
});

/** "Announce to the team". With no last day, seven days ahead. */
export const AnnounceSchema = z.strictObject({
  projectId: z.uuid(),
  id: z.uuid(),
  words: WordsSchema,
  until: DaySchema.nullable().default(null),
  files: z.array(z.uuid()).max(50).default([]),
  records: z.array(RecordRefSchema).max(50).default([]),
});

/** "Add what was said elsewhere": into the team channel alone. */
export const AddSaidSchema = z.strictObject({
  projectId: z.uuid(),
  id: z.uuid(),
  words: WordsSchema,
  personId: z.uuid(),
  where: z.enum(SAID_WHERE),
  on: DaySchema,
  records: z.array(RecordRefSchema).max(50).default([]),
});

/** What the project manager changes on the team channel. Only what is given changes; a null link takes it off. */
export const ChannelChangesSchema = z.strictObject({ deputyReads: z.boolean().optional(), teamsUrl: z.string().max(4000).nullable().optional() });
export type ChannelChanges = z.infer<typeof ChannelChangesSchema>;
