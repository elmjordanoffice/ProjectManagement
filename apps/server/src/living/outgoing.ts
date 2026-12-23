/**
 * Reading an outgoing document as the caller may: the row, whether its latest approval still
 * matches it exactly, and the quotes it cites (docs/living-plans.md 7). Only the managers read the
 * row itself and the quotes; everyone else reads sent documents through app.shared_outgoing.
 */
import { PaymentRequestContent, type OutgoingContent, type OutgoingOutcome, type OutgoingStatus } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { calendarOf } from '../plan/snapshot';
import type { LaidOutContent, OutgoingSource, QuoteView } from './export';

export type OutgoingRow = {
  id: string;
  project_id: string;
  kind: 'payment_request';
  sequence: number;
  title: string;
  language: 'en' | 'ar';
  to_party_id: string;
  to_party_name: string;
  shared_with_roles: string[];
  acceptance_id: string | null;
  trigger_fact_id: string;
  trigger_fact_key: string;
  trigger_fact_hash: string;
  trigger_fact_label: string;
  trigger_on: string | null;
  trigger_note: string | null;
  content: OutgoingContent;
  content_hash: string;
  status: OutgoingStatus;
  approved_by_name: string | null;
  approved_at: Date | null;
  /** The day of the latest approval in the project's time zone, which is the day every screen and file shows. */
  approved_on: string | null;
  /** The approval was recorded on the real calendar's today, in the project's time zone. */
  approved_today: boolean | null;
  sent_on: string | null;
  invoice_received_on: string | null;
  due_on: string | null;
  outcome: OutgoingOutcome | null;
  outcome_on: string | null;
  version: number;
  /** The fingerprint of the latest approval, which export, copy and "Mark as sent" must match. */
  approved_hash: string | null;
  /** The clause that makes silence count, as the delivery kept it when it was counted as accepted. */
  deemed_fact_id: string | null;
  deemed_fact_key: string | null;
  deemed_fact_hash: string | null;
  deemed_fact_label: string | null;
};

export async function readOutgoing(tx: Tx, id: string): Promise<OutgoingRow | undefined> {
  const row = (
    await tx.execute<OutgoingRow>(
      sql`select o.id, o.project_id, o.kind, o.sequence, o.title, o.language, o.to_party_id, pa.name as to_party_name, o.shared_with_roles::text[],
                 o.acceptance_id, o.trigger_fact_id, o.trigger_fact_key, o.trigger_fact_hash, o.trigger_fact_label, o.trigger_on::text, o.trigger_note,
                 o.content, o.content_hash, o.status, u.name as approved_by_name, o.approved_at,
                 (o.approved_at at time zone pr.time_zone)::date::text as approved_on,
                 (o.approved_at at time zone pr.time_zone)::date = (now() at time zone pr.time_zone)::date as approved_today,
                 o.sent_on::text, o.invoice_received_on::text,
                 o.due_on::text, o.outcome, o.outcome_on::text, o.version,
                 (select ap.content_hash from outgoing_approval ap where ap.outgoing_id = o.id order by ap.approved_at desc, ap.id desc limit 1) as approved_hash,
                 a.deemed_fact_id, a.deemed_fact_key, a.deemed_fact_hash, a.deemed_fact_label
          from outgoing o join party pa on pa.id = o.to_party_id
          join project pr on pr.id = o.project_id
          left join app_user u on u.id = o.approved_by
          left join acceptance a on a.id = o.acceptance_id
          where o.id = ${id} and o.kind = 'payment_request'`,
    )
  ).rows[0];
  return row ? { ...row, content: PaymentRequestContent.parse(row.content) } : undefined;
}

/** Approved or sent, and the latest approval is of exactly this content. */
export function approvalMatches(row: Pick<OutgoingRow, 'status' | 'approved_hash' | 'content_hash'>): boolean {
  return (row.status === 'approved' || row.status === 'sent') && row.approved_hash !== null && row.approved_hash === row.content_hash;
}

/**
 * The project's day of the latest approval, never after today. An approval recorded on the real
 * calendar's today counts as given on the project's today: the same day in production, and the
 * pinned day under a clock pinned for development and tests, so a demo's approval never comes before
 * the acceptance it follows.
 */
export function approvalDay(row: Pick<OutgoingRow, 'approved_on' | 'approved_today'>, today: string): string | null {
  if (!row.approved_on) return null;
  if (row.approved_today) return today;
  return row.approved_on < today ? row.approved_on : today;
}

