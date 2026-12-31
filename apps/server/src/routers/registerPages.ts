/**
 * What the register pages of Plan read besides each register's own list (docs/spaces-and-registers.md
 * sections 3.3, 6 and 14): which views hold something the reader may read, so a page or a view is
 * offered only then; the dates of the communication plan's messages, which come from step 3a's
 * contract rules and so only the managers read; the links between the records a reader may read,
 * with the names of what they join; the confirmed deliverables with their delivery and acceptance;
 * and the signed link that downloads a register as Excel, Word or PDF. Row-level security decides
 * every row; nothing here reads a draft for anyone but the managers.
 */
import { attachedCriteria, occurrences, suggestedMilestone, unattachedCriteria, waitsForEvent, type DueRule, type ItemFields } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { projectToday } from '../commitments/load';
import { clauseOf, currentFacts, loadDue, todayOf } from '../living/load';
import { registerRole } from '../registers/load';
import { MOST_CHOSEN, REGISTER_EXPORTS, REGISTER_EXPORT_FORMATS, chosenParam, isEntryExport, registerExportPath, sharesOutside } from '../registers/exportNames';
import { signLink } from '../transfer/links';

const projectInput = z.object({ projectId: z.uuid() });

/** The views a register page offers, each offered to someone other than the managers only while it holds something they may read. */
export const REACH_VIEWS = ['deliverables', 'benefits', 'risks', 'raid', 'issues', 'assumptions', 'dependencies', 'register', 'communication', 'lessons', 'responsibilities'] as const;
export type ReachView = (typeof REACH_VIEWS)[number];

/** A year ahead is far enough to find the next date of any rule the contract sets. */
const AHEAD_DAYS = 366;

const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** The first date a rule gives after today, or null when it gives none (a rule that runs from an event, or one with no date yet). */
export function nextDateOf(rule: DueRule, ctx: Parameters<typeof occurrences>[1], today: string): string | null {
  const dated = occurrences(rule, ctx, { from: addDays(today, 1), to: addDays(today, AHEAD_DAYS) }).filter((o) => o.on !== null && o.on > today);
  return dated[0]?.on ?? null;
}

async function exists(tx: Tx, query: ReturnType<typeof sql>): Promise<boolean> {
  return (await tx.execute(query)).rows.length > 0;
}

