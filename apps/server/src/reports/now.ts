/**
 * One press that makes a report from today's facts (docs/reports-and-sponsor.md section 12.2). Nothing is asked first: whom it is
 * for, its languages and its days are those of the last one of its kind, and each can be changed on the paper.
 */
import { TRPCError } from '@trpc/server';
import { dayOnCalendar, occurrences, REPORT_KIND_INFO, type ReportKind } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import type { AiSetup } from '@almodeer/ai';
import { apart } from '../living/apart';
import { loadDue, todayOf } from '../living/load';
import { todayIn } from '../plan/snapshot';
import { languagesOf, type ReportContent } from './content';
import { titleIn } from './frozen';
import { holdsSummary, makeForDay, oneForADay, queueDraftWords, readRule, reportOfDay, type RuleRow } from './jobs';
import { deputyLines, layoutReport } from './layout';
import { composeAgain, createReport, draftsTellingAgain, mustReadReport, type GivenOne, type ReportRow } from './store';

/** The kinds that one press makes. A milestone report asks first which milestone it is about. */
export const MADE_NOW = ['client_progress', 'weekly_status', 'monthly', 'steering_pack', 'sponsor_summary'] as const satisfies readonly ReportKind[];

export interface AskedNow {
  projectId: string;
  kind: (typeof MADE_NOW)[number];
  /** The client company it is for; the first of them by name where nobody says. */
  partyId?: string | undefined;
  /** The language of the first report of its kind. */
  language: 'en' | 'ar';
}

const refused = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

/** A project's client companies, by name. */
export const clientsOf = async (tx: Tx, projectId: string): Promise<{ id: string; name: string }[]> =>
  (await tx.execute<{ id: string; name: string }>(sql`select id, name from party where project_id = ${projectId} and kind = 'client' order by name`)).rows;

/**
 * The client companies that a draft can be for. None but one is offered: a rule asks for its report for one company, a paper
 * that was approved for one is never another's, and where the project has a single client there is nothing to choose.
 */
export async function companiesOffered(tx: Tx, report: Pick<ReportRow, 'id' | 'project_id' | 'audience' | 'rule_id'>): Promise<{ id: string; name: string }[]> {
  if (report.audience !== 'client' || report.rule_id !== null) return [];
  const clients = await clientsOf(tx, report.project_id);
  if (clients.length < 2) return [];
  return (await tx.execute(sql`select 1 from outgoing_approval where outgoing_id = ${report.id} limit 1`)).rows.length ? [] : clients;
}

/**
 * Makes the report, or opens the one that waits: a draft of the same kind for the same readers is brought up to today, with
 * everything that its managers changed in it kept, and one approved today is that report already, which is said to whoever asked again.
 * One that was approved on an earlier day and opened again is no draft of today's: its readers may have it, so it stays that day's report.
 */
export async function reportNow(tx: Tx, userId: string, pinnedToday: string | undefined, ai: AiSetup, asked: AskedNow): Promise<{ id: string; approved: boolean }> {
  const { projectId, kind } = asked;
  const audience = REPORT_KIND_INFO[kind].defaultAudience;
  let partyId: string | null = null;
  if (audience === 'client') {
    const clients = await clientsOf(tx, projectId);
    if (asked.partyId && !clients.some((c) => c.id === asked.partyId)) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
    partyId = asked.partyId ?? clients[0]?.id ?? null;
    if (!partyId) throw refused('noClientParty');
  }
  // Two presses at once: the second waits here, and then opens what the first made.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(concat_ws(':', ${projectId}::text, 'report-now', ${kind}::text, ${partyId}::text), 0))`);
  const { rows } = await tx.execute<{ id: string; status: string; language: ReportContent['language']; approved_on: string | null; zone: string }>(
    sql`select o.id, o.status::text as status, o.language::text as language, pr.time_zone as zone,
               (select (max(a.approved_at) at time zone pr.time_zone)::date::text from outgoing_approval a where a.outgoing_id = o.id) as approved_on
        from outgoing o join report r on r.outgoing_id = o.id join project pr on pr.id = o.project_id
        where o.project_id = ${projectId} and o.status <> 'cancelled' and r.kind = ${kind}::report_kind and r.audience = ${audience}::report_audience and o.to_party_id is not distinct from ${partyId}::uuid
        order by o.created_at desc`,
  );
  const today = await todayOf(tx, projectId, pinnedToday);
  const approvedToday = (r: (typeof rows)[number]) => r.approved_on !== null && dayOnCalendar(r.approved_on, todayIn(r.zone), today) === today;
  const draft = rows.find((r) => r.status === 'draft' && (r.approved_on === null || approvedToday(r)));
  if (draft) {
    await upToDate(tx, userId, pinnedToday, ai, draft.id);
    return { id: draft.id, approved: false };
  }
  const approved = rows.find((r) => r.status === 'approved' && approvedToday(r));
  if (approved) return { id: approved.id, approved: true };
  const created = await createReport(tx, userId, pinnedToday, { projectId, kind, audience, language: rows[0]?.language ?? asked.language, partyId, milestoneTaskId: null, rule: null });
  if (!created) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  if (ai.available) await queueDraftWords(tx, created.id);
  return { id: created.id, approved: false };
}

