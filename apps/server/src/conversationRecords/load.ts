/**
 * What was said and what became of it, as the person asking may read it (docs/conversation.md sections 3.2,
 * 6 and 9): the cards that wait to be recorded, the records that came from the channel, and, on a record's
 * own page, the messages it came from.
 *
 * Row-level security decides what is here. A record's link to its message is read by whoever reads both ends
 * (decision E149); a waiting card by the managers, the person who proposed it, and the person in whose words
 * Deputy read a commitment; the words a record was made from by the managers and the person who proposed it.
 */
import { sql, type Tx } from '@almodeer/db';
import { FIXTURE_MODEL, type AiSetup } from '@almodeer/ai';
import {
  draftGap,
  draftTitle,
  RecordDraftSchema,
  recordKindNow,
  turnsInto,
  type CardOrigin,
  type ConversationRecordRefusal,
  type Mentionable,
  type RecordDraft,
  type RecordKind,
  type RecordQuote,
  type RecordTable,
} from '@almodeer/domain';
import { openRecords, refKey, type OpenRecord, type RecordCard } from '../conversation/cards';
import { loadMessages, type MessageView } from '../conversation/load';
import type { Reader } from '../conversation/reader';
import { readingAgain, type Dated } from './due';
import { inPlace, readOutline, tasksNamed } from './place';

const uuids = (ids: readonly string[]) => sql`${sql.param([...ids])}::uuid[]`;

/** A record as the reader may open it: the channel's own cards, and a client request, which only the managers read. */
export type RecordView =
  | OpenRecord
  | { open: true; type: 'change_request'; id: string; number: number; request: string; from: string | null; receivedOn: string; assessBy: string | null; decided: boolean };

export interface NamedPerson {
  id: string;
  name: string;
}

/** Words of a message as they stood, with what `messageRuns` draws them with. */
export interface QuoteView {
  messageId: string;
  words: string;
  by: NamedPerson | null;
  on: string;
  /** What is answered: the request that a promise agrees to, or the question of a decision. */
  asked: boolean;
  /** The words that say why a decision was made, which may be another person's than those that state it. */
  reason: boolean;
  people: Mentionable[];
  records: RecordCard[];
}

/** A record that came from the channel. */
export interface RecordedView {
  /** What it is now, which its own page may have changed since. */
  kind: RecordKind;
  /** The date agreed for a commitment. */
  due: string | null;
  record: RecordView;
  /** The messages it came from, the oldest first, each opening in its channel. */
  messages: { id: string; channelId: string; on: string }[];
  /** The words it was made from, for the managers and the person who proposed it. `made`: made from them, and not a record the project already held. */
  kept: { proposalId: string; origin: CardOrigin; proposedBy: string | null; made: boolean; quotes: QuoteView[] }[];
}

/** A card of "Not recorded yet". */
export interface WaitingCard {
  id: string;
  /** The mark of its messages' words as they are here, which recording and linking send back (`app.words_mark`). */
  mark: string;
  origin: CardOrigin;
  /** The person who proposed it; null for Deputy's. */
  proposedBy: string | null;
  proposedOn: string;
  title: string;
  /** The title is what was said, whole, since Deputy's was not in its own words. Recording it opens the sheet, with the sentence there to shorten. */
  needsTitle: boolean;
  draft: RecordDraft;
  owner: NamedPerson | null;
  /** Where recording it as it is puts it, by name; null for anything but a commitment or a task. */
  place: { in: 'plan' | 'backlog'; phase: string | null; beside: string | null } | null;
  /** When it is due, or to be decided by. None in the backlog, where the sprint sets it. */
  due: string | null;
  /** The words that date was read from; with no date, words that name a day which is left to the person. */
  dateWords: string | null;
  /** What whoever said it said later that may move that day, the last of it: shown beside the day, for the person to judge. */
  saidLater: QuoteView | null;
  messageIds: string[];
  quotes: QuoteView[];
  /** One of its messages was edited since it was made: a person's card quotes the words of now, and the date stays only while they still give it. Its other fields are as they were. */
  changed: boolean;
  /** Whose commitment Deputy read, and whether they have said that is right. */
  speaker: NamedPerson | null;
  speakerAgreed: boolean;
  /** What it still needs before this reader can record it with one press; null when nothing. */
  gap: ConversationRecordRefusal | null;
  may: { record: boolean; dismiss: boolean; say: boolean };
}

