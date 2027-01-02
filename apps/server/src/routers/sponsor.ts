/**
 * The sponsor's home (docs/reports-and-sponsor.md section 11): the status with its note, the
 * milestones done and next, budget against work done as totals, and what the project manager needs
 * from the sponsor, each answered with a one-line reason. The top three risks come from the risk
 * register as the sponsor already reads it, and "Since you last looked" is its own route. The home
 * draws no health ring and holds no one's check-in or confidence: the status reaches the sponsor
 * through `app.project_status`, the budget through `app.budget_summary`.
 *
 * The project manager and co-manager read the same home as the sponsor reads it, from the same
 * functions, on Report → What the sponsor sees: the status in the sponsor's words, and the questions
 * the sponsor has been asked. Nobody else reads it.
 */
import { calendarFor, contractDates, finishOf, milestoneDates, moveInputOf, needsReason, type AgileFinishForecast, type DayOff, type MilestoneDates, type ProjectStatus, type SponsorQuestion } from '@almodeer/domain';
import { moveUnfinishedWork } from '@almodeer/schedule';
import { sql, withContext, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { askedBackOn } from '../decisions/askedBack';
import { mustReadDecision, optionsOf } from '../decisions/load';
import { evidenceFor } from '../decisions/record';
import { daysOff } from '../living/daysOff';
import { todayOf } from '../living/load';
import { dayOrNone, projectClock } from '../plan/clock';
import { refreshStatus, type StatusRun } from '../status/pipeline';
import { composeStatus } from '../status/view';
import { readBudgetSummary } from './status';
import { dueToMe } from '../benefits/load';

const projectInput = z.object({ projectId: z.uuid() });
const notAllowed = () => new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });

/**
 * A milestone as block 2 reads it: its dates with what each rests on (`milestoneDates` in
 * packages/domain/src/finish.ts), the day it was done or the contract's date and when it is expected.
 */
export interface MilestoneView extends MilestoneDates {
  id: string;
  name: string;
  key: boolean;
  /** The contract's own day, where that is a day off and `due` the last working day before it, and the sponsor may read the clause. */
  off?: DayOff;
}

/**
 * Block 2: every milestone of the Schedule, done or open, with its due date and source, both dates while
 * the contract gives two, and when it is expected: if the rest goes to plan (unfinished work moved to after
 * today, section 6.1), and for the key date and a release's milestone at the pace so far too, from the same
 * run as the status. `off`: the contract's own day behind a due date, by its task.
 */
export function milestonesOf(run: StatusRun, off: ReadonlyMap<string, DayOff> = new Map()): MilestoneView[] {
  const evidence = run.read.evidence;
  const { forecast } = run.result;
  const calendar = calendarFor(evidence.schedule);
  const moved = moveUnfinishedWork(moveInputOf(evidence.schedule, run.day, calendar));
  const dates = new Map(contractDates(evidence, forecast, moved).map((d) => [d.taskId, d]));
  const names = new Map(evidence.schedule.tasks.map((t) => [t.id, t]));
  const accepted = new Set(evidence.accepted);
  const released = 'agile' in forecast ? (forecast as AgileFinishForecast).agile.releases : [];
  const releases = new Map(released.flatMap((r) => (r.milestoneId ? [[r.milestoneId, r.likely] as const] : [])));
  const finish = finishOf(forecast);
  return moved.after.tasks
    .filter((t) => t.milestone && !t.summary)
    .map((t) => {
      const task = names.get(t.id)!;
      const date = dates.get(t.id);
      const key = forecast.key?.taskId === t.id;
      return {
        id: t.id,
        name: task.name,
        key,
        ...(off.has(t.id) && !date?.other ? { off: off.get(t.id)! } : {}),
        ...milestoneDates(
          {
            done: date?.met ?? (task.percentComplete >= 100 || (task.owedToParty && accepted.has(t.id))),
            doneOn: task.finishedOn ?? null,
            deliveredOn: task.deliveredOn,
            deliveredTo: task.deliveredTo,
            due: date?.due ?? task.deadline,
            source: date?.source ?? task.deadlineSource,
            other: date?.other ?? null,
            moved: t.finish,
            unlinked: !!date && !date.met && !date.delivered && date.expected === null,
            release: releases.get(t.id) ?? null,
            finish: key ? finish : null,
          },
          run.day,
        ),
      };
    })
    .sort((a, b) => placed(a).localeCompare(placed(b)) || a.name.localeCompare(b.name));
}

