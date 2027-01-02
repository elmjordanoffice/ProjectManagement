/**
 * What the contract asks, added by a manager themselves: any kind of fact, with or without a clause, in a copy with Deputy or without
 * one. What a person types is confirmed as it is saved, says who added it and when (migration 0199), and from there it is a fact like
 * any other. Where Deputy reads the same thing later it doesn't stand twice (sayOnce): what adds nothing is put away, and what says
 * more waits to be looked at and, once confirmed, takes its place in the fact that was typed (takeIn), which keeps its id and with it
 * everything that hangs on it.
 */
import { itemKey } from '@almodeer/ai';
import { sql, type Tx } from '@almodeer/db';
import { LOCALES, messages, type Locale } from '@almodeer/i18n';
import { fieldsAreValid, ITEM_FIELDS, parseItem, type AnyItem, type ContractItemKind, type FactLink } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { expectUpdated } from '../access';
import { addCheck } from '../living/checks';
import { keepItsDay, letItsDayGo } from '../living/itsDay';
import { factLinkOf, keptKey } from '../living/load';
import { exactQuote, passageOf } from '../living/quotes';
import { carrying, shownRun } from './shared';
import { compare, twinOf } from './twins';

/** The longest a person may type in one field, and the longest key a link can keep of a fact (contract_setup.pay_fact_key and the like). */
export const LONGEST_FIELD = 600;
export const LONGEST_KEY = 1000;

export interface Clause {
  passageId: string;
  quote: string;
}

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

/** The fields of a fact as a person gave them, or a refusal: an empty name, a day that isn't one, a share above the whole. */
export function typedItem(kind: ContractItemKind, given: unknown): AnyItem {
  const parsed = ITEM_FIELDS[kind].safeParse(given);
  if (!parsed.success) throw bad('invalidFields');
  const fields = Object.fromEntries(Object.entries(parsed.data).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]));
  const item = { kind, fields } as AnyItem;
  const says = Object.values(fields).filter((value) => value !== null);
  if (!says.length || says.some((value) => typeof value === 'string' && (value === '' || value.length > LONGEST_FIELD)) || !fieldsAreValid(item)) throw bad('invalidFields');
  if (itemKey(item).length > LONGEST_KEY) throw bad('factTooLong');
  return item;
}

interface Typed {
  id: string;
  item: AnyItem;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  passages: string[];
}

/** The facts added by hand that stand now, the first added first, each with the passages it names. */
async function typedFacts(tx: Tx, projectId: string): Promise<Typed[]> {
  const rows = (
    await tx.execute<{ id: string; kind: ContractItemKind; fields: unknown; reviewed_by: string | null; reviewed_at: Date | null; passages: string[] }>(
      sql`select ci.id, ci.kind, ci.fields, ci.reviewed_by, ci.reviewed_at,
                 array(select c.passage_id::text from citation c where c.subject_type = 'contract_item' and c.subject_id = ci.id) as passages
          from contract_item ci where ci.project_id = ${projectId} and ci.origin = 'manual' and ci.review_status in ('confirmed', 'corrected') order by ci.ordinal, ci.id`,
    )
  ).rows;
  return rows.map((r) => ({ id: r.id, item: parseItem(r.kind, r.fields), reviewedBy: r.reviewed_by, reviewedAt: r.reviewed_at, passages: r.passages }));
}

/** What stands that says this already, read and confirmed or added by hand. */
async function thereAlready(tx: Tx, projectId: string, item: AnyItem): Promise<FactLink | null> {
  const run = await shownRun(tx, projectId);
  const rows = (
    await tx.execute<{ id: string; fields: unknown; extracted_fields: unknown; known_as: string | null }>(
      sql`select id, fields, extracted_fields, known_as from contract_item where project_id = ${projectId} and kind = ${item.kind} and review_status in ('confirmed', 'corrected')
            and (origin = 'manual' or run_id = ${run}::uuid) order by ordinal, id`,
    )
  ).rows;
  const it = rows.find((r) => compare(item, parseItem(item.kind, r.fields)) !== 'other');
  return it ? factLinkOf(it.id, parseItem(item.kind, it.fields), keptKey(item.kind, it)) : null;
}