/** What Deputy last did with the channel, for the managers. */
export interface DeputyReading {
  running: boolean;
  /** Its latest run stopped before it answered; opening the page again asks again. */
  failed: boolean;
  /** The day of the last message it has read; null before its first run. */
  readUpTo: string | null;
  kept: number;
  dropped: number;
}

export interface Waiting {
  archived: boolean;
  today: string;
  /** What "Turn into…" does for this reader. */
  does: 'record' | 'propose' | null;
  cards: WaitingCard[];
  /** How many records came from this channel, of those the reader may open. */
  recorded: number;
  deputy: {
    available: boolean;
    reads: boolean;
    /** Its answers are written by hand, in tests and the demo, and are labelled so wherever they show. */
    handWritten: boolean;
    reading: DeputyReading | null;
  };
}

/** The records of these tables, for this reader, by `table:id`. One missing is one they cannot open. */
export async function recordViews(tx: Tx, who: Reader, refs: readonly { type: RecordTable; id: string }[]): Promise<Map<string, RecordView>> {
  const views = new Map<string, RecordView>(
    await openRecords(tx, who, refs.flatMap((r) => (r.type === 'change_request' ? [] : [{ type: r.type, id: r.id }]))),
  );
  const changes = refs.filter((r) => r.type === 'change_request').map((r) => r.id);
  if (changes.length > 0) {
    const rows = await tx.execute<{ id: string; number: number; request: string; sender: string | null; received_on: string; assess_by: string | null; decided: boolean }>(
      sql`select c.id, c.number, c.request, pe.name as sender, c.received_on::text, c.assess_by::text,
                 exists (select 1 from decision d where d.change_request_id = c.id and d.status = 'decided') as decided
          from change_request c left join person pe on pe.id = c.from_person_id where c.project_id = ${who.projectId} and c.id = any(${uuids(changes)})`,
    );
    for (const c of rows.rows)
      views.set(`change_request:${c.id}`, { open: true, type: 'change_request', id: c.id, number: c.number, request: c.request, from: c.sender, receivedOn: c.received_on, assessBy: c.assess_by, decided: c.decided });
  }
  return views;
}

/** The dates agreed for some tasks: the contract's or the plan's deadline, else the last day of the sprint an item is in, else the saved baseline's finish (docs/commitments.md section 1). */
async function agreedDates(tx: Tx, who: Reader, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await tx.execute<{ id: string; due: string | null }>(
    sql`select t.id, coalesce(t.deadline::text, (select s.ends_on::text from sprint s where s.id = t.sprint_id), (select b.tasks->(t.id::text)->>'finish' from plan_baseline b where b.project_id = t.project_id order by b.saved_at desc limit 1)) as due
        from plan_task t where t.project_id = ${who.projectId} and t.id = any(${uuids(ids)})`,
  );
  return new Map(rows.rows.flatMap((r) => (r.due ? [[r.id, r.due] as const] : [])));
}

/** What a record is now, and the date agreed for it when it is a commitment. */
function kindOf(record: RecordView, agreed: ReadonlyMap<string, string>): { kind: RecordKind; due: string | null } | null {
  switch (record.type) {
    case 'plan_task': {
      const due = agreed.get(record.id) ?? null;
      const kind = recordKindNow({ type: 'plan_task', owned: record.owners.length > 0, due });
      return kind ? { kind, due: kind === 'commitment' ? due : null } : null;
    }
    case 'register_entry': {
      const kind = recordKindNow({ type: 'register_entry', kind: record.entryKind });
      return kind ? { kind, due: null } : null;
    }
    case 'decision':
    case 'change_request':
      return { kind: recordKindNow({ type: record.type })!, due: null };
    default:
      return null;
  }
}

