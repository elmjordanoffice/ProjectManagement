/**
 * What the project holds that plans are drafted from: the confirmed facts of the latest reading
 * (and facts the manager added), the manager's answers, the issues found, the people on the
 * project and the Project plan's milestones. Read under the caller's row-level security, so only
 * a manager or co-manager can build it.
 */
import { randomUUID } from 'node:crypto';
import { sql, type Tx } from '@almodeer/db';
import type { DeputyBrief } from '@almodeer/ai';
import {
  amountOf,
  CONTRACT_ITEM_KINDS,
  contractDatesOf,
  contractDays,
  countUnit,
  parseItem,
  planDateMarks,
  wholeOf,
  type BriefFact,
  type BriefRelease,
  type BriefMilestone,
  type BriefPerson,
  type ComposeWords,
  type ContractItemKind,
  type DocumentKind,
  type FindingKind,
  type FindingStatus,
  type PartyKind,
  type PlanContent,
  type PlanKind,
  type PlanMark,
  type ProjectRole,
  type Severity,
} from '@almodeer/domain';
import { amountPhrase, formatMoney, formatPercent, interpolate, messages, pluralise, type Locale } from '@almodeer/i18n';
import { createCalendar } from '@almodeer/schedule';
import { backlogItems, loadAgile } from '../agile/load';
import { daysOff } from '../living/daysOff';
import { currentFacts, namedNow } from '../living/load';
import { confirmedNow, latestRun } from '../reading/shared';
import { loadSnapshot } from '../routers/plan';
import type { PlanSnapshot } from '../plan/snapshot';

/** Ids for entries inside a plan. */
export const newEntryId = () => randomUUID();

interface FactSource {
  clause: string | null;
  page: number;
  title: string;
  kind: DocumentKind;
}

/** How a fact's source reads in a plan, in the plan's language: "Clause 4.3", "Annex B, clause 2". */
export function factLabel(source: FactSource | null, locale: Locale): string {
  const labels = messages(locale).plans.labels;
  if (!source) return labels.manual;
  if (source.kind === 'answer') return labels.answer;
  if (source.clause) return source.kind === 'contract' ? interpolate(labels.clause, { ref: source.clause }) : interpolate(labels.documentClause, { title: source.title, ref: source.clause });
  return interpolate(labels.documentPage, { title: source.title, page: source.page });
}

const ROLE_ORDER: ProjectRole[] = ['manager', 'co_manager', 'sponsor', 'client_rep', 'vendor_rep', 'team', 'observer'];
const PARTY_ORDER: PartyKind[] = ['internal', 'sponsor', 'client', 'vendor', 'partner'];

/** How many confirmed facts the plans can be drafted from. */
export async function confirmedFactCount(tx: Tx, projectId: string): Promise<number> {
  const rows = await tx.execute<{ n: number }>(sql`select count(*)::int as n from contract_item where project_id = ${projectId} and ${confirmedNow(projectId)}`);
  return rows.rows[0]?.n ?? 0;
}

/** The citation a fact is read from, the contract before its annexes, then the earliest passage. */
const factSource = sql`(select json_build_object('clause', p.clause_ref, 'page', p.page_start, 'title', d.title, 'kind', d.kind)
                        from citation c join passage p on p.id = c.passage_id join source_document d on d.id = p.document_id
                        where c.subject_type = 'contract_item' and c.subject_id = ci.id
                        order by array_position(array['contract','annex','rfp','proposal','minutes','message','other','answer']::document_kind[], d.kind), p.ordinal, c.start_offset
                        limit 1)`;

export interface AcceptanceFact {
  id: string;
  /** The deliverable the contract ties it to, or null when it applies to every deliverable. */
  deliverable: string | null;
  text: string;
  /** Where it is in the contract, such as "Clause 7.2", in the plan's language. */
  label: string;
}

/**
 * The confirmed acceptance criteria of the latest reading (and any the manager added). Offered as a
 * starting text when the manager fills in a deliverable's acceptance (UX-58); nothing is written
 * until they choose it and save.
 */
