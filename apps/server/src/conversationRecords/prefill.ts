/**
 * What the sheet of "Turn into…" opens filled with (docs/conversation.md sections 6.1 and 12.3), by code
 * alone, Deputy on or off: the title from the message's own words, the person who said it, the date it
 * names if it names exactly one, where the task goes, and up to three records of the project that already say
 * the same thing. A card Deputy or a colleague put forward opens with what it holds, and a message such a card
 * waits on opens as the card, so that recording it settles the card and one thing never gets two records.
 *
 * Nothing filled in here says that a record comes from a conversation: the words stay with the message and,
 * once recorded, with its managers (section 6.4). A record the message names is written out by name only when
 * it is a task, which everyone who reads the plan reads.
 */
import { sql, type Tx } from '@almodeer/db';
import {
  alikeRecords,
  dateSaid,
  draftGap,
  emptyFields,
  kindsOffered,
  RECORD_MARK,
  RecordDraftSchema,
  titleFrom,
  turnsInto,
  type CardOrigin,
  type ConversationRecordRefusal,
  type PartyKind,
  type RECORD_FIELDS,
  type RecordKind,
  type RecordQuote,
  type RecordTable,
  type SaidDate,
} from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import type { z } from 'zod';
import { projectCalendar } from '../living/load';
import { loadMessages, type MessageView } from '../conversation/load';
import { notFound, type Reader } from '../conversation/reader';
import { heardOf, readingAgain, type Dated } from './due';
import { namesOf, opensOn, quoteViews, recordsQuoted, recordViews, type NamedPerson, type QuoteView, type RecordView } from './load';
import { inPlace, placeNames, readOutline, tasksNamed, usualPlace, type Outline } from './place';

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

/** Someone whose words became a message: the person quoted, else who wrote it. */
export interface Speaker extends NamedPerson {
  side: PartyKind;
}

/** What a sheet or a card is about, read once: the message, who said it, the day, and the card when it waits as one. */
export interface Source {
  message: MessageView;
  speaker: Speaker | null;
  /** Whether whoever said it is still on the project: one who was removed is given nothing to do. */
  speakerHere: boolean;
  on: string;
  /** The day its words were last edited, null when they never were, and for words said elsewhere, whose day is the one they were said on. */
  editedOn: string | null;
  /** The mark of the words it rests on as they are now (`app.words_mark`), which recording, linking and proposing send back. */
  mark: string;
  /** A mark of the message as last changed, another one once it is changed again. It is made of no words, and says neither who changed it nor when (docs/conversation.md section 10). */
  messageMark: string;
  proposal: ({ id: string; kind: RecordKind; fields: unknown; needsTitle: boolean } & Dated) | null;
}

/**
 * The message, or the card, someone acts on. Not found when they may not read it; refused by name on an
 * archived project, once the card is settled, and once the message is removed.
 */
export async function sourceOf(tx: Tx, who: Reader, about: { messageId: string | null; proposalId: string | null }): Promise<Source> {
  let proposal: Source['proposal'] = null;
  let messageId = about.messageId;
  let restsOn = [messageId!];
  if (about.proposalId) {
    const row = (
      await tx.execute<{ id: string; kind: RecordKind; origin: CardOrigin; state: string; fields: unknown; messages: string[]; quotes: RecordQuote[]; needs_title: boolean; changed: boolean }>(
        sql`select id, kind, origin, state, fields, messages, quotes, needs_title, changed from message_proposal where id = ${about.proposalId} and project_id = ${who.projectId}`,
      )
    ).rows[0];
    if (!row) throw notFound();
    if (row.state !== 'waiting') throw bad('proposalSettled');
    proposal = { id: row.id, kind: row.kind, origin: row.origin, fields: row.fields, messages: row.messages, quotes: row.quotes, needsTitle: row.needs_title, changed: row.changed };
    messageId = opensOn(row);
    restsOn = row.messages;
  }
  const mine = (
    await tx.execute<{ edited_on: string | null; mark: string; message_mark: string }>(
      sql`select case when said_on is null then edited_on::text end as edited_on, app.words_mark(${sql.param(restsOn)}::uuid[]) as mark, encode(sha256(convert_to(id || ' ' || coalesce(extract(epoch from edited_at)::text, '-'), 'UTF8')), 'hex') as message_mark from message where id = ${messageId} and project_id = ${who.projectId}`,
    )
  ).rows[0];
  const [message] = mine ? await loadMessages(tx, who, [messageId!]) : [];
  if (!mine || !message) throw notFound();
  if (who.archived) throw bad('projectArchived');
  if (message.removed) throw bad('messageRemoved');
  const id = message.said?.personId ?? message.authorPersonId;
  const speaker = id
    ? ((await tx.execute<{ id: string; name: string; side: PartyKind }>(sql`select pe.id, pe.name, pa.kind as side from person pe join party pa on pa.id = pe.party_id where pe.id = ${id}`)).rows[0] ?? null)
    : null;
  const speakerHere = speaker !== null && (await tx.execute<{ here: boolean }>(sql`select user_id is null or app.has_account(id) as here from person where id = ${speaker.id}`)).rows[0]!.here;
  return { message, speaker, speakerHere, on: message.said?.on ?? message.onDay, editedOn: mine.edited_on, mark: mine.mark, messageMark: mine.message_mark, proposal };
}