/** The records that some quotes name, as this reader may open them now. */
export const recordsQuoted = (tx: Tx, who: Reader, quotes: readonly RecordQuote[]) => openRecords(tx, who, quotes.flatMap((q) => q.records));

/** Quotes as this reader may see them. The records are those the words named when they were said, whatever their message names since: one gone, or not for this reader, is one that cannot be opened. */
export function quoteViews(quotes: readonly RecordQuote[], messages: ReadonlyMap<string, MessageView>, names: ReadonlyMap<string, string>, open: ReadonlyMap<string, OpenRecord>): QuoteView[] {
  return quotes.map((q) => {
    const m = messages.get(q.messageId);
    const name = q.personId ? names.get(q.personId) : undefined;
    return {
      messageId: q.messageId,
      words: q.words,
      by: q.personId && name ? { id: q.personId, name } : null,
      on: q.on,
      asked: q.asked ?? false,
      reason: q.reason ?? false,
      people: m?.people ?? [],
      records: q.records.map((r) => open.get(refKey(r)) ?? { open: false }),
    };
  });
}

/** The message a card opens on: the last that says the thing itself, and not one that only asks for it or gives the reason. */
export const opensOn = (card: Pick<Dated, 'quotes' | 'messages'>): string => card.quotes.findLast((q) => !q.asked && !q.reason)?.messageId ?? card.messages.at(-1)!;

/** The people of the project by id. */
export async function namesOf(tx: Tx, projectId: string): Promise<Map<string, string>> {
  return new Map((await tx.execute<{ id: string; name: string }>(sql`select id, name from person where project_id = ${projectId}`)).rows.map((p) => [p.id, p.name]));
}

type ProposalRow = {
  id: string;
  kind: RecordKind;
  origin: CardOrigin;
  proposed_by: string | null;
  proposer: string | null;
  proposed_on: string;
  messages: string[];
  quotes: RecordQuote[];
  fields: unknown;
  needs_title: boolean;
  speaker_person_id: string | null;
  speaker_agreed: boolean;
  record_type: RecordTable | null;
  record_id: string | null;
  record_made: boolean;
  changed: boolean;
};

const PROPOSALS = sql`select p.id, p.kind, p.origin, p.proposed_by, p.proposed_on::text, p.messages, p.quotes, p.fields, p.needs_title, p.speaker_person_id, p.speaker_agreed,
  p.record_type, p.record_id, p.record_made, p.changed,
  coalesce((select pe.name from person pe where pe.project_id = p.project_id and pe.user_id = p.proposed_by limit 1), (select u.name from app_user u where u.id = p.proposed_by)) as proposer
  from message_proposal p`;

/** The records of some links, one view for each record, in the order the links are given. */
async function recordedFrom(tx: Tx, who: Reader, links: readonly { type: RecordTable; id: string; messageId: string; channelId: string; number: number; on: string }[]): Promise<RecordedView[]> {
  if (links.length === 0) return [];
  const byRecord = new Map<string, (typeof links)[number][]>();
  for (const l of links) byRecord.set(`${l.type}:${l.id}`, [...(byRecord.get(`${l.type}:${l.id}`) ?? []), l]);
  const views = await recordViews(tx, who, links);
  const agreed = await agreedDates(tx, who, links.filter((l) => l.type === 'plan_task').map((l) => l.id));
  const kept = (await tx.execute<ProposalRow>(sql`${PROPOSALS} where p.project_id = ${who.projectId} and p.state = 'recorded' and p.record_id = any(${uuids(links.map((l) => l.id))}) order by p.proposed_on, p.id`)).rows;
  const quotes = kept.flatMap((p) => p.quotes);
  const messages = new Map((await loadMessages(tx, who, [...new Set(quotes.map((q) => q.messageId))])).map((m) => [m.id, m]));
  const open = await recordsQuoted(tx, who, quotes);
  const names = await namesOf(tx, who.projectId);
  return [...byRecord].flatMap(([key, of]): RecordedView[] => {
    const record = views.get(key);
    const now = record ? kindOf(record, agreed) : null;
    if (!record || !now) return [];
    return [
      {
        ...now,
        record,
        messages: [...of].sort((a, b) => a.number - b.number).map((l) => ({ id: l.messageId, channelId: l.channelId, on: l.on })),
        kept: kept
          .filter((p) => `${p.record_type}:${p.record_id}` === key)
          .map((p) => ({ proposalId: p.id, origin: p.origin, proposedBy: p.proposer, made: p.record_made, quotes: quoteViews(p.quotes, messages, names, open) })),
      },
    ];
  });
}