async function cite(tx: Tx, orgId: string, projectId: string, factId: string, clause: Clause): Promise<string> {
  const { quote, start, end } = exactQuote(await passageOf(tx, projectId, clause.passageId), clause.quote);
  return (
    await tx.execute<{ id: string }>(sql`insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset)
                                         values (app.uuidv7(), ${orgId}, ${projectId}, 'contract_item', ${factId}, ${clause.passageId}, ${quote}, ${start}, ${end}) returning id`)
  ).rows[0]!.id;
}

async function insertFact(tx: Tx, orgId: string, projectId: string, item: AnyItem, clause: Clause | null): Promise<FactLink> {
  const id = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
  await tx.execute(sql`insert into contract_item (id, org_id, project_id, kind, ordinal, fields, origin, review_status, reviewed_by, reviewed_at)
                       values (${id}, ${orgId}, ${projectId}, ${item.kind}, (select count(*) from contract_item where project_id = ${projectId} and origin = 'manual'),
                               ${JSON.stringify(item.fields)}::jsonb, 'manual', 'confirmed', app.user_id(), now())`);
  if (clause) await cite(tx, orgId, projectId, id, clause);
  // Deputy found it before, and nobody has looked at it yet: that one now waits as what it is, the same thing again.
  const run = await shownRun(tx, projectId);
  const waiting = (
    await tx.execute<{ id: string; fields: unknown }>(sql`select id, fields from contract_item where run_id = ${run}::uuid and kind = ${item.kind} and review_status = 'proposed' and same_as is null order by ordinal`)
  ).rows.find((r) => compare(parseItem(item.kind, r.fields), item) !== 'other');
  if (waiting) await tx.execute(sql`update contract_item set same_as = ${id}, version = version + 1, updated_at = now() where id = ${waiting.id}`);
  return factLinkOf(id, item);
}

export interface Added {
  /** What was added, the one that was asked for first. */
  facts: { id: string; version: number }[];
  /** The check that a deliverable's test is carried by. */
  check: { id: string; version: number } | null;
}

/**
 * Adds a fact. A deliverable may come with how it is accepted: that is a test of its own, which its first check carries, so the three
 * are there together or not at all.
 */
export async function addFact(tx: Tx, orgId: string, input: { projectId: string; kind: ContractItemKind; fields: unknown; clause: Clause | null; acceptedWhen: string | null }, today: string): Promise<Added> {
  const { projectId, clause, acceptedWhen } = input;
  // Two people adding the same thing at once: the second waits here, and then finds it.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${projectId} || ':reading', 0))`);
  const item = typedItem(input.kind, input.fields);
  // What was read and confirmed is changed where it stands, and what somebody added a moment ago isn't added again.
  if (await thereAlready(tx, projectId, item)) throw new TRPCError({ code: 'CONFLICT', message: 'factThere' });
  const fact = await insertFact(tx, orgId, projectId, item, clause);
  if (item.kind === 'deliverable' && item.fields.dueDate) await keepItsDay(tx, projectId, { fact, owedBy: 'supplier', today });
  const facts = [{ id: fact.id, version: 1 }];
  if (item.kind !== 'deliverable' || !acceptedWhen) return { facts, check: null };
  const test = typedItem('acceptance_criterion', { deliverable: item.fields.title, criterion: acceptedWhen, measurable: true });
  // A test that the contract sets for every deliverable is this one's too, and is there once.
  const general = await thereAlready(tx, projectId, test);
  const criterion = general ?? (await insertFact(tx, orgId, projectId, test, null));
  const check = await addCheck(tx, orgId, { projectId, subject: { kind: 'deliverable', fact }, check: acceptedWhen, criterion });
  return { facts: general ? facts : [...facts, { id: criterion.id, version: 1 }], check };
}

/**
 * The days to pay, typed with the contract's other terms (routers/contract.ts) or taken from the sentence that gives them: a payment
 * term like any other. There is one, which says the days given last, and quotes the sentence they were taken from.
 */
