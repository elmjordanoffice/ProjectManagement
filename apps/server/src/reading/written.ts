/**
 * The dates that a contract and its annexes write, found by code in the files' own words, so the page has something true
 * to say within seconds of the file arriving, before Deputy has read it and also where there is no Deputy. Each stands
 * with its own sentence and clause, copied as it is. Nothing here says what a date is for: a person says that when they
 * keep it (keepDate), and then it is a fact like any other.
 */
import { isDeepStrictEqual } from 'node:util';
import { sql, type Tx } from '@almodeer/db';
import type { DayOrder, OpenBecause } from '@almodeer/documents';
import type { AnyItem, ItemFields, Side } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { keepItsDay } from '../living/itsDay';
import { factLinkOf } from '../living/load';
import { answersOf, asWritten, datesSaid, NOTHING_SAID, ordersAmong, type DatesSaid } from './openDates';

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

/** A date that the contract itself leaves open, as it writes it, with every place that writes it so. */
export interface OpenDate {
  written: string;
  because: OpenBecause;
  /** The two days that one in figures can be, the day first and the month first. Null for the others. */
  either: [string, string] | null;
  /** What somebody said of it. It stands among the days then, and here too, where it can be said again. */
  on: string | null;
  places: WrittenPlace[];
}

export interface DatesWritten {
  days: WrittenDay[];
  hijri: WrittenPlace[];
  /** In the order they are written. */
  open: OpenDate[];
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

/** A day someone already kept or left out, or the contract's own words for it, with the passage it stands in. */
interface SaidRow extends Record<string, unknown> {
  day: string | null;
  rule: string | null;
  passage_id: string;
  document_id: string;
  left: boolean;
}

const saidOf = async (tx: Tx, projectId: string): Promise<SaidRow[]> =>
  (
    await tx.execute<SaidRow>(
      sql`select coalesce(ci.fields->>'date', ci.fields->>'dueDate') as day, ci.fields->>'dueRule' as rule, c.passage_id, p.document_id, ci.review_status = 'rejected' as left
          from contract_item ci join citation c on c.subject_type = 'contract_item' and c.subject_id = ci.id join passage p on p.id = c.passage_id
          where ci.project_id = ${projectId} and ci.origin = 'manual'`,
    )
  ).rows;

/** The same by the day and its passage. A promise keeps its day in the contract's own words. */
const byDay = (rows: readonly SaidRow[], orders: ReadonlyMap<string, DayOrder | null>, days: DatesSaid['days']): Map<string, 'kept' | 'left'> =>
  new Map(rows.map((r) => [`${r.day ?? (r.rule ? (datesSaid(r.rule, orders.get(r.document_id) ?? null, days)[0]?.on ?? '') : '')} ${r.passage_id}`, r.left ? 'left' : 'kept']));

/** A passage as its dates are looked for in it. */
export type DatedPassage = Pick<PassageRow, 'id' | 'document_id' | 'title' | 'language' | 'clause_ref' | 'text'>;

/**
 * Every date these passages write, by its day; those in the Hijri calendar; and those that the contract leaves open, with `answers`,
 * what somebody said of them. `said` is what was said of a day.
 */
export function datesIn(passages: readonly DatedPassage[], answers: DatesSaid = NOTHING_SAID, saidOfDays: readonly SaidRow[] = []): DatesWritten {
  const said = saidOfDays.length ? byDay(saidOfDays, ordersAmong(passages, answers.order), answers.days) : new Map<string, 'kept' | 'left'>();
  const days = new Map<string, WrittenDay>();
  const hijri: WrittenPlace[] = [];
  const open = new Map<string, OpenDate>();
  const shown = ordersAmong(passages, null);
  for (const p of passages) {
    for (const date of datesSaid(p.text, shown.get(p.document_id) ?? null, answers.days)) {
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
      const on = date.on ?? (date.either && answers.order ? date.either[answers.order === 'day_first' ? 0 : 1] : null);
      if (date.open) {
        const written = asWritten(p.text.slice(...date.at));
        // "05/06/2027" and "05.06.2027" are one question.
        const key = date.either?.join(' ') ?? written;
        const one = open.get(key) ?? { written, because: date.open, either: date.either, on, places: [] };
        one.places.push(place);
        open.set(key, one);
      } else if (!on) hijri.push(place);
      if (!on) continue;
      const day = days.get(on) ?? { on, places: [], said: null };
      day.places.push(place);
      day.said ??= said.get(`${on} ${p.id}`) ?? null;
      days.set(on, day);
    }
  }
  return { days: [...days.values()].sort((a, b) => (a.on < b.on ? -1 : 1)), hijri, open: [...open.values()] };
}

/** What `datesIn` needs of a project: all the words of its contract and annexes, and what was said of their dates. */
export interface ProjectWords {
  passages: PassageRow[];
  answers: DatesSaid;
  said: SaidRow[];
}
export const wordsOf = async (tx: Tx, projectId: string): Promise<ProjectWords> => ({
  passages: await passagesOf(tx, projectId),
  answers: await answersOf(tx, projectId),
  said: await saidOf(tx, projectId),
});

/** What a date can be kept as: a milestone, a delivery, something one side owes by then, or none of the project's. */
export const KEEP_AS = ['milestone', 'delivery', 'owed', 'none'] as const;
export type KeepAs = (typeof KEEP_AS)[number];

/**
 * Keeps one date as a fact that its reader has checked, or records that it is none of the project's. The quote is taken
 * from the stored words, never from what was sent: `written` is what those of `read` write. A day that was already answered is
 * refused, also where that was done since they were read, so nothing is kept twice.
 */
export async function keepDate(tx: Tx, orgId: string, read: ProjectWords, written: DatesWritten, input: { projectId: string; passageId: string; on: string; as: KeepAs; name: string; owedBy?: Side | undefined }, today: string): Promise<{ id: string }> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${input.projectId} || ':reading', 0))`);
  const day = written.days.find((d) => d.on === input.on);
  const place = day?.places.find((p) => p.passageId === input.passageId);
  if (!day || !place) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  const words = (p: WrittenPlace) => p.sentence.slice(...p.day);
  const since = (await saidOf(tx, input.projectId)).some((s) => day.places.some((p) => p.passageId === s.passage_id && (s.day === day.on || s.rule === words(p))));
  if (day.said || since || !isDeepStrictEqual(await answersOf(tx, input.projectId), read.answers)) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
  const { as, on, name } = input;
  if (as !== 'none' && !name) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalidFields' });
  if (as === 'owed' && !input.owedBy) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalidFields' });
  const [kind, fields] =
    as === 'delivery'
      ? (['deliverable', { title: name, description: null, dueDate: on, dueRule: null } satisfies ItemFields<'deliverable'>] as const)
      : as === 'owed'
        ? (['obligation', { owedBy: input.owedBy!, kind: 'other', description: name, dueRule: words(place), recurrence: null, noticeDays: null } satisfies ItemFields<'obligation'>] as const)
        : (['milestone', { title: name || place.sentence, date: on, dateRule: null } satisfies ItemFields<'milestone'>] as const);
  const id = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
  await tx.execute(sql`insert into contract_item (id, org_id, project_id, kind, ordinal, fields, origin, review_status, rejection_reason, reviewed_by, reviewed_at)
                       values (${id}, ${orgId}, ${input.projectId}, ${kind}, (select count(*) from contract_item where project_id = ${input.projectId} and origin = 'manual'), ${JSON.stringify(fields)}::jsonb, 'manual',
                               ${as === 'none' ? 'rejected' : 'confirmed'}, ${as === 'none' ? 'not_relevant' : null}, app.user_id(), now())`);
  await tx.execute(sql`insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset)
                       values (app.uuidv7(), ${orgId}, ${input.projectId}, 'contract_item', ${id}, ${place.passageId}, ${place.sentence}, ${place.start}, ${place.start + place.sentence.length})`);
  // What it is was the one question: its day is the one that was kept.
  if (kind !== 'milestone') {
    const item = { kind, fields } as AnyItem;
    await keepItsDay(tx, input.projectId, { fact: factLinkOf(id, item), owedBy: input.owedBy ?? 'supplier', on: kind === 'obligation' ? on : null, today });
  }
  return { id };
}
