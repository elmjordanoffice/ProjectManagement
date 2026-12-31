/**
 * The dates that a contract and its annexes write, found by code in the files' own words, so the page has something true
 * to say within seconds of the file arriving, before Deputy has read it and also where there is no Deputy. Each stands
 * with its own sentence and clause, copied as it is. Nothing here says what a date is for: a person says that when they
 * keep it (keepDate), and then it is a fact like any other.
 */
import { sql, type Tx } from '@almodeer/db';
import { writtenDates } from '@almodeer/documents';
import type { ItemFields, Side } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';

/** Where a date is written: its sentence, and the date's own place in that sentence. */
export interface WrittenPlace {
  passageId: string;
  documentId: string;
  documentTitle: string;
  /** The language of its document, so its words are drawn and heard in it. */
  language: 'en' | 'ar';
  clauseRef: string | null;
  sentence: string;
  /** Whether the sentence is longer than what is given of it, before the date and after it. */
  cut: [boolean, boolean];
  /** Where the sentence starts in its passage. */
  start: number;
  day: [number, number];
}

export interface WrittenDay {
  on: string;
  /** Every place that writes it, the contract's own first. */
  places: WrittenPlace[];
  /** What someone said of it: kept as a fact, or none of the project's. */
  said: 'kept' | 'left' | null;
}

interface PassageRow extends Record<string, unknown> {
  id: string;
  document_id: string;
  title: string;
  language: 'en' | 'ar' | null;
  clause_ref: string | null;
  text: string;
}

/** The passages of the contract and its annexes, in the order they are read. */
const passagesOf = async (tx: Tx, projectId: string): Promise<PassageRow[]> =>
  (
    await tx.execute<PassageRow>(
      sql`select p.id, p.document_id, d.title, d.language, p.clause_ref, p.text
          from passage p join source_document d on d.id = p.document_id
          where d.project_id = ${projectId} and d.purpose = 'source' and d.status = 'parsed' and d.kind in ('contract', 'annex')
          order by d.kind <> 'contract', d.created_at, p.ordinal`,
    )
  ).rows;

/** The days someone already kept or left out, by the passage they stand in. */
async function saidOf(tx: Tx, projectId: string): Promise<Map<string, 'kept' | 'left'>> {
  const rows = (
    await tx.execute<{ day: string | null; rule: string | null; passage_id: string; left: boolean }>(
      sql`select coalesce(ci.fields->>'date', ci.fields->>'dueDate') as day, ci.fields->>'dueRule' as rule, c.passage_id, ci.review_status = 'rejected' as left
          from contract_item ci join citation c on c.subject_type = 'contract_item' and c.subject_id = ci.id
          where ci.project_id = ${projectId} and ci.origin = 'manual'`,
    )
  ).rows;
  // A promise keeps its day in the contract's own words.
  return new Map(rows.map((r) => [`${r.day ?? (r.rule ? (writtenDates(r.rule)[0]?.on ?? '') : '')} ${r.passage_id}`, r.left ? 'left' : 'kept']));
}

/** A passage as its dates are looked for in it. */
export type DatedPassage = Pick<PassageRow, 'id' | 'document_id' | 'title' | 'language' | 'clause_ref' | 'text'>;

/** Every date these passages write, by its day, and those that are in the Hijri calendar. `said` is what somebody answered, by the day and its passage. */
export function datesIn(passages: readonly DatedPassage[], said: ReadonlyMap<string, 'kept' | 'left'> = new Map()): { days: WrittenDay[]; hijri: WrittenPlace[] } {
  const days = new Map<string, WrittenDay>();
  const hijri: WrittenPlace[] = [];
  for (const p of passages) {
    for (const date of writtenDates(p.text)) {
      const place: WrittenPlace = {
        passageId: p.id,
        documentId: p.document_id,
        documentTitle: p.title,
        language: p.language ?? 'en',
        clauseRef: p.clause_ref,
        sentence: p.text.slice(date.start, date.end),
        cut: date.cut,
        start: date.start,
        day: [date.at[0] - date.start, date.at[1] - date.start],
      };
      if (!date.on) {
        hijri.push(place);
        continue;
      }
      const day = days.get(date.on) ?? { on: date.on, places: [], said: null };
      day.places.push(place);
      day.said ??= said.get(`${date.on} ${p.id}`) ?? null;
      days.set(date.on, day);
    }
  }
  return { days: [...days.values()].sort((a, b) => (a.on < b.on ? -1 : 1)), hijri };
}

export const writtenIn = async (tx: Tx, projectId: string): Promise<{ days: WrittenDay[]; hijri: WrittenPlace[] }> => {
  const said = await saidOf(tx, projectId);
  return datesIn(await passagesOf(tx, projectId), said);
};

/** What a date can be kept as: a milestone, a delivery, something one side owes by then, or none of the project's. */
export const KEEP_AS = ['milestone', 'delivery', 'owed', 'none'] as const;
export type KeepAs = (typeof KEEP_AS)[number];

/**
 * Keeps one date as a fact that its reader has checked, or records that it is none of the project's. The quote is taken
 * from the stored words, never from what was sent. A day that was already answered is refused, so nothing is kept twice.
 */
export async function keepDate(tx: Tx, orgId: string, input: { projectId: string; passageId: string; on: string; as: KeepAs; name: string; owedBy?: Side | undefined }): Promise<{ id: string }> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${input.projectId} || ':reading', 0))`);
  const day = (await writtenIn(tx, input.projectId)).days.find((d) => d.on === input.on);
  const place = day?.places.find((p) => p.passageId === input.passageId);
  if (!day || !place) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  if (day.said) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
  const { as, on, name } = input;
  if (as !== 'none' && !name) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalidFields' });
  if (as === 'owed' && !input.owedBy) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalidFields' });
  const written = place.sentence.slice(...place.day);
  const [kind, fields] =
    as === 'delivery'
      ? (['deliverable', { title: name, description: null, dueDate: on, dueRule: null } satisfies ItemFields<'deliverable'>] as const)
      : as === 'owed'
        ? (['obligation', { owedBy: input.owedBy!, kind: 'other', description: name, dueRule: written, recurrence: null, noticeDays: null } satisfies ItemFields<'obligation'>] as const)
        : (['milestone', { title: name || place.sentence, date: on, dateRule: null } satisfies ItemFields<'milestone'>] as const);
  const id = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
  await tx.execute(sql`insert into contract_item (id, org_id, project_id, kind, ordinal, fields, origin, review_status, rejection_reason, reviewed_by, reviewed_at)
                       values (${id}, ${orgId}, ${input.projectId}, ${kind}, (select count(*) from contract_item where project_id = ${input.projectId} and origin = 'manual'), ${JSON.stringify(fields)}::jsonb, 'manual',
                               ${as === 'none' ? 'rejected' : 'confirmed'}, ${as === 'none' ? 'not_relevant' : null}, app.user_id(), now())`);
  await tx.execute(sql`insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset)
                       values (app.uuidv7(), ${orgId}, ${input.projectId}, 'contract_item', ${id}, ${place.passageId}, ${place.sentence}, ${place.start}, ${place.start + place.sentence.length})`);
  return { id };
}