/** Where a milestone falls in the list: the day it was done, or delivered and waits, else when it is expected, else its due date. */
const placed = (m: MilestoneView) => m.doneOn ?? m.delivered?.on ?? m.restToPlan ?? m.atPace ?? m.due ?? '';

/** A question the project manager asked the sponsor, as block 5 shows it, and as the sponsor's lines across projects carry it. */
export type AskView = SponsorQuestion;

/** The questions addressed to the project's sponsor and still open, the earliest "decide by" first. */
export async function asksOf(tx: Tx, projectId: string, today: string): Promise<AskView[]> {
  const clock = await projectClock(tx, projectId, today);
  const rows = (
    await tx.execute<{ id: string; version: number; asks: AskView['asks']; question: string; context: string | null; decide_by: string | null }>(
      sql`select d.id, d.version, d.asks, d.question, d.context, d.decide_by::text
          from decision d
          where d.project_id = ${projectId} and d.asked_at is not null and d.status = 'open'
            and app.is_project_sponsor(d.addressed_to_person_id, d.project_id)
          order by d.decide_by nulls last, d.asked_at, d.id`,
    )
  ).rows;
  const back = rows.length ? await askedBackOn(tx, projectId, today) : null;
  const out: AskView[] = [];
  for (const r of rows) {
    const row = await mustReadDecision(tx, r.id);
    out.push({ id: r.id, version: r.version, asks: r.asks, question: r.question, why: r.context, decideBy: r.decide_by, late: r.decide_by !== null && r.decide_by < today, remindedOn: dayOrNone(clock, row.reminded_at), askedBack: back?.get(r.id) ?? null, options: optionsOf(row) });
  }
  return out;
}

/** The project manager by name, whom block 5's heading names. */
async function managerName(tx: Tx, projectId: string): Promise<string | null> {
  return (
    (
      await tx.execute<{ name: string }>(
        sql`select coalesce(pe.name, u.name) as name from project_member m join app_user u on u.id = m.user_id left join person pe on pe.id = m.person_id
            where m.project_id = ${projectId} and m.role = 'manager' order by m.created_at limit 1`,
      )
    ).rows[0]?.name ?? null
  );
}

/** Who reads this project's sponsor's home: the sponsor themselves, or the managers' preview of it. */
async function homeReader(tx: Tx, projectId: string): Promise<'sponsor' | 'preview' | null> {
  const row = (await tx.execute<{ manages: boolean; role: string | null }>(sql`select app.manages_project(${projectId}) as manages, app.project_role(${projectId})::text as role`)).rows[0];
  if (row?.manages) return 'preview';
  return row?.role === 'sponsor' ? 'sponsor' : null;
}

/** The order of the short list: off track, then at risk, then on track. */
const WORST: Record<ProjectStatus, number> = { off_track: 0, at_risk: 1, on_track: 2 };

