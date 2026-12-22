/**
 * Reading a project's conversation (docs/conversation.md sections 4, 5 and 13.5), as the person asking and
 * under their own access: a page of the channel, what is newer than what a browser holds, its details, its
 * search, and each person's own marks.
 *
 * Nothing here says who has read, who is there or how much anyone writes (section 10, decision E152). The
 * only marks read are the reader's own; the counts are of replies to one message, and of the messages that
 * mention the reader, for that reader alone.
 */
import { sql, type Tx } from '@almodeer/db';
import {
  announcementOnToday,
  CONVERSATION_LIMITS,
  editsMessage,
  removesMessage,
  teamChannelMay,
  type ChannelKind,
  type Mentionable,
  type MessageFacts,
  type MessageFileKind,
  type MessageOrigin,
  type MessageRecord,
  type RecordRef,
  type RemovedHow,
  type SaidWhere,
  type TeamChannelMay,
} from '@almodeer/domain';
import { openRecords, recordCards, refKey, type RecordCard } from './cards';
import { conversationPaths } from './paths';
import { notFound, type Reader } from './reader';

export interface FileView {
  id: string;
  name: string;
  size: number;
  kind: MessageFileKind;
  contentType: string;
  /** A photo's thumbnail, by a link signed for this reader for five minutes. Null until the worker has drawn it, and for any other file. */
  thumbnail: string | null;
}

export interface MessageView extends MessageFacts {
  channelId: string;
  /** When it was sent. Null once it is removed: who and the day are all that stay. */
  at: string | null;
  /** The name of who wrote it, or of who added what was said elsewhere. Null when neither the project nor the organisation names them any more. */
  author: string | null;
  /** The name of who said it, for words added by hand. */
  saidBy: string | null;
  /** The people its words name: what `messageRuns` draws them with. */
  people: Mentionable[];
  /** The records its words name, in the order of their marks, each as this reader may see it. */
  records: RecordCard[];
  files: FileView[];
  /** What this reader may do with it. */
  may: { edit: boolean; remove: RemovedHow | null };
}

/** A message at the top of a page, with its replies: how many there are and the newest of them, oldest first. */
export interface MessageWithReplies extends MessageView {
  replies: { count: number; shown: MessageView[] };
}

/** Someone who reads the channel, for the line at its top. `personId` is null for a member not recorded as a person of the project. */
export interface ChannelReaderName {
  userId: string;
  personId: string | null;
  name: string;
}

export interface ChannelView {
  /** Null while nothing was ever written in it: the channel is made by its first message. */
  id: string | null;
  kind: ChannelKind;
  deputyReads: boolean;
  teamsUrl: string | null;
  may: TeamChannelMay;
}

/** Replies shown under a message when a page opens; the rest are read by `replies`. */
const REPLIES_SHOWN = 20;
/** Under the message a page was opened at a reply of, far enough back to hold that reply. */
const REPLIES_AROUND = 500;
/** More new messages than this, and a browser is told to read the page again instead. */
const NEWER_AT_MOST = 200;
/** How far behind the last answer changes are looked for again, so that one saved while the last was read is never missed. */
const OVERLAP = '60 seconds';
const FOUND_AT_MOST = 50;
const FILES_LISTED = 100;

const uuids = (ids: readonly string[]) => sql`${sql.param([...ids])}::uuid[]`;
/** A moment as the database writes it, as the app reads it. */
const iso = (at: string) => new Date(at).toISOString();

type Row = {
  id: string;
  channel_id: string;
  number: number;
  reply_to: string | null;
  author_id: string;
  author_person_id: string | null;
  words: string | null;
  origin: MessageOrigin;
  said_by_person_id: string | null;
  said_where: SaidWhere | null;
  said_on: string | null;
  on_day: string;
  saved_at: string;
  edited: boolean;
  removed_how: RemovedHow | null;
  pinned: boolean;
  announced_until: string | null;
  announcement_ended: boolean;
};

const COLUMNS = sql`m.id, m.channel_id, m.number, m.reply_to, m.author_id, m.author_person_id, m.words, m.origin, m.said_by_person_id, m.said_where,
  m.said_on::text as said_on, m.on_day::text as on_day, m.saved_at, m.edited_at is not null as edited, m.removed_how, m.pinned,
  m.announced_until::text as announced_until, m.announcement_ended`;

