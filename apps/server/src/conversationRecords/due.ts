/**
 * The day of a card whose message was changed since it was made (docs/conversation.md sections 6.5 and 8.1). A card
 * keeps the words its day was read from; once a message under it is changed, they are read again where they stand now,
 * and the day is offered only while they still give it. Else it is left to the person, as a day code cannot read is:
 * "by Thursday", with "next week" added after it, is not the Thursday that was read.
 */
import { sql, type Tx } from '@almodeer/db';
import { dateSaid, dueSaid, type CardOrigin, type RecordDraft, type RecordQuote, type WorkCalendar } from '@almodeer/domain';
import { projectCalendar } from '../living/load';

export interface Dated {
  origin: CardOrigin;
  changed: boolean;
  quotes: readonly RecordQuote[];
}
type Said = { id: string; words: string; edited_on: string | null };

/** Reads what the days of some cards are read again from: nothing, when none was changed. */
export async function readingAgain(tx: Tx, projectId: string, cards: readonly Dated[]): Promise<<D extends RecordDraft>(card: Dated, draft: D) => D> {
  const ids = [...new Set(cards.filter((c) => c.changed).flatMap((c) => c.quotes.map((q) => q.messageId)))];
  if (ids.length === 0) return (_, draft) => draft;
  const rows = await tx.execute<Said>(
    sql`select id, words, case when said_on is null then edited_on::text end as edited_on from message where project_id = ${projectId} and id = any(${sql.param(ids)}::uuid[]) and words is not null`,
  );
  const said = new Map(rows.rows.map((m) => [m.id, m]));
  const calendar = await projectCalendar(tx, projectId);
  return (card, draft) => {
    if (!card.changed || (draft.kind !== 'commitment' && draft.kind !== 'task') || draft.fields.due === null || draft.fields.dateWords === null) return draft;
    return dayNow(card, draft.fields.dateWords, said, calendar) === draft.fields.due ? draft : { ...draft, fields: { ...draft.fields, due: null } };
  };
}

/** The day the words of a card give now: what the sheet would fill from the whole message, for a person's; what the part Deputy quoted says, for its own. */
function dayNow(card: Dated, words: string, said: ReadonlyMap<string, Said>, calendar: WorkCalendar): string | null {
  const quoted = card.quotes
    .filter((q) => !q.reason && !q.drawn)
    .flatMap((q) => {
      const m = said.get(q.messageId);
      return m ? [{ text: m.words, quote: q.quoted ?? q.words, on: q.on, editedOn: m.edited_on }] : [];
    });
  if (card.origin === 'deputy') return dueSaid(quoted, words, calendar)?.on ?? null;
  const [whole] = quoted;
  return whole ? (dateSaid(whole.text, whole.on, calendar, whole.editedOn)?.on ?? null) : null;
}