export const registerPagesRouter = router({
  /**
   * Which views hold something the reader may read: every view for the managers, empty or not; for a
   * team member or the sponsor, the views with a confirmed row row-level security lets them read; for
   * anyone else none.
   */
  reach: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const role = await registerRole(tx, input.projectId);
      const none = Object.fromEntries(REACH_VIEWS.map((v) => [v, false])) as Record<ReachView, boolean>;
      if (!role) return { views: none };
      if (role === 'manager') return { views: Object.fromEntries(REACH_VIEWS.map((v) => [v, true])) as Record<ReachView, boolean> };
      const kinds = new Set(
        (
          await tx.execute<{ kind: string }>(
            sql`select distinct kind::text as kind from register_entry where project_id = ${input.projectId} and state = 'confirmed'`,
          )
        ).rows.map((r) => r.kind),
      );
      const p = input.projectId;
      return {
        views: {
          deliverables: await exists(tx, sql`select 1 from quality_check where project_id = ${p} and state = 'confirmed' limit 1`),
          benefits: kinds.has('benefit'),
          risks: kinds.has('risk'),
          raid: ['risk', 'assumption', 'issue', 'dependency'].some((k) => kinds.has(k)),
          issues: kinds.has('issue'),
          assumptions: kinds.has('assumption'),
          dependencies: kinds.has('dependency'),
          // A team member reads no stakeholder row (decision E37); the sponsor reads them through the shared view.
          register: role === 'sponsor' && (await exists(tx, sql`select 1 from app.shared_stakeholders(${p}) limit 1`)),
          communication: await exists(tx, sql`select 1 from communication_item where project_id = ${p} and state = 'confirmed' limit 1`),
          lessons: kinds.has('lesson'),
          responsibilities: await exists(tx, sql`select 1 from raci_assignment where project_id = ${p} and state = 'confirmed' limit 1`),
        } satisfies Record<ReachView, boolean>,
      };
    }),
  ),

  /**
   * The dates of the communication plan, for the managers: each message that answers a confirmed
   * obligation with a step 3a rule takes that rule's next date, and a message whose rule runs from an
   * event is a notice, as is one that says so itself while no rule is confirmed. `nextReport` is the soonest next date of a report, which "Still likely"
   * proposes as a risk's next review. Anyone else gets nothing: the contract's rules are the managers'.
   */
  messageDates: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const role = await registerRole(tx, input.projectId);
      type Dates = Record<string, { nextOn: string | null; notice: boolean; obligationFactId: string | null }>;
      if (role !== 'manager') return { managed: false, today: null as string | null, dates: {} as Dates, nextReport: null as string | null, obligations: [] as { factId: string; label: string; clause: string | null; file: string | null }[] };
      const due = await loadDue(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY);
      const items = (
        await tx.execute<{ id: string; obligation_fact_key: string | null; kind: string | null; frequency: string | null; state: string }>(
          sql`select id, obligation_fact_key, kind, frequency, state::text as state from communication_item where project_id = ${input.projectId} and state <> 'set_aside'`,
        )
      ).rows;
      const dates: Dates = {};
      let nextReport: string | null = null;
      for (const item of items) {
        const rule = item.obligation_fact_key ? due.rules.find((r) => r.status === 'active' && r.fact?.key === item.obligation_fact_key) : undefined;
        const notice = rule ? rule.mode === 'on_event' : waitsForEvent(item.frequency);
        const nextOn = rule && !notice ? nextDateOf(rule, due.ctx, due.today) : null;
        dates[item.id] = { nextOn, notice, obligationFactId: item.obligation_fact_key ? (due.facts.find((f) => f.key === item.obligation_fact_key)?.id ?? null) : null };
        // Only a confirmed report proposes a review date: a draft is not yet part of the plan.
        if (item.state === 'confirmed' && item.kind === 'report' && nextOn && (nextReport === null || nextOn < nextReport)) nextReport = nextOn;
      }
      // The confirmed obligations a message may answer, by their label and clause, for a manager adding or correcting one.
      const obligations = due.facts.filter((f) => f.kind === 'obligation').map((f) => ({ factId: f.id, label: f.link.label, clause: clauseOf(f), file: f.file }));
      return { managed: true, today: due.today as string | null, dates, nextReport, obligations };
    }),
  ),

  /**
   * The next date of a progress report, which a risk owner's "Still likely" moves the next review to
   * (section 6.2): for everyone with a register role, through app.next_report_date, which gives that
   * one date and nothing of the contract's rules behind it; null for anyone else, or when no report
   * has a date the database can give.
   */
  nextReport: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const today = await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      if (!today) return { on: null as string | null };
      const row = (await tx.execute<{ on: string | null }>(sql`select app.next_report_date(${input.projectId}, ${today})::text as on`)).rows[0];
      return { on: row?.on ?? null };
    }),
  ),

  /**
   * The clauses each register row quotes, by number only, for the managers, who alone read the
   * contract's words (section 16): the full table and the exports name sources this way, never by quote.
   */
  clauses: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const role = await registerRole(tx, input.projectId);
      if (role !== 'manager') return { clauses: {} as Record<string, string[]> };
      const rows = (
        await tx.execute<{ subject_id: string; clause_ref: string | null }>(
          sql`select c.subject_id, p.clause_ref from citation c join passage p on p.id = c.passage_id
              where c.subject_type in ('register_entry', 'stakeholder', 'communication_item')
                and c.subject_id in (select id from register_entry where project_id = ${input.projectId}
                                     union all select id from stakeholder where project_id = ${input.projectId}
                                     union all select id from communication_item where project_id = ${input.projectId})
              order by p.ordinal, c.start_offset`,
        )
      ).rows;
      const clauses: Record<string, string[]> = {};
      for (const r of rows) {
        if (!r.clause_ref) continue;
        const list = (clauses[r.subject_id] ??= []);
        if (!list.includes(r.clause_ref)) list.push(r.clause_ref);
      }
      return { clauses };
    }),
  ),

  /**
   * The links between records the reader may read both ends of (row-level security on record_link),
   * with what each end is called: an entry's number and title, a task's name, a deliverable's label.
   */
  links: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const role = await registerRole(tx, input.projectId);
      if (!role) return { links: [] };
      const rows = (
        await tx.execute<{
          id: string; relation: string; from_type: string; from_id: string | null; from_fact_label: string | null; to_type: string; to_id: string | null; to_fact_label: string | null;
        }>(
          sql`select id, relation, from_type, from_id, from_fact_label, to_type, to_id, to_fact_label from record_link
              where project_id = ${input.projectId} order by created_at, id`,
        )
      ).rows;
      const entryIds = rows.flatMap((r) => [r.from_type === 'register_entry' ? r.from_id : null, r.to_type === 'register_entry' ? r.to_id : null]).filter((x): x is string => !!x);
      const taskIds = rows.flatMap((r) => [r.from_type === 'plan_task' ? r.from_id : null, r.to_type === 'plan_task' ? r.to_id : null]).filter((x): x is string => !!x);
      const [linkedEntries, linkedTasks] = await Promise.all([
        tx.execute<{ id: string; kind: string; number: number | null; title: string; state: string }>(
          sql`select id, kind::text as kind, number, title, state::text as state from register_entry where id = any(${sql.param(entryIds)}::uuid[])`,
        ),
        tx.execute<{ id: string; name: string }>(sql`select id, name from plan_task where id = any(${sql.param(taskIds)}::uuid[])`),
      ]);
      const entries = new Map(linkedEntries.rows.map((e) => [e.id, e]));
      const tasks = new Map(linkedTasks.rows.map((t) => [t.id, t.name]));
      const end = (type: string, id: string | null, factLabel: string | null) => {
        if (type === 'deliverable') return { type, id: null, label: factLabel ?? '' };
        if (type === 'plan_task') return { type, id, label: id ? (tasks.get(id) ?? null) : null };
        if (type === 'register_entry') {
          const e = id ? entries.get(id) : undefined;
          // A draft at the other end is the managers' alone, and never counts as an entry elsewhere.
          return e && e.state === 'confirmed' ? { type, id, label: e.title, kind: e.kind, number: e.number } : { type, id, label: null };
        }
        return { type, id, label: null };
      };
      return {
        links: rows
          .map((r) => ({ id: r.id, relation: r.relation, from: end(r.from_type, r.from_id, r.from_fact_label), to: end(r.to_type, r.to_id, r.to_fact_label) }))
          .filter((l) => l.from.label !== null && l.to.label !== null),
      };
    }),
  ),

  /**
   * The confirmed deliverables, for the managers, each with the Schedule task that delivers it (the
   * task its contract rule follows, or the task a manager linked it to) and that task's delivery and
   * acceptance from step 3a. Delivery and acceptance stay the managers' (docs/architecture.md 4.1):
   * anyone else reads the checklist's checks alone. With them, the confirmed acceptance criteria tied to
   * none of the deliverables (`unattachedCriteria`), each with its clause: the checklist lists them for
   * a manager to tie to one, and never leaves them out without a word.
   */
  deliverables: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const role = await registerRole(tx, input.projectId);
      if (role !== 'manager') return { managed: false, today: null as string | null, deliverables: [], unattached: [] };
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const all = await currentFacts(tx, input.projectId);
      const facts = all.filter((f) => f.kind === 'deliverable');
      const tied = new Set(
        (await tx.execute<{ id: string }>(sql`select criterion_fact_id as id from quality_check where project_id = ${input.projectId} and criterion_fact_id is not null and state = 'confirmed'`)).rows.map((q) => q.id),
      );
      const named = facts.map((f) => ({ id: f.id, fields: f.item.fields as ItemFields<'deliverable'> }));
      const criteria = all.filter((f) => f.kind === 'acceptance_criterion').map((f) => ({ id: f.id, fields: f.item.fields as ItemFields<'acceptance_criterion'>, clause: clauseOf(f) }));
      const unattached = unattachedCriteria(named, criteria, tied);
      const withCriteria = new Set(attachedCriteria(named, criteria).map((c) => c.deliverableFactId));
      const rules = (
        await tx.execute<{ fact_fact_key: string; anchor_task_id: string | null }>(
          sql`select fact_fact_key, anchor_task_id from due_rule where project_id = ${input.projectId} and status = 'active' and fact_fact_key is not null`,
        )
      ).rows;
      const linked = (
        await tx.execute<{ fact_key: string; task_id: string }>(
          sql`select coalesce(from_fact_key, to_fact_key) as fact_key, case when from_type = 'plan_task' then from_id else to_id end as task_id
              from record_link where project_id = ${input.projectId}
                and ((from_type = 'deliverable' and to_type = 'plan_task') or (from_type = 'plan_task' and to_type = 'deliverable'))`,
        )
      ).rows;
      const acceptances = new Map(
        (
          await tx.execute<{ task_id: string; task_name: string; delivered_on: string; review_due: string | null; status: string; accepted_on: string | null; deemed_on: string | null; answered_by: string | null }>(
            sql`select a.task_id, t.name as task_name, a.delivered_on::text, a.review_due::text, a.status::text, a.accepted_on::text, a.deemed_on::text, u.name as answered_by
                from acceptance a join plan_task t on t.id = a.task_id left join app_user u on u.id = a.answered_by where a.project_id = ${input.projectId}`,
          )
        ).rows.map((a) => [a.task_id, a]),
      );
      const tasks = (
        await tx.execute<{ id: string; name: string; deadline: string | null; alt_deadline: string | null; milestone: boolean }>(
          sql`select t.id, t.name, t.deadline::text, t.alt_deadline::text, t.duration = 0 and not exists (select 1 from plan_task c where c.parent_id = t.id) as milestone from plan_task t where t.project_id = ${input.projectId} order by t.position, t.id`,
        )
      ).rows;
      const taskNames = new Map(tasks.map((t) => [t.id, t.name]));
      const milestones = tasks.filter((t) => t.milestone);
      return {
        managed: true,
        today,
        deliverables: facts.map((f) => {
          const taskId = linked.find((l) => l.fact_key === f.key)?.task_id ?? rules.find((r) => r.fact_fact_key === f.key)?.anchor_task_id ?? null;
          const a = taskId ? acceptances.get(taskId) : undefined;
          const near = taskId ? null : suggestedMilestone(f.link.label, milestones);
          return {
            factId: f.id,
            key: f.key,
            label: f.link.label,
            /** The contract ties an acceptance criterion to it by name, whether or not a check carries it yet. */
            hasCriteria: withCriteria.has(f.id),
            taskId,
            taskName: taskId ? (taskNames.get(taskId) ?? null) : null,
            /** The milestone it would hang on, by its name, until a person links it to one, with both its dates where the contract gives two. */
            suggested: near ? { taskId: near.id, name: near.name, due: near.deadline, or: near.alt_deadline } : null,
            deliveredOn: a?.delivered_on ?? null,
            reviewEnds: a?.review_due ?? null,
            acceptedOn: a ? (a.status === 'accepted' ? a.accepted_on : a.status === 'deemed' ? a.deemed_on : null) : null,
            acceptedBy: a ? (a.status === 'accepted' ? (a.answered_by ?? null) : null) : null,
            bySilence: a?.status === 'deemed',
          };
        }),
        unattached: unattached.map((c) => ({ factId: c.id, criterion: c.fields.criterion.trim(), clause: c.clause })),
      };
    }),
  ),

  /**
   * A five-minute link to a register as Excel, Word or PDF, in English or Arabic, for anyone who may
   * read it. "Only entries safe to share outside" is the project manager's choice, and never for the
   * stakeholder register, the responsibility matrix or the quality checklist, whose rows are always
   * internal. The route checks access again. `entryIds` are the entries someone chose, for a register
   * of entries: the file then holds those of them the person may read, and says that it is not all of it.
   */
  exportLink: orgProcedure
    .input(
      projectInput.extend({
        register: z.enum(REGISTER_EXPORTS),
        format: z.enum(REGISTER_EXPORT_FORMATS),
        language: z.enum(['en', 'ar']),
        externalOnly: z.boolean(),
        entryIds: z.array(z.uuid()).min(1).max(MOST_CHOSEN).nullable().default(null),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const role = await registerRole(tx, input.projectId);
        if (!role) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        if (input.register === 'stakeholders' && role === 'team') throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        if (input.externalOnly) {
          const pm = (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${input.projectId}) as ok`)).rows[0]?.ok;
          if (!pm || !sharesOutside(input.register)) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
        }
        if (input.entryIds && !isEntryExport(input.register)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
        const params = { f: input.format, l: input.language, x: input.externalOnly ? '1' : '0', ...(input.entryIds ? { i: chosenParam(input.entryIds) } : {}) };
        return { url: signLink(ctx.config.FILE_SIGNING_SECRET, registerExportPath(input.projectId, input.register), params, { userId: ctx.userId, orgId: ctx.orgId }) };
      }),
    ),
});