type Parts = {
  people: { m: string; id: string; name: string }[];
  refs: { m: string; type: MessageRecord; id: string }[];
  files: { m: string; id: string; name: string; size: number; kind: MessageFileKind; type: string; drawn: boolean }[];
  persons: { id: string; name: string }[];
  users: { id: string; name: string }[];
};

/** The messages of these rows as this reader sees them, in the rows' order. */
async function viewsOf(tx: Tx, who: Reader, rows: readonly Row[]): Promise<MessageView[]> {
  if (rows.length === 0) return [];
  const ids = uuids(rows.map((r) => r.id));
  const persons = uuids([...new Set(rows.flatMap((r) => [r.author_person_id, r.said_by_person_id]).filter((x) => x !== null))]);
  const users = uuids([...new Set(rows.map((r) => r.author_id))]);
  const parts = (
    await tx.execute<Parts>(sql`select
      (select coalesce(json_agg(json_build_object('m', mm.message_id, 'id', pe.id, 'name', pe.name) order by pe.name, pe.id), '[]')
       from message_mention mm join person pe on pe.id = mm.person_id where mm.message_id = any(${ids})) as people,
      (select coalesce(json_agg(json_build_object('m', r.message_id, 'type', r.record_type, 'id', r.record_id) order by r.place), '[]')
       from message_ref r where r.message_id = any(${ids})) as refs,
      (select coalesce(json_agg(json_build_object('m', f.message_id, 'id', f.id, 'name', f.file_name, 'size', f.file_size, 'kind', f.kind, 'type', f.content_type,
                                                  'drawn', f.thumbnail_key is not null) order by f.place), '[]')
       from message_file f where f.message_id = any(${ids})) as files,
      (select coalesce(json_agg(json_build_object('id', pe.id, 'name', pe.name)), '[]') from person pe where pe.id = any(${persons})) as persons,
      (select coalesce(json_agg(json_build_object('id', u.id, 'name', u.name)), '[]') from app_user u where u.id = any(${users})) as users`)
  ).rows[0]!;
  const personName = new Map(parts.persons.map((p) => [p.id, p.name]));
  const userName = new Map(parts.users.map((u) => [u.id, u.name]));
  const open = await openRecords(tx, who, parts.refs);
  return rows.map((r): MessageView => {
    const facts: MessageFacts = {
      id: r.id,
      number: r.number,
      replyTo: r.reply_to,
      authorId: r.author_id,
      authorPersonId: r.author_person_id,
      words: r.words,
      origin: r.origin,
      // Once removed, the row no longer names whose words they were: the person quoted may be the one who took them away.
      said: r.said_by_person_id && r.said_where && r.said_on && !r.removed_how ? { personId: r.said_by_person_id, where: r.said_where, on: r.said_on } : null,
      onDay: r.on_day,
      edited: r.edited && !r.removed_how,
      removed: r.removed_how,
      pinned: r.pinned,
      announcement: r.announced_until ? { until: r.announced_until, ended: r.announcement_ended } : null,
    };
    return {
      ...facts,
      channelId: r.channel_id,
      at: r.removed_how ? null : iso(r.saved_at),
      author: (r.author_person_id ? personName.get(r.author_person_id) : undefined) ?? userName.get(r.author_id) ?? null,
      saidBy: facts.said ? (personName.get(facts.said.personId) ?? null) : null,
      people: parts.people.filter((p) => p.m === r.id).map((p) => ({ id: p.id, name: p.name })),
      records: parts.refs.filter((x) => x.m === r.id).map((x) => open.get(refKey(x)) ?? { open: false }),
      files: parts.files.filter((f) => f.m === r.id).map((f) => fileView(who, f)),
      may: { edit: editsMessage(facts, who, who.archived), remove: removesMessage(facts, who, who.archived) },
    };
  });
}

function fileView(who: Reader, f: { id: string; name: string; size: number; kind: MessageFileKind; type: string; drawn: boolean }): FileView {
  return { id: f.id, name: f.name, size: f.size, kind: f.kind, contentType: f.type, thumbnail: f.drawn ? who.link(conversationPaths.thumbnail(f.id)) : null };
}

/** These messages, in the order given; one the reader cannot read is left out. */
export async function loadMessages(tx: Tx, who: Reader, ids: readonly string[]): Promise<MessageView[]> {
  if (ids.length === 0) return [];
  const rows = (await tx.execute<Row>(sql`select ${COLUMNS} from message m where m.id = any(${uuids(ids)})`)).rows;
  const place = new Map(ids.map((id, i) => [id, i]));
  return viewsOf(tx, who, [...rows].sort((a, b) => place.get(a.id)! - place.get(b.id)!));
}

