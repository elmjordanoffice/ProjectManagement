/**
 * The private milestone review as the server prepares it (docs/foresight.md section 9; decisions E104
 * and E105). Prepared in the project manager's own transaction when they open Today, from records they
 * read, composed by packages/domain/src/privateReview.ts, and written under row-level security that
 * lets only them read it (migration 0105). No job and no other account composes one.
 *
 * The facts name no one but their reader: check-ins are kept by their task, date and level, never by
 * whose, and a record whose name holds a person's name is left out, as the database would refuse it.
 */
import { sql, type Tx } from '@almodeer/db';
import { composeReview, habitsFor, reviewsDue, type HabitKey, type ReviewFacts, type ReviewOccasion } from '@almodeer/domain';
import { loadCommitments } from '../commitments/load';
import { log } from '../logger';

async function isProjectManager(tx: Tx, projectId: string): Promise<boolean> {
  return (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${projectId}) as ok`)).rows[0]?.ok === true;
}

/**
 * Prepares the reviews due now for the project manager, and returns how many were made. Anyone else
 * gets none, and nothing is read for them.
 */
export async function prepareReviews(tx: Tx, projectId: string, userId: string, pinned: string | undefined): Promise<number> {
  if (!(await isProjectManager(tx, projectId))) return 0;
  const data = await loadCommitments(tx, projectId, userId, pinned);
  if (!data) return 0;
  const { snapshot, calendar } = data;
  const today = snapshot.today;
  const due = new Map(data.commitments.map((c) => [c.taskId, c]));
  const milestones = snapshot.tasks
    .filter((t) => t.milestone && !t.summary)
    .map((t) => ({
      taskId: t.id,
      name: t.name,
      done: t.status === 'done',
      doneOn: t.status === 'done' ? t.finish : null,
      dateOn: due.get(t.id)?.due ?? t.deadline ?? t.baseline?.finish ?? t.finish,
    }));
  const made = (
    await tx.execute<{ milestone_task_id: string | null; occasion: ReviewOccasion; milestone_on: string }>(
      sql`select milestone_task_id, occasion, milestone_on::text from private_review_made where project_id = ${projectId} order by milestone_on`,
    )
  ).rows;
  const wanted = reviewsDue({ today, milestones, made: made.map((m) => ({ taskId: m.milestone_task_id, occasion: m.occasion, on: m.milestone_on })) });
  if (wanted.length === 0) return 0;

  // The records the facts are composed from, as the project manager reads them.
  const people = snapshot.people.map((p) => p.name).filter((n) => n.trim().length > 2);
  const me = (await tx.execute<{ name: string }>(sql`select name from app_user where id = app.user_id()`)).rows[0]?.name ?? '';
  const namesSomeone = (text: string) => people.some((n) => n !== me && text.includes(n));
  const otherParty = new Set(snapshot.parties.filter((p) => p.kind !== 'internal').map((p) => p.id));
  const partyOf = new Map(snapshot.people.map((p) => [p.id, p.partyId]));
  const lowCheckins = data.checkins
    .filter((c) => c.confidence === 'at_risk' || c.confidence === 'will_miss')
    .map((c) => ({ taskId: c.taskId, on: c.checkedOn, confidence: c.confidence as 'at_risk' | 'will_miss' }));
  const commitments = data.commitments
    .filter((c) => !namesSomeone(c.name))
    .map((c) => ({
      taskId: c.taskId,
      name: c.name,
      due: c.due,
      done: c.kept,
      party: c.owners.some((o) => otherParty.has(partyOf.get(o.personId) ?? '')),
      contractDate: c.owedToPartyId !== null && c.dueSource === 'deadline',
    }));
  const entries = (
    await tx.execute<{ id: string; kind: 'risk' | 'issue'; title: string; status: string; raised_on: string; closed_on: string | null; risk_raised_on: string | null }>(
      sql`select e.id, e.kind::text as kind, e.title, e.status, e.raised_on::text, e.closed_on::text,
                 (select min(r.raised_on)::text from record_link l join register_entry r on r.id = case when l.from_id = e.id then l.to_id else l.from_id end
                  where (l.from_id = e.id or l.to_id = e.id) and r.kind = 'risk' and r.state = 'confirmed') as risk_raised_on
          from register_entry e
          where e.project_id = ${projectId} and e.state = 'confirmed' and e.kind in ('risk', 'issue')`,
    )
  ).rows.filter((e) => !namesSomeone(e.title));
  const decisions = (
    await tx.execute<{
      id: string;
      question: string;
      kind: 'general' | 'request' | 'slip';
      task_id: string | null;
      decided_on: string;
      look_back_on: string | null;
      outcome: string | null;
      outcome_on: string | null;
    }>(
      sql`select id, question, kind, task_id, decided_on::text, look_back_on::text, outcome, outcome_on::text from decision
          where project_id = ${projectId} and status = 'decided' and decided_by = app.user_id() and decided_on is not null`,
    )
  ).rows.filter((d) => !namesSomeone(d.question) && !(d.outcome && namesSomeone(d.outcome)));
  const asked = (
    await tx.execute<{ line_key: string; answered_on: string }>(
      sql`select line_key, answered_on::text from not_heard_answer where project_id = ${projectId} and answer = 'asked' and line_key like 'commitment:%'`,
    )
  ).rows.map((a) => ({ taskId: a.line_key.split(':')[1]!, on: a.answered_on }));

  let count = 0;
  for (const w of wanted) {
    const earlier = (
      await tx.execute<{ milestone_on: string; habit_key: HabitKey | null; habit_own: string | null }>(
        sql`select milestone_on::text, habit_key, habit_own from private_review where project_id = ${projectId} and milestone_on <= ${w.on}
            order by milestone_on desc, created_at desc limit 1`,
      )
    ).rows[0];
    const madeBefore = made.filter((m) => m.milestone_on < w.on).at(-1)?.milestone_on;
    const from = madeBefore ?? earlier?.milestone_on ?? snapshot.projectStart;
    const facts: ReviewFacts = composeReview({
      calendar,
      milestone: { taskId: w.taskId, name: w.name, occasion: w.occasion, on: w.on },
      from: from < w.on ? from : snapshot.projectStart,
      to: w.on,
      lowCheckins,
      commitments,
      risks: entries.filter((e) => e.kind === 'risk').map((e) => ({ id: e.id, title: e.title, raisedOn: e.raised_on, happenedOn: e.status === 'happened' ? (e.closed_on ?? null) : null })),
      issues: entries.filter((e) => e.kind === 'issue').map((e) => ({ id: e.id, title: e.title, raisedOn: e.raised_on, riskRaisedOn: e.risk_raised_on })),
      decisions: decisions.map((d) => ({
        id: d.id,
        question: d.question,
        kind: d.kind,
        taskId: d.task_id,
        decidedOn: d.decided_on,
        lookBackOn: d.look_back_on,
        outcome: d.outcome,
        outcomeOn: d.outcome_on,
      })),
      asked,
      previousHabit: earlier && (earlier.habit_key || earlier.habit_own) ? { key: earlier.habit_key, own: earlier.habit_own } : null,
    });
    await tx.execute(sql`savepoint review`);
    try {
      await tx.execute(
        sql`insert into private_review (id, org_id, project_id, milestone_task_id, occasion, owner_user_id, prepared_on, milestone_on, period_from, period_to, facts, habits_offered)
            values (app.uuidv7(), app.org_id(), ${projectId}, ${w.taskId}, ${w.occasion}, app.user_id(), ${today}, ${w.on}, ${facts.from}, ${facts.to},
                    ${JSON.stringify(facts)}::jsonb, ${sql.param(habitsFor(facts))}::text[])
            on conflict do nothing`,
      );
      await tx.execute(
        sql`insert into private_review_made (id, org_id, project_id, owner_user_id, milestone_task_id, occasion, milestone_on)
            values (app.uuidv7(), app.org_id(), ${projectId}, app.user_id(), ${w.taskId}, ${w.occasion}, ${w.on}) on conflict do nothing`,
      );
      await tx.execute(sql`release savepoint review`);
      count += 1;
    } catch (e) {
      // A review the database refuses (its facts would name someone) is not made; only that it failed is logged.
      await tx.execute(sql`rollback to savepoint review`);
      log('warn', 'privateReview.notMade', { projectId, error: (e as { code?: string }).code ?? 'unknown' });
    }
  }
  return count;
}
