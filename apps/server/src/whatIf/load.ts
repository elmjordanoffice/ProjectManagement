/**
 * Everything What if reads of a project (docs/foresight.md section 6), read by a manager of the
 * project under their own row-level security: the Schedule and its baseline as the status rule reads
 * them, the pace so far from step 3c's finish forecast and its chances from the progress history, each
 * task's people and the party it is owed to, the confirmed dependencies and assumptions with the task
 * each is linked to, the client's duties, the instalments and the payment period of "About the
 * contract", the budget's lines and forecast to completion, the confirmed delay penalties with the
 * milestone each counts from, and the contract's duties dated from a task. The engine
 * (packages/domain/src/whatIf.ts) works the scenario out from it, here and in the app alike.
 */
import { sql, type Tx } from '@almodeer/db';
import { calendarFor, dueUnitFromQuote, finishedOf, finishForecast, finishOf, likelySchedule, moveInputOf, paceSoFar, percentOf, type FinishForecast, type WhatIfPlan } from '@almodeer/domain';
import { moveUnfinishedWork } from '@almodeer/schedule';
import { TRPCError } from '@trpc/server';
import { readStatusEvidence } from '../status/evidence';
import { readBudgetSummary } from '../routers/status';
import { finishChancesOnce, readHistory } from '../status/replay';

/** The parties on our side: a task owed to any other is owed to a party. */
const OUR_SIDE = new Set(['internal', 'sponsor']);

type Fact = { id: string; kind: string; fields: Record<string, unknown>; clauses: (string | null)[]; quotes: string[] };

const clauseOf = (clauses: readonly (string | null)[], at: 'first' | 'last') => (at === 'first' ? clauses.find((c) => c) : [...clauses].reverse().find((c) => c)) ?? null;
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/**
 * The plan What if works on, as a manager reads it on the project's today. With `chances: false`
 * (where no result's chances are shown) the progress history is not read and the plan holds no chances.
 */