/** Messages of the channel itself, each with its newest replies; under `around`, enough of them to hold the reply the page opened at. */
async function withReplies(tx: Tx, who: Reader, top: readonly Row[], around: string | null = null): Promise<MessageWithReplies[]> {
  if (top.length === 0) return [];
  const replies = (
    await tx.execute<Row & { reply_count: number }>(sql`select * from (
        select ${COLUMNS}, count(*) over (partition by m.reply_to)::int as reply_count, row_number() over (partition by m.reply_to order by m.number desc) as nth
        from message m where m.reply_to = any(${uuids(top.map((t) => t.id))})) m
      where m.nth <= case when m.reply_to = ${around}::uuid then ${REPLIES_AROUND}::int else ${REPLIES_SHOWN}::int end
      order by m.number`)
  ).rows;
  const views = new Map((await viewsOf(tx, who, [...top, ...replies])).map((v) => [v.id, v]));
  return top.map((t) => {
    const of = replies.filter((r) => r.reply_to === t.id);
    return { ...views.get(t.id)!, replies: { count: of[0]?.reply_count ?? 0, shown: of.map((r) => views.get(r.id)!) } };
  });
}

type ChannelRow = { id: string; kind: ChannelKind; deputy_reads: boolean; teams_url: string | null; last_number: number };

/** The channel asked for, or the project's team channel; null when nothing was ever written in that. */
async function channelRow(tx: Tx, who: Reader, channelId: string | null): Promise<ChannelRow | null> {
  const row = (
    await tx.execute<ChannelRow>(sql`select id, kind, deputy_reads, teams_url, last_number from conversation_channel
      where project_id = ${who.projectId} and ${channelId ? sql`id = ${channelId}` : sql`kind = 'team'`}`)
  ).rows[0];
  if (!row && channelId) throw notFound();
  return row ?? null;
}

const channelView = (who: Reader, c: ChannelRow | null): ChannelView => ({
  id: c?.id ?? null,
  kind: c?.kind ?? 'team',
  // A team channel is read by Deputy from its first message until the project manager says otherwise (section 12.1).
  deputyReads: c?.deputy_reads ?? true,
  teamsUrl: c?.teams_url ?? null,
  may: teamChannelMay(who, who.archived),
});

export async function readersOf(tx: Tx, who: Reader, channelId: string | null): Promise<ChannelReaderName[]> {
  const rows = await tx.execute<{ person_id: string | null; user_id: string; name: string }>(sql`select person_id, user_id, name from app.channel_readers(${who.projectId}, ${channelId}::uuid)`);
  return rows.rows.map((r) => ({ userId: r.user_id, personId: r.person_id, name: r.name }));
}

/** The people "@" offers: those who read the channel and are recorded as a person of the project. */
export const mentionable = (readers: readonly ChannelReaderName[]): Mentionable[] => readers.flatMap((r) => (r.personId ? [{ id: r.personId, name: r.name }] : []));

/** What the reader alone has marked in a channel, and which announcements still wait for their "Got it". */
type Marks = { place: number | null; standing: string[]; pinned: string[] };

async function marksOf(tx: Tx, who: Reader, channelId: string): Promise<Marks & { at: string }> {
  return (
    await tx.execute<Marks & { at: string }>(sql`select now() as at,
      (select p.last_number from channel_place p where p.channel_id = ${channelId}) as place,
      array(select m.id from message m
            where m.channel_id = ${channelId} and m.announced_until is not null and not m.announcement_ended and m.announced_until >= ${who.today}
              and not exists (select 1 from announcement_read r where r.message_id = m.id) order by m.number)::text[] as standing,
      array(select m.id from message m where m.channel_id = ${channelId} and m.pinned order by m.number desc)::text[] as pinned`)
  ).rows[0]!;
}

export interface ChannelPage {
  channel: ChannelView;
  /** Who is reading: what `firstNew` and the writing box go by. */
  me: { userId: string; personId: string | null };
  readers: ChannelReaderName[];
  archived: boolean;
  today: string;
  timeZone: string;
  /** Where this reader left off, before this page: their "New" line goes after it (`firstNew`). Null on a first visit. */
  place: number | null;
  /** Announcements standing that this reader has not pressed "Got it" on, oldest first. */
  onTop: MessageView[];
  /** Oldest first. */
  messages: MessageWithReplies[];
  hasOlder: boolean;
  hasNewer: boolean;
  /** The message the page was opened at, and the one it replies to. */
  focus: { messageId: string; replyTo: string | null } | null;
  pinned: string[];
  /** What the next `newer` is asked with. A message saved while this page was read may come again there, and never goes missing. */
  since: string;
  lastNumber: number;
}

