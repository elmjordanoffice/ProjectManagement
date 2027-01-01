/**
 * The records the seven health rings read (docs/reports-and-sponsor.md section 5.2; packages/domain
 * `RingRecords`), assembled for the project manager and the co-manager, who alone read the rings
 * (decision E30): some checks count what only they read, such as stakeholder engagement, workload
 * by person and the owners' answers on critical-path work. Read under the manager's own row-level
 * security, from the status run they just made, so the rings and the status rest on the same
 * Schedule. Each list holds confirmed rows only, and is null where nothing of its kind is confirmed.
 */
import {
  calendarFor,
  contractDates,
  findGaps,
  isOpenEntry,
  moveInputOf,
  occurrences,
  ALL_DATES,
  riskNeedsAttention,
  stakeholderQuarter,
  inSprint,
  latestAnswers,
  LOAD_WEEKS,
  overCapacity,
  statesBefore,
  withOff,
  type AgileRingRecords,
  type DayOff,
  type RingRecords,
  type RiskRating,
} from '@almodeer/domain';
import { moveUnfinishedWork } from '@almodeer/schedule';
import { loadNotHeard } from '../foresight/notHeard';
import { sql, type Tx } from '@almodeer/db';
import { loadCommitments } from '../commitments/load';
import { changeItem, readChangeDocs, readChanges } from '../decisions/changes';
import { readDecisions } from '../decisions/load';
import { loadDue } from '../living/load';
import { computePlan, readPlan } from '../plan/snapshot';
import { workload } from '../plan/workload';
import { gapInput } from '../registers/gaps';
import { peopleOf } from '../registers/load';
import type { StatusRun } from './pipeline';
import type { AgileRecords } from '../sprintRecords/load';
import { forecastsOf } from '../sprintRecords/charts';

const LEVEL = { low: 0, medium: 1, high: 2 } as const;
type Level = keyof typeof LEVEL;

