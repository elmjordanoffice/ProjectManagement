/**
 * Writing in a project's conversation (docs/conversation.md sections 5 and 8), as the person asking. The
 * database's functions decide who may, number and keep the message (migration 0112); here the people its
 * words name are found, the records it names are resolved, and a flood is refused.
 *
 * Nothing written here is logged, and nothing says who wrote: the count behind "too many at once" is held
 * in this server's memory for a minute and nowhere else (section 5.1).
 */
import { sql, type Tx } from '@almodeer/db';
import { cleanWords, CONVERSATION_LIMITS, draftRefusal, peopleNamed, teamsLink, type ChannelChanges, type Mentionable, type NamedRecord, type RecordRef, type RemovedHow, type SaidWhere } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { loadMessages, mentionable, readersOf, type MessageView } from './load';
import { notFound, type Reader } from './reader';

const MINUTE_MS = 60_000;

/**
 * Each person's messages of the last minute, by id, so that the same one sent again after a dropped
 * connection counts once. In this server's memory only, and forgotten a minute later.
 */
export class LastMinute {
  private readonly sent = new Map<string, Map<string, number>>();

  /** Counts a message about to be saved, or refuses it. What it returns forgets it again, for one that was not saved. */
  take(userId: string, messageId: string): () => void {
    const now = Date.now();
    const mine = this.sent.get(userId) ?? new Map<string, number>();
    for (const [id, at] of mine) if (now - at >= MINUTE_MS) mine.delete(id);
    if (mine.has(messageId)) return () => undefined;
    if (mine.size >= CONVERSATION_LIMITS.aMinute) throw new TRPCError({ code: 'TOO_MANY_REQUESTS', message: 'tooManyAtOnce' });
    mine.set(messageId, now);
    this.sent.set(userId, mine);
    const forget = () => {
      mine.delete(messageId);
      if (mine.size === 0 && this.sent.get(userId) === mine) this.sent.delete(userId);
    };
    setTimeout(forget, MINUTE_MS).unref();
    return forget;
  }

  /** How many people it remembers anything of: none a minute after the last message. */
  get size(): number {
    return this.sent.size;
  }
}

/** One for each server process: the router and its tests share it. */
export const lastMinute = new LastMinute();

/** Saves a message and counts it towards the minute, unless it was not saved. */
export async function counted<T>(userId: string, messageId: string, save: () => Promise<T>): Promise<T> {
  const forget = lastMinute.take(userId, messageId);
  try {
    return await save();
  } catch (error) {
    forget();
    throw error;
  }
}

const uuids = (ids: readonly string[]) => sql`${sql.param([...ids])}::uuid[]`;
const refsJson = (records: readonly RecordRef[]) => sql`${JSON.stringify(records.map(({ type, id }) => ({ type, id })))}::jsonb`;

/** Refuses a draft by name before anything is asked of the database, which would refuse it the same way. */
function checked(words: string, records: readonly NamedRecord[], files: readonly string[]): string {
  const clean = cleanWords(words);
  const refused = draftRefusal({ words: clean, records, files });
  if (refused) throw new TRPCError({ code: 'BAD_REQUEST', message: refused });
  return clean;
}

export interface Saved {
  id: string;
  channelId: string;
  number: number;
  message: MessageView;
}

type SavedRow = { channel_id: string; number: number };

async function saved(tx: Tx, who: Reader, id: string, row: SavedRow): Promise<Saved> {
  const [message] = await loadMessages(tx, who, [id]);
  return { id, channelId: row.channel_id, number: row.number, message: message! };
}

/** The people a message's words name, among those who read its channel. */
async function named(tx: Tx, who: Reader, channelId: string | null, words: string, already: readonly Mentionable[] = []): Promise<string[]> {
  if (!words.includes('@')) return [];
  return peopleNamed(words, [...mentionable(await readersOf(tx, who, channelId)), ...already]);
}

export async function postMessage(
  tx: Tx,
  who: Reader,
  m: { channelId: string | null; id: string; words: string; replyTo: string | null; files: readonly string[]; records: readonly RecordRef[] },
): Promise<Saved> {
  const words = checked(m.words, m.records, m.files);
  const people = await named(tx, who, m.channelId, words);
  const row = (
    await tx.execute<SavedRow>(
      sql`select channel_id, number from app.post_message(${who.projectId}, ${m.channelId}::uuid, ${m.id}, ${words}, ${m.replyTo}::uuid, ${uuids(m.files)}, ${uuids(people)}, ${refsJson(m.records)})`,
    )
  ).rows[0]!;
  return saved(tx, who, m.id, row);
}