/** The links from messages, as the reader may read them: both ends, or nothing. */
async function linksWhere(tx: Tx, who: Reader, where: ReturnType<typeof sql>) {
  return (
    await tx.execute<{ type: RecordTable; id: string; message_id: string; channel_id: string; number: number; on_day: string }>(
      sql`select l.to_type as type, l.to_id as id, m.id as message_id, m.channel_id, m.number, coalesce(m.said_on, m.on_day)::text as on_day
          from record_link l join message m on m.id = l.from_id
          where l.project_id = ${who.projectId} and l.from_type = 'message' and ${where} order by l.created_at desc, l.id desc`,
    )
  ).rows.map((r) => ({ type: r.type, id: r.id, messageId: r.message_id, channelId: r.channel_id, number: r.number, on: r.on_day }));
}

/** "Recorded": every record that came from the channel, the latest first, with how many there are of each kind. */
export async function loadRecorded(tx: Tx, who: Reader) {
  const records = await recordedFrom(tx, who, await linksWhere(tx, who, sql`true`));
  const count = (...kinds: RecordKind[]) => records.filter((r) => kinds.includes(r.kind)).length;
  return {
    archived: who.archived,
    today: who.today,
    records,
    counts: { tasks: count('commitment', 'task'), decisions: count('decision'), risksAndIssues: count('risk', 'issue'), lessons: count('lesson'), requests: count('request') },
  };
}

/** What each of some messages became, for the line beneath it in the channel. */
export async function loadBecame(tx: Tx, who: Reader, messageIds: readonly string[]): Promise<{ messageId: string; kind: RecordKind; due: string | null; record: RecordView }[]> {
  if (messageIds.length === 0) return [];
  const links = await linksWhere(tx, who, sql`l.from_id = any(${uuids(messageIds)})`);
  const views = await recordViews(tx, who, links);
  const agreed = await agreedDates(tx, who, links.filter((l) => l.type === 'plan_task').map((l) => l.id));
  return [...links].reverse().flatMap((l) => {
    const record = views.get(`${l.type}:${l.id}`);
    const now = record ? kindOf(record, agreed) : null;
    return record && now ? [{ messageId: l.messageId, ...now, record }] : [];
  });
}

/** "From the team channel", on a record's own page: null when it came from no message, and when the reader may not read one of the two. */
export async function loadFromChannel(tx: Tx, who: Reader, record: { type: RecordTable; id: string }): Promise<Pick<RecordedView, 'messages' | 'kept'> & { mayDropQuotes: boolean } | null> {
  const [made] = await recordedFrom(tx, who, await linksWhere(tx, who, sql`l.to_type = ${record.type} and l.to_id = ${record.id}`));
  return made ? { messages: made.messages, kept: made.kept, mayDropQuotes: turnsInto(who, who.archived) === 'record' } : null;
}