export async function readWhatIfPlan(tx: Tx, projectId: string, userId: string, today: string, pinned: string | undefined, options: { chances: boolean } = { chances: true }): Promise<WhatIfPlan> {
  const read = await readStatusEvidence(tx, projectId, today, userId, pinned);
  if (!read) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  const schedule = read.evidence.schedule;

  // The status's own forecast, and the pace so far it measures, once on the plan as it is: the past does not change
  // with a scenario. Work in sprints or flow is laid out by its releases, so its pace is its step-by-step work's.
  const { agile } = read.evidence;
  const calendar = calendarFor(schedule);
  let forecast: FinishForecast;
  let pace: WhatIfPlan['pace'] = null;
  if (agile) {
    const likely = likelySchedule(schedule, agile, today).forecast;
    forecast = finishedOf(schedule, likely, calendar);
    if (likely.pace) pace = { doneHundredths: Math.round(likely.pace.doneDays * 100), plannedDays: likely.pace.plannedDays };
  } else {
    forecast = finishForecast(schedule, today);
    if (forecast.case === 'range') pace = paceSoFar(schedule, moveUnfinishedWork(moveInputOf(schedule, today, calendar)), today, calendar);
  }
  // The finish forecast's chances from the progress history, as the status pipeline works them out: the
  // stretches a scenario is replayed at (docs/foresight.md section 6.3), the pipeline's own answer while the
  // plan, the history and the day are the same. Work in sprints or flow has none here.
  const history = agile || !options.chances ? null : await readHistory(tx, projectId, today);
  const chances = history ? finishChancesOnce(schedule, history, forecast) : null;

  // People on each task, and the party outside the team each is owed to.
  const people: Record<string, { owners: string[]; owedTo: string | null }> = {};
  for (const r of (
    await tx.execute<{ id: string; owners: string[] | null; owed_to: string | null; owed_kind: string | null }>(
      sql`select t.id, (select array_agg(pe.name order by pe.name) from task_assignment a join person pe on pe.id = a.person_id where a.task_id = t.id) as owners,
                 pa.name as owed_to, pa.kind::text as owed_kind
          from plan_task t left join party pa on pa.id = t.owed_to_party_id where t.project_id = ${projectId}`,
    )
  ).rows) {
    people[r.id] = { owners: r.owners ?? [], owedTo: r.owed_kind && !OUR_SIDE.has(r.owed_kind) ? r.owed_to : null };
  }

  // Confirmed dependencies and assumptions still open, each with the first task it is linked to.
  const entries = (
    await tx.execute<{ id: string; kind: 'dependency' | 'assumption'; title: string; fields: Record<string, unknown>; task_id: string | null }>(
      sql`select e.id, e.kind::text as kind, e.title, e.fields,
                 (select coalesce(case when l.from_type = 'plan_task' then l.from_id end, case when l.to_type = 'plan_task' then l.to_id end)
                  from record_link l
                  where l.project_id = e.project_id and ((l.from_id = e.id and l.to_type = 'plan_task') or (l.to_id = e.id and l.from_type = 'plan_task'))
                  order by l.created_at limit 1) as task_id
          from register_entry e
          where e.project_id = ${projectId} and e.kind in ('dependency', 'assumption') and e.state = 'confirmed' and e.status = 'open'
          order by e.kind, e.number nulls last, e.created_at`,
    )
  ).rows;
  const dependencies = entries.filter((e) => e.kind === 'dependency').map((e) => ({ id: e.id, title: e.title, taskId: e.task_id, neededBy: str(e.fields.neededBy) }));
  const assumptions = entries.filter((e) => e.kind === 'assumption').map((e) => ({ id: e.id, title: e.title, taskId: e.task_id, verifyBy: str(e.fields.confirmBy) }));

  // The contract's confirmed facts What if reads, with the clauses and quotes they rest on.
  const facts = (
    await tx.execute<Fact>(
      sql`select ci.id, ci.kind::text as kind, ci.fields,
                 coalesce((select array_agg(p.clause_ref order by p.ordinal, c.start_offset, c.id) from citation c join passage p on p.id = c.passage_id
                           where c.subject_type = 'contract_item' and c.subject_id = ci.id), '{}') as clauses,
                 coalesce((select array_agg(c.quote order by p.ordinal, c.start_offset, c.id) from citation c join passage p on p.id = c.passage_id
                           where c.subject_type = 'contract_item' and c.subject_id = ci.id), '{}') as quotes
          from contract_item ci
          where ci.project_id = ${projectId} and ci.review_status in ('confirmed', 'corrected') and ci.kind in ('payment_term', 'penalty', 'obligation')
          order by ci.ordinal, ci.created_at`,
    )
  ).rows;
  const clientDuties = facts
    .filter((f) => f.kind === 'obligation' && f.fields.owedBy === 'client')
    .map((f) => ({ id: f.id, label: str(f.fields.description) ?? '', clause: clauseOf(f.clauses, 'first') }));

  // "About the contract": the fee, its currency, and the payment period of the term it names.
  const setup = (
    await tx.execute<{ fee_minor: string | null; currency: string | null; minor_digits: number | null; pay_fact_id: string | null; pay_unit: 'calendar_days' | 'working_days' | null; client_party_id: string }>(
      sql`select fee_minor::text, currency, minor_digits, pay_fact_id, pay_unit, client_party_id from contract_setup where project_id = ${projectId}`,
    )
  ).rows[0];
  const fee = setup?.fee_minor ? BigInt(setup.fee_minor) : null;
  const payFact = setup?.pay_fact_id ? facts.find((f) => f.id === setup.pay_fact_id) : undefined;
  const days = payFact ? num(payFact.fields.daysToPay) : null;
  const unit = payFact && days !== null ? (dueUnitFromQuote(payFact.quotes.join(' '), days) ?? setup!.pay_unit) : null;
  const payPeriod = payFact && days !== null && unit ? { days, unit, clause: clauseOf(payFact.clauses, 'first') } : null;

  // Instalments: a share of the fee, paid on a milestone. The milestone is the one a delivery already
  // released it on, or the one whose name the payment term's trigger holds, as the contract words it.
  const milestones = schedule.tasks.filter((t) => t.duration === 0 && !schedule.tasks.some((c) => c.parentId === t.id));
  const released = new Map(
    (await tx.execute<{ pay_fact_id: string; task_id: string }>(sql`select pay_fact_id, task_id from acceptance where project_id = ${projectId} and pay_fact_id is not null`)).rows.map((r) => [
      r.pay_fact_id,
      r.task_id,
    ]),
  );
  const payments: WhatIfPlan['payments'][number][] = [];
  // Those the records give no milestone or no share for are named, so that silence is never read as "it does not move".
  const uncompared: string[] = [];
  // A term with no share and no amount, such as the days allowed to pay an invoice, is no instalment.
  const terms = facts.filter((x) => x.kind === 'payment_term' && (num(x.fields.percentage) !== null || num(x.fields.amount) !== null));
  for (const f of fee === null ? [] : terms) {
    const percentage = num(f.fields.percentage);
    const trigger = str(f.fields.trigger);
    const said = trigger?.toLowerCase() ?? '';
    const taskId = released.get(f.id) ?? milestones.find((m) => said === m.name.toLowerCase() || said.includes(m.name.toLowerCase()))?.id;
    if (percentage === null || !trigger || !taskId) {
      uncompared.push(trigger ?? clauseOf(f.clauses, 'first') ?? '');
      continue;
    }
    payments.push({ id: f.id, label: trigger, clause: clauseOf(f.clauses, 'first'), amountMinor: percentOf(fee!, percentage).minor.toString(), taskId });
  }

  // The confirmed delay penalties: a rate per week of the total fee, with its cap, counted from the milestone a manager named.
  const anchors = new Map(
    (await tx.execute<{ penalty_id: string; task_id: string }>(sql`select penalty_id, task_id from penalty_anchor where project_id = ${projectId}`)).rows.map((r) => [r.penalty_id, r.task_id]),
  );
  const owedToClient = schedule.tasks.filter((t) => t.duration === 0 && t.deadline && t.owedToParty).map((t) => t.id);
  const penalties: WhatIfPlan['penalties'][number][] = [];
  const delays = facts.filter((x) => x.kind === 'penalty' && x.fields.kind === 'delay' && x.fields.ratePer === 'week');
  for (const f of delays) {
    const rate = num(f.fields.ratePercent);
    const base = str(f.fields.rateBase)?.toLowerCase() ?? '';
    if (fee === null || rate === null || !base.includes('fee')) continue;
    const capPercent = num(f.fields.capPercent);
    const capAmount = num(f.fields.capAmount);
    const capMinor = capPercent !== null ? percentOf(fee, capPercent).minor.toString() : capAmount !== null && setup?.minor_digits != null ? (BigInt(Math.round(capAmount * 10 ** setup.minor_digits))).toString() : null;
    penalties.push({
      id: f.id,
      ratePercent: rate,
      baseMinor: fee.toString(),
      capMinor,
      rateClause: clauseOf(f.clauses, 'first'),
      capClause: capMinor === null ? null : clauseOf(f.clauses, 'last'),
      milestoneIds: owedToClient,
      anchorTaskId: anchors.get(f.id) ?? null,
    });
  }

  // The contract's duties dated from a task's start or finish, in days.
  const duties = (
    await tx.execute<{ id: string; label: string; clause: string | null; anchor: 'task_start' | 'task_finish'; anchor_task_id: string; offset_n: number; offset_unit: string; offset_direction: 'before' | 'after' }>(
      sql`select r.id, r.label,
                 (select p.clause_ref from citation c join passage p on p.id = c.passage_id
                  where c.id = r.citation_id or (c.subject_type = 'contract_item' and c.subject_id = r.fact_fact_id)
                  order by (c.id = r.citation_id) desc, c.start_offset limit 1) as clause,
                 r.anchor::text as anchor, r.anchor_task_id, r.offset_n, r.offset_unit::text as offset_unit, r.offset_direction::text as offset_direction
          from due_rule r
          where r.project_id = ${projectId} and r.anchor in ('task_start', 'task_finish') and r.anchor_task_id is not null and r.offset_n is not null
            and r.offset_unit in ('calendar_days', 'working_days') and r.offset_direction is not null
          order by r.label`,
    )
  ).rows.map((r) => ({
    id: r.id,
    label: r.label,
    clause: r.clause,
    taskId: r.anchor_task_id,
    from: r.anchor === 'task_start' ? ('start' as const) : ('finish' as const),
    days: r.offset_n,
    unit: r.offset_unit as 'calendar_days' | 'working_days',
    direction: r.offset_direction,
  }));

  const budget = await readBudgetSummary(tx, projectId);
  const lines = (await tx.execute<{ id: string; name: string; planned_minor: string }>(sql`select id, name, planned_minor::text from budget_line where project_id = ${projectId} order by created_at, name`)).rows;
  const forecastMinor = budget && budget.forecast.case !== 'no_lines' ? (budget.forecast.atRateMinor ?? budget.forecast.asBudgetedMinor).toString() : null;
  const currency = budget?.money.currency ?? setup?.currency?.trim() ?? null;
  const digits = budget?.money.digits ?? setup?.minor_digits ?? null;

  return {
    today,
    schedule,
    agile: agile ?? null,
    finish: finishOf(forecast),
    pace,
    chances,
    people,
    dependencies,
    assumptions,
    clientDuties,
    payments,
    unread: {
      payments: terms.length === 0 ? 'terms' : fee === null ? 'fee' : null,
      instalments: uncompared,
      penalties: penalties.length > 0 ? null : delays.length > 0 && fee === null ? 'fee' : 'none',
    },
    payPeriod,
    money: currency && digits !== null ? { currency, digits, forecastMinor } : null,
    lines: lines.map((l) => ({ id: l.id, name: l.name, plannedMinor: l.planned_minor })),
    penalties,
    duties,
  };
}