export async function acceptanceFacts(tx: Tx, projectId: string, language: Locale): Promise<AcceptanceFact[]> {
  const rows = (
    await tx.execute<{ id: string; fields: unknown; source: FactSource | null }>(
      sql`select ci.id, ci.fields, ${factSource} as source
          from contract_item ci
          where ci.project_id = ${projectId} and ci.kind = 'acceptance_criterion' and ${confirmedNow(projectId, sql`ci`)}
          order by ci.origin = 'manual', ci.ordinal, ci.id`,
    )
  ).rows;
  return rows.map((r) => {
    const item = parseItem('acceptance_criterion', r.fields) as { fields: { deliverable: string | null; criterion: string } };
    return { id: r.id, deliverable: item.fields.deliverable, text: item.fields.criterion, label: factLabel(r.source, language) };
  });
}

/** A milestone of the Project plan by its task, so that what else names it can say the same day. */
type PlannedMilestone = BriefMilestone & { id: string };

const calendarIn = (snapshot: PlanSnapshot) => createCalendar({ workingWeekdays: snapshot.calendar.workingWeekdays, holidays: snapshot.calendar.holidays });

/** The milestones in a reading of the Project plan: the day it is due, the contract's day or days for it, and the date it is planned for. */
export async function milestonesOf(tx: Tx, projectId: string, snapshot: PlanSnapshot): Promise<PlannedMilestone[]> {
  const tasks = snapshot.tasks.filter((t) => t.milestone);
  const off = await daysOff(tx, projectId, tasks, calendarIn(snapshot));
  const confirmed = (
    await tx.execute<{ title: string; date: string | null }>(
      sql`select ci.fields->>'title' as title, ci.fields->>'date' as date from contract_item ci where ci.project_id = ${projectId} and ci.kind = 'milestone' and ${confirmedNow(projectId, sql`ci`)}`,
    )
  ).rows;
  // The same test as the reports' and the Schedule's: a due date is the contract's where it names its clause, and the key date always is.
  const given = tasks.map((t) => {
    const its = contractDatesOf({ summary: t.summary, deadline: t.deadline, deadlineSource: t.deadlineSource, altDeadline: t.altDeadline?.date ?? null, altDeadlineSource: t.altDeadline?.source ?? null }, snapshot.keyDate?.taskId === t.id);
    return { name: t.name, given: its.length ? (off.get(t.id)?.on ?? t.deadline) : null };
  });
  const days = contractDays(given, confirmed);
  return tasks.map((t, i) => ({ id: t.id, name: t.name, deadline: t.deadline, contract: days[i]!, source: t.deadlineSource, other: t.altDeadline, planned: t.finish, done: t.status === 'done', deliveredOn: t.delivered?.on ?? null }));
}

/** The Project plan's milestones as it schedules them now. */
export async function loadMilestones(tx: Tx, projectId: string, userId: string, pinnedToday: string | undefined): Promise<PlannedMilestone[]> {
  return milestonesOf(tx, projectId, await loadSnapshot(tx, projectId, userId, pinnedToday));
}

/** The plans whose dates the Project plan's milestones carry too (`planDateMarks`). */
const DATED_KINDS: readonly PlanKind[] = ['charter', 'scope', 'schedule'];

/**
 * What the project's records say today of the dates and rhythms a plan gives, for the person reading it:
 * never stored with the plan, so an approved version stays as it was approved.
 */
export async function planMarks(tx: Tx, projectId: string, userId: string, kind: PlanKind, content: PlanContent, pinnedToday: string | undefined): Promise<PlanMark[]> {
  if (kind === 'communication') return openRhythms(tx, projectId, content);
  if (!DATED_KINDS.includes(kind)) return [];
  const snapshot = await loadSnapshot(tx, projectId, userId, pinnedToday);
  return planDateMarks(kind, content, await milestonesOf(tx, projectId, snapshot), snapshot.today, calendarIn(snapshot));
}

/**
 * The communication plan's rows whose rhythm the contract gives in more than one way: an open issue of the
 * latest reading quotes the same words as two or more reporting duties, and their rhythms differ. Read under
 * the reader's own rights: only the managers see the reading's issues, so only they get these marks.
 */
