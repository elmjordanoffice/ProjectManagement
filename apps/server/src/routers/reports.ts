/**
 * Report → Reports and a report's page (docs/reports-and-sponsor.md sections 3, 12.1 to 12.5 and
 * 12.8 to 12.10). Who may call each:
 * - `reach`, `list` (Sent), `get` (a sent report shared with them): everyone on the project, each
 *   seeing only what they may read; `list`'s Drafts and Scheduled views, and `get` of any report: the
 *   project manager and the co-manager;
 * - `offer`, `create`, `now`, `prepare`, `composeAgain`, `setUp`, `editFigure`, `editWords`, `setBlocks`, `setEntries`,
 *   `setCustom` and `draftWords`: the project manager and the co-manager, on a draft; `since`, on an approved one;
 * - `approve`, `reopen`, `takeOver`, `cancel`: the project manager alone;
 * - `live`: our organisation's members who may read the report (the managers, and the team or the
 *   sponsor once it is shared with them); observers and guests read the frozen copy;
 * - `rules`, `schedule`, `confirmAgain`, `stopSchedule`: the project manager and the co-manager.
 * Export, live links and "Mark as sent" are the outgoing documents' own routes.
 */
import { TRPCError } from '@trpc/server';
import {
  ALL_DATES,
  answersDay,
  currencyDigits,
  customBlockRule,
  dayOnCalendar,
  isIsoDate,
  MEASURES,
  occurrences,
  outsidePaper,
  REPORT_KIND_INFO,
  REPORT_KINDS,
  reportAudience,
  ReportQueryDraftSchema,
  type Measure,
  type ReportAudience,
  type ReportKind,
  type ReportPaper,
  type ReportPapers,
} from '@almodeer/domain';
import { sql, type Db, type Tx } from '@almodeer/db';
import { z } from 'zod';
import { requireManager, requireProjectManager } from '../access';
import { correctedLine, type Corrected } from '../delivery/corrected';
import { logoFor, organisationLogo } from '../delivery/letterhead';
import { orgProcedure, router } from '../trpc';
import { deputyHasTime } from '../deputyDay';
import { recordEvent } from '../living/actions';
import { loadDue, todayOf } from '../living/load';
import { todayIn } from '../plan/snapshot';
import { blocksOffered, composeReport, flaggedItems, flagOf } from '../reports/compose';
import { worksInSprints } from '../sprintRecords/load';
import { composedDay, CONTENT_BLOCKS, parseContent, type ContentBlockKey, type FigureValue, type ReportContent, type Word, type Words } from '../reports/content';
import { draftEnded, draftingNow, holdsSummary, ofRule, queueDraftWords, reportOfDay, scheduledReport } from '../reports/jobs';
import { MADE_NOW, clientsOf, companiesOffered, owedBy, prepareNow, reportNow, wordsAfresh } from '../reports/now';
import { readSince } from '../reports/since';
import { clausesOfRisks, draftNotes, unsaidInOpening, type PassedWork } from '../reports/draftNotes';
import { frozenPaper } from '../exports/paper/versions';
import { titleIn } from '../reports/frozen';
import { papersOf } from '../reports/onPaper';
import { layoutReport, outsideCopy, withoutLeftOut } from '../reports/layout';
import { loadSources } from '../reports/sources';
import { composeAgain, composedFigures, createReport, customIdsOf, daysUpTo, editFigure, mustReadReport, openLinks, readyForApproval, recompose, requestOf, writeWords, type ReportRow } from '../reports/store';
import { queueRuleDates } from '../reports/sweep';
import { wordsView } from '../reports/wordsView';
import { refreshStatus } from '../status/pipeline';
import { readSharedPacks } from '../closure/store';

/**
 * Has the status pipeline run the rule and record any change before a report is composed, so the
 * report carries exactly the status everyone sees (docs/architecture.md section 3.9.2). Returns the
 * run, made as a manager of the project, for a reader who is not one.
 */
const statusNow = (ctx: { db: Db; orgId: string; userId: string; config: { ALMODEER_TODAY?: string } }, projectId: string) =>
  refreshStatus(ctx.db, ctx.orgId, ctx.userId, projectId, ctx.config.ALMODEER_TODAY);

/** The project a report belongs to, as the caller reads it, for running the status before composing it. */
const projectOfReport = (ctx: { run: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T> }, id: string) =>
  ctx.run(async (tx) => (await tx.execute<{ project_id: string }>(sql`select project_id from outgoing where id = ${id}`)).rows[0]?.project_id ?? null);

/** The papers of these languages, in their order. */
const papersIn = (papers: ReportPapers, languages: readonly ('en' | 'ar')[]): ReportPaper[] => languages.map((l) => papers[l]!);

/** The paper with the line that says which version it replaces, where it replaces one. */
const saying = (paper: ReportPaper, corrected: Corrected | null): ReportPaper => (corrected ? { ...paper, corrected: correctedLine(paper.language, corrected) } : paper);

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });
const projectInput = z.object({ projectId: z.uuid() });
const rowInput = z.object({ id: z.uuid(), version: z.number().int() });
const localeInput = z.enum(['en', 'ar']);
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const owedDay = z.object({ ruleId: z.uuid(), on: isoDate });
const figureValue = z.union([z.string().max(300), z.number(), z.null()]);

async function manages(tx: Tx, projectId: string): Promise<boolean> {
  return (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${projectId}) as ok`)).rows[0]?.ok ?? false;
}

async function isProjectManager(tx: Tx, projectId: string): Promise<boolean> {
  return (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${projectId}) as ok`)).rows[0]?.ok ?? false;
}

async function archived(tx: Tx, projectId: string): Promise<boolean> {
  return (await tx.execute<{ yes: boolean }>(sql`select app.project_archived(${projectId}) as yes`)).rows[0]?.yes ?? false;
}

/** A draft the caller manages, in a project that isn't archived: a step that changes it. */
async function draftOf(tx: Tx, id: string): Promise<ReportRow> {
  const report = await mustReadReport(tx, id);
  await requireManager(tx, report.project_id);
  if (await archived(tx, report.project_id)) throw bad('projectArchived');
  if (report.status !== 'draft') throw bad('notDraft');
  return report;
}

/**
 * The saved custom reports a manager may add to a draft (section 12.3): those its audience may get,
 * each flagged where it is, and not in it already.
 */
async function customChoices(tx: Tx, report: ReportRow): Promise<{ id: string; name: string; flagged: boolean }[]> {
  const held = new Set(customIdsOf(report.content));
  const rows = (await tx.execute<{ id: string; name: string; query: unknown }>(sql`select id, name, query from saved_report where project_id = ${report.project_id} order by lower(name), id`)).rows;
  return rows.flatMap((r) => {
    const query = ReportQueryDraftSchema.safeParse(r.query);
    const measures = query.success ? query.data.measures.filter((m): m is Measure => (MEASURES as readonly string[]).includes(m)) : [];
    if (held.has(r.id) || measures.length === 0 || measures.length !== query.data?.measures.length) return [];
    const rule = customBlockRule(measures, report.content.audience);
    return rule === 'never' ? [] : [{ id: r.id, name: r.name, flagged: rule === 'flagged' }];
  });
}

/** Approved or sent, and the latest approval is of exactly this content. */
const approvalMatches = (r: Pick<ReportRow, 'status' | 'approved_hash' | 'content_hash'>) => (r.status === 'approved' || r.status === 'sent') && r.approved_hash !== null && r.approved_hash === r.content_hash;