export interface PageAt {
  /** Open at this message, or at the message this reply belongs to. */
  around?: string;
  /** The page before or after this number. */
  before?: number;
  after?: number;
}

export async function loadPage(tx: Tx, who: Reader, channelId: string | null, at: PageAt): Promise<ChannelPage> {
  const c = await channelRow(tx, who, channelId);
  const page = CONVERSATION_LIMITS.page;
  const top = async (where: ReturnType<typeof sql>, newestFirst: boolean, limit: number) =>
    (
      await tx.execute<Row>(sql`select ${COLUMNS} from message m where m.channel_id = ${c!.id} and m.reply_to is null and ${where}
        order by m.number ${newestFirst ? sql`desc` : sql`asc`} limit ${limit}`)
    ).rows;

  let rows: Row[] = [];
  let hasOlder = false;
  let hasNewer = false;
  let focus: ChannelPage['focus'] = null;
  if (at.around) {
    const found = c
      ? (
          await tx.execute<{ id: string; reply_to: string | null; anchor: number }>(
            sql`select m.id, m.reply_to, coalesce(p.number, m.number) as anchor from message m left join message p on p.id = m.reply_to where m.id = ${at.around} and m.channel_id = ${c.id}`,
          )
        ).rows[0]
      : undefined;
    if (!found) throw notFound();
    focus = { messageId: found.id, replyTo: found.reply_to };
    const half = page / 2;
    const older = await top(sql`m.number <= ${found.anchor}`, true, half + 1);
    const newer = await top(sql`m.number > ${found.anchor}`, false, half + 1);
    hasOlder = older.length > half;
    hasNewer = newer.length > half;
    rows = [...older.slice(0, half).reverse(), ...newer.slice(0, half)];
  } else if (c && at.after !== undefined) {
    const found = await top(sql`m.number > ${at.after}`, false, page + 1);
    hasNewer = found.length > page;
    rows = found.slice(0, page);
    hasOlder = (await top(sql`m.number <= ${at.after}`, true, 1)).length > 0;
  } else if (c) {
    const found = await top(at.before === undefined ? sql`true` : sql`m.number < ${at.before}`, true, page + 1);
    hasOlder = found.length > page;
    rows = found.slice(0, page).reverse();
    hasNewer = at.before !== undefined && (await top(sql`m.number >= ${at.before}`, false, 1)).length > 0;
  }
  const marks = c ? await marksOf(tx, who, c.id) : null;
  return {
    channel: channelView(who, c),
    me: { userId: who.userId, personId: who.personId },
    readers: await readersOf(tx, who, c?.id ?? null),
    archived: who.archived,
    today: who.today,
    timeZone: who.timeZone,
    place: marks?.place ?? null,
    onTop: await loadMessages(tx, who, marks?.standing ?? []),
    messages: await withReplies(tx, who, rows, focus?.replyTo ?? null),
    hasOlder,
    hasNewer,
    focus,
    pinned: marks?.pinned ?? [],
    since: iso(marks?.at ?? (await tx.execute<{ at: string }>(sql`select now() as at`)).rows[0]!.at),
    lastNumber: c?.last_number ?? 0,
  };
}

/** Earlier replies to a message than those shown with it: the newest of them, oldest first. */
export async function loadReplies(tx: Tx, who: Reader, messageId: string, before: number | null): Promise<{ replies: MessageView[]; hasOlder: boolean }> {
  const page = CONVERSATION_LIMITS.page;
  const rows = (
    await tx.execute<Row>(sql`select ${COLUMNS} from message m where m.reply_to = ${messageId} ${before === null ? sql`` : sql`and m.number < ${before}`} order by m.number desc limit ${page + 1}`)
  ).rows;
  return { replies: await viewsOf(tx, who, rows.slice(0, page).reverse()), hasOlder: rows.length > page };
}

export interface NewerThan {
  channelId: string;
  /** The newest number the browser holds. */
  after: number;
  /** The `since` of its last answer, for what was edited or removed after it. */
  since: string;
  /** Photos it shows with no thumbnail yet. */
  photos?: readonly string[];
}