/** The records of every ring, for a manager of the project, from the status run made for the same day. `off`: the contract's own day behind each due date that stands for one, by its task (`daysOff`). */
export async function ringRecords(tx: Tx, projectId: string, userId: string, pinned: string | undefined, run: StatusRun, off: ReadonlyMap<string, DayOff>): Promise<RingRecords> {
  const today = run.day;
  const evidence = run.read.evidence;
  const { forecast } = run.result;
  const people = await peopleOf(tx, projectId);
  const nameOf = (id: string) => people.get(id)?.name ?? '';

  // Governance: every decision, with who it waits for when it is asked of the sponsor.
  const decisions = await readDecisions(tx, projectId);
  const addressed = new Map(
    (
      await tx.execute<{ id: string; name: string }>(
        sql`select d.id, pe.name from decision d join person pe on pe.id = d.addressed_to_person_id
            where d.project_id = ${projectId} and d.asked_at is not null`,
      )
    ).rows.map((r) => [r.id, r.name]),
  );
  const changes = await readChanges(tx, projectId);
  const changeDocs = changes.length > 0 ? await readChangeDocs(tx, { projectId }) : [];

  // Scope, risk and resources: the confirmed registers, as the gap checks read them.
  const gaps = await gapInput(tx, projectId, today);
  const qualityChecks = (
    await tx.execute<{ id: string; name: string; status: 'not_checked' | 'passed' | 'failed' | 'not_applicable' }>(
      sql`select id, check_text as name, status from quality_check where project_id = ${projectId} and state = 'confirmed' order by created_at, id`,
    )
  ).rows;
  const entries = gaps.entries;
  const kindOf = (kind: string) => entries.filter((e) => e.kind === kind);
  const ownerOnProject = (id: string | null) => id !== null && gaps.onProject.has(id);
  const field = (e: { fields: Record<string, unknown> }, key: string) => (typeof e.fields[key] === 'string' ? (e.fields[key] as string) : null);
  const nullWhenNone = <T>(list: T[]) => (list.length === 0 ? null : list);
  const accountable = findGaps(gaps).filter((f) => f.check === 'no_accountable' || f.check === 'two_accountable');
  const raciRows = new Set(gaps.letters.map((l) => l.subjectKey));

  // Schedule: the dates the contract sets and the critical path, on the Schedule with unfinished work moved after today.
  const calendar = calendarFor(evidence.schedule);
  const moved = moveUnfinishedWork(moveInputOf(evidence.schedule, today, calendar));
  const dates = contractDates(evidence, forecast, moved).map((d) => ({ ...d, ...withOff({ off: off.get(d.taskId) }) }));
  const commitmentsData = await loadCommitments(tx, projectId, userId, pinned);
  const commitments = commitmentsData?.commitments ?? [];
  const clients = new Set(
    (await tx.execute<{ id: string }>(sql`select id from party where project_id = ${projectId} and kind = 'client'`)).rows.map((r) => r.id),
  );

  // Our duties and the report rules, from the contract's rules as Contract → Dates reads them.
  const ruleCount = (await tx.execute<{ kind: string; n: number }>(sql`select kind, count(*)::int as n from due_rule where project_id = ${projectId} and status = 'active' group by kind`)).rows;
  const reportRules = ruleCount.find((r) => r.kind === 'report')?.n ?? 0;
  const lateReports: RingRecords['reports']['late'][number][] = [];
  if (reportRules > 0) {
    const due = await loadDue(tx, projectId, userId, pinned);
    for (const rule of due.rules.filter((r) => r.kind === 'report')) {
      for (const o of occurrences(rule, due.ctx, ALL_DATES)) if (o.state === 'passed' && o.on) lateReports.push({ id: rule.id, name: rule.label, due: o.on, ...withOff(o) });
    }
  }

  // Finance: deliveries accepted, and whether their payment request has gone.
  const acceptances = (
    await tx.execute<{ id: string; name: string; accepted_on: string; sent: boolean }>(
      sql`select a.id, t.name, coalesce(a.accepted_on, a.deemed_on)::text as accepted_on,
                 exists (select 1 from outgoing o where o.acceptance_id = a.id and o.kind = 'payment_request' and o.status = 'sent') as sent
          from acceptance a join plan_task t on t.id = a.task_id
          where a.project_id = ${projectId} and a.status in ('accepted', 'deemed') order by a.accepted_on, a.id`,
    )
  ).rows;

  // Stakeholders: the parties the communication plan reaches, and engagement against what is wanted, as counts.
  const communicationItems = (await tx.execute<{ n: number }>(sql`select count(*)::int as n from communication_item where project_id = ${projectId} and state = 'confirmed'`)).rows[0]!.n;
  const stakeholders = (
    await tx.execute<{ influence: Level | null; interest: Level | null; now: Level | null; wanted: Level | null }>(
      sql`select s.influence, s.interest, a.engagement_now as now, a.engagement_wanted as wanted
          from stakeholder s left join lateral (
            select x.engagement_now, x.engagement_wanted from stakeholder_assessment x where x.stakeholder_id = s.id order by x.assessed_at desc, x.id desc limit 1) a on true
          where s.project_id = ${projectId} and s.state = 'confirmed'`,
    )
  ).rows.filter((s) => stakeholderQuarter(s.influence, s.interest) === 'manage_closely' && s.now !== null && s.wanted !== null);

  // Resources: people over capacity this week or next, counted, never named; and work with no one on it who is still on the project.
  const plan = await readPlan(tx, projectId, userId);
  let over: number | null = null;
  let tasks: RingRecords['tasks'] = { count: 0, unassigned: [] };
  if (plan) {
    const { snapshot, calendar: planCalendar } = computePlan(plan, today);
    const load = workload(snapshot, planCalendar, { from: today, weeks: LOAD_WEEKS });
    over = load.people.length === 0 ? null : load.people.filter((p) => overCapacity(p.cells)).length;
    const unfinished = snapshot.tasks.filter((t) => !t.summary && t.status !== 'done');
    const gone = new Set(snapshot.people.filter((p) => !p.onProject).map((p) => p.id));
    tasks = { count: unfinished.length, unassigned: unfinished.filter((t) => t.assignees.every((a) => gone.has(a.personId))).map((t) => ({ id: t.id, name: t.name })) };
  }

  return {
    today,
    decisions: decisions.map((d) => ({
      id: d.id,
      question: d.question,
      status: d.status === 'open' ? 'open' : 'decided',
      decideBy: d.decide_by,
      raisedOn: d.raised_on,
      addressedTo: addressed.get(d.id) ?? null,
    })),
    requests: changes.map((c) => {
      const item = changeItem(c, decisions, changeDocs, people);
      return { id: c.id, title: c.request, status: item.status, assessBy: c.assess_by };
    }),
    deliverables: gaps.deliverables.length === 0 ? null : gaps.deliverables.map((d) => ({ id: d.factId, name: d.name, criteria: d.criteria })),
    qualityChecks: qualityChecks.map((q) => ({ id: q.id, name: q.name, status: q.status })),
    contractDates: dates,
    criticalPath: moved.after.criticalPath,
    commitments: commitments.map((c) => ({
      taskId: c.taskId,
      name: c.name,
      done: c.kept,
      late: c.overdue,
      due: c.due,
      otherDue: c.otherDue,
      ...withOff(c),
      owners: c.owners.map((o) => ({ name: nameOf(o.personId), confidence: o.confidence, on: o.checkedOn })),
    })),
    forecast: forecast.contract ? { ...forecast, contract: { ...forecast.contract, ...withOff({ off: off.get(forecast.key?.taskId ?? '') }) } } : forecast,
    dependencies: nullWhenNone(kindOf('dependency').map((e) => ({ id: e.id, title: e.title, open: isOpenEntry({ kind: 'dependency', status: e.status }), neededBy: field(e, 'neededBy') }))),
    duties: ruleCount.length === 0 ? null : evidence.duties,
    lines: gaps.lines.map((l) => ({ id: l.id, name: l.name, plannedMinor: BigInt(l.plannedMinor), spentMinor: BigInt(l.spentMinor) })),
    budget: run.result.budget,
    acceptances: acceptances.map((a) => ({ id: a.id, name: a.name, acceptedOn: a.accepted_on, paymentRequestSent: a.sent })),
    payments: evidence.payments.map((p) => ({ id: p.id, label: p.label, amountMinor: BigInt(p.amountMinor), dueOn: p.dueOn, paid: p.paid })),
    reports: { rules: reportRules, late: lateReports },
    owedToClient: commitments.filter((c) => c.owedToPartyId !== null && clients.has(c.owedToPartyId)).map((c) => ({ taskId: c.taskId, name: c.name, late: c.overdue, due: c.due, otherDue: c.otherDue, ...withOff(c), reasons: c.reasons })),
    communication: { items: communicationItems, unreached: gaps.parties.filter((p) => !p.ourSide && !gaps.reached.has(p.id)).map((p) => ({ id: p.id, name: p.name })) },
    engagement: { set: stakeholders.length, gaps: stakeholders.filter((s) => LEVEL[s.now!] < LEVEL[s.wanted!]).length },
    partiesQuiet: await partiesQuiet(tx, projectId, userId, pinned),
    overCapacity: over,
    tasks,
    accountability: {
      rows: raciRows.size,
      gaps: accountable.map((f) => ({ id: f.subject, name: f.params.name ?? '', gap: f.check === 'two_accountable' ? ('two' as const) : ('none' as const) })),
    },
    risks: nullWhenNone(
      kindOf('risk').map((e) => {
        const response = field(e, 'response');
        const owner = ownerOnProject(e.ownerPersonId);
        return {
          id: e.id,
          title: e.title,
          open: isOpenEntry({ kind: 'risk', status: e.status }),
          needsAttention: riskNeedsAttention(
            { status: e.status, likelihood: (e.fields.likelihood ?? null) as RiskRating | null, impact: (e.fields.impact ?? null) as RiskRating | null, ownerOnProject: owner, response, reviewOn: e.reviewOn },
            today,
          ),
          ownerOnProject: owner,
          hasResponse: (response ?? '').trim() !== '',
          reviewOn: e.reviewOn,
        };
      }),
    ),
    assumptions: nullWhenNone(kindOf('assumption').map((e) => ({ id: e.id, title: e.title, open: isOpenEntry({ kind: 'assumption', status: e.status }), verifyBy: field(e, 'confirmBy') }))),
    issues: nullWhenNone(kindOf('issue').map((e) => ({ id: e.id, title: e.title, open: isOpenEntry({ kind: 'issue', status: e.status }), ownerOnProject: ownerOnProject(e.ownerPersonId), reviewOn: e.reviewOn }))),
  };
}

