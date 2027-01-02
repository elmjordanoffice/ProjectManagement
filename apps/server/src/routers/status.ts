/**
 * The project's status, its note, Today's warning, Report → Health and the confidence trend
 * (docs/reports-and-sponsor.md sections 4 to 7, 9 and 10). Every read runs the status rule first
 * and records any change (src/status/pipeline.ts), whoever reads, the sponsor included. No input
 * here, or anywhere, takes a status, a reason or a finish: the only status ever recorded is the
 * rule's. The evidence it rests on stays on the server.
 */
import { ALL_DATES, budgetForecast, calendarFor, confidenceTrend, currencyDigits, finishOf, foreseeStatus, healthRingsWithSprints, occurrences, projectDayOf, STATUS_HOLDS, weekStartOf, withOff, type DayOff, type DeliveredTo, type ProjectStatus } from '@almodeer/domain';
import { sql, withContext, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireManager, requireProjectManager } from '../access';
import { inBatches } from '../batches';
import { orgProcedure, router } from '../trpc';
import { loadCommitments } from '../commitments/load';
import { daysOff } from '../living/daysOff';
import { loadDue } from '../living/load';
import { projectClock } from '../plan/clock';
import { goLiveDayOff, goLiveSaid } from '../commitments/party';
import { keyDeliveredJson } from '../status/doneDays';
import { actingManager, refreshStatus } from '../status/pipeline';
import { agileRingRecords, ringRecords } from '../status/rings';
import { readAgile } from '../sprintRecords/load';
import { releaseCards } from '../sprintRecords/views';
import { forecastView, owedNamesOf, readStatus, reasonView, sponsorName, type ReasonView } from '../status/view';
import type { OutsideView } from '@almodeer/i18n';

const projectInput = z.object({ projectId: z.uuid() });

const notAllowed = () => new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });

/** The budget's totals as `app.budget_summary` gives them to the managers and the sponsor, with the forecast to completion. */
export type BudgetSummaryRow = {
  currency: string;
  budget_minor: string;
  spent_minor: string;
  work_done_minor: string;
  costs_to: string | null;
  as_budgeted_minor: string;
  at_rate_minor: string | null;
  lines: number;
  costs: number;
};

/** The forecast to completion from `app.budget_summary`, worked out again by packages/domain so its words and drawing read one shape. */
export function budgetView(row: BudgetSummaryRow) {
  const currency = row.currency.trim();
  const digits = currencyDigits(currency);
  const forecast = budgetForecast({
    lines: row.lines,
    plannedMinor: BigInt(row.budget_minor),
    spentMinor: BigInt(row.spent_minor),
    earnedMinor: BigInt(row.work_done_minor),
    costs: row.costs,
    costsTo: row.costs_to,
    digits,
  });
  return { money: { currency, digits }, forecast };
}

export async function readBudgetSummary(tx: Tx, projectId: string) {
  const row = (
    await tx.execute<BudgetSummaryRow>(
      sql`select currency, budget_minor::text, spent_minor::text, work_done_minor::text, costs_to::text, as_budgeted_minor::text, at_rate_minor::text, lines, costs
          from app.budget_summary(${projectId})`,
    )
  ).rows[0];
  return row ? budgetView(row) : null;
}

/** A change ahead, in the parts the warning's words read. */
type Ahead = { on: string; status: ProjectStatus; reasons: ReasonView[] };