/** Brings a draft up to today, with everything that its managers changed in it kept. */
async function upToDate(tx: Tx, userId: string, pinnedToday: string | undefined, ai: AiSetup, id: string): Promise<void> {
  const report = await mustReadReport(tx, id);
  await composeAgain(tx, userId, pinnedToday, report, report.version);
  await wordsAfresh(tx, ai, id);
}

/**
 * Once a report was given, each draft that waits for the same readers goes on from it: what it told them they aren't told again. One
 * that can't be brought up to date now stays as it was, and the giving stands.
 */
export async function goOnFrom(tx: Tx, userId: string, pinnedToday: string | undefined, ai: AiSetup, given: GivenOne): Promise<void> {
  for (const id of await draftsTellingAgain(tx, given)) await apart(tx, given.project_id, 'report', (one) => upToDate(one, userId, pinnedToday, ai, id));
}

/** A day on which a rule owes a report. */
export interface OwedDay {
  projectId: string;
  ruleId: string;
  on: string;
}

/** The rule that still owes a report on a day, once nobody else is making one for it. */
export async function owedBy(tx: Tx, userId: string, pinnedToday: string | undefined, { projectId, ruleId, on }: OwedDay): Promise<RuleRow> {
  await oneForADay(tx, ruleId, on);
  const due = await loadDue(tx, projectId, userId, pinnedToday);
  const dated = due.rules.find((r) => r.id === ruleId && r.kind === 'report' && r.status === 'active');
  const owed = dated && occurrences(dated, due.ctx, { from: on, to: on }).some(({ state }) => state !== 'earlier' && state !== 'marked');
  const rule = owed ? await readRule(tx, ruleId) : undefined;
  if (!rule) throw refused('notOwed');
  return rule;
}

/**
 * "Prepare it now" beside a day that a rule owes a report on: the report of that day, which the rule would prepare itself, so nothing
 * else is made for it. Where the day has one by then that one is opened, a draft brought up to today. One that was put away isn't.
 */
export async function prepareNow(tx: Tx, userId: string, pinnedToday: string | undefined, ai: AiSetup, day: OwedDay): Promise<{ id: string }> {
  const rule = await owedBy(tx, userId, pinnedToday, day);
  const there = await reportOfDay(tx, rule, day.on);
  if (there && there.status !== 'cancelled') {
    if (there.status === 'draft') await upToDate(tx, userId, pinnedToday, ai, there.id);
    return { id: there.id };
  }
  const id = await makeForDay(tx, rule, day.on, userId, pinnedToday, ai);
  if (!id) throw refused('noClientParty');
  return { id };
}

/**
 * Has Deputy word a draft again whose lines have changed since, or that has a language without words. Never where a manager wrote
 * any of them: those stay as they are, and the page offers to have them written again.
 */
export async function wordsAfresh(tx: Tx, ai: AiSetup, id: string): Promise<void> {
  if (!ai.available) return;
  const { title, content } = await mustReadReport(tx, id);
  if (!holdsSummary(content)) return;
  const languages = languagesOf(content.language);
  const written = languages.flatMap((l) => content.words[l] ?? []);
  if (written.some((w) => [w.summary, ...w.points, ...w.slides].some((part) => part && part.origin !== 'deputy'))) return;
  const old = (l: 'en' | 'ar') => content.words[l]?.linesKey !== deputyLines(content, layoutReport(content, { locale: l, title: titleIn(content, title, l) })).key;
  if (languages.some(old)) await queueDraftWords(tx, id);
}
