/**
 * The dates that a contract's own words leave open, and what somebody who knows it says of them (docs/architecture.md section 3.14.1).
 * "05/06/2027" is 5 June or 6 May: the contract's other days settle it where one of them can be read one way only ("31/03/2027"), and
 * where none does, one answer settles all of them. What looks like a date and isn't read ("31/04/2027") is given its day by hand. Until
 * then nothing of the project takes a day for certain that nobody has said.
 */
import { sql, type Tx } from '@almodeer/db';
import { asciiDigits, DAY_ORDERS, dayOrders, writtenDates, type DayOrder, type WrittenDate } from '@almodeer/documents';
import { valuesToCheck, type AnyItem, type ConfirmationReason, isoDay } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { shownRun } from './shared';

/** Words of a contract or an annex, by the document they stand in. */
export interface OfDocument {
  document_id: string;
  text: string;
}

/** What somebody said of a contract's open dates: which stands first in its figures, and the day of what isn't read, by how it is written. */
export interface DatesSaid {
  order: DayOrder | null;
  days: Readonly<Record<string, string>>;
}
export const NOTHING_SAID: DatesSaid = { order: null, days: {} };

/** How a date is written, whichever digits it is written with and however it is spaced. */
export const asWritten = (words: string) => asciiDigits(words).replace(/\s+/g, ' ');

/** The order of each document among these, from all the words of it that are given, and what somebody answered. */
export function ordersAmong(words: readonly OfDocument[], answered: DayOrder | null): Map<string, DayOrder | null> {
  const texts = new Map<string, string[]>();
  for (const { document_id: id, text } of words) texts.set(id, [...(texts.get(id) ?? []), text]);
  const orders = dayOrders([...texts.values()].map((all) => all.join('\n')), answered);
  return new Map([...texts.keys()].map((id, i) => [id, orders[i]!]));
}

/** The dates of a text whose document writes its figures in this order, with the days that somebody gave to those that aren't read. */
export const datesSaid = (text: string, order: DayOrder | null, days: DatesSaid['days']): WrittenDate[] =>
  writtenDates(text, order).map((d) => (d.open && !d.either ? { ...d, on: days[asWritten(text.slice(...d.at))] ?? null } : d));

const contractFiles = (projectId: string) => sql`d.project_id = ${projectId} and d.purpose = 'source' and d.kind in ('contract', 'annex')`;

/** What the files of one contract hold of it. Each holds all of it, so that it stays when one goes. */
export const saidOfFiles = (files: readonly { day_order: DayOrder | null; days_said: Record<string, string> }[]): DatesSaid => ({
  order: files.find((f) => f.day_order)?.day_order ?? null,
  days: Object.assign({}, ...files.map((f) => f.days_said)) as Record<string, string>,
});

/** What somebody said of the dates of this project's contract. */
export const answersOf = async (tx: Tx, projectId: string): Promise<DatesSaid> =>
  saidOfFiles((await tx.execute<{ day_order: DayOrder | null; days_said: Record<string, string> }>(sql`select d.day_order, d.days_said from source_document d where ${contractFiles(projectId)} order by d.created_at, d.id`)).rows);

/**
 * The dates that each of these words write, those in figures as their contract writes them. The whole contract is read for its order
 * only where a day could be read two ways, which few contracts have.
 */
export async function datesRead(tx: Tx, projectId: string, words: readonly OfDocument[]): Promise<WrittenDate[][]> {
  const read = words.map(({ text }) => writtenDates(text));
  if (!read.flat().some((d) => d.open)) return read;
  const all = (
    await tx.execute<{ document_id: string; text: string }>(
      sql`select t.document_id, t.text from document_text t join source_document d on d.id = t.document_id where ${contractFiles(projectId)} and d.status = 'parsed' order by d.created_at, d.id`,
    )
  ).rows;
  const { order, days } = await answersOf(tx, projectId);
  const orders = ordersAmong(all, order);
  return words.map(({ document_id, text }) => datesSaid(text, orders.get(document_id) ?? null, days));
}

/** Why a fact that waits is looked at before it is confirmed: as its reading left it, or because its day can be read two ways. */
export type LookReason = ConfirmationReason | 'date_two_ways';

/** A fact that Deputy read and nobody has checked, with the words it is quoted from. */
interface WaitingFact {
  id: string;
  item: AnyItem;
  reason: ConfirmationReason | null;
  quotes: readonly OfDocument[];
}

/** Where a kind of fact keeps its days, each with the field that holds what the contract says of it instead. */
const DAY_FIELDS = [['date', 'dateRule'], ['dueDate', 'dueRule'], ['startDate', null], ['finishDate', null]] as const;

/**
 * Which of the facts that wait take their day from figures, and how they stand now that the contract's order is known, or isn't. A
 * reading takes the day that seemed right to it, and nobody chose that: until somebody does, the fact holds the contract's own figures
 * and no day. Facts without figures in their words are not among them.
 */