/**
 * The records the five checks of work in sprints read (docs/delivery-and-agile.md section 17.4), for a
 * manager of the project, from the same records the charts are drawn from: each release's forecast
 * against its milestone's due date; done items of closed sprints the product owner has neither
 * accepted nor returned since they were done; the active sprint's items with no acceptance criteria;
 * the board's columns over their limit, counting the active sprint's items as the board shows them;
 * and closed sprints with no review or no retrospective recorded.
 */
export function agileRingRecords(records: AgileRecords, off: ReadonlyMap<string, DayOff>): AgileRingRecords {
  const forecasts = forecastsOf(records);
  const closed = records.sprints.filter((s) => s.state === 'closed' && s.closedAt);
  const active = records.sprints.find((s) => s.state === 'active') ?? null;
  const answers = latestAnswers(records.acceptances);
  // The moment each item last became done, from its history: an answer given before it was done again does not count.
  const doneAt = new Map<string, string>();
  const was = new Map<string, string>();
  for (const r of records.rows) {
    if (r.category === 'done' && was.get(r.itemId) !== 'done') doneAt.set(r.itemId, r.at);
    was.set(r.itemId, r.category);
  }
  const doneInClosed = new Set(closed.flatMap((s) => inSprint(statesBefore(records.rows, s.closedAt!), s.id).filter((x) => x.category === 'done').map((x) => x.itemId)));
  const unanswered = records.items.filter((i) => {
    if (!doneInClosed.has(i.id) || i.category !== 'done') return false;
    const answer = answers.get(i.id);
    return !answer || (doneAt.has(i.id) && Date.parse(answer.at) < Date.parse(doneAt.get(i.id)!));
  });
  const limited = records.columns.filter((c) => c.limit !== null);
  const onBoard = active ? records.items.filter((i) => i.sprintId === active.id) : [];
  return {
    releases: records.releases
      .filter((r) => r.deliveredOn === null)
      .map((r) => ({ forecast: forecasts.find((f) => f.releaseId === r.id)!, due: r.milestone?.due ?? null, source: r.milestone?.source ?? null, ...withOff({ off: off.get(r.milestoneId ?? '') }) })),
    closedSprints: closed.length,
    unanswered: unanswered.map((i) => ({ id: i.id, name: i.name })),
    activeSprint: active !== null,
    withoutCriteria: onBoard.filter((i) => i.criteria === 0).map((i) => ({ id: i.id, name: i.name })),
    overLimit:
      limited.length === 0
        ? null
        : limited
            // A column the template made is named by its preset, which the app words in the reader's language.
            .map((c) => ({ id: c.id, name: c.name ?? c.preset ?? '', count: onBoard.filter((i) => i.columnId === c.id).length, limit: c.limit! }))
            .filter((c) => c.count > c.limit),
    unrecorded: closed.filter((s) => !records.reviews.has(s.id) || !records.retrospectives.has(s.id)).map((s) => ({ id: s.id, number: s.number, review: records.reviews.has(s.id), retrospective: records.retrospectives.has(s.id) })),
  };
}

/**
 * Parties gone quiet (docs/foresight.md section 8.5): the parties with a Not heard yet line, read as the
 * managers read the radar. Null while no work is given to a party outside our organisation: nobody there owes a word yet.
 */
async function partiesQuiet(tx: Tx, projectId: string, userId: string, pinned: string | undefined): Promise<RingRecords['partiesQuiet']> {
  const owes = await tx.execute(
    sql`select 1 from task_assignment a join person pe on pe.id = a.person_id join party pa on pa.id = pe.party_id
        where pa.project_id = ${projectId} and pa.kind in ('client', 'vendor') limit 1`,
  );
  if (owes.rows.length === 0) return null;
  const radar = await loadNotHeard(tx, projectId, userId, pinned);
  return radar.result.lines.filter((l) => l.kind === 'party').map((l) => ({ id: l.recordId, name: l.name, since: l.lastWordOn }));
}