export interface ChannelNews {
  /** So much is new that the page is read again instead: nothing else is given. */
  gap: boolean;
  /** New messages and replies, and those edited or removed since, oldest first. */
  messages: MessageView[];
  /** How many replies each message has that a new reply, or a change to one, belongs to. */
  replyCounts: { messageId: string; count: number }[];
  thumbnails: { fileId: string; thumbnail: string }[];
  /** Announcements still waiting for this reader's "Got it", and the channel's pins, by message. */
  onTop: string[];
  pinned: string[];
  channel: ChannelView;
  archived: boolean;
  since: string;
  lastNumber: number;
}

/** What changed in a channel since a browser last read it (section 5.7): asked each time the live stream says that something did. */
export async function loadNewer(tx: Tx, who: Reader, o: NewerThan): Promise<ChannelNews> {
  const c = (await channelRow(tx, who, o.channelId))!;
  const marks = await marksOf(tx, who, c.id);
  const rows = (
    await tx.execute<Row>(sql`(select ${COLUMNS} from message m where m.channel_id = ${c.id} and m.number > ${o.after} order by m.number limit ${NEWER_AT_MOST + 1})
      union all
      (select ${COLUMNS} from message m where m.channel_id = ${c.id} and m.number <= ${o.after}
         and coalesce(m.removed_at, m.edited_at) > ${o.since}::timestamptz - ${OVERLAP}::interval order by m.number limit ${NEWER_AT_MOST + 1})
      order by number`)
  ).rows;
  const gap = rows.length > NEWER_AT_MOST;
  const parents = gap ? [] : [...new Set(rows.flatMap((r) => (r.reply_to ? [r.reply_to] : [])))];
  const counts =
    parents.length === 0
      ? []
      : (await tx.execute<{ id: string; count: number }>(sql`select m.reply_to as id, count(*)::int as count from message m where m.reply_to = any(${uuids(parents)}) group by m.reply_to`)).rows;
  const drawn =
    gap || !o.photos?.length
      ? []
      : (await tx.execute<{ id: string }>(sql`select id from message_file where channel_id = ${c.id} and id = any(${uuids(o.photos)}) and message_id is not null and thumbnail_key is not null`)).rows;
  return {
    gap,
    messages: gap ? [] : await viewsOf(tx, who, rows),
    replyCounts: counts.map((r) => ({ messageId: r.id, count: r.count })),
    thumbnails: drawn.map((f) => ({ fileId: f.id, thumbnail: who.link(conversationPaths.thumbnail(f.id)) })),
    onTop: marks.standing,
    pinned: marks.pinned,
    channel: channelView(who, c),
    archived: who.archived,
    since: iso(marks.at),
    lastNumber: Math.max(o.after, c.last_number, ...rows.map((r) => r.number)),
  };
}

/** Whether anyone else has written in a channel since the reader left off: a dot, never a number (section 13.7). */
const freshIn = (who: Reader, place: number | null) =>
  sql`exists (select 1 from message m where m.channel_id = c.id and m.number > ${place ?? 0} and m.author_id <> ${who.userId} and m.removed_how is null)`;

export interface ChannelSummary extends ChannelView {
  readers: ChannelReaderName[];
  /** Someone else has written since the reader left off. */
  fresh: boolean;
}

/** The channels of a project that the reader reads: the team's, there or not yet written in. */
export async function loadChannels(tx: Tx, who: Reader): Promise<ChannelSummary[]> {
  const c = await channelRow(tx, who, null);
  const fresh = c ? (await marksIn(tx, who, c.id)).fresh : false;
  return [{ ...channelView(who, c), readers: await readersOf(tx, who, c?.id ?? null), fresh }];
}

async function marksIn(tx: Tx, who: Reader, channelId: string): Promise<{ place: number | null; standing: string[]; fresh: boolean }> {
  const marks = await marksOf(tx, who, channelId);
  const fresh = (await tx.execute<{ fresh: boolean }>(sql`select ${freshIn(who, marks.place)} as fresh from conversation_channel c where c.id = ${channelId}`)).rows[0]?.fresh === true;
  return { place: marks.place, standing: marks.standing, fresh };
}

export interface ConversationMarks {
  channelId: string | null;
  /** The messages after the reader's own place that name them, or answer one of theirs, and the first of them to open. */
  mentions: { count: number; first: string | null };
  /** Announcements for this reader's Today: standing, not their own, and not yet "Got it" (section 5.4). */
  announcements: MessageView[];
  fresh: boolean;
}

