/**
 * The gap checks of a project (docs/spaces-and-registers.md section 7), read for the managers: what
 * the checks of packages/domain/src/gapChecks.ts see in the confirmed registers, the dismissals kept
 * in gap_check_answer, and which are open again because the facts changed. The server computes each
 * dismissal's fingerprint from what the check saw, so a dismissal never trusts the app.
 */
import { createHash } from 'node:crypto';
import { sql, type Tx } from '@almodeer/db';
import {
  applyAnswers,
  deliverableOfCriterion,
  findGaps,
  normName,
  projectDayOf,
  type GapAnswer,
  type GapCheck,
  type GapFinding,
  type GapInput,
  type ItemFields,
  type ProjectClock,
  type QualityStatus,
  type RaciLetter,
  type RaciSubjectKind,
  type RegisterKind,
} from '@almodeer/domain';
import { currentFacts } from '../living/load';
import { projectClock } from '../plan/clock';
import { peopleOf, WORK_DONE } from './load';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/**
 * The key a dismissal is kept under: the row's id for an entry, a party or a budget line, as the
 * check's code tells them apart; otherwise the subject itself, or its fingerprint when it is longer
 * than the column allows.
 */
export function storedKey(subject: string): string {
  const id = /^(?:entry|party|line):([0-9a-f-]{36})$/.exec(subject);
  if (id) return id[1]!;
  return subject.length <= 300 ? subject : `h:${sha256(subject)}`;
}
export const fingerprintOf = (f: GapFinding) => sha256(`${f.check}|${f.seen}`);