/** The number up to which Deputy has read a channel, and what came of its last part, and of what it read again since, as its log says it. */
export async function deputyRead(tx: Tx, channelId: string): Promise<{ to: number; kept: number; dropped: number; model: string | null } | null> {
  const row = (
    await tx.execute<{ to: number; kept: number; dropped: number; model: string | null }>(
      sql`select (a.proposal->>'to')::int as to, sum(a.kept)::int as kept, sum(a.dropped)::int as dropped, max(a.model) as model from assistant_action a
          where a.task = 'propose_from_conversation' and a.subject_type = 'conversation_channel' and a.subject_id = ${channelId} and a.status = 'succeeded'
          group by 1 order by 1 desc limit 1`,
    )
  ).rows[0];
  return row ?? null;
}

export type ConversationRun = { status: 'queued' | 'running' | 'done' | 'failed'; payload: { key: string; from: number; to: number } };

/** Deputy's runs over a channel, the latest first, whichever manager's opening asked for them, which it does not say. */
export async function conversationRuns(tx: Tx, channelId: string): Promise<ConversationRun[]> {
  return (await tx.execute<ConversationRun>(sql`select status, payload from app.conversation_runs(${channelId})`)).rows;
}

/** The team channel's row, or null while nothing was ever written in it. */
export async function teamChannel(tx: Tx, projectId: string): Promise<{ id: string; reads: boolean; readsAfter: number } | null> {
  const row = (
    await tx.execute<{ id: string; deputy_reads: boolean; deputy_reads_after: number }>(
      sql`select id, deputy_reads, deputy_reads_after from conversation_channel where project_id = ${projectId} and kind = 'team'`,
    )
  ).rows[0];
  return row ? { id: row.id, reads: row.deputy_reads, readsAfter: row.deputy_reads_after } : null;
}

/**
 * How many cards of "Not recorded yet" wait for the person asking: for a manager every one (`personId` left
 * out), for a team member those Deputy drew from their own words. Of things to record, and never of messages:
 * the archive check's line and Today's say it (sections 3.1 and 7.3).
 */
export async function waitingCount(tx: Tx, projectId: string, personId?: string | null): Promise<number> {
  if (personId === null) return 0;
  const mine = personId === undefined ? sql`` : sql`and origin = 'deputy' and kind = 'commitment' and speaker_person_id = ${personId}`;
  return (await tx.execute<{ n: number }>(sql`select count(*)::int as n from message_proposal where project_id = ${projectId} and state = 'waiting' ${mine}`)).rows[0]!.n;
}

/** The cards that wait for this reader, for Today: none once the project is archived, when none can be recorded. */
export async function waitingFor(tx: Tx, who: Reader): Promise<number> {
  return who.archived ? 0 : waitingCount(tx, who.projectId, who.projectRole === 'team' ? who.personId : undefined);
}