/** A sent report shared with the caller, through app.shared_outgoing. */
type SharedReport = {
  id: string;
  title: string;
  language: 'en' | 'ar' | 'both';
  to_party_id: string | null;
  sent_on: string;
  sent_by_name: string | null;
  content: unknown;
  recipients: { name: string; party: string }[] | null;
  report_kind: ReportKind;
  audience: ReportAudience;
  period_from: string;
  period_to: string;
  date: string;
};

async function readSharedReports(tx: Tx, projectId: string, id?: string): Promise<SharedReport[]> {
  return (
    await tx.execute<SharedReport>(
      sql`select id, title, language::text as language, to_party_id, sent_on::text, sent_by_name, content, recipients, report_kind::text as report_kind,
                 audience::text as audience, period_from::text, period_to::text, content->>'date' as date
          from app.shared_outgoing(${projectId}) where kind = 'report' ${id ? sql`and id = ${id}` : sql``} order by sent_on desc, id desc`,
    )
  ).rows;
}

export const reportsRouter = router({
  /**
   * Whether Report → Reports is offered (section 3): always to the managers, and to everyone else once
   * a report has been sent or shared to them, so they keep it from then.
   */
  reach: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (await manages(tx, input.projectId)) return { offered: true, manages: true };
      return { offered: (await readSharedReports(tx, input.projectId)).length > 0 || (await readSharedPacks(tx, input.projectId)).length > 0, manages: false };
    }),
  ),

  /**
   * Report → Reports. Drafts: every report not yet sent, newest first, late ones marked. Scheduled:
   * each report rule with its next date and the dates gone by unsent, and the rules whose confirming
   * manager has left. One that a manager made by hand stands on the day of a rule that it answers. Sent: the history, newest first, with the reports shared by link and not marked
   * sent, and the other documents sent. Everyone else gets Sent, as it is shared with them.
   */
  list: orgProcedure.input(projectInput.extend({ view: z.enum(['drafts', 'scheduled', 'sent']) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const managing = await manages(tx, input.projectId);
      const parties = new Map((await tx.execute<{ id: string; name: string }>(sql`select id, name from party where project_id = ${input.projectId}`)).rows.map((p) => [p.id, p.name]));
      if (!managing) {
        if (input.view !== 'sent') throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        const shared = await readSharedReports(tx, input.projectId);
        const packs = await readSharedPacks(tx, input.projectId);
        // Who answers for a party is asked by a day; whoever else reads the pack isn't.
        const answersFor = packs.length ? (await tx.execute<{ party: string | null }>(sql`select app.guest_party(${input.projectId}) as party where not app.project_archived(${input.projectId})`)).rows[0]?.party : null;
        return {
          view: 'shared' as const,
          today,
          counts: { sent: shared.length, waiting: 0, scheduled: 0, late: 0 },
          reports: shared.map((r) => ({
            id: r.id,
            title: r.title,
            kind: r.report_kind,
            audience: r.audience,
            party: r.to_party_id ? (parties.get(r.to_party_id) ?? null) : null,
            period: { from: r.period_from, to: r.period_to },
            date: r.date,
            status: 'sent' as const,
            ruleId: null as string | null,
            occursOn: null as string | null,
            sentOn: r.sent_on as string | null,
            sentBy: r.sent_by_name,
            recipients: r.recipients ?? [],
            late: false,
            sharedByLink: false,
            approvalMatches: true,
          })),
          rules: [],
          // Closure packs shared with them (docs/closure-and-portfolio.md section 4.7): "What did we hand Qamar?" has one answer.
          others: packs.map((p) => ({
            id: p.id,
            kind: 'closure_pack',
            title: p.title,
            party: parties.get(p.to_party_id) ?? null,
            sentOn: p.sent_on,
            sentBy: p.sent_by_name,
            changeRequestId: null as string | null,
            /** The day by which whoever reads this is to answer it, while it is open. */
            answerBy: p.outcome === null && p.to_party_id === answersFor ? p.content.answerBy : null,
          })),
        };
      }
      const rows = (
        await tx.execute<{
          id: string; title: string; kind: ReportKind; audience: ReportAudience; to_party_id: string | null; period_from: string; period_to: string; date: string;
          status: 'draft' | 'approved' | 'sent' | 'cancelled'; rule_id: string | null; occurs_on: string | null; sent_on: string | null; sent_by: string | null;
          recipients: { name: string; party: string }[] | null; matches: boolean; opened: boolean;
        }>(
          sql`select o.id, o.title, r.kind::text as kind, r.audience::text as audience, o.to_party_id, o.period_from::text, o.period_to::text, o.content->>'date' as date, o.status::text as status,
                     o.rule_id, o.occurs_on::text, o.sent_on::text, u.name as sent_by, o.recipients,
                     coalesce((select ap.content_hash from outgoing_approval ap where ap.outgoing_id = o.id order by ap.approved_at desc, ap.id desc limit 1) = o.content_hash, false) as matches,
                     exists (select 1 from report_link l where l.report_id = o.id and l.open_count > 0) as opened
              from outgoing o join report r on r.outgoing_id = o.id left join app_user u on u.id = o.sent_by
              where o.project_id = ${input.projectId} and o.kind = 'report' and o.status <> 'cancelled'
              order by coalesce(o.sent_on, o.occurs_on, o.period_to) desc, o.created_at desc`,
        )
      ).rows;
      const due = await loadDue(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const items = new Map(
        (
          await tx.execute<{ id: string; report_kind: ReportKind | null; what: string }>(sql`select id, report_kind::text as report_kind, what from communication_item where project_id = ${input.projectId}`)
        ).rows.map((i) => [i.id, i]),
      );
      const scheduled = (
        await tx.execute<{ id: string; communication_item_id: string | null; audience_party_id: string | null; party_kind: string | null; still_manages: boolean; version: number }>(
          sql`select r.id, r.communication_item_id, r.audience_party_id, pa.kind::text as party_kind, r.version,
                     exists (select 1 from project_member pm join membership m on m.org_id = pm.org_id and m.user_id = pm.user_id
                             where pm.project_id = r.project_id and pm.user_id = r.confirmed_by and pm.role in ('manager', 'co_manager') and m.role <> 'guest') as still_manages
              from due_rule r left join party pa on pa.id = r.audience_party_id
              where r.project_id = ${input.projectId} and r.kind = 'report' and r.status = 'active' order by r.created_at`,
        )
      ).rows.map((row) => {
        const rule = due.rules.find((x) => x.id === row.id);
        const item = row.communication_item_id ? items.get(row.communication_item_id) : undefined;
        return {
          ...row,
          label: rule?.label ?? item?.what ?? '',
          asked: scheduledReport({ ...row, report_kind: item?.report_kind ?? null }),
          dates: rule ? occurrences(rule, due.ctx, ALL_DATES).filter((o) => o.on !== null && o.state !== 'earlier').map((o) => ({ on: o.on!, state: o.state })) : [],
        };
      });
      // One made by hand that waits stands on the first day it answers that has no report; the later ones it covers need none of their own.
      const day = (ruleId: string | null, on: string | null) => `${ruleId}:${on}`;
      const prepared = new Set(rows.map((r) => day(r.rule_id, r.occurs_on)));
      const standsOn = new Map<string, { ruleId: string; on: string }>();
      const coveredToo = new Set<string>();
      for (const r of rows) {
        if (r.rule_id !== null || r.status === 'sent') continue;
        const made = { kind: r.kind, audience: r.audience, partyId: r.to_party_id, period: { from: r.period_from, to: r.period_to } };
        const answers = scheduled.flatMap((s) => s.dates.filter((d) => d.state !== 'marked' && !prepared.has(day(s.id, d.on)) && answersDay(made, s.asked, d.on)).map((d) => ({ ruleId: s.id, on: d.on })));
        for (const [i, a] of answers.entries()) {
          prepared.add(day(a.ruleId, a.on));
          if (i === 0) standsOn.set(r.id, a);
          else coveredToo.add(day(a.ruleId, a.on));
        }
      }
      // The plan prepares each day once, so one whose report was put away has none coming.
      const putAway = new Set(
        (await tx.execute<{ rule: string; on: string }>(sql`select rule_id as rule, occurs_on::text as on from outgoing where project_id = ${input.projectId} and rule_id is not null and status = 'cancelled'`)).rows.map((r) => day(r.rule, r.on)),
      );
      const marked = new Set(due.ctx.marks.map((k) => day(k.ruleId, k.occursOn)));
      const reports = rows.map((r) => {
        const { ruleId, on } = standsOn.get(r.id) ?? { ruleId: r.rule_id, on: r.occurs_on };
        return {
          id: r.id,
          title: r.title,
          kind: r.kind,
          audience: r.audience,
          party: r.to_party_id ? (parties.get(r.to_party_id) ?? null) : null,
          period: { from: r.period_from, to: r.period_to },
          /** The day it is for, which its title says. */
          date: r.date,
          status: r.status,
          ruleId,
          occursOn: on,
          sentOn: r.sent_on,
          sentBy: r.sent_by,
          recipients: r.recipients ?? [],
          // A report not marked sent by its date is late from the next day (section 12.9), unless another answered that day.
          late: r.status !== 'sent' && on !== null && on < today && !marked.has(day(ruleId, on)),
          sharedByLink: r.status === 'approved' && r.opened,
          approvalMatches: r.matches,
        };
      });
      const rules = scheduled.map((s) => {
        // One that was given before its day is owed no more.
        const next = s.dates.find((d) => d.on >= today && d.state !== 'marked')?.on ?? null;
        const own = reports.filter((r) => r.ruleId === s.id);
        const late = s.dates.filter((d) => d.on < today && d.state === 'passed' && !coveredToo.has(day(s.id, d.on)) && !own.some((r) => r.occursOn === d.on && r.status === 'sent')).map((d) => d.on);
        return {
          id: s.id,
          version: s.version,
          label: s.label,
          kind: s.asked.kind,
          // Whom its report is written for, which isn't always the company that the plan's row names.
          audience: s.asked.audience,
          party: s.asked.partyId ? (parties.get(s.asked.partyId) ?? null) : null,
          next,
          nextReportId: next ? (own.find((r) => r.occursOn === next)?.id ?? null) : null,
          nextPutAway: next !== null && putAway.has(day(s.id, next)) && !prepared.has(day(s.id, next)),
          late,
          skipped: !s.still_manages,
        };
      });
      const waiting = reports.filter((r) => r.status === 'draft' || r.status === 'approved').length;
      const counts = {
        sent: reports.filter((r) => r.status === 'sent').length,
        waiting,
        scheduled: rules.filter((r) => r.next !== null).length,
        // Late reports prepared, and late dates of a rule that have no report at all.
        late: reports.filter((r) => r.late).length + rules.reduce((a, r) => a + r.late.filter((d) => !reports.some((x) => x.ruleId === r.id && x.occursOn === d)).length, 0),
      };
      const others =
        input.view === 'sent'
          ? (
              await tx.execute<{ id: string; kind: string; title: string; to_party_id: string | null; sent_on: string; sent_by: string | null; change_request_id: string | null }>(
                sql`select o.id, o.kind::text as kind, o.title, o.to_party_id, o.sent_on::text, u.name as sent_by,
                           (select d.change_request_id from decision d where d.id = o.decision_id) as change_request_id
                    from outgoing o left join app_user u on u.id = o.sent_by
                    where o.project_id = ${input.projectId} and o.kind <> 'report' and o.status = 'sent' order by o.sent_on desc, o.sequence desc`,
              )
            ).rows.map((o) => ({
              id: o.id,
              kind: o.kind,
              title: o.title,
              party: o.to_party_id ? (parties.get(o.to_party_id) ?? null) : null,
              sentOn: o.sent_on,
              sentBy: o.sent_by,
              // A change request opens its request's page.
              changeRequestId: o.change_request_id,
              answerBy: null as string | null,
            }))
          : [];
      const shown =
        input.view === 'drafts'
          ? reports.filter((r) => r.status === 'draft' || (r.status === 'approved' && !r.sharedByLink))
          : input.view === 'sent'
            ? reports.filter((r) => r.status === 'sent' || r.sharedByLink)
            : [];
      return { view: 'manager' as const, today, counts, reports: shown, rules: input.view === 'scheduled' || input.view === 'drafts' ? rules : [], others };
    }),
  ),

  /** What the "New report" sheet offers: each kind with its audiences, the client parties, and the milestones a milestone report can be about. */
  offer: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const parties = await clientsOf(tx, input.projectId);
      const milestones = (
        await tx.execute<{ id: string; name: string; owed: boolean }>(
          sql`select t.id, t.name, t.owed_to_party_id is not null as owed from plan_task t
              where t.project_id = ${input.projectId} and t.duration = 0 and not exists (select 1 from plan_task c where c.parent_id = t.id) order by t.position`,
        )
      ).rows;
      return {
        kinds: REPORT_KINDS.map((kind) => ({ kind, audiences: [...REPORT_KIND_INFO[kind].audiences], defaultAudience: REPORT_KIND_INFO[kind].defaultAudience })),
        parties,
        milestones,
        deputy: ctx.ai().available,
      };
    }),
  ),

  /**
   * Starts a report from Reports → "New report": composed from the project's data now, as a draft.
   * A client report goes to a client party; a milestone report about a milestone owed to a party is
   * written for that party.
   */
  create: orgProcedure
    .input(
      projectInput.extend({
        kind: z.enum(REPORT_KINDS),
        audience: z.enum(['client', 'sponsor', 'team']).optional(),
        partyId: z.uuid().nullable().optional(),
        language: z.enum(['en', 'ar', 'both']),
        milestoneTaskId: z.uuid().nullable().optional(),
        /** The day that the communication plan owes it on, for one that is asked about first. */
        owed: owedDay.optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await statusNow(ctx, input.projectId);
      return ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const rule = input.owed ? await owedBy(tx, ctx.userId, ctx.config.ALMODEER_TODAY, { projectId: input.projectId, ...input.owed }) : null;
        if (rule && scheduledReport(rule).kind !== input.kind) throw bad('notOwed');
        const milestone = input.kind === 'milestone_closure' && input.milestoneTaskId ? input.milestoneTaskId : null;
        const owedTo = milestone
          ? ((await tx.execute<{ party: string | null }>(sql`select t.owed_to_party_id as party from plan_task t where t.id = ${milestone} and t.project_id = ${input.projectId}`)).rows[0]?.party ?? null)
          : null;
        const audience: ReportAudience = input.audience ?? reportAudience(input.kind, { milestoneOwedToParty: owedTo !== null });
        if (!REPORT_KIND_INFO[input.kind].audiences.includes(audience)) throw bad('notForAudience');
        let partyId: string | null = null;
        if (audience === 'client') {
          const clients = (await clientsOf(tx, input.projectId)).map((p) => p.id);
          partyId = input.partyId && clients.includes(input.partyId) ? input.partyId : owedTo && clients.includes(owedTo) ? owedTo : (clients[0] ?? null);
          if (!partyId) throw bad('noClientParty');
        }
        // Where the day has one of its own by then, as from a second window, this one is made by hand.
        const there = rule && input.owed ? await reportOfDay(tx, rule, input.owed.on) : null;
        const created = await createReport(tx, ctx.userId, ctx.config.ALMODEER_TODAY, {
          projectId: input.projectId,
          kind: input.kind,
          audience,
          language: input.language,
          partyId,
          milestoneTaskId: milestone,
          rule: rule && input.owed && (there === null || there.status === 'cancelled') ? ofRule(rule, input.owed.on) : null,
        });
        if (!created) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        // Deputy words it when it is set up; every report works without.
        const drafting = ctx.ai().available ? await queueDraftWords(tx, created.id) : false;
        return { id: created.id, drafting };
      });
    }),

  /** One press that makes the report from today's facts, or brings the one that waits up to today, and says which it is. */
  now: orgProcedure.input(projectInput.extend({ kind: z.enum(MADE_NOW), partyId: z.uuid().optional(), language: localeInput })).mutation(async ({ ctx, input }) => {
    await statusNow(ctx, input.projectId);
    return ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      if (await archived(tx, input.projectId)) throw bad('projectArchived');
      return reportNow(tx, ctx.userId, ctx.config.ALMODEER_TODAY, ctx.ai(), input);
    });
  }),

  /** "Prepare it now" beside a day that the communication plan owes a report on: the report of that day. */
  prepare: orgProcedure.input(projectInput.extend(owedDay.shape)).mutation(async ({ ctx, input }) => {
    await statusNow(ctx, input.projectId);
    return ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      if (await archived(tx, input.projectId)) throw bad('projectArchived');
      return prepareNow(tx, ctx.userId, ctx.config.ALMODEER_TODAY, ctx.ai(), input);
    });
  }),

  /**
   * One report. The managers get it as composed, with its figures and their sources, what is
   * flagged for its audience, the blocks and entries they may add, and what they may do. Everyone
   * else gets a sent report shared with them: the frozen copy, exactly as approved.
   */
  get: orgProcedure.input(projectInput.extend({ id: z.uuid(), locale: localeInput })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!(await manages(tx, input.projectId))) {
        const shared = (await readSharedReports(tx, input.projectId, input.id))[0];
        if (!shared) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        const content = parseContent(shared.content);
        const who = (await tx.execute<{ role: string | null; org: string | null }>(sql`select app.project_role(${input.projectId})::text as role, app.org_role()::text as org`)).rows[0];
        // A client's or vendor's representative, and anyone reading a report written for a client, read exactly what its files say (section 12.4).
        const outside = who?.org === 'guest' || content.audience === 'client';
        const languages = content.language === 'both' ? (['en', 'ar'] as const) : ([content.language] as const);
        const laid = languages.map((locale) => layoutReport(content, { locale, title: titleIn(content, shared.title, locale) })).map((l) => withoutLeftOut(outside ? outsideCopy(l) : l));
        const again = (
          await tx.execute<{ on: string; earlier: string; zone: string }>(
            sql`select (c.corrected_at at time zone pr.time_zone)::date::text as "on", (c.replaces_at at time zone pr.time_zone)::date::text as earlier, pr.time_zone as zone
                from app.report_corrected(${shared.id}) c join project pr on pr.id = ${input.projectId}`,
          )
        ).rows[0];
        const corrected = again ? { on: dayOnCalendar(again.on, todayIn(again.zone), today), earlier: dayOnCalendar(again.earlier, todayIn(again.zone), today) } : null;
        return {
          view: 'shared' as const,
          today,
          id: shared.id,
          title: shared.title,
          kind: shared.report_kind,
          audience: shared.audience,
          date: shared.date,
          status: 'sent' as const,
          sentOn: shared.sent_on,
          laid,
          papers: languages.map((locale) => frozenPaper(shared.content, { kind: shared.report_kind, audience: shared.audience, title: shared.title }, locale)).map((p) => saying(outside ? outsidePaper(p) : p, corrected)),
          logo: await logoFor(ctx, content.logo),
          words: wordsView(content, laid, { draft: false, outside }),
          // Observers and guests read the frozen copy; members of our organisation who read it may open the live view.
          live: who?.org !== 'guest' && (who?.role === 'team' || who?.role === 'sponsor'),
          // Who reads its comments besides the managers, for the comment box's words (section 11.2).
          commentReaders: (
            await tx.execute<{ team: boolean; sponsor: boolean }>(sql`select team, sponsor from app.report_comment_readers(${shared.id}, ${input.projectId})`)
          ).rows[0] ?? { team: false, sponsor: false },
        };
      }
      // Read before the report: a run that ends while the page is being read then still counts as running, and the app reads again.
      // The other way round, the page would say that nothing is being drafted and that there is no summary, and stop asking.
      const drafting = await draftingNow(tx, input.id);
      const report = await mustReadReport(tx, input.id);
      if (report.project_id !== input.projectId) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const c = report.content;
      const languages = c.language === 'both' ? (['en', 'ar'] as const) : ([c.language] as const);
      const draft = report.status === 'draft';
      const isArchived = await archived(tx, report.project_id);
      const changes = draft && !isArchived;
      const whole = languages.map((locale) => layoutReport(c, { locale, title: titleIn(c, report.title, locale) }));
      const laid = draft ? whole : whole.map(withoutLeftOut);
      const papers = draft ? papersIn(papersOf(c, whole), languages) : languages.map((locale) => frozenPaper(report.stored, report, locale));
      // What the managers read beside a draft and its readers never do, from the Schedule as it stands now.
      const notes = { language: input.locale, blocks: draft ? draftNotes(c, laid[0]!, (await loadDue(tx, report.project_id, ctx.userId, ctx.config.ALMODEER_TODAY)).snapshot, input.locale, await clausesOfRisks(tx, c)) : [], unsaid: Object.fromEntries(languages.map((l) => [l, draft ? unsaidInOpening(c, l, papers.find((p) => p.language === l)?.head ?? null) : []])) as Partial<Record<'en' | 'ar', PassedWork[]>> };
      const pm = await isProjectManager(tx, report.project_id);
      const flagged = flaggedItems(c.audience, c.blocks);
      const present = new Set(c.blocks.map((b) => b.key));
      const sprints = await worksInSprints(tx, report.project_id);
      const addable = draft ? blocksOffered(c.reportKind, c.audience, c.milestoneTaskId !== null, sprints).filter((b) => !present.has(b.key)) : [];
      // Register entries a manager may add to a client's or the team's report, each flagged when added.
      const entryChoices =
        draft && flagOf(c.audience) !== null && (present.has('risks') || present.has('issues'))
          ? (
              await tx.execute<{ id: string; kind: 'risk' | 'issue'; title: string; safe: boolean }>(
                sql`select e.id, e.kind::text as kind, e.title, e.sharing = 'external_safe' as safe from register_entry e
                    where e.project_id = ${report.project_id} and e.state = 'confirmed' and e.status = 'open' and e.kind in ('risk', 'issue')
                    order by e.kind, e.number nulls last`,
              )
            ).rows.filter((e) => !c.entries.includes(e.id) && present.has(e.kind === 'risk' ? 'risks' : 'issues'))
          : [];
      const party = report.to_party_id ? ((await tx.execute<{ name: string }>(sql`select name from party where id = ${report.to_party_id}`)).rows[0]?.name ?? null) : null;
      const currency = (await tx.execute<{ currency: string }>(sql`select currency from project where id = ${report.project_id}`)).rows[0]!.currency;
      const matches = approvalMatches(report);
      /** Its day was answered by another report, or said to need none. */
      const answered = (await tx.execute(sql`select 1 from due_mark where rule_id = ${report.rule_id}::uuid and occurs_on = ${report.occurs_on}::date`)).rows.length > 0;
      const onCalendar = (day: string) => dayOnCalendar(day, todayIn(report.time_zone), today);
      // On the project's calendar, as its other days are, so a pinned day dates the approval too.
      const approvedOn = report.approved_on ? onCalendar(report.approved_on) : null;
      // A draft says it as it will the day it is approved, which is today at the soonest.
      const corrected = report.replaces_on ? { on: draft ? today : approvedOn!, earlier: onCalendar(report.replaces_on) } : null;
      // Open again, its links still show the version that was approved before (section 12.8).
      const before = draft
        ? (await tx.execute<{ on: string }>(sql`select (a.approved_at at time zone ${report.time_zone})::date::text as "on" from report_reopened b join outgoing_approval a on a.id = b.approval_id where b.report_id = ${report.id}`)).rows[0]
        : undefined;
      const open = before ? await openLinks(tx, report.id) : [];
      return {
        view: 'manager' as const,
        today,
        id: report.id,
        projectId: report.project_id,
        title: report.title,
        kind: report.kind,
        audience: report.audience,
        party,
        status: report.status,
        version: report.version,
        // The minor digits of the project's amounts, for a figure typed by hand.
        digits: currencyDigits(currency.trim()),
        occursOn: report.occurs_on,
        period: c.period,
        date: c.date,
        // The day its figures are from: a draft that has waited a while says so.
        composedOn: composedDay(c),
        late: report.status !== 'sent' && report.occurs_on !== null && report.occurs_on < today && !answered,
        approvedBy: report.approved_by_name,
        approvedOn,
        approvalMatches: matches,
        /** What a draft can be set up with besides its languages: other days, and the client companies it can be for where that is still open. */
        setUp: { days: changes && report.kind !== 'sponsor_summary', companies: changes ? await companiesOffered(tx, report) : [], partyId: report.to_party_id, language: c.language },
        /** What the links of a report that is open again show until it is approved: the day of that version, and the links, by the day each was made. */
        meanwhile: before && open.length ? { approvedOn: onCalendar(before.on), links: open.map((l) => ({ id: l.id, madeOn: onCalendar(l.made_on) })) } : null,
        sentOn: report.sent_on,
        // Who reads its comments besides the managers, for the comment box's words (section 11.2).
        commentReaders: { team: report.shared_with_roles.includes('team'), sponsor: report.shared_with_roles.includes('sponsor') },
        recipients: report.recipients ?? [],
        laid,
        // A draft's is what approving it would freeze; from then on it is the one that was approved.
        papers: papers.map((p) => saying(p, corrected)),
        // A draft is approved with the logo that the organisation has now, and keeps it from then on.
        logo: await logoFor(ctx, draft ? await organisationLogo(tx) : c.logo),
        notes,
        words: wordsView(c, laid, { draft }),
        // Approved or archived while Deputy was at work, it stays as it is: nothing is on its way to it any more.
        drafting: changes && drafting,
        /** How Deputy's last run for its words ended, in each of its languages. */
        ended: changes ? await draftEnded(tx, report) : {},
        deputy: ctx.ai().available,
        flagged: { blocks: flagged.blocks, entries: flagged.entries, reason: flagOf(c.audience) },
        includedOnPurpose: c.includedOnPurpose,
        removed: c.removed,
        addable: addable.map((b) => ({ key: b.key, flagged: b.rule === 'flagged' })),
        // The flagged parts of work in sprints a manager may add to a client's report, and those added.
        parts: {
          offered: draft && c.audience === 'client' && sprints ? (['burndown', 'forecast'] as const).filter((p) => present.has(p === 'burndown' ? 'sprints' : 'releases')) : [],
          added: c.parts ?? [],
        },
        entryChoices,
        customChoices: draft ? await customChoices(tx, report) : [],
        actions: {
          edit: changes,
          composeAgain: changes,
          approve: pm && changes,
          reopen: pm && report.status === 'approved' && !isArchived,
          cancel: pm && (draft || report.status === 'approved') && !isArchived,
          // Export, the live link and "Mark as sent" are the outgoing documents' own, once the approval matches.
          deliver: matches,
          live: report.status === 'sent',
        },
      };
    }),
  ),

  /** "Compose again": every computed value brought up to date, each hand edit kept. */
  composeAgain: orgProcedure.input(rowInput).mutation(async ({ ctx, input }) => {
    const projectId = await projectOfReport(ctx, input.id);
    if (projectId) await statusNow(ctx, projectId);
    return ctx.run(async (tx) => {
      const report = await draftOf(tx, input.id);
      return { version: await composeAgain(tx, ctx.userId, ctx.config.ALMODEER_TODAY, report, input.version) };
    });
  }),

  /**
   * What a draft is set up with, changed on the paper and composed again with it: its languages, the days it covers and, until
   * it is approved for the first time, which client company it is for.
   */
  setUp: orgProcedure
    .input(rowInput.extend({ language: z.enum(['en', 'ar', 'both']).optional(), period: z.object({ from: isoDate, to: isoDate }).optional(), partyId: z.uuid().optional() }))
    .mutation(async ({ ctx, input }) => {
      const projectId = await projectOfReport(ctx, input.id);
      if (projectId) await statusNow(ctx, projectId);
      return ctx.run(async (tx) => {
        const report = await draftOf(tx, input.id);
        const { language, period, partyId } = input;
        if (period) {
          // The sponsor's one page is of a day.
          if (report.kind === 'sponsor_summary') throw bad('notOffered');
          if (period.from > period.to || period.to > (await todayOf(tx, report.project_id, ctx.config.ALMODEER_TODAY))) throw bad('badPeriod');
        }
        if (partyId && partyId !== report.to_party_id && !(await companiesOffered(tx, report)).some((c) => c.id === partyId)) throw bad('notOffered');
        const version = await composeAgain(tx, ctx.userId, ctx.config.ALMODEER_TODAY, report, input.version, { ...(language ? { language } : {}), ...(period ? { period } : {}), ...(partyId ? { partyId } : {}) });
        await wordsAfresh(tx, ctx.ai(), report.id);
        return { version };
      });
    }),

  /**
   * What an approved report says that is no longer so, before it is given to anybody (section 12.5). Null where there is nothing
   * to compare: it is a draft, it was given, or it was approved before its paper was kept with it.
   */
  since: orgProcedure.input(projectInput.extend({ id: z.uuid(), locale: localeInput })).query(async ({ ctx, input }) => {
    await statusNow(ctx, input.projectId);
    return ctx.run(async (tx) => {
      const report = await mustReadReport(tx, input.id);
      if (report.project_id !== input.projectId) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return report.status === 'approved' && approvalMatches(report) ? readSince(tx, ctx.userId, ctx.config.ALMODEER_TODAY, report, input.locale) : null;
    });
  }),

  /** Takes over what has changed since a report was approved: it is open again in the same step, brought up to today, and is approved anew. */
  takeOver: orgProcedure.input(rowInput).mutation(async ({ ctx, input }) => {
    const projectId = await projectOfReport(ctx, input.id);
    if (projectId) await statusNow(ctx, projectId);
    return ctx.run(async (tx) => {
      const report = await mustReadReport(tx, input.id);
      await requireProjectManager(tx, report.project_id);
      const { v } = (await tx.execute<{ v: number }>(sql`select app.reopen_outgoing(${report.id}, ${input.version}) as v`)).rows[0]!;
      const open = await mustReadReport(tx, report.id);
      const today = await todayOf(tx, report.project_id, ctx.config.ALMODEER_TODAY);
      const version = await composeAgain(tx, ctx.userId, ctx.config.ALMODEER_TODAY, open, v, daysUpTo(open, today));
      await wordsAfresh(tx, ctx.ai(), report.id);
      return { version };
    });
  }),

  /** A manager changes a figure by hand, or takes the computed value back with null. The figure keeps both values (section 12.4). */
  editFigure: orgProcedure.input(rowInput.extend({ key: z.string().min(1).max(120), value: figureValue })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const report = await draftOf(tx, input.id);
      return { version: await editFigure(tx, report, input.version, input.key, input.value as FigureValue) };
    }),
  ),

  /**
   * The managers' words: the summary and the points of one language. A part Deputy drafted that a
   * manager changes becomes "Edited by {name}"; a part they add, "Added by {name}". Deputy's parts
   * left as they were keep their mark.
   */
  editWords: orgProcedure
    .input(rowInput.extend({ language: localeInput, summary: z.string().trim().max(2000).nullable(), points: z.array(z.string().trim().min(1).max(2000)).max(8) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const report = await draftOf(tx, input.id);
        if ((report.content.language !== 'both' && report.content.language !== input.language) || !holdsSummary(report.content)) throw bad('invalid');
        const me = (await tx.execute<{ name: string }>(sql`select name from app_user where id = app.user_id()`)).rows[0]!.name;
        const before: Words = report.content.words[input.language] ?? { summary: null, points: [], slides: [], kept: 0, dropped: 0, handWritten: false, linesKey: null };
        const keep = (old: Word | null | undefined, text: string): Word => (old && old.text === text ? old : old ? { text, refs: [], origin: 'edited', by: me } : { text, refs: [], origin: 'added', by: me });
        const words: Words = {
          ...before,
          summary: input.summary ? keep(before.summary, input.summary) : null,
          points: input.points.map((p, i) => keep(before.points.find((b) => b.text === p) ?? before.points[i], p)),
        };
        return { version: await writeWords(tx, report, input.version, { ...report.content.words, [input.language]: words }) };
      }),
    ),

  /**
   * Adds or removes blocks. A block flagged for the report's audience is flagged at once when added;
   * a block removed stays in the history copy as "Removed by {name}". A block the audience never
   * gets is not offered.
   */
  setBlocks: orgProcedure.input(rowInput.extend({ add: z.array(z.enum(CONTENT_BLOCKS)).max(30), remove: z.array(z.enum(CONTENT_BLOCKS)).max(30) })).mutation(async ({ ctx, input }) => {
    const projectId = await projectOfReport(ctx, input.id);
    if (projectId) await statusNow(ctx, projectId);
    return ctx.run(async (tx) => {
      const report = await draftOf(tx, input.id);
      const c = report.content;
      const offered: ContentBlockKey[] = blocksOffered(c.reportKind, c.audience, c.milestoneTaskId !== null, await worksInSprints(tx, report.project_id)).map((b) => b.key);
      // A saved custom report is added with setCustom, which names it; here its block can only be removed.
      if (input.add.some((k) => !offered.includes(k)) || input.remove.includes('heading')) throw bad('notOffered');
      const me = (await tx.execute<{ name: string }>(sql`select name from app_user where id = app.user_id()`)).rows[0]!.name;
      const keys = new Set<ContentBlockKey>([...c.blocks.map((b) => b.key), ...input.add]);
      for (const k of input.remove) keys.delete(k);
      // In the kind's own order, the saved custom reports last.
      const blocks: ContentBlockKey[] = [...offered.filter((k) => keys.has(k)), ...(keys.has('custom') ? (['custom'] as const) : [])];
      const removed = [...c.removed.filter((r) => !input.add.includes(r.key)), ...input.remove.filter((k) => c.blocks.some((b) => b.key === k)).map((key) => ({ key, by: me }))];
      const custom = keys.has('custom') ? customIdsOf(c) : [];
      const sources = await loadSources(tx, report.project_id, ctx.userId, ctx.config.ALMODEER_TODAY, null, custom);
      if (!sources) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const composed = new Set(composeReport(sources, requestOf(report, blocks, [], custom)).entries);
      const added = c.entries.filter((e) => !composed.has(e));
      return {
        version: await recompose(tx, ctx.userId, ctx.config.ALMODEER_TODAY, report, input.version, {
          blocks,
          addedEntries: added,
          removed,
          includedOnPurpose: c.includedOnPurpose.filter((k) => blocks.includes(k as ContentBlockKey) || c.entries.includes(k)),
          custom,
        }),
      };
    });
  }),

  /**
   * Adds or removes a saved custom report (section 12.3). Its block holds each one added, run under
   * the composing manager's access; one its audience never gets is not offered, and one flagged for it
   * is flagged at once, like any block. Removing the last empties the block.
   */
  setCustom: orgProcedure.input(rowInput.extend({ add: z.array(z.uuid()).max(10), remove: z.array(z.uuid()).max(10) })).mutation(async ({ ctx, input }) => {
    const projectId = await projectOfReport(ctx, input.id);
    if (projectId) await statusNow(ctx, projectId);
    return ctx.run(async (tx) => {
      const report = await draftOf(tx, input.id);
      const c = report.content;
      const offered = new Map((await customChoices(tx, report)).map((choice) => [choice.id, choice]));
      if (input.add.some((id) => !offered.has(id))) throw bad('notOffered');
      const custom = [...customIdsOf(c).filter((id) => !input.remove.includes(id)), ...input.add.filter((id) => !customIdsOf(c).includes(id))];
      const keys = c.blocks.map((b) => b.key).filter((k) => k !== 'custom');
      const blocks: ContentBlockKey[] = custom.length > 0 ? [...keys, 'custom'] : keys;
      const sources = await loadSources(tx, report.project_id, ctx.userId, ctx.config.ALMODEER_TODAY, null, custom);
      if (!sources) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const composed = new Set(composeReport(sources, requestOf(report, blocks, [], custom)).entries);
      return {
        version: await recompose(tx, ctx.userId, ctx.config.ALMODEER_TODAY, report, input.version, {
          blocks,
          addedEntries: c.entries.filter((e) => !composed.has(e)),
          removed: c.removed,
          includedOnPurpose: custom.length > 0 ? c.includedOnPurpose : c.includedOnPurpose.filter((k) => k !== 'custom'),
          custom,
        }),
      };
    });
  }),

  /** Adds or removes a register entry a manager chose: one not marked safe to share outside is flagged for a client or the team (section 12.5). */
  setEntries: orgProcedure.input(rowInput.extend({ add: z.array(z.uuid()).max(20), remove: z.array(z.uuid()).max(20) })).mutation(async ({ ctx, input }) => {
    const projectId = await projectOfReport(ctx, input.id);
    if (projectId) await statusNow(ctx, projectId);
    return ctx.run(async (tx) => {
      const report = await draftOf(tx, input.id);
      const c = report.content;
      const sources = await loadSources(tx, report.project_id, ctx.userId, ctx.config.ALMODEER_TODAY);
      if (!sources) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const blocks = c.blocks.map((b) => b.key);
      const composed = new Set(composeReport(sources, requestOf(report, blocks, [])).entries);
      const added = new Set(c.entries.filter((e) => !composed.has(e)));
      for (const id of input.add) {
        // Open risks and issues, and benefits (docs/closure-and-portfolio.md section 5.10).
        if (!sources.entries.some((e) => e.id === id && (((e.kind === 'risk' || e.kind === 'issue') && e.status === 'open') || e.kind === 'benefit'))) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        added.add(id);
      }
      for (const id of input.remove) added.delete(id);
      return {
        version: await recompose(tx, ctx.userId, ctx.config.ALMODEER_TODAY, report, input.version, {
          blocks,
          addedEntries: [...added],
          removed: c.removed,
          includedOnPurpose: c.includedOnPurpose.filter((k) => !input.remove.includes(k)),
        }),
      };
    });
  }),

  /**
   * Adds or removes a flagged part of work in sprints in a client's report (docs/delivery-and-agile.md
   * section 17.5): the sprint's burndown, or the releases' likely dates and forecast. Each is flagged
   * at once, and goes to the client only once the project manager includes it on purpose.
   */
  setParts: orgProcedure.input(rowInput.extend({ add: z.array(z.enum(['burndown', 'forecast'])).max(2), remove: z.array(z.enum(['burndown', 'forecast'])).max(2) })).mutation(async ({ ctx, input }) => {
    const projectId = await projectOfReport(ctx, input.id);
    if (projectId) await statusNow(ctx, projectId);
    return ctx.run(async (tx) => {
      const report = await draftOf(tx, input.id);
      const c = report.content;
      if (c.audience !== 'client' || !(await worksInSprints(tx, report.project_id))) throw bad('notOffered');
      const parts = [...new Set([...(c.parts ?? []).filter((p) => !input.remove.includes(p)), ...input.add])];
      const blocks = c.blocks.map((b) => b.key);
      const sources = await loadSources(tx, report.project_id, ctx.userId, ctx.config.ALMODEER_TODAY);
      if (!sources) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      const composed = new Set(composeReport(sources, requestOf(report, blocks, [])).entries);
      const removedBlocks: string[] = input.remove.map((p) => (p === 'burndown' ? 'sprints' : 'releases'));
      return {
        version: await recompose(tx, ctx.userId, ctx.config.ALMODEER_TODAY, report, input.version, {
          blocks,
          addedEntries: c.entries.filter((e) => !composed.has(e)),
          removed: c.removed,
          includedOnPurpose: c.includedOnPurpose.filter((k) => !removedBlocks.includes(k)),
          parts,
        }),
      };
    });
  }),

  /** Asks Deputy for the words, or for them again once the lines they cited changed. Only while Deputy is set up. */
  draftWords: orgProcedure.input(z.object({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await draftOf(tx, input.id);
      if (!ctx.ai().available) throw bad('deputyOff');
      await deputyHasTime(tx, ctx.config);
      return { queued: await queueDraftWords(tx, input.id) };
    }),
  ),

  /**
   * The project manager approves (section 12.5). A report holding flagged items is approved only
   * with "Include these on purpose" ticked: the choice is written into the content first, so the
   * approval's fingerprint covers it, and the database checks it again.
   *
   * A link that was given shows the version approved last, so where one is still open the approval says what becomes of it
   * (decision E186): it shows this version, or it is stopped with the same press.
   */
  approve: orgProcedure.input(rowInput.extend({ includeOnPurpose: z.boolean(), links: z.enum(['show', 'stop']).optional() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const report = await mustReadReport(tx, input.id);
      await requireProjectManager(tx, report.project_id);
      if (report.status !== 'draft') throw bad('notDraft');
      const flagged = flaggedItems(report.content.audience, report.content.blocks);
      const needed = [...flagged.blocks, ...flagged.entries];
      if (needed.length > 0 && !input.includeOnPurpose) throw bad('flagsNotIncluded');
      const open = await openLinks(tx, report.id);
      if (open.length > 0 && !input.links) throw bad('linksOpen');
      if (input.links === 'stop') for (const link of open) await tx.execute(sql`select app.revoke_report_link(${link.id})`);
      // What is included on purpose, the logo and the words as they read today are written first, so the fingerprint covers them.
      const version = await readyForApproval(tx, report, input.version, needed);
      const approved = (await tx.execute<{ v: number }>(sql`select app.approve_outgoing(${report.id}, ${version}) as v`)).rows[0]!.v;
      // Deputy's words, where it drafted them, are approved with the report.
      await recordEvent(tx, { type: 'outgoing', id: report.id }, 'approved');
      return { version: approved };
    }),
  ),

  reopen: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const report = await mustReadReport(tx, input.id);
      await requireProjectManager(tx, report.project_id);
      return { version: (await tx.execute<{ v: number }>(sql`select app.reopen_outgoing(${report.id}, ${input.version}) as v`)).rows[0]!.v };
    }),
  ),

  cancel: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const report = await mustReadReport(tx, input.id);
      await requireProjectManager(tx, report.project_id);
      return { version: (await tx.execute<{ v: number }>(sql`select app.cancel_outgoing(${report.id}, ${input.version}) as v`)).rows[0]!.v };
    }),
  ),

  /**
   * The internal live view (section 12.8): the same report composed again from today's data, under
   * the reader's own access, with the code's blocks only, because Deputy's words belong to the sent
   * version. For our organisation's members who may read the report; observers and guests read the
   * frozen copy.
   */
  live: orgProcedure.input(projectInput.extend({ id: z.uuid(), locale: localeInput })).query(async ({ ctx, input }) => {
    // The status as everyone reads it today; the run is made as a manager, so a team member's or the sponsor's view words it too.
    const status = await statusNow(ctx, input.projectId);
    return ctx.run(async (tx) => {
      const managing = await manages(tx, input.projectId);
      let content: ReportContent;
      let toParty: string | null;
      let title: string;
      let sentOn: string | null;
      if (managing) {
        const report = await mustReadReport(tx, input.id);
        if (report.project_id !== input.projectId) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        ({ content, title } = report);
        toParty = report.to_party_id;
        sentOn = report.sent_on;
      } else {
        const who = (await tx.execute<{ role: string | null; org: string | null }>(sql`select app.project_role(${input.projectId})::text as role, app.org_role()::text as org`)).rows[0];
        if (who?.org === 'guest' || (who?.role !== 'team' && who?.role !== 'sponsor')) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        const shared = (await readSharedReports(tx, input.projectId, input.id))[0];
        if (!shared) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        content = parseContent(shared.content);
        toParty = shared.to_party_id;
        title = shared.title;
        sentOn = shared.sent_on;
      }
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const sources = await loadSources(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY, status, customIdsOf(content));
      if (!sources) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      // Under the reader's access: what they may not read is not composed. The period runs to today.
      const composition = composeReport(sources, { ...requestOf({ to_party_id: toParty, content }, content.blocks.map((b) => b.key), []), period: { from: content.period.from, to: today } });
      const live: ReportContent = { ...content, composedOn: today, period: { from: content.period.from, to: today }, blocks: composition.blocks, figures: composedFigures(composition.figures), entries: composition.entries, words: {} };
      const laid = layoutReport(live, { locale: input.locale, title: titleIn(live, title, input.locale) });
      return { sentOn, paper: papersIn(papersOf(live, [laid]), [input.locale])[0]! };
    });
  }),

  /** The report rules of the communication plan's rows, for "Schedule this row" (section 12.9). */
  rules: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const due = await loadDue(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const rows = (
        await tx.execute<{ id: string; communication_item_id: string | null; audience_party_id: string | null; language: string | null; every_n: number | null; every_unit: string | null; first_on: string | null; remind_days: number; version: number; report_kind: ReportKind | null; template_id: string | null }>(
          sql`select r.id, r.communication_item_id, r.audience_party_id, r.language::text as language, r.every_n, r.every_unit::text as every_unit, r.first_on::text, r.remind_days, r.version,
                     ci.report_kind::text as report_kind, t.id as template_id
              from due_rule r left join communication_item ci on ci.id = r.communication_item_id
              left join report_template t on t.id = ci.template_id and t.status = 'active'
              where r.project_id = ${input.projectId} and r.kind = 'report' and r.status = 'active'`,
        )
      ).rows;
      const templates = (await tx.execute<{ id: string; name: string; language: string }>(sql`select id, name, language::text as language from report_template where status = 'active' order by name`)).rows;
      return {
        today,
        rules: rows.map((r) => {
          const rule = due.rules.find((x) => x.id === r.id);
          const next = rule ? (occurrences(rule, due.ctx, ALL_DATES).find((o) => o.on !== null && o.on >= today)?.on ?? null) : null;
          return {
            id: r.id,
            itemId: r.communication_item_id,
            kind: r.report_kind,
            partyId: r.audience_party_id,
            language: r.language,
            every: r.every_n && r.every_unit ? { n: r.every_n, unit: r.every_unit as 'weeks' | 'months' } : null,
            firstOn: r.first_on,
            remindDays: r.remind_days,
            templateId: r.template_id,
            next,
            version: r.version,
          };
        }),
        templates,
      };
    }),
  ),

  /**
   * "Schedule this row" (section 12.9): a report row of the communication plan becomes a report rule
   * with its kind, the party it is for, its languages and its template. When the row answers an
   * obligation that already has a rule, the two become one. Confirming or changing a rule queues its
   * dates due now at once, as the sweep would. Days that somebody else set, changed or stopped since
   * this person read the row are never written over.
   */
  schedule: orgProcedure
    .input(
      z.object({
        itemId: z.uuid(),
        /** The version of the row's own rule as the person read it; null where the row had no days yet. */
        version: z.number().int().nullable(),
        kind: z.enum(REPORT_KINDS),
        audiencePartyId: z.uuid().nullable(),
        language: z.enum(['en', 'ar', 'both']),
        templateId: z.uuid().nullable(),
        every: z.object({ n: z.number().int().min(1).max(12), unit: z.enum(['weeks', 'months']) }),
        firstOn: isoDate,
        remindDays: z.number().int().min(0).max(60),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const item = (
          await tx.execute<{ id: string; project_id: string; what: string; kind: string | null; state: string; owner_person_id: string | null; obligation_fact_key: string | null }>(
            sql`select id, project_id, what, kind::text as kind, state::text as state, owner_person_id, obligation_fact_key from communication_item where id = ${input.itemId}`,
          )
        ).rows[0];
        if (!item) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        await requireManager(tx, item.project_id);
        if (item.state !== 'confirmed' || item.kind !== 'report') throw bad('invalid');
        const party = input.audiencePartyId
          ? (await tx.execute<{ kind: string }>(sql`select kind::text as kind from party where id = ${input.audiencePartyId} and project_id = ${item.project_id}`)).rows[0]
          : undefined;
        if (input.audiencePartyId && !party) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        // A client report goes to a client party; a steering pack is for the client when its party is the client.
        if (input.kind === 'client_progress' && party?.kind !== 'client') throw bad('audienceParty');
        const today = await todayOf(tx, item.project_id, ctx.config.ALMODEER_TODAY);
        await tx.execute(sql`update communication_item set report_kind = ${input.kind}::report_kind, template_id = ${input.templateId}::uuid, updated_at = now(), version = version + 1 where id = ${item.id}`);
        // The rule this row already has, or the rule of the obligation it answers, which becomes its rule.
        const existing = (
          await tx.execute<{ id: string; own_version: number | null; every_n: number | null; every_unit: string | null; first_on: string | null }>(
            sql`select id, case when communication_item_id = ${item.id} then version end as own_version, every_n, every_unit::text as every_unit, first_on::text from due_rule
                where project_id = ${item.project_id} and status = 'active' and (communication_item_id = ${item.id} or (${item.obligation_fact_key}::text is not null and fact_fact_key = ${item.obligation_fact_key}))
                order by communication_item_id is not null desc, created_at limit 1 for update`,
          )
        ).rows[0];
        if ((existing?.own_version ?? null) !== input.version) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
        // A row's days count on after they are stopped and set again, so that whoever read the earlier ones is told of these.
        const stood = sql`(select coalesce(max(version), 0) from due_rule where communication_item_id = ${item.id})`;
        let ruleId: string;
        if (existing) {
          const redated = existing.every_n !== input.every.n || existing.every_unit !== input.every.unit || existing.first_on !== input.firstOn;
          await tx.execute(sql`update due_rule set kind = 'report', mode = 'repeats', every_n = ${input.every.n}::smallint, every_unit = ${input.every.unit}::due_unit,
                                 first_on = ${input.firstOn}::date, remind_days = ${input.remindDays}::smallint, audience_party_id = ${input.audiencePartyId}::uuid,
                                 language = ${input.language}::document_language, communication_item_id = ${item.id}, owner_person_id = ${item.owner_person_id}::uuid,
                                 ${redated ? sql`confirmed_by = app.user_id(), confirmed_on = ${today}::date,` : sql.empty()} updated_at = now(), version = greatest(version, ${stood}) + 1
                               where id = ${existing.id}`);
          ruleId = existing.id;
        } else {
          ruleId = (await tx.execute<{ id: string }>(sql`select app.uuidv7() as id`)).rows[0]!.id;
          await tx.execute(sql`insert into due_rule (id, org_id, project_id, kind, mode, label, owed_by, source, every_n, every_unit, first_on, on_silence, remind_days,
                                 audience_party_id, language, communication_item_id, owner_person_id, confirmed_by, confirmed_on, version)
                               values (${ruleId}, app.org_id(), ${item.project_id}, 'report', 'repeats', ${item.what}, 'supplier', 'manager', ${input.every.n}::smallint,
                                 ${input.every.unit}::due_unit, ${input.firstOn}::date, 'nothing', ${input.remindDays}::smallint, ${input.audiencePartyId}::uuid,
                                 ${input.language}::document_language, ${item.id}, ${item.owner_person_id}::uuid, app.user_id(), ${today}::date, ${stood} + 1)`);
        }
        const queued = await queueRuleDates(tx, item.project_id, ruleId, ctx.userId, ctx.config.ALMODEER_TODAY);
        return { ruleId, queued };
      }),
    ),

  /**
   * Confirms a schedule again when the manager who confirmed it has left the project (section 12.9):
   * the caller becomes its confirming manager, so the worker's sweep prepares its dates again. When
   * its dates fall stays as it was.
   */
  confirmAgain: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rule = (await tx.execute<{ project_id: string }>(sql`select project_id from due_rule where id = ${input.id} and kind = 'report' and status = 'active'`)).rows[0];
      if (!rule) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, rule.project_id);
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update due_rule set confirmed_by = app.user_id(), updated_at = now(), version = version + 1 where id = ${input.id} and version = ${input.version} returning version`,
        )
      ).rows;
      if (!rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      return { version: rows[0].version, queued: await queueRuleDates(tx, rule.project_id, input.id, ctx.userId, ctx.config.ALMODEER_TODAY) };
    }),
  ),

  /** Stops a report rule. Reports already prepared stay. */
  stopSchedule: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const rule = (await tx.execute<{ project_id: string }>(sql`select project_id from due_rule where id = ${input.id} and kind = 'report'`)).rows[0];
      if (!rule) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, rule.project_id);
      const rows = (await tx.execute<{ version: number }>(sql`update due_rule set status = 'stopped', updated_at = now(), version = version + 1 where id = ${input.id} and version = ${input.version} returning version`)).rows;
      if (!rows[0]) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      return { version: rows[0].version };
    }),
  ),
});