/** What the checks read: the confirmed rows of every register, read as a manager. */
export async function gapInput(tx: Tx, projectId: string, today: string): Promise<GapInput> {
  const people = await peopleOf(tx, projectId);
  const facts = await currentFacts(tx, projectId);
  const deliverables = facts.filter((f) => f.kind === 'deliverable');
  const titles = deliverables.map((d) => (d.item.fields as ItemFields<'deliverable'>).title);
  const criteria = facts
    .filter((f) => f.kind === 'acceptance_criterion')
    .map((f) => (f.item.fields as ItemFields<'acceptance_criterion'>).deliverable)
    .map((named) => (named === null ? null : deliverableOfCriterion(named, titles)));
  const checks = (
    await tx.execute<{ subject_key: string; status: QualityStatus; deliverable_fact_id: string | null; accepted: boolean }>(
      sql`select q.subject_key, q.status, q.deliverable_fact_id,
                 exists (select 1 from acceptance a where a.id = q.evidence_acceptance_id and a.status in ('accepted', 'deemed')) as accepted
          from quality_check q where q.project_id = ${projectId} and q.state = 'confirmed'`,
    )
  ).rows;
  // A deliverable counts as accepted under step 3a when an accepted delivery is linked to it, through a check's evidence or a link to its task.
  const linkedAccepted = new Set(
    (
      await tx.execute<{ fact_id: string }>(
        sql`select coalesce(l.from_fact_id, l.to_fact_id) as fact_id from record_link l
            join acceptance a on a.task_id = case when l.from_type = 'plan_task' then l.from_id else l.to_id end and a.status in ('accepted', 'deemed')
            where l.project_id = ${projectId}
              and ((l.from_type = 'deliverable' and l.to_type = 'plan_task') or (l.from_type = 'plan_task' and l.to_type = 'deliverable'))`,
      )
    ).rows.map((r) => r.fact_id),
  );
  const letters = (
    await tx.execute<{ subject_key: string; subject_kind: RaciSubjectKind; subject: string; deliverable_fact_id: string | null; person_id: string; letter: RaciLetter }>(
      sql`select r.subject_key, r.subject_kind, coalesce(r.deliverable_fact_label, t.name, r.activity) as subject, r.deliverable_fact_id, r.person_id, r.letter
          from raci_assignment r left join plan_task t on t.id = r.task_id
          where r.project_id = ${projectId} and r.state = 'confirmed'`,
    )
  ).rows;
  const entries = (
    await tx.execute<{ id: string; kind: RegisterKind; title: string; status: string; owner_person_id: string | null; review_on: string | null; fields: Record<string, unknown>; work_done: boolean }>(
      sql`select e.id, e.kind, e.title, e.status, e.owner_person_id, e.review_on::text, e.fields, ${WORK_DONE} as work_done from register_entry e
          where e.project_id = ${projectId} and e.state = 'confirmed' order by e.kind, e.number`,
    )
  ).rows;
  const parties = (await tx.execute<{ id: string; name: string; kind: string }>(sql`select id, name, kind from party where project_id = ${projectId} order by created_at, id`)).rows;
  const reached = (
    await tx.execute<{ id: string }>(sql`select distinct audience_party_id as id from communication_item where project_id = ${projectId} and state = 'confirmed' and audience_party_id is not null`)
  ).rows;
  const lines = (
    await tx.execute<{ id: string; name: string; planned: string; spent: string }>(
      sql`select l.id, l.name, l.planned_minor::text as planned, coalesce((select sum(c.amount_minor) from cost_entry c where c.line_id = l.id), 0)::text as spent
          from budget_line l where l.project_id = ${projectId} order by l.name`,
    )
  ).rows;
  return {
    today,
    people: new Map([...people].map(([id, p]) => [id, p.name])),
    onProject: new Set([...people].filter(([, p]) => p.onProject).map(([id]) => id)),
    deliverables: deliverables.map((d, i) => {
      const name = titles[i]!;
      const key = d.key;
      const assigned = criteria.filter((c) => c !== null && c === normName(name)).length;
      const own = checks.filter((c) => c.subject_key === `deliverable:${key}` || c.deliverable_fact_id === d.id);
      return {
        factId: d.id,
        key,
        name,
        hash: d.hash,
        criteria: assigned + own.length,
        accepted: own.some((c) => c.accepted) || linkedAccepted.has(d.id),
      };
    }),
    letters: letters.map((l) => ({ subjectKey: l.subject_key, subjectKind: l.subject_kind, subject: l.subject, factId: l.deliverable_fact_id, personId: l.person_id, letter: l.letter })),
    entries: entries.map((e) => ({ id: e.id, kind: e.kind, title: e.title, status: e.status, ownerPersonId: e.owner_person_id, reviewOn: e.review_on, fields: e.fields, workDone: e.work_done })),
    checks: checks.map((c) => ({ subjectKey: c.subject_key, status: c.status })),
    parties: parties.map((p) => ({ id: p.id, name: p.name, ourSide: p.kind === 'internal' || p.kind === 'sponsor' })),
    reached: new Set(reached.map((r) => r.id)),
    lines: lines.map((l) => ({ id: l.id, name: l.name, plannedMinor: l.planned, spentMinor: l.spent })),
  };
}

/** The dismissals kept for the project, with who gave each. */
export async function gapAnswers(tx: Tx, projectId: string, clock: ProjectClock): Promise<GapAnswer[]> {
  return (
    await tx.execute<{ check_code: GapCheck; subject_key: string; fingerprint: string; reason: string; by: string; at: Date }>(
      sql`select g.check_code, g.subject_key, g.fingerprint, g.reason, u.name as by, g.answered_at as at
          from gap_check_answer g join app_user u on u.id = g.answered_by where g.project_id = ${projectId}`,
    )
  ).rows.map((r) => ({ check: r.check_code, subjectKey: r.subject_key, fingerprint: r.fingerprint, reason: r.reason, by: r.by, on: projectDayOf(clock, r.at) }));
}

/** Every finding of the project, split into open and dismissed. */
export async function gapsOf(tx: Tx, projectId: string, today: string) {
  const findings = findGaps(await gapInput(tx, projectId, today));
  return applyAnswers(findings, await gapAnswers(tx, projectId, await projectClock(tx, projectId, today)), storedKey, fingerprintOf);
}