export async function announce(tx: Tx, who: Reader, m: { id: string; words: string; until: string | null; files: readonly string[]; records: readonly RecordRef[] }): Promise<Saved> {
  const words = checked(m.words, m.records, m.files);
  const people = await named(tx, who, null, words);
  const row = (
    await tx.execute<SavedRow>(sql`select channel_id, number from app.announce(${who.projectId}, ${m.id}, ${words}, ${m.until}::date, ${uuids(m.files)}, ${uuids(people)}, ${refsJson(m.records)})`)
  ).rows[0]!;
  return saved(tx, who, m.id, row);
}

/** "Add what was said elsewhere" (section 5.6). */
export async function addSaid(tx: Tx, who: Reader, m: { id: string; words: string; personId: string; where: SaidWhere; on: string; records: readonly RecordRef[] }): Promise<Saved> {
  const words = checked(m.words, m.records, []);
  const people = await named(tx, who, null, words);
  const row = (
    await tx.execute<SavedRow>(sql`select channel_id, number from app.add_said(${who.projectId}, ${m.id}, ${words}, ${m.personId}, ${m.where}, ${m.on}::date, ${uuids(people)}, ${refsJson(m.records)})`)
  ).rows[0]!;
  return saved(tx, who, m.id, row);
}

/**
 * Changes the words of one's own message. Someone it named already stays named while the words still hold
 * their name, even once they no longer read the channel; and a record its writer can no longer open is kept
 * by its place among the message's marks, since the writer is not told which record it is.
 */
export async function editMessage(tx: Tx, who: Reader, m: { messageId: string; words: string; records: readonly NamedRecord[] }): Promise<MessageView> {
  const row = (
    await tx.execute<{ channel_id: string; files: string[]; people: Mentionable[]; refs: ({ place: number } & RecordRef)[] }>(sql`select m.channel_id,
      array(select f.id from message_file f where f.message_id = m.id)::text[] as files,
      (select coalesce(json_agg(json_build_object('id', pe.id, 'name', pe.name)), '[]') from message_mention mm join person pe on pe.id = mm.person_id where mm.message_id = m.id) as people,
      (select coalesce(json_agg(json_build_object('place', r.place, 'type', r.record_type, 'id', r.record_id)), '[]') from message_ref r where r.message_id = m.id) as refs
      from message m where m.id = ${m.messageId}`)
  ).rows[0];
  if (!row) throw notFound();
  const words = checked(m.words, m.records, row.files);
  const records = m.records.map((r): RecordRef => {
    if (!('keep' in r)) return r;
    const kept = row.refs.find((x) => x.place === r.keep);
    if (!kept) throw new TRPCError({ code: 'BAD_REQUEST', message: 'badReferences' });
    return kept;
  });
  const people = await named(tx, who, row.channel_id, words, row.people);
  await tx.execute(sql`select app.edit_message(${m.messageId}, ${words}, ${uuids(people)}, ${refsJson(records)})`);
  return (await loadMessages(tx, who, [m.messageId]))[0]!;
}

export async function removeMessage(tx: Tx, messageId: string): Promise<RemovedHow> {
  return (await tx.execute<{ how: RemovedHow }>(sql`select app.remove_message(${messageId}) as how`)).rows[0]!.how;
}

/** The project manager's changes to a channel: whether Deputy reads it, and its Teams link, kept as Teams writes its addresses. */
export async function setDetails(tx: Tx, who: Reader, channelId: string | null, changes: ChannelChanges): Promise<string> {
  const given = changes.teamsUrl?.trim();
  const link = given ? teamsLink(given) : null;
  if (given && !link) throw new TRPCError({ code: 'BAD_REQUEST', message: 'badTeamsLink' });
  const change = { ...(changes.deputyReads === undefined ? {} : { deputyReads: changes.deputyReads }), ...(changes.teamsUrl === undefined ? {} : { teamsUrl: link }) };
  return (await tx.execute<{ id: string }>(sql`select app.set_channel(${who.projectId}, ${channelId}::uuid, ${JSON.stringify(change)}::jsonb) as id`)).rows[0]!.id;
}