async function openRhythms(tx: Tx, projectId: string, content: PlanContent): Promise<PlanMark[]> {
  const section = content.sections.plan;
  if (section?.block !== 'table' || section.rows.length === 0) return [];
  const run = await latestRun(tx, projectId);
  const rows = (
    await tx.execute<{ finding: string; fact: string; ordinal: number; rhythm: string; source: FactSource | null }>(
      sql`select distinct on (f.id, ci.id) f.id as finding, ci.id as fact, ci.ordinal, ci.fields->>'recurrence' as rhythm, ${factSource} as source
          from finding f
          join citation fc on fc.subject_type = 'finding' and fc.subject_id = f.id
          join citation cc on cc.subject_type = 'contract_item' and cc.passage_id = fc.passage_id and cc.start_offset < fc.end_offset and fc.start_offset < cc.end_offset
          join contract_item ci on ci.id = cc.subject_id and ci.kind = 'obligation' and ${confirmedNow(projectId, sql`ci`)}
          where f.run_id = ${run} and f.project_id = ${projectId} and f.status = 'open' and f.kind in ('contradiction', 'ambiguity')
            and btrim(coalesce(ci.fields->>'recurrence', '')) <> ''
          order by f.id, ci.id`,
    )
  ).rows;
  if (!rows.length) return [];
  const items = namedNow(
    (
      await tx.execute<{ id: string }>(
        sql`select id, obligation_fact_id, obligation_fact_key, obligation_fact_hash, obligation_fact_label from communication_item where project_id = ${projectId} and obligation_fact_id is not null`,
      )
    ).rows,
    'obligation',
    await currentFacts(tx, projectId),
  );
  return section.rows.flatMap((r) => {
    const fact = items.get(r.id);
    const finding = rows.find((x) => x.fact === fact)?.finding;
    const given = rows.filter((x) => x.finding === finding).sort((a, b) => a.ordinal - b.ordinal);
    if (!finding || new Set(given.map((x) => x.rhythm.trim().toLowerCase())).size < 2) return [];
    return [
      {
        kind: 'open_rhythm' as const,
        section: 'plan' as const,
        entryId: r.id,
        column: 'frequency' as const,
        name: r.cells.what ?? '',
        rhythms: given.map((x) => ({ rhythm: x.rhythm.trim(), source: x.source ? factLabel(x.source, 'en') : null })),
      },
    ];
  });
}

export async function loadBrief(tx: Tx, projectId: string, userId: string, language: Locale, pinnedToday: string | undefined): Promise<DeputyBrief> {
  const run = await latestRun(tx, projectId);
  const project = (
    await tx.execute<{ name: string; code: string; starts_on: string | null; finishes_on: string | null; currency: string; client: string | null }>(
      sql`select p.name, p.code, p.starts_on::text, p.finishes_on::text, p.currency,
                 (select pa.name from party pa where pa.project_id = p.id and pa.kind = 'client' order by pa.created_at limit 1) as client
          from project p where p.id = ${projectId}`,
    )
  ).rows[0];
  if (!project) throw new Error('project.not_found');

  const factRows = (
    await tx.execute<{ id: string; kind: ContractItemKind; fields: unknown; source: FactSource | null }>(
      sql`select ci.id, ci.kind, ci.fields, ${factSource} as source
          from contract_item ci
          where ci.project_id = ${projectId} and ${confirmedNow(projectId, sql`ci`)}
          order by array_position(${sql.param(CONTRACT_ITEM_KINDS)}::text[], ci.kind::text), ci.origin = 'manual', ci.ordinal, ci.id`,
    )
  ).rows;
  const facts: BriefFact[] = factRows.map((r) => ({ id: r.id, ...parseItem(r.kind, r.fields), label: factLabel(r.source, language) }) as BriefFact);

  // Whoever was removed is given nothing more to do, so Deputy drafts with those who are on the project.
  const people: BriefPerson[] = (
    await tx.execute<{ id: string; name: string; organisation: string; party_kind: PartyKind; role_title: string | null; project_role: ProjectRole | null }>(
      sql`select pe.id, pe.name, pa.name as organisation, pa.kind as party_kind, pe.role_title, pm.role as project_role
          from person pe join party pa on pa.id = pe.party_id
          left join project_member pm on pm.person_id = pe.id and pm.project_id = pe.project_id
          where pe.project_id = ${projectId} and (pe.user_id is null or app.has_account(pe.id))
          order by coalesce(array_position(${sql.param(ROLE_ORDER)}::text[], pm.role::text), 99),
                   array_position(${sql.param(PARTY_ORDER)}::text[], pa.kind::text), pe.name, pe.id`,
    )
  ).rows.map((r) => ({ id: r.id, name: r.name, organisation: r.organisation, partyKind: r.party_kind, roleTitle: r.role_title, projectRole: r.project_role }));

  const answers = run
    ? (
        await tx.execute<{ id: string; question: string; answer: string }>(
          sql`select id, text as question, answer from question where run_id = ${run} and status = 'answered' and answer is not null order by ordinal, id`,
        )
      ).rows
    : [];
  const findings = run
    ? (
        await tx.execute<{ id: string; kind: FindingKind; severity: Severity; status: FindingStatus; title: string; explanation: string }>(
          sql`select id, kind, severity, status, title, explanation from finding where run_id = ${run} order by ordinal, id`,
        )
      ).rows
    : [];

  const milestones = await loadMilestones(tx, projectId, userId, pinnedToday);
  const releases = await loadReleases(tx, projectId, language, pinnedToday, milestones);

  return {
    language,
    project: { name: project.name, code: project.code, client: project.client, startsOn: project.starts_on, finishesOn: project.finishes_on, currency: project.currency },
    facts,
    people,
    milestones,
    ...(releases ? { releases } : {}),
    answers,
    findings,
  };
}

