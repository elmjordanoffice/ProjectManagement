/**
 * Client requests and their change requests (docs/living-plans.md section 8; docs/spaces-and-
 * registers.md sections 6.5 and 9; migrations 0021 and 0022). A request is a `change_request` row
 * from receipt; its classification is a decision of kind request with the three options worded by
 * code; once the project manager treats it as a change, its paper is an outgoing document of kind
 * change_request, approved and sent as payment requests are. The change log's status is read from
 * the latest classifying decision and the live document, never stored. The managers' alone.
 */
import {
  addOffset,
  calendarDaysBetween,
  changeLabel,
  changeLeft,
  ChangeRequestContent,
  changeStatus,
  latestOf,
  REQUEST_OPTIONS,
  type Carried,
  type ChangeLeft,
  type ChangeOrigin,
  type ChangePart,
  type ChangeStatus,
  type DecisionOption,
  type DecisionState,
  type DueUnit,
  type OutgoingOutcome,
  type OutgoingStatus,
  type PartCarried,
  type PersonRef,
} from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { formatDate, interpolate, isolate, messages, type Locale } from '@almodeer/i18n';
import { TRPCError } from '@trpc/server';
import { requireProjectManager } from '../access';
import type { ExportBlock, ExportDoc } from '../exports/render';
import type { QuoteView } from '../living/export';
import { projectCalendar } from '../living/load';
import { approvalDay } from '../living/outgoing';
import { calendarOf } from '../plan/snapshot';
import { personRef } from '../registers/load';
import { readingOf, type DecisionRow } from './load';

export type ChangeRow = {
  id: string;
  project_id: string;
  number: number;
  origin: ChangeOrigin;
  request: string;
  received_on: string;
  from_person_id: string | null;
  assess_by: string | null;
  assess_rule_id: string | null;
  assess_rule_label: string | null;
  assess_rule_clause: string | null;
  /** What became of each part of it in the project since it was signed; null where it isn't, or was before this was kept. */
  carried: Carried | null;
  version: number;
};

export async function readChanges(tx: Tx, projectId: string, id?: string): Promise<ChangeRow[]> {
  return (
    await tx.execute<ChangeRow>(
      sql`select c.id, c.project_id, c.number, c.origin, c.request, c.received_on::text, c.from_person_id, c.assess_by::text, c.assess_rule_id,
                 r.label as assess_rule_label, (select p.clause_ref from citation ci join passage p on p.id = ci.passage_id where ci.id = r.citation_id) as assess_rule_clause,
                 c.carried, c.version
          from change_request c left join due_rule r on r.id = c.assess_rule_id
          where c.project_id = ${projectId} ${id ? sql`and c.id = ${id}` : sql``}
          order by c.number`,
    )
  ).rows;
}

export async function mustReadChange(tx: Tx, id: string): Promise<ChangeRow> {
  const project = (await tx.execute<{ project_id: string }>(sql`select project_id from change_request where id = ${id}`)).rows[0];
  const row = project ? (await readChanges(tx, project.project_id, id))[0] : undefined;
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}

export type ChangeDocRow = {
  id: string;
  project_id: string;
  change_request_id: string;
  decision_id: string;
  /** The number it prints, its request's own: never how many papers there are (decision E169). */
  sequence: number;
  title: string;
  language: Locale;
  to_party_id: string;
  to_party_name: string;
  content: ChangeRequestContent;
  content_hash: string;
  status: OutgoingStatus;
  approved_by_name: string | null;
  approved_on: string | null;
  /** The real day where the project is, which a stored approval's day is placed on the project's calendar from. */
  real_today: string;
  approved_hash: string | null;
  sent_on: string | null;
  shared_with_roles: string[];
  outcome: OutgoingOutcome | null;
  outcome_on: string | null;
  version: number;
};