export async function addPayTerm(tx: Tx, orgId: string, projectId: string, days: number, from: Clause | null = null): Promise<FactLink> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${projectId} || ':reading', 0))`);
  const typed = (language: Locale) => typedItem('payment_term', { trigger: messages(language).contractSetup.typedTerm, amount: null, currency: null, percentage: null, daysToPay: days });
  // It is named in the language of whoever typed it first, and is the same term to whoever types the next days in another.
  const there = (await typedFacts(tx, projectId)).find((t) => LOCALES.some((language) => compare(typed(language), t.item) !== 'other'));
  if (!there) {
    const language = (await tx.execute<{ locale: Locale }>(sql`select locale from app_user where id = app.user_id()`)).rows[0]?.locale ?? 'en';
    return insertFact(tx, orgId, projectId, typed(language), from);
  }
  const item = typedItem('payment_term', { ...there.item.fields, daysToPay: days });
  const row = (
    await tx.execute<{ first: unknown }>(
      sql`update contract_item set review_status = 'corrected', extracted_fields = coalesce(extracted_fields, fields), fields = ${JSON.stringify(item.fields)}::jsonb,
            reviewed_by = app.user_id(), reviewed_at = now(), version = version + 1, updated_at = now()
          where id = ${there.id} and fields is distinct from ${JSON.stringify(item.fields)}::jsonb returning extracted_fields as first`,
    )
  ).rows[0];
  // Its clause is the one these days stand in, or none once they are somebody's own.
  if (from || row) await changeClauses(tx, orgId, projectId, there.id, from ? [from] : []);
  const first = row?.first ?? (await tx.execute<{ first: unknown }>(sql`select coalesce(extracted_fields, fields) as first from contract_item where id = ${there.id}`)).rows[0]!.first;
  return factLinkOf(there.id, item, itemKey(parseItem('payment_term', first)));
}

/** Takes back what was just added, all of it in one step. Each stays among what was left out, from where it can be put back. */
export async function takeBack(tx: Tx, { projectId, facts, check, reason }: Added & { projectId: string; reason: string }): Promise<void> {
  // One of another project isn't found here, whoever asks.
  const here = async (table: 'quality_check' | 'contract_item', id: string) => {
    if (!(await tx.execute(sql`select 1 from ${sql.identifier(table)} where id = ${id} and project_id = ${projectId}`)).rows[0]) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  };
  if (check) {
    await here('quality_check', check.id);
    const rows = (await tx.execute<{ version: number }>(sql`update quality_check set state = 'set_aside', set_aside_reason = ${reason}
                                                             where id = ${check.id} and version = ${check.version} and state <> 'set_aside' returning version`)).rows;
    await expectUpdated(tx, rows, 'quality_check', check.id);
  }
  for (const { id, version } of facts) {
    await here('contract_item', id);
    const rows = (await tx.execute<{ version: number }>(sql`update contract_item set review_status = 'rejected', rejection_reason = 'not_relevant', review_note = null, reviewed_by = app.user_id(), reviewed_at = now(),
                                                               version = version + 1, updated_at = now()
                                                             where id = ${id} and version = ${version} and origin = 'manual' returning version`)).rows;
    await expectUpdated(tx, rows, 'contract_item', id);
    await letItsDayGo(tx, projectId, id);
  }
}

/** Names other clauses for a fact added by hand, or none. */
export async function changeClauses(tx: Tx, orgId: string, projectId: string, factId: string, clauses: readonly Clause[]): Promise<void> {
  const keep: string[] = [];
  for (const clause of clauses) keep.push(await cite(tx, orgId, projectId, factId, clause));
  await tx.execute(sql`select app.take_off_quotes(${factId}, ${sql.param(keep)}::uuid[])`);
}

const dayOf = (item: AnyItem) => (item.kind === 'milestone' ? item.fields.date : item.kind === 'deliverable' ? item.fields.dueDate : null);

/** Gives a fact the quotes of another, those it hasn't already. */
const copyQuotes = (tx: Tx, from: string, to: string) =>
  tx.execute(sql`insert into citation (id, org_id, project_id, subject_type, subject_id, passage_id, quote, start_offset, end_offset)
                 select app.uuidv7(), c.org_id, c.project_id, c.subject_type, ${to}, c.passage_id, c.quote, c.start_offset, c.end_offset from citation c
                 where c.subject_type = 'contract_item' and c.subject_id = ${from}
                   and not exists (select 1 from citation h where h.subject_type = 'contract_item' and h.subject_id = ${to} and h.passage_id = c.passage_id and h.start_offset = c.start_offset and h.end_offset = c.end_offset)`);

/**
 * What a reading found that somebody had added by hand already isn't asked of them a second time: by its name, or, for a date that was
 * kept from the contract's own words (written.ts), by the day and the passage it stands in. Each typed fact answers for one that was
 * read, so two deliverables in one sentence stay two. What says no more is put away as a duplicate, by whoever added the first, and
 * leaves its clause with that one where it had none; what says more keeps waiting, and names the one it repeats.
 */
export async function sayOnce(tx: Tx, projectId: string, runId: string): Promise<void> {
  const typed = await typedFacts(tx, projectId);
  if (!typed.length) return;
  const read = (
    await tx.execute<{ id: string; kind: ContractItemKind; fields: unknown; passages: string[] }>(
      sql`select ci.id, ci.kind, ci.fields, array(select c.passage_id::text from citation c where c.subject_type = 'contract_item' and c.subject_id = ci.id) as passages
          from contract_item ci where ci.run_id = ${runId} and ci.review_status = 'proposed' order by ci.ordinal`,
    )
  ).rows.map((r) => ({ id: r.id, item: parseItem(r.kind, r.fields), passages: r.passages }));
  const claimed = new Map<string, { twin: Typed; adds: boolean }>();
  const free = () => typed.filter((t) => ![...claimed.values()].some(({ twin }) => twin === t));
  for (const one of read) {
    const found = twinOf(one.item, free());
    if (found) claimed.set(one.id, found);
  }
  for (const one of read.filter(({ id }) => !claimed.has(id))) {
    const day = dayOf(one.item);
    const twin = day ? free().find((t) => t.item.kind === one.item.kind && dayOf(t.item) === day && t.passages.some((p) => one.passages.includes(p))) : undefined;
    if (twin) claimed.set(one.id, { twin, adds: false });
  }
  await carrying(tx, async () => {
    for (const [id, { twin, adds }] of claimed) {
      if (adds) {
        await tx.execute(sql`update contract_item set same_as = ${twin.id} where id = ${id}`);
        continue;
      }
      await tx.execute(sql`update contract_item set same_as = ${twin.id}, review_status = 'rejected', rejection_reason = 'duplicate', reviewed_by = ${twin.reviewedBy}, reviewed_at = ${twin.reviewedAt ?? sql`now()`} where id = ${id}`);
      if (!twin.passages.length) await copyQuotes(tx, id, twin.id);
    }
  });
}

export interface Stood {
  fields: unknown;
  extracted: unknown;
  status: 'confirmed' | 'corrected';
  /** The version the typed fact had once this one's words stood in it. */
  version: number;
  /** Its own quotes, which stay when the others are taken off again. */
  quotes: string[];
}

/**
 * A person has looked at what was read again and says that it is so: its words and its clause take the place of what was typed, in the
 * fact that was typed. Gives what the read one keeps of what stood there; null where the typed one is gone, and the read one then stands
 * for itself.
 */
export async function takeIn(tx: Tx, read: { id: string; fields: unknown }, typedId: string): Promise<Stood | null> {
  const was = (
    await tx.execute<{ kind: ContractItemKind; fields: unknown; extracted_fields: unknown; review_status: 'confirmed' | 'corrected' }>(
      sql`select kind, fields, extracted_fields, review_status from contract_item where id = ${typedId} and origin = 'manual' and review_status in ('confirmed', 'corrected') for update`,
    )
  ).rows[0];
  if (!was) return null;
  const quotes = (await tx.execute<{ id: string }>(sql`select id from citation where subject_type = 'contract_item' and subject_id = ${typedId}`)).rows.map((r) => r.id);
  const version = (
    await tx.execute<{ version: number }>(sql`update contract_item set review_status = 'corrected', fields = ${JSON.stringify(read.fields)}::jsonb, extracted_fields = ${JSON.stringify(was.extracted_fields ?? was.fields)}::jsonb,
                                                review_note = null, reviewed_by = app.user_id(), reviewed_at = now(), version = version + 1, updated_at = now() where id = ${typedId} returning version`)
  ).rows[0]!.version;
  await copyQuotes(tx, read.id, typedId);
  return { fields: was.fields, extracted: was.extracted_fields, status: was.review_status, version, quotes };
}

/** Taken back: the typed fact says what it said, unless somebody has changed it since. */
export async function giveBack(tx: Tx, typedId: string, stood: Stood): Promise<void> {
  const rows = (
    await tx.execute(sql`update contract_item set review_status = ${stood.status}, fields = ${JSON.stringify(stood.fields)}::jsonb, extracted_fields = ${stood.extracted ? JSON.stringify(stood.extracted) : null}::jsonb,
                           reviewed_by = app.user_id(), reviewed_at = now(), version = version + 1, updated_at = now() where id = ${typedId} and version = ${stood.version} returning id`)
  ).rows;
  if (rows.length) await tx.execute(sql`select app.take_off_quotes(${typedId}, ${sql.param(stood.quotes)}::uuid[])`);
}
