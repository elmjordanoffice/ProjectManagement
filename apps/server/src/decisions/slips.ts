/**
 * Slip decisions (docs/living-plans.md sections 10.2 and 10.6; docs/spaces-and-registers.md section
 * 10): when an owner says a commitment will miss its date, the project manager decides between a new
 * date, a change to the plan, or accepting the slip. The decision is opened by the step that runs when
 * a manager opens Today, as that manager, once for each will-miss check-in; it involves the owner who
 * said so, so they can read it, unless that owner is the sponsor, who reads no slip and is never named
 * on one (decision E32; migration 0025). Its question is worded by code from the task's name, which is all it
 * keeps; the facts beside it (who waits on it, the critical path, its deadline) are read when shown.
 */
import { sql, type Tx } from '@almodeer/db';
import { codeOptionText, type Locale } from '@almodeer/i18n';
import { SLIP_OPTIONS, type DecisionOption } from '@almodeer/domain';
import { loadCommitments } from '../commitments/load';

/** The three options of a slip, worded by code; their stored words are only a fallback, as the app words them in each reader's language. */
export function slipOptions(language: Locale): DecisionOption[] {
  return SLIP_OPTIONS.map((id) => {
    const words = codeOptionText(language, id)!;
    return { id, label: words.label, origin: 'code' as const, consequence: words.consequence };
  });
}

/**
 * Opens a slip decision for each commitment its owner says will miss, unless a slip on its task was
 * opened since that check-in or is still open. Safe to repeat. Returns how many it opened.
 */
export async function composeSlips(tx: Tx, orgId: string, projectId: string, userId: string, pinned: string | undefined): Promise<number> {
  const data = await loadCommitments(tx, projectId, userId, pinned);
  if (!data) return 0;
  // Which check-in a slip came from is not readable here (app.decision_checkin_source keeps it), so
  // a check-in counts as answered by a slip on its task opened at or after it.
  const existing = (
    await tx.execute<{ task_id: string | null; status: string; created_at: Date }>(
      sql`select task_id, status, created_at from decision where project_id = ${projectId} and kind = 'slip'`,
    )
  ).rows;
  const openTasks = new Set(existing.filter((d) => d.status === 'open').map((d) => d.task_id));
  const answered = (taskId: string, checkedAt: string) => existing.some((d) => d.task_id === taskId && new Date(d.created_at).toISOString() >= checkedAt);
  const language = ((await tx.execute<{ locale: Locale }>(sql`select locale from app_user where id = app.user_id()`)).rows[0]?.locale ?? 'en') as Locale;
  const sponsors = new Set(
    (
      await tx.execute<{ id: string }>(
        sql`select pe.id from person pe join project_member m on m.project_id = pe.project_id and m.user_id = pe.user_id
            where pe.project_id = ${projectId} and m.role = 'sponsor'`,
      )
    ).rows.map((r) => r.id),
  );
  let opened = 0;
  for (const c of data.commitments.filter((x) => !x.kept && x.confidence === 'will_miss')) {
    // The owners' own latest word on it, of those who say it will miss.
    const latest = c.owners
      .map((o) => data.checkins.filter((k) => k.taskId === c.taskId && k.personId === o.personId).at(-1))
      .filter((k): k is NonNullable<typeof k> => !!k && k.confidence === 'will_miss')
      .sort((a, b) => a.checkedOn.localeCompare(b.checkedOn) || a.createdAt.localeCompare(b.createdAt))
      .at(-1);
    if (!latest || openTasks.has(c.taskId) || answered(c.taskId, latest.createdAt)) continue;
    await tx.execute(
      sql`insert into decision (id, org_id, project_id, kind, question, task_id, checkin_id, involved_person_ids, options, raised_on, created_by)
          values (app.uuidv7(), ${orgId}, ${projectId}, 'slip', ${c.name.slice(0, 500)}, ${c.taskId}, ${latest.id}, ${sql.param(sponsors.has(latest.personId) ? [] : [latest.personId])}::uuid[],
                  ${JSON.stringify(slipOptions(language))}::jsonb, ${data.snapshot.today}, app.user_id())`,
    );
    openTasks.add(c.taskId);
    opened += 1;
  }
  return opened;
}

/** What code reads beside a slip: who said it will miss and when, who waits on it, the critical path, and its deadline with where it comes from. */
export interface SlipFacts {
  saidBy: string | null;
  saidOn: string | null;
  waiting: number;
  critical: boolean;
  due: string | null;
  deadline: { on: string; source: string | null } | null;
}

export async function slipFacts(tx: Tx, decision: { id: string; project_id: string; task_id: string | null }, userId: string, pinned: string | undefined): Promise<SlipFacts | null> {
  if (!decision.task_id) return null;
  const data = await loadCommitments(tx, decision.project_id, userId, pinned);
  const c = data?.commitments.find((x) => x.taskId === decision.task_id);
  const task = data?.snapshot.tasks.find((t) => t.id === decision.task_id);
  if (!c || !task) return null;
  const said = (
    await tx.execute<{ name: string; checked_on: string }>(
      sql`select pe.name, s.checked_on::text from app.decision_checkin_source(${decision.id}) s join person pe on pe.id = s.person_id`,
    )
  ).rows[0];
  return {
    saidBy: said?.name ?? null,
    saidOn: said?.checked_on ?? null,
    waiting: c.downstream,
    critical: c.critical,
    due: c.due,
    deadline: task.deadlines[0] ? { on: task.deadlines[0].date, source: task.deadlines[0].source } : null,
  };
}