/** A message's words as they may stand in a record: each task it names by its name, any other record left out. */
function plainWords(m: MessageView): string {
  let at = 0;
  return (m.words ?? '')
    .split(RECORD_MARK)
    .reduce((out, part) => {
      const r = m.records[at++];
      return out + (r?.open && r.type === 'plan_task' ? r.name : '') + part;
    })
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

type FieldsIn<K extends RecordKind> = z.input<(typeof RECORD_FIELDS)[K]>;
/** What the sheet holds before it is finished: a commitment by someone the project no longer knows has no owner yet, and a message of a photo alone no title. */
export type SheetDraft = { [K in RecordKind]: { kind: K; fields: K extends 'commitment' ? Omit<FieldsIn<'commitment'>, 'ownerPersonId'> & { ownerPersonId: string | null } : FieldsIn<K> } }[RecordKind];

/**
 * The people on our side who answered a message, or whom it answers: offered as involved in a decision with the
 * person who said it, of those still on the project. Someone involved reads the decision, so one who does not read
 * the channel, such as a sponsor quoted in it, is offered only for their own words (section 9).
 */
async function talkedWith(tx: Tx, who: Reader, m: MessageView): Promise<string[]> {
  const top = m.replyTo ?? m.id;
  const speaker = m.said?.personId ?? m.authorPersonId;
  const rows = await tx.execute<{ id: string }>(
    sql`select pe.id from message x join person pe on pe.id = coalesce(x.said_by_person_id, x.author_person_id) join party pa on pa.id = pe.party_id
        where (x.id = ${top} or x.reply_to = ${top}) and x.removed_at is null and pa.kind in ('internal', 'sponsor') and (pe.user_id is null or app.has_account(pe.id))
          and (pe.id = ${speaker}::uuid or pe.id in (select r.person_id from app.channel_readers(${who.projectId}, x.channel_id) r)) group by pe.id order by min(x.number)`,
  );
  return rows.rows.map((r) => r.id);
}

export interface Filled {
  draft: SheetDraft;
  /** The date the message names, if it names exactly one, with the words it was read from. */
  date: SaidDate | null;
  /** What whoever said it said later that may move that day, the last of it: shown beside the date, for the person to judge. */
  saidLater: RecordQuote | null;
  /** Where a task goes, by name; null for any other kind. */
  place: { in: 'plan' | 'backlog'; phase: string | null; beside: string | null } | null;
}

/** Fills a kind from the message's own words. */
async function fill(tx: Tx, who: Reader, s: Source, kind: RecordKind, outline: Outline): Promise<Filled> {
  const words = plainWords(s.message);
  const owner = s.speaker && s.speakerHere ? s.speaker.id : null;
  const calendar = await projectCalendar(tx, who.projectId);
  const said = dateSaid(s.message.words ?? '', s.on, calendar, s.editedOn);
  // One before the day it was said on, as in "the minutes of 3 March 2027", is none to do anything by; nor is one the same person took back right after.
  const ahead = said && said.on >= s.on ? said : null;
  const { off, saidLater } = ahead ? await heardOf(tx, who.projectId, { id: s.message.id, words }, ahead.on, calendar) : { off: false, saidLater: null };
  const date = off ? null : ahead;
  const title = titleFrom(words, date?.words);
  const tasks = tasksNamed(s.message);
  const entry = { title, description: null, ownerPersonId: owner, namedPersonIds: [] };
  switch (kind) {
    case 'commitment':
    case 'task': {
      const place = usualPlace(outline, tasks);
      // In a backlog the sprint sets the date (section 6.2), so none is offered there.
      const dated = place.in === 'plan' ? { due: date?.on ?? null, dateWords: date?.words ?? null } : { due: null, dateWords: null };
      const fields = { title, ownerPersonId: owner, ...dated, place };
      return {
        draft: kind === 'task' ? { kind, fields } : { kind, fields: { ...fields, waits: { who: 'manager' } } },
        date,
        saidLater,
        place: { in: place.in, ...placeNames(outline, place) },
      };
    }
    case 'decision':
      return {
        draft: {
          kind,
          fields: { question: title, context: null, decideBy: null, taskId: tasks.length === 1 ? tasks[0]! : null, involved: await talkedWith(tx, who, s.message), chosen: null, reason: null, decided: false },
        },
        date,
        saidLater,
        place: null,
      };
    case 'risk':
      return { draft: { kind, fields: { ...entry, fields: emptyFields('risk') } }, date, saidLater, place: null };
    case 'issue':
      return { draft: { kind, fields: { ...entry, fields: emptyFields('issue') } }, date, saidLater, place: null };
    case 'lesson':
      return { draft: { kind, fields: { ...entry, fields: emptyFields('lesson') } }, date, saidLater, place: null };
    case 'request':
      return { draft: { kind, fields: { request: words, receivedOn: s.on, fromPersonId: s.speaker!.id } }, date, saidLater, place: null };
  }
}

/** A card's own fields as the sheet's, with the place code gives a task that names none, and its day while its words still give it; null for a kind it does not wait as. */
async function kept(tx: Tx, who: Reader, s: Source, kind: RecordKind, outline: Outline): Promise<Filled | null> {
  if (!s.proposal || s.proposal.kind !== kind) return null;
  const read = (await readingAgain(tx, who.projectId, [s.proposal]))(s.proposal, RecordDraftSchema.parse({ kind, fields: s.proposal.fields }));
  const { draft, place } = inPlace(outline, read.draft, tasksNamed(s.message, s.proposal.quotes));
  const { due, dateWords } = draft.kind === 'commitment' || draft.kind === 'task' ? draft.fields : { due: null, dateWords: null };
  return { draft, date: due && dateWords ? { on: due, words: dateWords } : null, saidLater: read.saidLater, place };
}

/** The records of a kind the project holds, by what each is called, to find those that say the same as a message. */
async function candidates(tx: Tx, projectId: string, kind: RecordKind): Promise<{ id: string; title: string; type: RecordTable; kind: RecordKind }[]> {
  const read = async (query: ReturnType<typeof sql>) => (await tx.execute<{ id: string; title: string; kind: RecordKind }>(query)).rows;
  switch (kind) {
    case 'commitment':
    case 'task':
      return (
        await read(sql`select t.id, t.name as title, ${kind}::text as kind from plan_task t
                       where t.project_id = ${projectId} and t.status <> 'done' and t.kind <> 'epic' and not exists (select 1 from plan_task c where c.parent_id = t.id)
                       order by t.position, t.created_at`)
      ).map((r) => ({ ...r, type: 'plan_task' as const }));
    case 'decision':
      return (await read(sql`select id, question as title, 'decision' as kind from decision where project_id = ${projectId} and kind = 'general' order by raised_on desc, id desc`)).map((r) => ({
        ...r,
        type: 'decision' as const,
      }));
    case 'risk':
    case 'issue':
    case 'lesson': {
      const kinds = kind === 'lesson' ? ['lesson'] : ['risk', 'issue'];
      return (
        await read(sql`select id, title, kind::text as kind from register_entry
                       where project_id = ${projectId} and state = 'confirmed' and kind = any(${sql.param(kinds)}::register_kind[]) order by kind, number`)
      ).map((r) => ({ ...r, type: 'register_entry' as const }));
    }
    case 'request':
      return (await read(sql`select id, request as title, 'request' as kind from change_request where project_id = ${projectId} order by number desc`)).map((r) => ({ ...r, type: 'change_request' as const }));
  }
}

export interface Prefill extends Omit<Filled, 'saidLater'> {
  message: MessageView;
  saidLater: QuoteView | null;
  /** The card it opens is called by what was said, whole: the sentence is in the title, to shorten. */
  needsTitle: boolean;
  /**
   * The card this settles when it is saved: the one it was opened on, or the one that waits on the message for a thing
   * of this kind. The sheet sends its id in place of the message's; sent the message's, it is refused, `cardWaits`,
   * unless with `again`, which leaves the card and records the message's own words.
   */
  proposal: { id: string; kind: RecordKind; origin: CardOrigin } | null;
  /** Sent back with whatever is pressed: a message changed since is refused by name, `messageChanged`. */
  mark: string;
  /** Another one once the message is changed: what was begun in the sheet before that says so. */
  messageMark: string;
  /** What saving does for this reader: a team member proposes, a manager records. */
  does: 'record' | 'propose';
  /** The kinds this message can become. */
  kinds: RecordKind[];
  /** Who said it, and the day. */
  speaker: Speaker | null;
  on: string;
  /** Who waits on a commitment unless the sheet says otherwise, and the parties outside it can be owed to. */
  manager: NamedPerson | null;
  parties: { id: string; name: string; kind: PartyKind }[];
  /** "Already in the project": each with the kind to link it as. */
  alike: { kind: RecordKind; record: RecordView }[];
  /** What the sheet still asks before it can be recorded. */
  gap: ConversationRecordRefusal | null;
}

export async function prefill(tx: Tx, who: Reader, about: { messageId: string | null; proposalId: string | null }, kind: RecordKind): Promise<Prefill> {
  const opened = await sourceOf(tx, who, about);
  const card = about.messageId ? (await tx.execute<{ id: string | null }>(sql`select app.card_on(${about.messageId}, ${kind}) as id`)).rows[0]!.id : null;
  const s = card ? await sourceOf(tx, who, { messageId: null, proposalId: card }) : opened;
  const does = turnsInto(who, who.archived)!;
  const kinds = kindsOffered(s.speaker?.side ?? null);
  if (!kinds.includes(kind)) throw bad('notFromClient');
  const outline = await readOutline(tx, who.projectId);
  const filled = (await kept(tx, who, s, kind, outline)) ?? (await fill(tx, who, s, kind, outline));

  // What the message became before comes first, with what it names: a second record is made knowing of the first.
  const became = (
    await tx.execute<{ id: string }>(sql`select l.to_id as id from record_link l where l.project_id = ${who.projectId} and l.from_type = 'message' and l.from_id = ${s.message.id}`)
  ).rows;
  const named = new Set([...became.map((r) => r.id), ...s.message.records.flatMap((r) => (r.open ? [r.id] : []))]);
  const alike = alikeRecords(plainWords(s.message), await candidates(tx, who.projectId, kind), named);
  const views = await recordViews(tx, who, alike);
  const parties = (
    await tx.execute<{ id: string; name: string; kind: PartyKind }>(
      sql`select id, name, kind from party where project_id = ${who.projectId} and kind <> 'internal' order by array_position(array['sponsor','client','vendor','partner']::party_kind[], kind), name`,
    )
  ).rows;
  const manager = (
    await tx.execute<{ id: string; name: string }>(
      sql`select pe.id, pe.name from project_member m join person pe on pe.project_id = m.project_id and pe.user_id = m.user_id where m.project_id = ${who.projectId} and m.role = 'manager' limit 1`,
    )
  ).rows[0];
  const ready = RecordDraftSchema.safeParse(filled.draft);
  const { saidLater } = filled;
  const later = saidLater && new Map((await loadMessages(tx, who, [saidLater.messageId])).map((m) => [m.id, m]));
  return {
    ...filled,
    message: s.message,
    saidLater: saidLater && quoteViews([saidLater], later!, await namesOf(tx, who.projectId), await recordsQuoted(tx, who, [saidLater]))[0]!,
    needsTitle: s.proposal?.kind === kind && s.proposal.needsTitle,
    proposal: s.proposal && { id: s.proposal.id, kind: s.proposal.kind, origin: s.proposal.origin },
    mark: s.mark,
    messageMark: s.messageMark,
    does,
    kinds,
    speaker: s.speaker,
    on: s.on,
    manager: manager ?? null,
    parties,
    alike: alike.flatMap((a) => {
      const record = views.get(`${a.type}:${a.id}`);
      return record ? [{ kind: a.kind, record }] : [];
    }),
    gap: ready.success ? draftGap(ready.data, { place: filled.place?.in ?? 'plan', decides: who.projectRole === 'manager' }) : null,
  };
}
