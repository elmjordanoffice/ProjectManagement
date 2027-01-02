/**
 * Reading a report to deliver it, as the caller may (docs/reports-and-sponsor.md sections 12.5 to
 * 12.8): its document and report rows, which only the managers read; whether its latest approval
 * still matches it exactly; the names it is shown with; the organisation template chosen; and the logo
 * file its content names.
 */
import { dayOnCalendar, FrozenReportContent, type ReportContentLogo, type ReportKind, type ReportLanguage, type ReportWords, type TemplateType } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { sha256, type FileStore } from '../files';
import { approvalDay, approvalMatches } from '../living/outgoing';
import type { ReportLogo } from '../exports/report';
import { audienceMayCarry, type ReportAudience } from '../exports/reportFields';
import { checkLogo } from '../exports/reportTemplates';
import { replacesAt } from './corrected';
import type { ReportFacts } from './document';

export type ReportRow = {
  id: string;
  org_id: string;
  project_id: string;
  title: string;
  language: ReportLanguage;
  status: 'draft' | 'approved' | 'sent' | 'cancelled';
  content: unknown;
  content_hash: string;
  approved_hash: string | null;
  approved_by_name: string | null;
  approved_on: string | null;
  /** The approval that stands or stood last, which a file made of it is kept under. */
  approval_id: string | null;
  /** The day of the version it takes the place of, where somebody may have read that one. */
  replaces_on: string | null;
  /** The real day where the project is, which a stored approval's day is placed on the project's calendar from. */
  real_today: string;
  sent_on: string | null;
  created_by_name: string | null;
  period_from: string | null;
  period_to: string | null;
  occurs_on: string | null;
  to_party_id: string | null;
  to_party_name: string | null;
  kind: ReportKind;
  audience: ReportAudience;
  template_id: string | null;
  version: number;
  time_zone: string;
};

/** The report as its managers read it, or undefined for anyone else (row-level security). */
export async function readReport(tx: Tx, id: string): Promise<ReportRow | undefined> {
  return (
    await tx.execute<ReportRow>(
      sql`select o.id, o.org_id, o.project_id, o.title, o.language::text as language, o.status, o.content, o.content_hash,
                 (select ap.content_hash from outgoing_approval ap where ap.outgoing_id = o.id order by ap.approved_at desc, ap.id desc limit 1) as approved_hash,
                 au.name as approved_by_name,
                 (o.approved_at at time zone pr.time_zone)::date::text as approved_on,
                 (select ap.id from outgoing_approval ap where ap.outgoing_id = o.id order by ap.approved_at desc, ap.id desc limit 1) as approval_id,
                 (${replacesAt} at time zone pr.time_zone)::date::text as replaces_on,
                 (now() at time zone pr.time_zone)::date::text as real_today,
                 o.sent_on::text, cu.name as created_by_name, o.period_from::text, o.period_to::text, o.occurs_on::text,
                 o.to_party_id, pa.name as to_party_name, r.kind, r.audience, r.template_id, o.version, pr.time_zone
          from outgoing o
          join report r on r.outgoing_id = o.id
          join project pr on pr.id = o.project_id
          left join party pa on pa.id = o.to_party_id
          left join app_user au on au.id = o.approved_by
          left join app_user cu on cu.id = o.created_by
          where o.id = ${id} and o.kind = 'report'`,
    )
  ).rows[0];
}

export async function mustReadReport(tx: Tx, id: string): Promise<ReportRow> {
  const row = await readReport(tx, id);
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}

/** Approved or sent, and the latest approval is of exactly this content. */
export const reportApproved = (row: ReportRow) => approvalMatches(row);

/** Export, the live link and "Mark as sent" need the latest approval to be of exactly this content. */
export function requireReportApproved(row: ReportRow): void {
  if (reportApproved(row)) return;
  throw new TRPCError({ code: 'BAD_REQUEST', message: row.status === 'approved' || row.status === 'sent' ? 'approvalStale' : 'notApproved' });
}

/** The report's title in each of its languages, as its content holds it; null when the content names none. */
export function reportTitles(row: ReportRow): ReportWords | null {
  return FrozenReportContent.safeParse(row.content).data?.title ?? null;
}

/** The approved content, as the database fingerprinted it. */
export function frozenContent(row: ReportRow): FrozenReportContent {
  return FrozenReportContent.parse(row.content);
}

