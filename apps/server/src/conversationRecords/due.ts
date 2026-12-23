/**
 * The day of a card or a sheet as it stands now (docs/conversation.md sections 6.5 and 8.1). It keeps the words its day
 * was read from. Once a message under it is changed, they are read again where they stand; and what whoever said it goes
 * on to say in the channel is looked through: "by Thursday", then "Sorry, make that Sunday", leaves the day to the
 * person. Any other later word that may be of it is shown beside the day, and judged by nobody.
 */
import { sql, type Tx } from '@almodeer/db';
import { bearsOn, dateSaid, dueSaid, marksIn, RECORD_MARK, sentencesIn, type CardOrigin, type RecordDraft, type RecordQuote, type RecordRef, type SaidElsewhere, type WorkCalendar } from '@almodeer/domain';
import { projectCalendar } from '../living/load';

export interface Dated {
  origin: CardOrigin;
  changed: boolean;
  messages: readonly string[];
  quotes: readonly RecordQuote[];
}
/** Something said after a message, `of`, by the same person. `near`: in the same thread, or the next thing they said. */
type Later = SaidElsewhere & { of: string; id: string; personId: string | null; near: boolean; records: RecordRef[] };

/** What the person who said each of some messages went on to say in the channel, the next 30 messages at most. */
async function saidAfter(tx: Tx, projectId: string, messageIds: readonly string[]): Promise<Later[]> {
  const rows = await tx.execute<{ of: string; id: string; person_id: string | null; words: string; on_day: string; edited_on: string | null; near: boolean; records: RecordRef[] }>(
    sql`select b.id as of, x.id, x.person_id, x.words, x.on_day::text, x.edited_on::text, case when strpos(x.words, ${RECORD_MARK}) > 0 then app.message_records(x.id) else '[]' end as records,
               coalesce(x.reply_to in (b.id, b.reply_to), x.reply_to is null and x.nth = 1) as near
        from message b cross join lateral (
          select m.id, m.number, m.reply_to, m.words, coalesce(m.said_by_person_id, m.author_person_id) as person_id, coalesce(m.said_on, m.on_day) as on_day,
            case when m.said_on is null then m.edited_on end as edited_on, row_number() over (order by m.number) as nth
          from message m where m.channel_id = b.channel_id and m.number > b.number and m.removed_at is null and m.words is not null
            and coalesce(m.said_by_person_id, m.author_person_id) = coalesce(b.said_by_person_id, b.author_person_id)
          order by m.number limit 30) x
        where b.project_id = ${projectId} and b.id = any(${sql.param([...messageIds])}::uuid[]) order by x.number`,
  );
  return rows.rows.map((r) => ({ of: r.of, id: r.id, personId: r.person_id, text: r.words, on: r.on_day, editedOn: r.edited_on, near: r.near, records: r.records }));
}

/** What was said later that may be of a day: whether it takes the day off, and the last of it, to be shown. */
function heard(promise: string, day: string, later: readonly Later[], calendar: WorkCalendar): { off: boolean; saidLater: RecordQuote | null } {
  const of = later.flatMap((x) => {
    let named = 0;
    return sentencesIn(x.text).flatMap((words) => {
      const records = x.records.slice(named, (named += marksIn(words)));
      const shares = bearsOn(promise, day, { ...x, text: words }, calendar);
      return shares === null ? [] : [{ off: shares === 0 && x.near, quote: { messageId: x.id, words: words.trim(), personId: x.personId, on: x.on, records } }];
    });
  });
  return { off: of.some((x) => x.off), saidLater: of.at(-1)?.quote ?? null };
}

/** The same, of the day the sheet of a message reads from its own words. */
export async function heardOf(tx: Tx, projectId: string, message: { id: string; words: string }, day: string, calendar: WorkCalendar) {
  return heard(message.words, day, await saidAfter(tx, projectId, [message.id]), calendar);
}

/** Reads what the days of some cards are read again from: nothing, when none has a day. */
export async function readingAgain(tx: Tx, projectId: string, cards: readonly (Dated & { fields: unknown })[]): Promise<<D extends RecordDraft>(card: Dated, draft: D) => { draft: D; saidLater: RecordQuote | null }> {
  const states = (card: Dated) => card.quotes.filter((q) => !q.reason);
  const ids = [...new Set(cards.filter((c) => (c.fields as { due?: unknown }).due).flatMap((c) => states(c).map((q) => q.messageId)))];
  if (ids.length === 0) return (_, draft) => ({ draft, saidLater: null });
  const rows = await tx.execute<{ id: string; words: string; edited_on: string | null }>(
    sql`select id, words, case when said_on is null then edited_on::text end as edited_on from message where project_id = ${projectId} and id = any(${sql.param(ids)}::uuid[]) and words is not null`,
  );
  const now = new Map(rows.rows.map((m) => [m.id, m]));
  const later = await saidAfter(tx, projectId, ids);
  const calendar = await projectCalendar(tx, projectId);

  /** The day the words of a changed card give now: what the sheet would fill from the whole message, for a person's; what the sentences it quotes say, for Deputy's. */
  const dayNow = (card: Dated, words: string): string | null => {
    const quoted = states(card).flatMap((q) => {
      const m = now.get(q.messageId);
      return m ? [{ text: m.words, quote: q.words, on: q.on, editedOn: m.edited_on }] : [];
    });
    if (card.origin === 'deputy') return dueSaid(quoted, words, calendar)?.on ?? null;
    return quoted[0] ? (dateSaid(quoted[0].text, quoted[0].on, calendar, quoted[0].editedOn)?.on ?? null) : null;
  };
  return (card, draft) => {
    if ((draft.kind !== 'commitment' && draft.kind !== 'task') || draft.fields.due === null || draft.fields.dateWords === null) return { draft, saidLater: null };
    const { due, dateWords } = draft.fields;
    const quotes = states(card);
    const after = later.filter((x) => quotes.some((q) => q.messageId === x.of) && !card.messages.includes(x.id));
    const { off, saidLater } = heard(quotes.map((q) => q.words).join('\n'), due, after, calendar);
    const stands = !off && (!card.changed || dayNow(card, dateWords) === due);
    return { draft: stands ? draft : { ...draft, fields: { ...draft.fields, due: null } }, saidLater };
  };
}