/**
 * The plan set's releases on a project whose work runs in sprints (docs/delivery-and-agile.md section
 * 17.8), in order, in the plan's language: each with the milestone it delivers and the contract's day
 * for it, its planned date, the sprints it is planned across (from the sprint after the release
 * before it to the sprint that ends on its planned date) and its scope in points, or in items when one
 * has no estimate. Null on every other project, whose Schedule has no such section.
 */
async function loadReleases(tx: Tx, projectId: string, language: Locale, pinnedToday: string | undefined, milestones: readonly PlannedMilestone[]): Promise<BriefRelease[] | null> {
  const works = (
    await tx.execute<{ works: boolean }>(sql`select app.works_in_sprints(p.id) and p.approach in ('agile', 'hybrid') as works from project p where p.id = ${projectId}`)
  ).rows[0]?.works;
  if (!works) return null;
  const data = await loadAgile(tx, projectId, pinnedToday);
  const m = messages(language);
  const items = backlogItems(data);
  const sprints = data.sprints.filter((x) => x.state !== 'cancelled').sort((a, b) => a.number - b.number);
  const named = (pattern: string, ref: { number: number; name: string | null }) => ref.name ?? interpolate(pattern, { number: String(ref.number) });
  let after = 0;
  return [...data.releases]
    .sort((a, b) => a.number - b.number)
    .map((r) => {
      const own = items.filter((i) => i.releaseId === r.id);
      const unit = countUnit(own, data.setup.estimates);
      const held = sprints.filter((x) => own.some((i) => i.sprintId === x.id)).map((x) => x.number);
      const last = sprints.find((x) => x.endsOn === r.plannedOn)?.number ?? (held.length > 0 ? Math.max(...held) : null);
      const first = Math.min(after + 1, ...held);
      if (last !== null) after = Math.max(after, last);
      const span =
        last === null || first > last
          ? ''
          : first === last
            ? named(m.agile.sprint.name, { number: first, name: sprints.find((x) => x.number === first)?.name ?? null })
            : interpolate(m.agilePlan.plan.sprintsFromTo, { first: String(first), last: String(last) });
      return {
        name: named(m.agile.release.name, r),
        milestone: r.milestone?.name ?? '',
        due: milestones.find((x) => x.id === r.milestone?.id)?.contract ?? '',
        planned: r.plannedOn ?? '',
        sprints: span,
        scope: own.length === 0 ? '' : amountPhrase(language, unit, amountOf(wholeOf(own, unit), unit)),
      };
    });
}

/** The few words composed cells need, in the plan's language. */
export function composeWords(locale: Locale, currency: string): ComposeWords {
  const m = messages(locale);
  return {
    percent: (value) => formatPercent(locale, value / 100),
    amount: (value, c) => formatMoney(locale, value, c ?? currency),
    daysToPay: (days) => pluralise(locale, m.plans.daysToPay, days, { count: days }),
    role: (role) => m.projectRoles[role],
  };
}