/** "Not recorded yet": the cards this reader may see, the oldest first, and what Deputy last did. */
export async function loadWaiting(tx: Tx, who: Reader, ai: AiSetup): Promise<Waiting> {
  const does = turnsInto(who, who.archived);
  const manages = who.projectRole !== 'team';
  const rows = (
    await tx.execute<ProposalRow>(
      sql`${PROPOSALS} where p.project_id = ${who.projectId} and p.state = 'waiting' order by p.proposed_on, (select min(m.number) from message m where m.id = any(p.messages)), p.id`,
    )
  ).rows;
  const marks = await wordsMarks(tx, rows);
  const datedNow = await readingAgain(tx, who.projectId, rows);
  const waiting = rows.map((p) => ({ p, ...datedNow(p, RecordDraftSchema.parse({ kind: p.kind, fields: p.fields })) }));
  const shown = waiting.flatMap(({ p, saidLater }) => [...p.messages, ...(saidLater ? [saidLater.messageId] : [])]);
  const messages = new Map((await loadMessages(tx, who, [...new Set(shown)])).map((m) => [m.id, m]));
  const open = await recordsQuoted(tx, who, waiting.flatMap(({ p, saidLater }) => [...p.quotes, ...(saidLater ? [saidLater] : [])]));
  const names = await namesOf(tx, who.projectId);
  const person = (id: string | null): NamedPerson | null => (id !== null && names.has(id) ? { id, name: names.get(id)! } : null);
  const outline = rows.length > 0 ? await readOutline(tx, who.projectId) : null;
  const cards = waiting.map(({ p, draft: held, saidLater }): WaitingCard => {
    const { draft, place } = inPlace(outline!, held, tasksNamed(messages.get(opensOn(p)), p.quotes));
    const owner = 'ownerPersonId' in draft.fields ? draft.fields.ownerPersonId : draft.kind === 'request' ? draft.fields.fromPersonId : null;
    return {
      id: p.id,
      mark: marks.get(p.id)!,
      origin: p.origin,
      proposedBy: p.origin === 'person' ? p.proposer : null,
      proposedOn: p.proposed_on,
      title: draftTitle(draft),
      needsTitle: p.needs_title,
      draft,
      owner: person(owner),
      place,
      due: draft.kind === 'commitment' || draft.kind === 'task' ? draft.fields.due : draft.kind === 'decision' ? draft.fields.decideBy : null,
      dateWords: draft.kind === 'commitment' || draft.kind === 'task' ? draft.fields.dateWords : null,
      saidLater: saidLater && quoteViews([saidLater], messages, names, open)[0]!,
      messageIds: p.messages,
      quotes: quoteViews(p.quotes, messages, names, open),
      changed: p.changed,
      speaker: p.origin === 'deputy' ? person(p.speaker_person_id) : null,
      speakerAgreed: p.speaker_agreed,
      gap: draftGap(draft, { place: place?.in ?? 'plan', decides: who.projectRole === 'manager' }),
      may: {
        record: does === 'record',
        dismiss: !who.archived && (manages || p.proposed_by === who.userId),
        say: !who.archived && p.origin === 'deputy' && p.kind === 'commitment' && who.personId !== null && p.speaker_person_id === who.personId,
      },
    };
  });
  const recorded = (
    await tx.execute<{ n: number }>(sql`select count(*)::int as n from (select distinct l.to_type, l.to_id from record_link l where l.project_id = ${who.projectId} and l.from_type = 'message') r`)
  ).rows[0]!.n;
  const channel = await teamChannel(tx, who.projectId);
  const last = manages && channel ? await deputyRead(tx, channel.id) : null;
  const runs = manages && channel ? await conversationRuns(tx, channel.id) : [];
  return {
    archived: who.archived,
    today: who.today,
    does,
    cards,
    recorded,
    deputy: {
      available: ai.available,
      reads: channel?.reads ?? true,
      handWritten: last ? last.model === FIXTURE_MODEL : ai.available && ai.provider.model === FIXTURE_MODEL,
      reading: manages
        ? {
            running: runs.some((r) => r.status === 'queued' || r.status === 'running'),
            failed: runs[0]?.status === 'failed',
            readUpTo: last && channel ? await dayOf(tx, channel.id, last.to) : null,
            kept: last?.kept ?? 0,
            dropped: last?.dropped ?? 0,
          }
        : null,
    },
  };
}

/** The mark of the words each card rests on, as they are now, by the card's id. */
async function wordsMarks(tx: Tx, cards: readonly { id: string }[]): Promise<Map<string, string>> {
  if (cards.length === 0) return new Map();
  const rows = await tx.execute<{ id: string; mark: string }>(sql`select id, app.words_mark(messages) as mark from message_proposal where id = any(${uuids(cards.map((c) => c.id))})`);
  return new Map(rows.rows.map((r) => [r.id, r.mark]));
}

async function dayOf(tx: Tx, channelId: string, number: number): Promise<string | null> {
  return (await tx.execute<{ on_day: string }>(sql`select on_day::text from message where channel_id = ${channelId} and number = ${number}`)).rows[0]?.on_day ?? null;
}