/** The change request documents of a project, or of one request, newest first, as the managers read them. */
export async function readChangeDocs(tx: Tx, where: { projectId: string } | { id: string }): Promise<ChangeDocRow[]> {
  const filter = 'id' in where ? sql`o.id = ${where.id}` : sql`o.project_id = ${where.projectId}`;
  const rows = (
    await tx.execute<Omit<ChangeDocRow, 'content'> & { content: unknown }>(
      sql`select o.id, o.project_id, o.change_request_id, o.decision_id, app.paper_number(o.kind, o.content, o.sequence) as sequence, o.title, o.language, o.to_party_id, pa.name as to_party_name,
                 o.content, o.content_hash, o.status, u.name as approved_by_name,
                 (o.approved_at at time zone pr.time_zone)::date::text as approved_on,
                 (now() at time zone pr.time_zone)::date::text as real_today,
                 (select ap.content_hash from outgoing_approval ap where ap.outgoing_id = o.id order by ap.approved_at desc, ap.id desc limit 1) as approved_hash,
                 o.sent_on::text, o.shared_with_roles::text[], o.outcome, o.outcome_on::text, o.version
          from outgoing o join party pa on pa.id = o.to_party_id join project pr on pr.id = o.project_id left join app_user u on u.id = o.approved_by
          where o.kind = 'change_request' and ${filter}
          order by o.sequence desc`,
    )
  ).rows;
  return rows.map((r) => ({ ...r, content: ChangeRequestContent.parse(r.content) }));
}

/** The document a request's change log reads: the one not cancelled, or else the latest. */
export function liveDocument(docs: readonly ChangeDocRow[]): ChangeDocRow | null {
  return docs.find((d) => d.status !== 'cancelled') ?? docs[0] ?? null;
}

export interface ChangeLogItem {
  id: string;
  number: number;
  label: string;
  origin: ChangeOrigin;
  request: string;
  from: PersonRef | null;
  receivedOn: string;
  assessBy: string | null;
  assessRule: { id: string; label: string; clause: string | null } | null;
  status: ChangeStatus;
  decision: { id: string; status: DecisionState; chosen: string | null; reason: string | null; decidedOn: string | null; version: number } | null;
  document: { id: string; status: OutgoingStatus; outcome: OutgoingOutcome | null; sentOn: string | null; outcomeOn: string | null; effects: ChangeRequestContent['effects'] } | null;
  /** What it leaves to do in the project once it is signed, and what became of each. */
  parts: ChangeLeft[] | null;
  version: number;
}

export function changeItem(row: ChangeRow, decisions: readonly DecisionRow[], docs: readonly ChangeDocRow[], people: Map<string, PersonRef>): ChangeLogItem {
  const mine = decisions.filter((d) => d.change_request_id === row.id).map((d) => ({ ...d, replacesId: d.replaces_id }));
  const decision = latestOf(mine);
  const doc = liveDocument(docs.filter((d) => d.change_request_id === row.id));
  return {
    id: row.id,
    number: row.number,
    label: changeLabel(row.number),
    origin: row.origin,
    request: row.request,
    from: personRef(people, row.from_person_id),
    receivedOn: row.received_on,
    assessBy: row.assess_by,
    assessRule: row.assess_rule_id ? { id: row.assess_rule_id, label: row.assess_rule_label ?? '', clause: row.assess_rule_clause } : null,
    status: changeStatus(decision ? { status: decision.status, chosenOption: decision.chosen_option } : null, doc),
    decision: decision
      ? { id: decision.id, status: decision.status, chosen: decision.chosen_option, reason: decision.reason, decidedOn: decision.decided_on, version: decision.version }
      : null,
    document: doc ? { id: doc.id, status: doc.status, outcome: doc.outcome, sentOn: doc.sent_on, outcomeOn: doc.outcome_on, effects: doc.content.effects } : null,
    parts: doc?.outcome === 'signed' ? changeLeft(doc.content.effects, row.carried) : null,
    version: row.version,
  };
}

