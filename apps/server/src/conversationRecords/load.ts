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
  RECORD_MARK,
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
import { openRecords, type OpenRecord, type RecordCard } from '../conversation/cards';
import { loadMessages, type MessageView } from '../conversation/load';
import type { Reader } from '../conversation/reader';
import { readingAgain } from './due';
import { readOutline, usualPlace } from './place';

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
  /** The words a decision's reason was taken from, which may be another person's than those that state it. */
  reason: boolean;
  /** Words outside those that Deputy's title, question or choice took a word from: not what states the thing, and gone with their message as the rest is. */
  drawn: boolean;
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
  /** Null for a decision Deputy found no question for: the person who records it writes it, and `gap` says so. */
  title: string | null;
  draft: RecordDraft;
  owner: NamedPerson | null;
  /** When it is due, or to be decided by. */
  due: string | null;
  /** The words that date was read from; with no date, words that name a day which is left to the person. */
  dateWords: string | null;
  messageIds: string[];
  quotes: QuoteView[];
  /** One of its messages was changed since it was made: that quote is the message's words of now, and its date stays only while they still give it. Its other fields are as they were. */
  changed: boolean;
  /** Deputy's reason, in at most two sentences. */
  why: string | null;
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

/** The dates agreed for some tasks: the contract's or the plan's deadline, else the saved baseline's finish (docs/commitments.md section 1). */
async function agreedDates(tx: Tx, who: Reader, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await tx.execute<{ id: string; due: string | null }>(
    sql`select t.id, coalesce(t.deadline::text, (select b.tasks->(t.id::text)->>'finish' from plan_baseline b where b.project_id = t.project_id order by b.saved_at desc limit 1)) as due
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

/** The people and records a quote's words name, found where the words stand in their message now. Once the message has changed, a record they named is one that cannot be opened. */
function quoteViews(quotes: readonly RecordQuote[], messages: ReadonlyMap<string, MessageView>, names: ReadonlyMap<string, string>): QuoteView[] {
  return quotes.map((q) => {
    const m = messages.get(q.messageId);
    const at = m?.words?.indexOf(q.words) ?? -1;
    const marks = q.words.split(RECORD_MARK).length - 1;
    const first = at < 0 ? 0 : m!.words!.slice(0, at).split(RECORD_MARK).length - 1;
    const name = q.personId ? names.get(q.personId) : undefined;
    return {
      messageId: q.messageId,
      words: q.words,
      by: q.personId && name ? { id: q.personId, name } : null,
      on: q.on,
      reason: q.reason ?? false,
      drawn: q.drawn ?? false,
      people: m?.people ?? [],
      records: at < 0 ? Array.from({ length: marks }, () => ({ open: false as const })) : m!.records.slice(first, first + marks),
    };
  });
}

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
  why: string | null;
  speaker_person_id: string | null;
  speaker_agreed: boolean;
  record_type: RecordTable | null;
  record_id: string | null;
  record_made: boolean;
  changed: boolean;
};

const PROPOSALS = sql`select p.id, p.kind, p.origin, p.proposed_by, p.proposed_on::text, p.messages, p.quotes, p.fields, p.why, p.speaker_person_id, p.speaker_agreed,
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
  const quoted = await loadMessages(tx, who, [...new Set(kept.flatMap((p) => p.quotes.map((q) => q.messageId)))]);
  const messages = new Map(quoted.map((m) => [m.id, m]));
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
          .map((p) => ({ proposalId: p.id, origin: p.origin, proposedBy: p.proposer, made: p.record_made, quotes: quoteViews(p.quotes, messages, names) })),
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
  const messages = new Map((await loadMessages(tx, who, [...new Set(rows.flatMap((p) => p.messages))])).map((m) => [m.id, m]));
  const names = await namesOf(tx, who.projectId);
  const person = (id: string | null): NamedPerson | null => (id !== null && names.has(id) ? { id, name: names.get(id)! } : null);
  const outline = rows.length > 0 ? await readOutline(tx, who.projectId) : null;
  const datedNow = await readingAgain(tx, who.projectId, rows);
  const cards = rows.map((p): WaitingCard => {
    const draft = datedNow(p, RecordDraftSchema.parse({ kind: p.kind, fields: p.fields }));
    const placed = draft.kind === 'commitment' || draft.kind === 'task' ? (draft.fields.place ?? usualPlace(outline!, [])) : null;
    const owner = 'ownerPersonId' in draft.fields ? draft.fields.ownerPersonId : draft.kind === 'request' ? draft.fields.fromPersonId : null;
    return {
      id: p.id,
      mark: marks.get(p.id)!,
      origin: p.origin,
      proposedBy: p.origin === 'person' ? p.proposer : null,
      proposedOn: p.proposed_on,
      title: draftTitle(draft),
      draft,
      owner: person(owner),
      due: draft.kind === 'commitment' || draft.kind === 'task' ? draft.fields.due : draft.kind === 'decision' ? draft.fields.decideBy : null,
      dateWords: draft.kind === 'commitment' || draft.kind === 'task' ? draft.fields.dateWords : null,
      messageIds: p.messages,
      quotes: quoteViews(p.quotes, messages, names),
      changed: p.changed,
      why: p.why,
      speaker: p.origin === 'deputy' ? person(p.speaker_person_id) : null,
      speakerAgreed: p.speaker_agreed,
      gap: draftGap(draft, { place: placed?.in ?? 'plan', decides: who.projectRole === 'manager' }),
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
