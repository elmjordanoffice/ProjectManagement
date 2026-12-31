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
import {
  calendarFor,
  finishedOf,
  finishForecast,
  finishOf,
  likelySchedule,
  moveInputOf,
  paceSoFar,
  parseItem,
  percentOf,
  resolveFactLink,
  ruleLinkState,
  type ContractItemKind,
  type FinishForecast,
  type ItemFields,
  type WhatIfPlan,
} from '@almodeer/domain';
import { moveUnfinishedWork } from '@almodeer/schedule';
import { TRPCError } from '@trpc/server';
import { daysOff } from '../living/daysOff';
import { clauseOf, currentFacts, factLinkOf, linkFrom, namedNow, readRules, toDueRule } from '../living/load';
import { dueUnitOf } from '../living/payments';
import { citationsFor } from '../reading/shared';
import { readStatusEvidence } from '../status/evidence';
import { readBudgetSummary } from '../routers/status';
import { finishChancesOnce, readHistory } from '../status/replay';

/** The parties on our side: a task owed to any other is owed to a party. */
const OUR_SIDE = new Set(['internal', 'sponsor']);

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

  const off = Object.fromEntries(await daysOff(tx, projectId, schedule.tasks.filter((t) => !t.altDeadline), calendar));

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

  // The contract as it stands: what an earlier reading found and the newest doesn't is no longer in it. What was tied to a fact
  // before that reading is found again by its key, as everywhere (`resolveFactLink`).
  const facts = await currentFacts(tx, projectId);
  const ofKind = <K extends ContractItemKind>(kind: K) =>
    facts.flatMap((f) => (f.item.kind === kind ? [{ id: f.id, fields: f.item.fields as ItemFields<K>, clauses: f.spans.flatMap((s) => s.clause ?? []) }] : []));
  const clientDuties = ofKind('obligation')
    .filter((f) => f.fields.owedBy === 'client')
    .map((f) => ({ id: f.id, label: f.fields.description.trim(), clause: f.clauses[0] ?? null }));

  // "About the contract": the fee, its currency, and the payment period of the term it names.
  const setup = (
    await tx.execute<{
      fee_minor: string | null; currency: string | null; minor_digits: number | null; pay_unit: 'calendar_days' | 'working_days' | null;
      pay_fact_id: string | null; pay_fact_key: string | null; pay_fact_hash: string | null; pay_fact_label: string | null;
    }>(sql`select fee_minor::text, currency, minor_digits, pay_unit, pay_fact_id, pay_fact_key, pay_fact_hash, pay_fact_label from contract_setup where project_id = ${projectId}`)
  ).rows[0];
  const fee = setup?.fee_minor ? BigInt(setup.fee_minor) : null;
  const payLink = setup ? linkFrom(setup, 'pay') : null;
  const payFact = payLink ? resolveFactLink(payLink, facts).fact : null;
  const days = payFact?.item.kind === 'payment_term' ? payFact.item.fields.daysToPay : null;
  const payQuotes = payFact && days !== null ? ((await citationsFor(tx, 'contract_item', [payFact.id])).get(payFact.id) ?? []).map((q) => q.quote) : [];
  const unit = days !== null ? (dueUnitOf(payQuotes, days) ?? setup!.pay_unit) : null;
  const payPeriod = days !== null && unit ? { days, unit, clause: clauseOf(payFact) } : null;

  // Instalments: a share of the fee, paid on a milestone. The milestone is the one a delivery already
  // released it on, or the one whose name the payment term's trigger holds, as the contract words it.
  const milestones = schedule.tasks.filter((t) => t.duration === 0 && !schedule.tasks.some((c) => c.parentId === t.id));
  const deliveries = (
    await tx.execute<{ id: string; task_id: string }>(
      sql`select id, task_id, pay_fact_id, pay_fact_key, pay_fact_hash, pay_fact_label from acceptance where project_id = ${projectId} and pay_fact_id is not null order by delivered_on, id`,
    )
  ).rows;
  const pays = namedNow(deliveries, 'pay', facts);
  const released = new Map(deliveries.flatMap((d) => (pays.has(d.id) ? [[pays.get(d.id)!, d.task_id] as const] : [])));
  const payments: WhatIfPlan['payments'][number][] = [];
  // Those the records give no milestone or no share for are named, so that silence is never read as "it does not move".
  const uncompared: string[] = [];
  // A term with no share and no amount, such as the days allowed to pay an invoice, is no instalment.
  const terms = ofKind('payment_term').filter((x) => x.fields.percentage !== null || x.fields.amount !== null);
  for (const f of fee === null ? [] : terms) {
    const { percentage } = f.fields;
    const trigger = f.fields.trigger.trim();
    const said = trigger.toLowerCase();
    const taskId = released.get(f.id) ?? milestones.find((m) => said === m.name.toLowerCase() || said.includes(m.name.toLowerCase()))?.id;
    if (percentage === null || !trigger || !taskId) {
      uncompared.push(trigger || (f.clauses[0] ?? ''));
      continue;
    }
    payments.push({ id: f.id, label: trigger, clause: f.clauses[0] ?? null, amountMinor: percentOf(fee!, percentage).minor.toString(), taskId });
  }

  // The confirmed delay penalties: a rate per week of the total fee, with its cap, counted from the milestone a manager named.
  // Asked once, and still answered after a new reading that found the same penalty: the last answer counts.
  const anchors = new Map<string, string>();
  for (const a of (
    await tx.execute<{ penalty_id: string; task_id: string; fields: unknown; extracted_fields: unknown }>(
      sql`select a.penalty_id, a.task_id, ci.fields, ci.extracted_fields from penalty_anchor a join contract_item ci on ci.id = a.penalty_id where a.project_id = ${projectId} order by a.set_at, a.id`,
    )
  ).rows) {
    const { fact } = resolveFactLink(factLinkOf(a.penalty_id, parseItem('penalty', a.fields), a.extracted_fields ? parseItem('penalty', a.extracted_fields) : undefined), facts);
    if (fact) anchors.set(fact.id, a.task_id);
  }
  const owedToClient = schedule.tasks.filter((t) => t.duration === 0 && t.deadline && t.owedToParty).map((t) => t.id);
  const penalties: WhatIfPlan['penalties'][number][] = [];
  const delays = ofKind('penalty').filter((x) => x.fields.kind === 'delay' && x.fields.ratePer === 'week');
  for (const f of delays) {
    const { ratePercent: rate, capPercent, capAmount } = f.fields;
    if (fee === null || rate === null || !f.fields.rateBase?.toLowerCase().includes('fee')) continue;
    const capMinor = capPercent !== null ? percentOf(fee, capPercent).minor.toString() : capAmount !== null && setup?.minor_digits != null ? (BigInt(Math.round(capAmount * 10 ** setup.minor_digits))).toString() : null;
    penalties.push({
      id: f.id,
      ratePercent: rate,
      baseMinor: fee.toString(),
      capMinor,
      rateClause: f.clauses[0] ?? null,
      capClause: capMinor === null ? null : (f.clauses.at(-1) ?? null),
      milestoneIds: owedToClient,
      anchorTaskId: anchors.get(f.id) ?? null,
    });
  }

  // The contract's duties dated from a task's start or finish, in days, as its calendar counts them: not one that was stopped or is
  // kept off it, nor one whose clause the contract no longer has.
  const duties = (await readRules(tx, projectId)).flatMap((r): WhatIfPlan['duties'][number][] => {
    const rule = toDueRule(r, facts);
    const { anchor, offset } = rule;
    if (rule.status !== 'active' || (anchor?.kind !== 'task_start' && anchor?.kind !== 'task_finish') || !anchor.taskId || (offset?.unit !== 'calendar_days' && offset?.unit !== 'working_days')) return [];
    if (ruleLinkState(rule, facts) === 'gone') return [];
    return [{ id: rule.id, label: rule.label, clause: rule.clause, taskId: anchor.taskId, from: anchor.kind === 'task_start' ? 'start' : 'finish', days: offset.n, unit: offset.unit, direction: offset.direction }];
  });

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
    off,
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