/** Says of a part of a signed change that the project has it now, that it was set aside, or, with null, that it waits again. The project manager's alone. */
export async function carryChange(tx: Tx, projectId: string, id: string, part: ChangePart, carried: PartCarried | null): Promise<ChangeRow> {
  await requireProjectManager(tx, projectId);
  const row = await mustReadChange(tx, id);
  if (row.project_id !== projectId) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  if (!row.carried) throw new TRPCError({ code: 'BAD_REQUEST', message: 'notSigned' });
  await tx.execute(sql`update change_request set carried = ${carried ? sql`carried || ${JSON.stringify({ [part]: carried })}::jsonb` : sql`carried - ${part}::text`} where id = ${id}`);
  return mustReadChange(tx, id);
}

/**
 * How long is left for the answer to a request, counted as the contract's rule for it counts: on the project's own working
 * days, or on every day. Null where it has no day, or that day has come.
 */
export async function daysLeft(tx: Tx, row: ChangeRow, today: string): Promise<{ n: number; unit: 'working_days' | 'calendar_days' } | null> {
  if (!row.assess_by || row.assess_by <= today) return null;
  const counts = (
    await tx.execute<{ working_weekdays: number[]; holidays: string[]; unit: string | null }>(
      sql`select pr.working_weekdays, pr.holidays::text[] as holidays, r.offset_unit as unit
          from project pr left join due_rule r on r.id = ${row.assess_rule_id} where pr.id = ${row.project_id}`,
    )
  ).rows[0]!;
  const working = counts.unit === 'working_days' ? calendarOf(counts).workdaysBetween(today, row.assess_by) : 0;
  return working > 0 ? { n: working, unit: 'working_days' } : { n: calendarDaysBetween(today, row.assess_by), unit: 'calendar_days' };
}

/** The three options of a client request, worded by code in the language of the person who records it. */
export function requestOptions(language: Locale): DecisionOption[] {
  const m = messages(language).money.options;
  return REQUEST_OPTIONS.map((id) => ({ id, label: m[id].label, origin: 'code' as const, consequence: m[id].consequence }));
}

/**
 * When a request must be assessed: the date the contract's rule for requests gives from the day it
 * was received (clause 10.1 in the demo, ten working days), or none when no confirmed rule runs from
 * a request, and the manager enters one. The one calculation of it, for a request a manager records and
 * for one the client's product owner sends, who reads no rule: `app.request_rule` gives both what it needs.
 */
export async function assessmentFor(tx: Tx, projectId: string, receivedOn: string): Promise<{ on: string; ruleId: string } | null> {
  const rule = (
    await tx.execute<{ rule_id: string; offset_n: number; offset_unit: DueUnit; offset_direction: 'before' | 'after' }>(sql`select * from app.request_rule(${projectId})`)
  ).rows[0];
  if (!rule) return null;
  return { on: addOffset(receivedOn, { n: rule.offset_n, unit: rule.offset_unit, direction: rule.offset_direction }, await projectCalendar(tx, projectId)), ruleId: rule.rule_id };
}

/** The approved scope plan's text on how changes are agreed, to stand in when Deputy cited no clause on it. */
async function scopePlanChanges(tx: Tx, projectId: string): Promise<string | null> {
  const row = (
    await tx.execute<{ text: string | null }>(
      sql`select v.content->'sections'->'changes'->>'text' as text
          from plan_document d join plan_version v on v.id = d.approved_version_id
          where d.project_id = ${projectId} and d.kind = 'scope'`,
    )
  ).rows[0];
  const text = row?.text?.trim();
  return text ? text.slice(0, 4000) : null;
}

/**
 * Composes the change request in the same step as the decision that treats the request as a change
 * (section 8.1): the request quoted, why it is a change (the project manager's reason, with the clauses
 * that Deputy relied on where it read the request as a change too), the change (Deputy's checked summary
 * of it, or else the request), empty effects for the project manager to type, and how changes are agreed (Deputy's clauses on it, else the
 * approved scope plan's text, labelled, else nothing). Addressed to the client party.
 */