export async function factsInFigures(tx: Tx, projectId: string, facts: readonly WaitingFact[]): Promise<Map<string, { look: LookReason | null; fields: AnyItem['fields'] }>> {
  const words = facts.flatMap(({ id, item, quotes }) =>
    valuesToCheck(item).dates.length && quotes.some((q) => writtenDates(q.text).some((d) => d.either)) ? quotes.map((q) => ({ ...q, id })) : [],
  );
  const read = await datesRead(tx, projectId, words);
  return new Map(
    facts.flatMap(({ id, item, reason }) => {
      const own = words.flatMap((w, i) => (w.id === id ? read[i]!.map((d) => ({ ...d, written: w.text.slice(...d.at) })) : []));
      if (!own.some((d) => d.on || d.either)) return [];
      const fields: Record<string, unknown> = { ...item.fields };
      let look: LookReason | null = null;
      for (const [day, instead] of DAY_FIELDS) {
        const on = fields[day];
        if (typeof on !== 'string' || own.some((d) => d.on === on)) continue;
        const waits = own.find((d) => d.either?.includes(on));
        if (!waits) look ??= 'date_not_in_quote';
        else {
          look = 'date_two_ways';
          fields[day] = null;
          if (instead) fields[instead] = waits.written;
        }
      }
      return [[id, { look: look ?? (reason === 'number_not_in_quote' ? reason : null), fields: fields as AnyItem['fields'] }] as const];
    }),
  );
}

/**
 * Gives the facts that Deputy read and nobody has checked the day that the contract's order makes of their figures: once a reading is
 * kept, and when somebody has said which order it is. What a person confirmed or changed is theirs, and stays.
 */
export async function followOrder(tx: Tx, projectId: string, runId: string): Promise<void> {
  const rows = (
    await tx.execute<{ id: string; kind: AnyItem['kind']; fields: AnyItem['fields']; document_id: string; text: string }>(
      sql`select i.id, i.kind, i.fields, p.document_id, c.quote as text
          from contract_item i join citation c on c.subject_type = 'contract_item' and c.subject_id = i.id join passage p on p.id = c.passage_id
          where i.run_id = ${runId} and i.review_status = 'proposed' order by i.ordinal, i.id, p.ordinal, c.start_offset`,
    )
  ).rows.filter((r) => valuesToCheck({ kind: r.kind, fields: r.fields } as AnyItem).dates.length > 0);
  const read = await datesRead(tx, projectId, rows);
  const moved = new Map<string, Record<string, unknown>>();
  rows.forEach((row, i) => {
    for (const [day] of DAY_FIELDS) {
      const fields = moved.get(row.id) ?? (row.fields as unknown as Record<string, unknown>);
      const was = fields[day];
      const figures = typeof was === 'string' ? writtenDates(row.text).findIndex((d) => d.either?.includes(was)) : -1;
      const on = read[i]![figures]?.on;
      if (on && on !== was) moved.set(row.id, { ...fields, [day]: on });
    }
  });
  for (const [id, fields] of moved) await tx.execute(sql`update contract_item set fields = ${JSON.stringify(fields)}::jsonb, version = version + 1, updated_at = now() where id = ${id}`);
}

/** An answer: which stands first in the contract's figures, or the day of what isn't read, as it is written. */
export const dateAnswer = z.union([z.strictObject({ order: z.enum(DAY_ORDERS) }), z.strictObject({ written: z.string().min(1).max(100), on: isoDay.refine((on) => on >= '1900') })]);
export type DateAnswer = z.infer<typeof dateAnswer>;

/** An answer to what this contract doesn't ask is refused. */
export function requireAsked(open: readonly { written: string; either: unknown }[], answer: DateAnswer): void {
  if (!open.some((d) => ('order' in answer ? d.either : !d.either && d.written === answer.written))) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
}

/** The columns that hold it, of any table whose files are one contract's. */
export const answered = (answer: DateAnswer) => ('order' in answer ? sql`day_order = ${answer.order}` : sql`days_said = days_said || jsonb_build_object(${answer.written}::text, ${answer.on}::text)`);

/** Says it for this project's contract. `was` is the day, or the order, that whoever answers had before them, so nobody's answer is changed unseen. */
export async function answerDate(tx: Tx, projectId: string, answer: DateAnswer, was: string | null): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${projectId} || ':reading', 0))`);
  const { order, days } = await answersOf(tx, projectId);
  const [now, next] = 'order' in answer ? [order, answer.order] : [days[answer.written] ?? null, answer.on];
  if (now === next) return;
  if (now !== was) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
  await tx.execute(sql`update source_document d set ${answered(answer)} where ${contractFiles(projectId)}`);
  const run = 'order' in answer ? await shownRun(tx, projectId) : null;
  if (run) await followOrder(tx, projectId, run);
}
