/**
 * The moments that draft a lesson (docs/knowledge-and-archive.md section 13.3; decision E75): a
 * contract date missed, a slip decided and a change request signed each draft a lesson for the
 * managers to confirm, with "What happened" worded by code from the record and the rest left for the
 * managers, or for Deputy's next run since last time. Each draft names its source through a
 * `became` link, carries no author and no cost or saving, and is drafted once: its moment key is
 * unique in the project, so a moment set aside is not drafted again.
 *
 * Everything here runs as the manager who opened the project, decided the slip or recorded the
 * outcome, under row-level security, in that person's language.
 */
import { calendarView, deliveryStands, missedContractDate, momentKey, type AcceptanceStatus, type LessonMoment, type RegisterRef } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { momentWords, type Locale } from '@almodeer/i18n';
import { loadDue } from '../living/load';

type Origin = 'contract_date' | 'decision' | 'change_request';
type Source = { type: 'plan_task' | 'decision' | 'change_request'; id: string };

const TITLE_MAX = 300;
const clip = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`);

async function languageOf(tx: Tx): Promise<Locale> {
  return ((await tx.execute<{ locale: Locale }>(sql`select locale from app_user where id = app.user_id()`)).rows[0]?.locale ?? 'en') as Locale;
}

/**
 * Drafts one lesson for a moment, unless the moment drafted one before. Its source is a record it is
 * linked to, or, for a duty, the contract's fact it cites. Returns whether it drafted.
 */
async function draftLesson(tx: Tx, orgId: string, projectId: string, today: string, key: string, origin: Origin, happened: string, source: Source | RegisterRef): Promise<boolean> {
  const fields = { whatHappened: clip(happened, 1000), learned: null, nextTime: null };
  const refs = 'kind' in source ? [source] : [];
  const row = (
    await tx.execute<{ id: string }>(
      sql`insert into register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, refs, state, origin, sharing, moment_key, created_by)
          values (app.uuidv7(), ${orgId}, ${projectId}, 'lesson', ${clip(happened, TITLE_MAX)}, 'open', ${today}, ${JSON.stringify(fields)}::jsonb, ${JSON.stringify(refs)}::jsonb,
                  'draft', ${origin}::register_origin, 'internal', ${key}, app.user_id())
          on conflict (project_id, moment_key) where moment_key is not null do nothing
          returning id`,
    )
  ).rows[0];
  if (!row) return false;
  if ('kind' in source) return true;
  await tx.execute(
    sql`insert into record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by)
        values (app.uuidv7(), ${orgId}, ${projectId}, ${source.type}, ${source.id}, 'register_entry', ${row.id}, 'became', app.user_id())
        on conflict do nothing`,
  );
  return true;
}

/** Slips decided: what moved and why, from the decision as it was decided. */
async function slipLessons(tx: Tx, orgId: string, projectId: string, today: string, language: Locale, only?: string): Promise<number> {
  const rows = (
    await tx.execute<{ id: string; task_id: string | null; name: string | null; reason: string; new_due_on: string | null; evidence: { tasks?: { id: string; finish: string; deadline: string | null }[] } }>(
      sql`select d.id, d.task_id, coalesce(t.name, d.question) as name, d.reason, d.new_due_on::text, d.evidence
          from decision d left join plan_task t on t.id = d.task_id
          where d.project_id = ${projectId} and d.kind = 'slip' and d.status = 'decided' and (${only ?? null}::uuid is null or d.id = ${only ?? null}::uuid)
          order by d.decided_at`,
    )
  ).rows;
  let drafted = 0;
  for (const d of rows) {
    const was = d.evidence?.tasks?.find((t) => t.id === d.task_id);
    const old = was ? (was.deadline ?? was.finish) : null;
    if (!old || !d.name) continue;
    const happened = momentWords.slip(language, { task: d.name, old, new: d.new_due_on, reason: d.reason });
    if (await draftLesson(tx, orgId, projectId, today, momentKey('slip', d.id), 'decision', happened, { type: 'decision', id: d.id })) drafted++;
  }
  return drafted;
}

/** Change requests whose outcome is recorded as signed, each named by its number and the first line of what was asked. */
async function changeLessons(tx: Tx, orgId: string, projectId: string, today: string, language: Locale, only?: string): Promise<number> {
  const rows = (
    await tx.execute<{ change_request_id: string; number: number; title: string; outcome_on: string }>(
      sql`select c.id as change_request_id, c.number, left(split_part(btrim(c.request), E'\n', 1), 160) as title, o.outcome_on::text
          from outgoing o join change_request c on c.id = o.change_request_id
          where o.project_id = ${projectId} and o.kind = 'change_request' and o.outcome = 'signed' and o.outcome_on is not null
            and (${only ?? null}::uuid is null or o.id = ${only ?? null}::uuid)
          order by o.outcome_on, c.number`,
    )
  ).rows;
  let drafted = 0;
  for (const c of rows) {
    const happened = momentWords.changeSigned(language, { number: c.number, title: c.title, date: c.outcome_on });
    if (await draftLesson(tx, orgId, projectId, today, momentKey('change_request', c.change_request_id), 'change_request', happened, { type: 'change_request', id: c.change_request_id })) drafted++;
  }
  return drafted;
}

/**
 * Contract dates missed: milestones owed to a party whose contract date passed before they were
 * delivered (E164; the client's own time to accept is not ours), and our side's duties whose date passed without being marked done, as the contract's
 * dates show them (a date that fell before its rule was confirmed is never late, so never drafts).
 */
async function contractDateLessons(tx: Tx, orgId: string, projectId: string, today: string, language: Locale, userId: string, pinned: string | undefined): Promise<number> {
  const due = await loadDue(tx, projectId, userId, pinned);
  let duties = 0;
  for (const group of Object.values(calendarView(due.rules, due.unplaced, due.ctx).groups)) {
    for (const row of group) {
      const on = row.occurrence?.on;
      if (!row.rule || row.owedBy !== 'supplier' || row.occurrence?.state !== 'passed' || !on || on >= today) continue;
      const clause = row.rule.clause;
      const happened = momentWords.missedDuty(language, { duty: row.label, date: on, clause });
      const ref: RegisterRef | null = row.fact ? { kind: 'fact', id: row.fact.id, label: clip(row.fact.label, 120) } : null;
      if (ref && (await draftLesson(tx, orgId, projectId, today, momentKey('contract_date', row.rule.id, on), 'contract_date', happened, ref))) duties++;
    }
  }
  const snapshot = due.snapshot;
  // A delivery still waiting for the client's answer is delivered, though the milestone is not done.
  const delivered = new Map(
    (await tx.execute<{ task_id: string; on: string; status: AcceptanceStatus }>(sql`select task_id, delivered_on::text as on, status from acceptance where project_id = ${projectId}`)).rows
      .filter((a) => deliveryStands(a.status))
      .map((a) => [a.task_id, a.on]),
  );
  let drafted = duties;
  for (const t of snapshot.tasks) {
    if (!t.milestone || !t.owedToPartyId || !t.deadline) continue;
    // Done with no day recorded: whether it was by its date is not known, so nothing is said of it.
    const deliveredOn = delivered.get(t.id) ?? t.doneOn;
    if ((t.status === 'done' && deliveredOn === null) || !missedContractDate({ dueOn: t.deadline, deliveredOn }, today)) continue;
    const happened = momentWords.missedDate(language, { milestone: t.name, date: t.deadline, clause: t.deadlineSource });
    if (await draftLesson(tx, orgId, projectId, today, momentKey('contract_date', t.id, t.deadline), 'contract_date', happened, { type: 'plan_task', id: t.id })) drafted++;
  }
  return drafted;
}

/**
 * Drafts the lessons of the moments that have happened and drafted none yet. Opening the project
 * checks every moment; deciding a slip or recording a change request's outcome checks that record in
 * its own transaction. Returns how many it drafted.
 */
export async function draftMomentLessons(
  tx: Tx,
  ctx: { orgId: string; userId: string; pinned: string | undefined },
  projectId: string,
  today: string,
  only?: { moment: Exclude<LessonMoment, 'contract_date'>; id: string },
): Promise<number> {
  const language = await languageOf(tx);
  if (only?.moment === 'slip') return slipLessons(tx, ctx.orgId, projectId, today, language, only.id);
  if (only?.moment === 'change_request') return changeLessons(tx, ctx.orgId, projectId, today, language, only.id);
  return (
    (await contractDateLessons(tx, ctx.orgId, projectId, today, language, ctx.userId, ctx.pinned)) +
    (await slipLessons(tx, ctx.orgId, projectId, today, language)) +
    (await changeLessons(tx, ctx.orgId, projectId, today, language))
  );
}