export async function composeChangeDocument(
  tx: Tx,
  ids: { orgId: string },
  change: ChangeRow,
  decision: DecisionRow & { reason: string },
  language: Locale,
  people: Map<string, PersonRef>,
): Promise<{ id: string }> {
  const client = (await tx.execute<{ id: string }>(sql`select id from party where project_id = ${change.project_id} and kind = 'client' order by created_at limit 1`)).rows[0];
  if (!client) throw new TRPCError({ code: 'BAD_REQUEST', message: 'noClient' });
  const reading = readingOf(decision);
  const procedure = reading?.procedureCitationIds ?? [];
  // Where the manager decided against the reading, its clauses speak for the other answer, so the paper has neither them nor its words.
  const agrees = reading?.reading === 'change' ? reading : null;
  const content = ChangeRequestContent.parse({
    kind: 'change_request',
    request: { number: change.number, from: personRef(people, change.from_person_id)?.name ?? null, receivedOn: change.received_on, text: change.request },
    why: { citationIds: agrees?.reliedCitationIds ?? [], reason: decision.reason },
    change: (agrees?.summary ?? change.request).slice(0, 4000),
    effects: { scope: '', dates: '', fee: '' },
    procedure: { citationIds: procedure, scopePlanText: procedure.length === 0 ? await scopePlanChanges(tx, change.project_id) : null },
  });
  const title = interpolate(messages(language).money.changeDoc.title, { number: change.number });
  return (
    await tx.execute<{ id: string }>(
      sql`insert into outgoing (id, org_id, project_id, kind, sequence, title, language, to_party_id, content, content_hash, change_request_id, decision_id, created_by)
          values (app.uuidv7(), ${ids.orgId}, ${change.project_id}, 'change_request', 1, ${title}, ${language}, ${client.id}, ${JSON.stringify(content)}::jsonb, ${'0'.repeat(64)},
                  ${change.id}, ${decision.id}, app.user_id())
          returning id`,
    )
  ).rows[0]!;
}

export interface ChangeDocSource {
  sequence: number;
  status: OutgoingStatus;
  approvedBy: string | null;
  approvedOn: string | null;
  sentOn: string | null;
  outcome: OutgoingOutcome | null;
  outcomeOn: string | null;
  project: { name: string; code: string };
  organisation: string;
  client: string;
  /** Who sent it, for a reader who may not read its quotes: their copy has the full text. */
  sentBy: string | null;
  content: ChangeRequestContent;
  quotes: ReadonlyMap<string, QuoteView>;
}