export const statusRouter = router({
  /**
   * The status as the reader reads it: the managers with every reason, those still building up and
   * the names behind the confidence reason; the sponsor, team members and observers with the
   * reasons that count; the organisation's leaders without a project role, the word, since and
   * updated alone. Guests are refused.
   */
  read: orgProcedure.input(projectInput).query(async ({ ctx, input }) => {
    const { view } = await readStatus(ctx.db, { orgId: ctx.orgId, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY }, input.projectId);
    if (!view) throw notAllowed();
    return view;
  }),

  /**
   * Each of the caller's projects with its finish against its contract, for the project switcher
   * (docs/ui/pages/sheets-states.md section 9): the status, the contract's date, and when it lands, each
   * date with what it rests on (packages/domain `finishOf`). The status and where it lands are there for
   * those who read them on the project itself: a leader of the organisation, who has no role in it, reads the
   * status without the forecast. Anyone else gets the contract's date, as the list of projects gives it,
   * and nothing that says the rest exists. Whoever may know it also reads whether it went live, and the day, or the
   * day its milestone was delivered while that waits for its party
   * (`app.key_date_done`); `live` is null for a vendor whose own page doesn't hold that milestone, and then
   * nothing can be said past the contract's date. `inContract`: the reader may be told that the date is the contract's, which a
   * client or a vendor is only where they can read its clause. `off`: its day off, where it has one. Archived projects are left to the list.
   */
  finishes: orgProcedure.query(async ({ ctx }) => {
    const mine = await ctx.run(
      async (tx) =>
        (
          await tx.execute<{ id: string; finishes_on: string | null; reads: boolean; live: { done: boolean; on: string | null; deliveredOn?: string; deliveredTo?: DeliveredTo } | null }>(
            sql`select p.id, p.finishes_on::text, app.status_reader(p.id) is not null as reads,
                       (select jsonb_build_object('done', k.done, 'on', k.done_on) || ${keyDeliveredJson} from app.key_date_done(p.id) k) as live from project p
                where (app.project_role(p.id) is not null or app.status_reader(p.id) is not null) and p.archived_on is null order by p.created_at, p.id`,
          )
        ).rows,
    );
    // Each status is read in a transaction of its own, so a few at a time.
    return inBatches(mine, 4, async (p) => {
      const { view } = p.reads ? await readStatus(ctx.db, { orgId: ctx.orgId, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY }, p.id) : { view: null };
      const contract = view?.forecast?.contract ?? (p.finishes_on ? { date: p.finishes_on, source: null } : null);
      const finish = view?.forecast ? finishOf({ ...view.forecast, contract }) : null;
      // The status says by itself that the date is the contract's, to whoever reads that.
      const said = view?.forecast
        ? { inContract: true, ...withOff(view.forecast.contract ?? {}) }
        : p.reads
          ? { inContract: true, ...withOff({ off: contract && (await goLiveDayOff(ctx, p.id, contract.date, true)) }) }
          : contract
            ? await goLiveSaid(ctx, p.id, contract.date)
            : { inContract: false };
      return {
        projectId: p.id,
        contract: contract?.date ?? null,
        status: view?.shown ?? null,
        since: view?.shown ? view.since : null,
        finish,
        live: finish?.finished ? { done: true, on: finish.finished.on } : p.live,
        ...said,
      };
    });
  }),

  /** The project manager's notes beside the status, newest first, for those who read the note. */
  notes: orgProcedure.input(projectInput).query(async ({ ctx, input }) => {
    const run = await refreshStatus(ctx.db, ctx.orgId, ctx.userId, input.projectId, ctx.config.ALMODEER_TODAY);
    const { notes, manager, clock } = await ctx.run(async (tx) => {
      const reader = (await tx.execute<{ r: string | null }>(sql`select app.status_reader(${input.projectId}) as r`)).rows[0]?.r;
      if (reader !== 'manager' && reader !== 'reader') throw notAllowed();
      const rows = (
        await tx.execute<{ id: string; body: string; by_name: string; at: string; snapshot_id: string }>(
          sql`select n.id, n.body, coalesce(pe.name, u.name) as by_name, n.written_at as at, n.snapshot_id
              from status_note n join app_user u on u.id = n.written_by left join person pe on pe.project_id = n.project_id and pe.user_id = n.written_by
              where n.project_id = ${input.projectId} order by n.written_at desc, n.id desc`,
        )
      ).rows;
      return { notes: rows, manager: await actingManager(tx, input.projectId), clock: await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY) };
    });
    // The status each note was written under: every reader of the note read that status then; the snapshots themselves are the managers'.
    const under = new Map<string, ProjectStatus>();
    if (manager && notes.length > 0) {
      const none = new Set(run?.none.map(({ id }) => id));
      const ids = notes.map((n) => n.snapshot_id).filter((id) => !none.has(id));
      const rows = await withContext(ctx.db, { userId: manager, orgId: ctx.orgId }, (tx) =>
        tx.execute<{ id: string; status: ProjectStatus }>(sql`select id, status from status_snapshot where id = any(${sql.param(ids)}::uuid[])`),
      );
      for (const r of rows.rows) under.set(r.id, r.status);
    }
    return notes.map((n) => ({ id: n.id, body: n.body, byName: n.by_name, on: projectDayOf(clock, n.at), under: under.get(n.snapshot_id) ?? null }));
  }),

  /**
   * The project manager writes a note beside the status, under the status as it stands now, which
   * the rule computes first. Nobody else may, the co-manager included, and the note never changes.
   */
  writeNote: orgProcedure.input(projectInput.extend({ body: z.string().trim().min(1).max(500) })).mutation(async ({ ctx, input }) => {
    await ctx.run((tx) => requireProjectManager(tx, input.projectId));
    await refreshStatus(ctx.db, ctx.orgId, ctx.userId, input.projectId, ctx.config.ALMODEER_TODAY);
    return ctx.run(async (tx) => {
      const snapshot = (await tx.execute<{ snapshot_id: string | null }>(sql`select snapshot_id from app.project_status(${input.projectId})`)).rows[0]?.snapshot_id;
      if (!snapshot) throw new TRPCError({ code: 'BAD_REQUEST', message: 'noStatus' });
      const id = (
        await tx.execute<{ id: string }>(
          sql`insert into status_note (id, org_id, project_id, snapshot_id, body, written_by)
              values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${snapshot}, ${input.body}, app.user_id()) returning id`,
        )
      ).rows[0]!.id;
      return { id };
    });
  }),

  /**
   * Today's warning, for the managers (section 10): the rule run for each of the next five working
   * days, with the records as they are now and only the day moving. Nothing is recorded. The first
   * day the status would get worse is the warning; a change for the better is a plain line.
   */
  warning: orgProcedure.input(projectInput).query(async ({ ctx, input }) => {
    await ctx.run((tx) => requireManager(tx, input.projectId));
    const run = await refreshStatus(ctx.db, ctx.orgId, ctx.userId, input.projectId, ctx.config.ALMODEER_TODAY);
    if (!run) return null;
    const ahead = foreseeStatus({ day: run.day, evidence: run.read.evidence, previous: run.previous }, STATUS_HOLDS.lookAhead, run.result);
    return ctx.run(async (tx) => {
      const { schedule } = run.read.evidence;
      const off = ahead.worse ? await daysOff(tx, input.projectId, schedule.tasks, calendarFor(schedule)) : new Map<string, DayOff>();
      const goLive = off.get(run.result.forecast.key?.taskId ?? '');
      const worse: Ahead | null = ahead.worse ? { on: ahead.worse.on, status: ahead.worse.status, reasons: ahead.worse.reasons.map((r) => reasonView(r, 'manager', off, goLive)) } : null;
      const better: Omit<Ahead, 'reasons'> | null = ahead.better ? { on: ahead.better.on, status: ahead.better.status } : null;
      return {
        today: run.day,
        status: run.result.status,
        worse,
        better,
        sponsorName: await sponsorName(tx, input.projectId),
        owedNames: worse?.reasons.some((r) => r.key === 'owed_work_at_risk') ? await owedNamesOf(tx, input.projectId, run) : [],
        money: { currency: run.read.raw.project.currency.trim(), digits: currencyDigits(run.read.raw.project.currency.trim()) },
      };
    });
  }),

  /**
   * Report → Health, for the managers only (decision E30): the seven rings with their reasons, the
   * finish forecast with its method, and budget against work done with the forecast to completion.
   * Every other reader is refused, the sponsor included.
   */
  health: orgProcedure.input(projectInput).query(async ({ ctx, input }) => {
    await ctx.run((tx) => requireManager(tx, input.projectId));
    const run = await refreshStatus(ctx.db, ctx.orgId, ctx.userId, input.projectId, ctx.config.ALMODEER_TODAY);
    if (!run) throw notAllowed();
    return ctx.run(async (tx) => {
      const { schedule } = run.read.evidence;
      // The contract's own day behind each due date that is the working day before a day off, so that the page says the day the contract gives.
      const off = await daysOff(tx, input.projectId, schedule.tasks, calendarFor(schedule));
      const records = await ringRecords(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY, run, off);
      // On a project whose work runs in sprints, five checks join the rings, and each release tied to a milestone has a card (docs/delivery-and-agile.md sections 3.1 and 17.4).
      const agile = await readAgile(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      return {
        today: run.day,
        rings: healthRingsWithSprints(records, agile ? agileRingRecords(agile, off) : null),
        sprints: agile !== null,
        releases: agile ? releaseCards(agile, off).filter((r) => r.milestone !== null) : [],
        forecast: forecastView(run, 'manager', off.get(run.result.forecast.key?.taskId ?? '')),
        // The outside view (docs/foresight.md section 5.6): the organisation's finished projects, counts and a range only.
        outside: (await tx.execute<{ v: OutsideView | null }>(sql`select app.outside_view(${input.projectId}) as v`)).rows[0]?.v ?? null,
        budget: await readBudgetSummary(tx, input.projectId),
        money: { currency: run.read.raw.project.currency.trim(), digits: currencyDigits(run.read.raw.project.currency.trim()) },
      };
    });
  }),

  /**
   * The project's confidence trend on Run → Commitments, for the managers only (section 5.5;
   * decision E39): each week, how many commitments' latest check-in is at risk or will miss. Counts
   * and weeks only. Every other reader is refused: team members, the sponsor, client and vendor
   * representatives and observers.
   */
  trend: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const data = await loadCommitments(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      if (!data) throw notAllowed();
      const assigned = data.commitments;
      const trend = confidenceTrend({
        today: data.snapshot.today,
        weekStartsOn: weekStartOf(data.calendar.workingWeekdays),
        commitments: assigned.map((c) => ({
          // The day it was done, never the day the plan had it finish; done with no day recorded, it is done by today.
          doneOn: c.kept ? (c.doneOn ?? data.snapshot.today) : null,
          checkins: data.checkins.filter((k) => k.taskId === c.taskId).map((k) => ({ owner: k.personId, on: k.checkedOn, at: k.createdAt, confidence: k.confidence })),
        })),
      });
      return { today: data.snapshot.today, ...trend };
    }),
  ),

  /**
   * What Report's home says besides the status, for the managers: how many reports wait for their
   * approval and when the next is due (section 4.1). For a client's or vendor's representative: how
   * many reports have been sent to their party. Nothing for anyone else, whose Report sentence is the
   * status's.
   */
  reportHome: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const who = (
        await tx.execute<{ manages: boolean; role: string | null; party: string | null }>(
          sql`select app.manages_project(${input.projectId}) as manages, app.project_role(${input.projectId})::text as role,
                     (select pa.name from party pa where pa.id = app.guest_party(${input.projectId})) as party`,
        )
      ).rows[0]!;
      if (who.manages) {
        const waiting = (await tx.execute<{ n: number }>(sql`select count(*)::int as n from outgoing where project_id = ${input.projectId} and kind = 'report' and status = 'draft'`)).rows[0]!.n;
        const rules = (await tx.execute<{ n: number }>(sql`select count(*)::int as n from due_rule where project_id = ${input.projectId} and kind = 'report' and status = 'active'`)).rows[0]!.n;
        let nextDue: string | null = null;
        if (rules > 0) {
          const due = await loadDue(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
          const dates = due.rules
            .filter((r) => r.kind === 'report')
            .flatMap((r) => occurrences(r, due.ctx, ALL_DATES))
            .filter((o) => o.on !== null && o.on >= due.today && o.state !== 'marked')
            .map((o) => o.on!)
            .sort();
          nextDue = dates[0] ?? null;
        }
        return { kind: 'managers' as const, waiting, nextDue };
      }
      if ((who.role === 'client_rep' || who.role === 'vendor_rep') && who.party) {
        const sent = (await tx.execute<{ n: number }>(sql`select count(*)::int as n from app.shared_outgoing(${input.projectId}) s where s.kind = 'report'`)).rows[0]!.n;
        return { kind: 'party' as const, party: who.party, sent };
      }
      return { kind: 'none' as const };
    }),
  ),
});