/** What waits for this reader in the project's conversation, for Today and the page's badge: about the reader alone, and never a count of messages. */
export async function loadMarks(tx: Tx, who: Reader): Promise<ConversationMarks> {
  const c = await channelRow(tx, who, null);
  if (!c) return { channelId: null, mentions: { count: 0, first: null }, announcements: [], fresh: false };
  const { place, standing, fresh } = await marksIn(tx, who, c.id);
  const mentioned = (
    await tx.execute<{ id: string }>(sql`select m.id from message m
      where m.channel_id = ${c.id} and m.number > ${place ?? 0} and m.author_id <> ${who.userId} and m.removed_how is null
        and (m.id in (select mm.message_id from message_mention mm where mm.person_id = ${who.personId}::uuid and mm.channel_id = ${c.id})
             or m.reply_to in (select x.id from message x where x.channel_id = ${c.id} and x.author_id = ${who.userId} and x.removed_how is null))
      order by m.number`)
  ).rows;
  const announced = await loadMessages(tx, who, standing);
  return {
    channelId: c.id,
    mentions: { count: mentioned.length, first: mentioned[0]?.id ?? null },
    announcements: announced.filter((m) => announcementOnToday(m, who.today, false, who.userId)),
    fresh,
  };
}

export interface ChannelDetails {
  channel: ChannelView;
  readers: ChannelReaderName[];
  archived: boolean;
  /** The newest first. */
  pinned: MessageView[];
  /** Files sent in the channel, the newest first, each opening at its message. */
  files: (FileView & { messageId: string; onDay: string })[];
  moreFiles: boolean;
}

export async function loadDetails(tx: Tx, who: Reader, channelId: string | null): Promise<ChannelDetails> {
  const c = await channelRow(tx, who, channelId);
  const files = c
    ? (
        await tx.execute<{ id: string; name: string; size: number; kind: MessageFileKind; type: string; drawn: boolean; message_id: string; on_day: string }>(
          sql`select f.id, f.file_name as name, f.file_size as size, f.kind, f.content_type as type, f.thumbnail_key is not null as drawn, f.message_id, m.on_day::text as on_day
              from message_file f join message m on m.id = f.message_id where f.channel_id = ${c.id} order by m.number desc, f.place limit ${FILES_LISTED + 1}`,
        )
      ).rows
    : [];
  return {
    channel: channelView(who, c),
    readers: await readersOf(tx, who, c?.id ?? null),
    archived: who.archived,
    pinned: c ? await loadMessages(tx, who, (await marksOf(tx, who, c.id)).pinned) : [],
    files: files.slice(0, FILES_LISTED).map((f) => ({ ...fileView(who, f), messageId: f.message_id, onDay: f.on_day })),
    moreFiles: files.length > FILES_LISTED,
  };
}

/** Messages found by their words, or by the name of a file they carry, the newest first (section 7.1). Never by person: a name is a word like any other. */
export async function searchMessages(tx: Tx, who: Reader, query: string): Promise<{ hits: { message: MessageView; fileId: string | null }[]; more: boolean }> {
  const rows = (await tx.execute<{ message_id: string; file_id: string | null }>(sql`select message_id, file_id from app.search_messages(${who.projectId}, ${query})`)).rows;
  // A message found by its words and by its file is one result, of its words.
  const found = new Map<string, string | null>();
  for (const r of rows) if (!found.has(r.message_id)) found.set(r.message_id, r.file_id);
  const shown = [...found.keys()].slice(0, FOUND_AT_MOST);
  const messages = await loadMessages(tx, who, shown);
  return { hits: messages.map((message) => ({ message, fileId: found.get(message.id) ?? null })), more: found.size > FOUND_AT_MOST };
}

/** The five latest messages that name a record, for the record's own page (section 5.3). Refused as not found to someone who cannot open the record. */
export async function mentionedOn(tx: Tx, who: Reader, record: RecordRef): Promise<MessageView[]> {
  const [card] = await recordCards(tx, who, [record]);
  if (!card?.open) throw notFound();
  const rows = (
    await tx.execute<Row>(sql`select ${COLUMNS} from message m
      where m.id in (select r.message_id from message_ref r where r.record_type = ${record.type} and r.record_id = ${record.id} and r.project_id = ${who.projectId})
      order by m.number desc limit 5`)
  ).rows;
  return viewsOf(tx, who, rows);
}