/** The change request laid out for the page, Word, PDF or copying (section 8.3). Quotes are read under the reader's own access. */
export function layoutChangeRequest(src: ChangeDocSource, language: Locale): ExportDoc {
  const m = messages(language).money.changeDoc;
  const d = messages(language).outgoingDoc;
  const c = src.content;
  const date = (iso: string) => formatDate(language, iso, 'long');
  const quoted = (ids: readonly string[]): ExportBlock[] =>
    ids.map((id) => {
      const q = src.quotes.get(id);
      const clause = q?.clause ?? null;
      const text = q?.quote
        ? clause
          ? interpolate(d.clauseQuote, { clause, quote: isolate(q.quote) })
          : interpolate(d.contractQuote, { quote: isolate(q.quote) })
        : clause
          ? interpolate(d.clause, { clause })
          : d.contract;
      return { type: 'paragraph', text, sources: null };
    });
  const withheld = [...src.quotes.values()].some((q) => q.quote === null);
  const sections: ExportDoc['sections'] = [
    {
      heading: m.request,
      blocks: [
        {
          type: 'fields',
          rows: [
            { label: m.from, value: c.request.from ?? src.client },
            { label: m.receivedOn, value: date(c.request.receivedOn) },
          ],
        },
        { type: 'paragraph', text: interpolate(m.requestQuote, { request: isolate(c.request.text) }), sources: null },
      ],
    },
    {
      heading: m.why,
      blocks: [
        ...quoted(c.why.citationIds),
        { type: 'paragraph', text: c.why.reason, sources: null },
        ...(withheld && src.sentBy ? [{ type: 'note' as const, text: interpolate(d.fullTextWithSender, { name: src.sentBy }) }] : []),
      ],
    },
    { heading: m.change, blocks: [{ type: 'paragraph', text: c.change.trim() || m.notWritten, sources: null }] },
    {
      heading: m.effects,
      blocks: [
        {
          type: 'fields',
          rows: [
            { label: m.effectScope, value: c.effects.scope.trim() || m.notWritten },
            { label: m.effectDates, value: c.effects.dates.trim() || m.notWritten },
            { label: m.effectFee, value: c.effects.fee.trim() || m.notWritten },
          ],
        },
      ],
    },
  ];
  if (c.procedure.citationIds.length > 0) sections.push({ heading: m.procedure, blocks: quoted(c.procedure.citationIds) });
  else if (c.procedure.scopePlanText) {
    sections.push({ heading: m.procedure, blocks: [{ type: 'note', text: m.fromScopePlan }, { type: 'paragraph', text: c.procedure.scopePlanText, sources: null }] });
  }
  sections.push({
    heading: d.signature,
    blocks: [
      {
        type: 'signatures',
        parties: [
          { heading: interpolate(d.signatureFor, { organisation: src.organisation }), lines: [d.signatureName, d.signaturePosition, d.signatureSign, d.signatureDate] },
          { heading: interpolate(d.signatureFor, { organisation: src.client }), lines: [d.signatureName, d.signaturePosition, d.signatureSign, d.signatureDate] },
        ],
      },
    ],
  });
  const status =
    src.outcome && src.outcomeOn
      ? interpolate(m.outcomes[src.outcome as 'signed' | 'declined' | 'withdrawn'], { date: date(src.outcomeOn) })
      : src.status === 'sent' && src.sentOn
        ? interpolate(d.sent, { date: date(src.sentOn) })
        : src.status === 'approved' && src.approvedOn
          ? interpolate(d.approved, { name: src.approvedBy ?? '', date: date(src.approvedOn) })
          : d.draft;
  return {
    language,
    title: interpolate(m.title, { number: c.request.number }),
    meta: [`${d.project}: ${src.project.name} (${src.project.code})`, `${d.from}: ${src.organisation}`, `${d.to}: ${src.client}`, status],
    sections,
    footer: messages(language).exports.preparedWith,
    landscape: false,
  };
}

export async function mustReadChangeDoc(tx: Tx, id: string): Promise<ChangeDocRow> {
  const doc = (await readChangeDocs(tx, { id }))[0];
  if (!doc) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return doc;
}

export const changeApprovalMatches = (doc: Pick<ChangeDocRow, 'status' | 'approved_hash' | 'content_hash'>) =>
  (doc.status === 'approved' || doc.status === 'sent') && doc.approved_hash !== null && doc.approved_hash === doc.content_hash;

/** The organisation, project and quotes the layout reads, under the caller's own access, with the approval dated on the project's `today`. */
export async function changeDocSource(tx: Tx, doc: ChangeDocRow, today: string) {
  const project = (
    await tx.execute<{ name: string; code: string; organisation: string }>(
      sql`select p.name, p.code, o.name as organisation from project p join organisation o on o.id = p.org_id where p.id = ${doc.project_id}`,
    )
  ).rows[0]!;
  const ids = [...doc.content.why.citationIds, ...doc.content.procedure.citationIds];
  const quotes = (
    await tx.execute<{ id: string; quote: string; clause_ref: string | null }>(
      sql`select c.id, c.quote, p.clause_ref from citation c join passage p on p.id = c.passage_id where c.id = any(${sql.param(ids)}::uuid[])`,
    )
  ).rows;
  return {
    sequence: doc.sequence,
    status: doc.status,
    approvedBy: doc.approved_by_name,
    approvedOn: approvalDay(doc, today),
    sentOn: doc.sent_on,
    outcome: doc.outcome,
    outcomeOn: doc.outcome_on,
    project: { name: project.name, code: project.code },
    organisation: project.organisation,
    client: doc.to_party_name,
    sentBy: null,
    content: doc.content,
    quotes: new Map(quotes.map((q) => [q.id, { quote: q.quote, clause: q.clause_ref }])),
  };
}