/** Every citation id a payment request refers to. */
export function citationIdsOf(content: OutgoingContent): string[] {
  const ids = [
    ...content.basis.instalmentCitationIds,
    content.basis.feeCitationId,
    content.vat.citationId,
    ...content.due.citationIds,
    ...(content.acceptance?.silenceCitationIds ?? []),
  ];
  return [...new Set(ids.filter((id): id is string => id !== null))];
}

/** The quotes a document cites, read under the caller's own access. */
export async function quotesFor(tx: Tx, content: OutgoingContent): Promise<Map<string, QuoteView>> {
  const rows = (
    await tx.execute<{ id: string; quote: string; clause_ref: string | null }>(
      sql`select c.id, c.quote, p.clause_ref from citation c join passage p on p.id = c.passage_id where c.id = any(${sql.param(citationIdsOf(content))}::uuid[])`,
    )
  ).rows;
  return new Map(rows.map((r) => [r.id, { quote: r.quote, clause: r.clause_ref }]));
}

/** The project, the organisation it belongs to and its working calendar, read as the caller. */
async function projectOf(tx: Tx, projectId: string) {
  const project = (
    await tx.execute<{ name: string; code: string; organisation: string; working_weekdays: number[]; holidays: string[] }>(
      sql`select p.name, p.code, o.name as organisation, p.working_weekdays, p.holidays::text[] as holidays
          from project p join organisation o on o.id = p.org_id where p.id = ${projectId}`,
    )
  ).rows[0]!;
  return { project: { name: project.name, code: project.code }, organisation: project.organisation, calendar: calendarOf(project) };
}

/** Everything the layout needs, read as the caller, with the approval dated on the project's `today` calendar. */
export async function sourceFor(tx: Tx, row: OutgoingRow, today: string): Promise<OutgoingSource> {
  const { project, organisation, calendar } = await projectOf(tx, row.project_id);
  return {
    sequence: row.sequence,
    title: row.title,
    status: row.status,
    approvedBy: row.approved_by_name,
    approvedOn: approvalDay(row, today),
    sentOn: row.sent_on,
    invoiceReceivedOn: row.invoice_received_on,
    dueOn: row.due_on,
    dueNonWorking: row.due_on ? !calendar.isWorkday(row.due_on) : false,
    project,
    organisation,
    client: row.to_party_name,
    sentBy: null,
    content: row.content,
    quotes: await quotesFor(tx, row.content),
  };
}

/** A sent document as a reader who is not a manager may read it: its quotes as clause numbers only. */
export type SharedRow = {
  id: string;
  kind: 'payment_request' | 'change_request';
  sequence: number;
  title: string;
  language: 'en' | 'ar';
  to_party_id: string;
  sent_on: string;
  /** Who sent it: their copy has the quotes' full text. */
  sent_by_name: string | null;
  invoice_received_on: string | null;
  due_on: string | null;
  outcome: OutgoingOutcome | null;
  outcome_on: string | null;
  content: LaidOutContent;
  clauses: Record<string, string | null>;
};

/** The sent documents shared with the caller in a project (app.shared_outgoing), or one of them. */
export async function readShared(tx: Tx, projectId: string, id?: string): Promise<SharedRow[]> {
  return (
    await tx.execute<SharedRow>(
      sql`select id, kind, sequence, title, language, to_party_id, sent_on::text, sent_by_name, invoice_received_on::text, due_on::text, outcome,
                 outcome_on::text, content, clauses
          from app.shared_outgoing(${projectId}) ${id ? sql`where id = ${id}` : sql``}`,
    )
  ).rows;
}

export async function sharedSource(tx: Tx, projectId: string, row: SharedRow): Promise<OutgoingSource> {
  const { project, organisation, calendar } = await projectOf(tx, projectId);
  const client = (await tx.execute<{ name: string }>(sql`select name from party where id = ${row.to_party_id}`)).rows[0]?.name ?? '';
  return {
    sequence: row.sequence,
    title: row.title,
    status: 'sent',
    approvedBy: null,
    approvedOn: null,
    sentOn: row.sent_on,
    invoiceReceivedOn: row.invoice_received_on,
    dueOn: row.due_on,
    dueNonWorking: row.due_on ? !calendar.isWorkday(row.due_on) : false,
    project,
    organisation,
    client,
    sentBy: row.sent_by_name,
    content: row.content,
    quotes: new Map(Object.entries(row.clauses).map(([id, clause]) => [id, { quote: null, clause }])),
  };
}