/** The names a report is shown with, read now, and its dates on the project's calendar. */
export async function reportFacts(tx: Tx, row: ReportRow, today: string): Promise<ReportFacts> {
  const names = (
    await tx.execute<{ organisation: string; project: string; code: string; client: string | null; manager: string | null; sponsor: string | null }>(
      sql`select o.name as organisation, p.name as project, p.code,
                 coalesce(${row.to_party_name}::text,
                          (select pa.name from party pa where pa.project_id = p.id and pa.kind = 'client' order by pa.created_at, pa.id limit 1)) as client,
                 (select u.name from project_member pm join app_user u on u.id = pm.user_id where pm.project_id = p.id and pm.role = 'manager' order by pm.created_at limit 1) as manager,
                 (select u.name from project_member pm join app_user u on u.id = pm.user_id where pm.project_id = p.id and pm.role = 'sponsor' order by pm.created_at limit 1) as sponsor
          from project p join organisation o on o.id = p.org_id where p.id = ${row.project_id}`,
    )
  ).rows[0];
  if (!names) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return {
    kind: row.kind,
    audience: row.audience,
    language: row.language,
    title: row.title,
    periodFrom: row.period_from,
    periodTo: row.period_to,
    dated: row.occurs_on ?? row.period_to,
    preparedBy: row.created_by_name,
    approvedBy: row.approved_by_name,
    approvedOn: approvalDay(row, today),
    corrected: row.replaces_on && row.approved_on ? { on: approvalDay(row, today)!, earlier: dayOnCalendar(row.replaces_on, row.real_today, today) } : null,
    names,
  };
}

/** The logo file a report's content names, as its files carry it; null when it names none. */
export async function frozenLogo(files: FileStore, logo: ReportContentLogo | null | undefined, alt: string): Promise<ReportLogo | null> {
  if (!logo) return null;
  const data = await files.get(logo.key);
  const check = checkLogo(data);
  if (sha256(data) !== logo.sha256 || !check.ok) throw new Error('The logo file a report names is not the one it was approved with');
  return { data, type: check.type, width: check.width, height: check.height, alt };
}

/** How much of the plan is a person's to do and isn't done, for a person read as `pe`. */
export const OPEN_WORK = sql`(select count(*)::int from task_assignment ta join plan_task t on t.id = ta.task_id
  where ta.person_id = pe.id and t.project_id = pe.project_id and t.status <> 'done' and not exists (select 1 from plan_task c where c.parent_id = t.id))`;
/** Their role on the project, for a person read as `pe` who can sign in to it. */
export const ROLE_HERE = sql`(select pm.role::text from project_member pm where app.has_account(pe.id) and pm.project_id = pe.project_id and pm.user_id = pe.user_id)`;

export type TemplateRow = {
  id: string;
  name: string;
  file_key: string;
  sha256: string;
  file_type: TemplateType;
  fields: string[];
  language: ReportLanguage;
  status: 'active' | 'retired';
  uploaded_by_name: string | null;
  /** The day it was uploaded, in UTC: Organisation settings hold no project and so no project's time zone. */
  uploaded_on: string;
  version: number;
};

/** The organisation's templates the caller reads: its owners and admins, and the managers of its projects. */
export async function readTemplates(tx: Tx, filter: { id?: string; active?: boolean } = {}): Promise<TemplateRow[]> {
  return (
    await tx.execute<TemplateRow>(
      sql`select t.id, t.name, t.file_key, t.sha256, t.file_type, t.fields, t.language::text as language, t.status, u.name as uploaded_by_name,
                 (t.uploaded_at at time zone 'UTC')::date::text as uploaded_on, t.version
          from report_template t left join app_user u on u.id = t.uploaded_by
          where t.org_id = app.org_id() and t.used_for = 'report'
            and (${filter.id ?? null}::uuid is null or t.id = ${filter.id ?? null}::uuid)
            and (${filter.active ?? false} = false or t.status = 'active')
          order by t.uploaded_at desc, t.id`,
    )
  ).rows;
}

/** The fields of a template that say what the report holds, as against the names of the organisation, the project and the report. */
const contentFields = (fields: readonly string[]) => fields.filter((f) => !/^(org|project|report)\./.test(f));

/** Whether a template has something to fill for an audience: a template only of what the audience never receives is not offered. */
export function templateServesAudience(fields: readonly string[], audience: ReportAudience): boolean {
  const own = contentFields(fields);
  return own.length === 0 || own.some((f) => audienceMayCarry(audience, f));
}
