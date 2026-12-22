/**
 * The day of a card as its words give it now (docs/conversation.md sections 6.5 and 8.1). A card keeps the words its day
 * was read from. Once a message under it is changed, they are read again where they stand; and what the same people went
 * on to say of it in the channel can move it: "by Thursday", then "Sorry, I meant next week". The day is offered only
 * while all of that still gives it. Else it is left to the person, as a day code cannot read is.
 */
import { sql, type Tx } from '@almodeer/db';
import { dateSaid, dueSaid, movesDay, type CardOrigin, type RecordDraft, type RecordQuote, type SaidAfter, type WorkCalendar } from '@almodeer/domain';
import { projectCalendar } from '../living/load';

export interface Dated {
  origin: CardOrigin;
  changed: boolean;
  messages: readonly string[];
  quotes: readonly RecordQuote[];
}
type Said = { id: string; number: number; words: string; edited_on: string | null };
/** Something said after a message, `of`, by the same person. */
type Later = SaidAfter & { of: string; id: string; number: number };

/** What the person who said each of some messages said after it where they said it: in the same thread, or right after it. */
export async function saidAfter(tx: Tx, projectId: string, messageIds: readonly string[]): Promise<Later[]> {
  const rows = await tx.execute<Omit<Later, 'text' | 'editedOn'> & { words: string; edited_on: string | null }>(
    sql`select b.id as of, x.id, x.number, x.words, coalesce(x.said_on, x.on_day)::text as "on", case when x.said_on is null then x.edited_on::text end as edited_on
        from message b join message x on x.channel_id = b.channel_id and x.number > b.number and x.removed_at is null and x.words is not null
          and coalesce(x.said_by_person_id, x.author_person_id) = coalesce(b.said_by_person_id, b.author_person_id)
          and (x.reply_to in (b.id, b.reply_to)
            or (x.reply_to is null and b.reply_to is null and x.number = (select min(n.number) from message n where n.channel_id = b.channel_id and n.number > b.number and n.removed_at is null)))
        where b.project_id = ${projectId} and b.id = any(${sql.param([...messageIds])}::uuid[]) order by x.number`,
  );
  return rows.rows.map((r) => ({ of: r.of, id: r.id, number: r.number, text: r.words, on: r.on, editedOn: r.edited_on }));
}

const statesIt = (q: RecordQuote) => !q.reason && !q.drawn;

/** Reads what the days of some cards are read again from: nothing, when none has a day. */
export async function readingAgain(tx: Tx, projectId: string, cards: readonly (Dated & { fields: unknown })[]): Promise<<D extends RecordDraft>(card: Dated, draft: D) => D> {
  const dated = cards.filter((c) => (c.fields as { due?: unknown }).due);
  const ids = [...new Set(dated.flatMap((c) => c.quotes.filter(statesIt).map((q) => q.messageId)))];
  if (ids.length === 0) return (_, draft) => draft;
  const rows = await tx.execute<Said>(
    sql`select id, number, words, case when said_on is null then edited_on::text end as edited_on from message where project_id = ${projectId} and id = any(${sql.param(ids)}::uuid[]) and words is not null`,
  );
  const said = new Map(rows.rows.map((m) => [m.id, m]));
  const later = await saidAfter(tx, projectId, ids);
  const calendar = await projectCalendar(tx, projectId);
  return (card, draft) => {
    if ((draft.kind !== 'commitment' && draft.kind !== 'task') || draft.fields.due === null || draft.fields.dateWords === null) return draft;
    const { due, dateWords } = draft.fields;
    const stands = (!card.changed || dayNow(card, dateWords, said, calendar) === due) && !saidOf(card, dateWords, said, later).some((x) => movesDay(due, x, calendar));
    return stands ? draft : { ...draft, fields: { ...draft.fields, due: null } };
  };
}

/** What the people a card quotes said of it after the message its day was read from. */
function saidOf(card: Dated, words: string, said: ReadonlyMap<string, Said>, later: readonly Later[]): Later[] {
  const quotes = card.quotes.filter(statesIt);
  const from = (quotes.findLast((q) => q.words.includes(words)) ?? quotes.at(-1))?.messageId;
  const number = from === undefined ? undefined : said.get(from)?.number;
  return number === undefined ? [] : later.filter((x) => x.number > number && !card.messages.includes(x.id) && quotes.some((q) => q.messageId === x.of));
}

/** The day the words of a card give now: what the sheet would fill from the whole message, for a person's; what the part Deputy quoted says, for its own. */
function dayNow(card: Dated, words: string, said: ReadonlyMap<string, Said>, calendar: WorkCalendar): string | null {
  const quoted = card.quotes.filter(statesIt).flatMap((q) => {
    const m = said.get(q.messageId);
    return m ? [{ text: m.words, quote: q.quoted ?? q.words, on: q.on, editedOn: m.edited_on }] : [];
  });
  if (card.origin === 'deputy') return dueSaid(quoted, words, calendar)?.on ?? null;
  const [whole] = quoted;
  return whole ? (dateSaid(whole.text, whole.on, calendar, whole.editedOn)?.on ?? null) : null;
}