export const sponsorRouter = router({
  /**
   * The sponsor's projects, worst first (section 11.4): off track, then at risk, then on track; then
   * the nearest contract finish date; then the name. Each with its status, its likely finish against
   * the contract date, and how many questions wait for the sponsor. For the short list's "Waiting for
   * your decision" (docs/one-today.md section 5.6; decision E134), each also gives the questions
   * themselves, which it reads to count them, and the values due on the benefits the sponsor owns,
   * archived projects included (decision E142). No one's check-in is among them.
   */
  projects: orgProcedure.query(async ({ ctx }) => {
    const projects = await ctx.run(
      async (tx) =>
        (
          await tx.execute<{ id: string; name: string; code: string; finishes_on: string | null; archived_on: string | null; identity: number }>(
            sql`select p.id, p.name, p.code, p.finishes_on::text, p.archived_on::text, p.identity from project p join project_member m on m.project_id = p.id
                where m.user_id = app.user_id() and m.role = 'sponsor' and p.org_id = app.org_id() order by p.name, p.id`,
          )
        ).rows,
    );
    const rows = [];
    for (const p of projects) {
      const run = await refreshStatus(ctx.db, ctx.orgId, ctx.userId, p.id, ctx.config.ALMODEER_TODAY);
      const row = await withContext(ctx.db, { userId: ctx.userId, orgId: ctx.orgId }, async (tx) => {
        const view = await composeStatus(tx, p.id, run, ctx.config.ALMODEER_TODAY);
        if (!view) return null;
        const today = await todayOf(tx, p.id, ctx.config.ALMODEER_TODAY);
        const asks = await asksOf(tx, p.id, today);
        const contract = view.forecast?.contract ?? (p.finishes_on ? { date: p.finishes_on, source: null } : null);
        return {
          id: p.id,
          name: p.name,
          code: p.code,
          identity: p.identity,
          status: view.status,
          shown: view.shown,
          since: view.since,
          /** When it finishes, each date with what it rests on; the day it finished once it has (packages/domain `finishOf`). */
          finish: view.forecast ? finishOf({ ...view.forecast, contract }) : null,
          updated: view.updated,
          timeZone: view.timeZone,
          contract: contract?.date ?? null,
          waiting: asks.length,
          asks,
          due: await dueToMe(tx, p.id, today),
          // An archived project leaves the worst-first list and sits under Archived (docs/knowledge-and-archive.md section 3.1).
          archivedOn: p.archived_on,
        };
      });
      if (row) rows.push(row);
    }
    return rows.sort(
      (a, b) => WORST[a.status] - WORST[b.status] || (a.contract ?? '9999-12-31').localeCompare(b.contract ?? '9999-12-31') || a.name.localeCompare(b.name),
    );
  }),

  /**
   * One project's home as the sponsor reads it: the status in the sponsor's words with the note,
   * the milestones, the budget's totals and what the project manager needs from them. The managers
   * read the same, as the sponsor reads it, for Report → What the sponsor sees.
   */
  home: orgProcedure.input(projectInput).query(async ({ ctx, input }) => {
    const reader = await ctx.run((tx) => homeReader(tx, input.projectId));
    if (!reader) throw notAllowed();
    const run = await refreshStatus(ctx.db, ctx.orgId, ctx.userId, input.projectId, ctx.config.ALMODEER_TODAY);
    return ctx.run(async (tx) => {
      const status = await composeStatus(tx, input.projectId, run, ctx.config.ALMODEER_TODAY, 'sponsor');
      if (!status || !run) throw notAllowed();
      const { schedule } = run.read.evidence;
      return {
        preview: reader === 'preview',
        today: run.day,
        status,
        milestones: milestonesOf(run, await daysOff(tx, input.projectId, schedule.tasks, calendarFor(schedule), 'sponsor')),
        budget: await readBudgetSummary(tx, input.projectId),
        asks: await asksOf(tx, input.projectId, run.day),
        managerName: await managerName(tx, input.projectId),
        sponsorName: status.sponsorName,
      };
    });
  }),

  /**
   * The sponsor answers a question addressed to them (section 11.2): approve or decline, take it on
   * or send it back with guidance, or choose one of a decision's options, each with a reason of one
   * line; an approval alone may go without one. `app.decide_decision` lets only the person addressed
   * answer, and refuses a reason that runs over more than one line; nothing else in the project changes.
   */
  answer: orgProcedure
    .input(z.object({ id: z.uuid(), version: z.number().int(), optionId: z.string().min(1).max(64), reason: z.string().trim().min(1).max(500).nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const row = await mustReadDecision(tx, input.id);
        const role = (await tx.execute<{ role: string | null }>(sql`select app.project_role(${row.project_id})::text as role`)).rows[0]?.role;
        if (role !== 'sponsor') throw notAllowed();
        if (input.reason === null && needsReason(row.asks, input.optionId)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'reasonNeeded' });
        if (input.reason !== null && /[\r\n\u2028\u2029]/.test(input.reason)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'oneLineReason' });
        const today = await todayOf(tx, row.project_id, ctx.config.ALMODEER_TODAY);
        const evidence = await evidenceFor(tx, row, ctx.userId, today, ctx.config.ALMODEER_TODAY);
        const version = (
          await tx.execute<{ v: number }>(
            sql`select app.decide_decision(${row.id}, ${input.version}, ${input.optionId}, ${input.reason}, '{}'::uuid[], null::date, null::date,
                                           ${JSON.stringify(evidence)}::jsonb, ${today}::date) as v`,
          )
        ).rows[0]!.v;
        return { version };
      }),
    ),
});
