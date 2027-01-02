/**
 * What the sponsor asked back before answering a question that was put to them (docs/reports-and-sponsor.md section 11.2).
 * It is a comment on that decision like any other, and a question while they still have to decide: one of their own, or a reply
 * of theirs that asks. Whoever else comments after it has answered it. So their card says that they asked, and the managers'
 * Today has it to answer, rather than the decision standing "with the sponsor" while the sponsor waits for the project.
 */
import { sql, type Tx } from '@almodeer/db';
import type { SponsorAskedBack } from '@almodeer/domain';
import { dayOrNone, projectClock } from '../plan/clock';

/** The newest of their questions on each decision of the project that waits for them, by the decision's id. */
export async function askedBackOn(tx: Tx, projectId: string, pinned: string | undefined): Promise<Map<string, SponsorAskedBack>> {
  const { rows } = await tx.execute<{ decision_id: string; id: string; words: string; by: string; asked_at: string; answered_by: string | null; answered_at: string | null }>(
    sql`select d.id as decision_id, q.id, q.body as words, sponsor.name as by, q.created_at as asked_at, a.by as answered_by, a.created_at as answered_at
        from decision d
        join person sponsor on sponsor.id = d.addressed_to_person_id
        join lateral (
          select c.id, c.body, c.created_at from comment c
          where c.project_id = d.project_id and c.subject_type = 'decision' and c.subject_id = d.id and c.author_id = sponsor.user_id
            and c.created_at >= d.asked_at and (c.reply_to_id is null or c.body ~ '[?؟]')
          order by c.created_at desc, c.id desc limit 1) q on true
        left join lateral (
          select coalesce(pe.name, u.name) as by, c.created_at from comment c
          join app_user u on u.id = c.author_id left join person pe on pe.project_id = c.project_id and pe.user_id = c.author_id
          where c.project_id = d.project_id and c.subject_type = 'decision' and c.subject_id = d.id and c.author_id <> sponsor.user_id and c.created_at > q.created_at
          order by c.created_at, c.id limit 1) a on true
        where d.project_id = ${projectId} and d.status = 'open' and d.asked_at is not null`,
  );
  if (!rows.length) return new Map();
  const clock = await projectClock(tx, projectId, pinned);
  return new Map(rows.map((r) => [r.decision_id, { commentId: r.id, by: r.by, words: r.words, on: dayOrNone(clock, r.asked_at)!, answered: r.answered_by && r.answered_at ? { by: r.answered_by, on: dayOrNone(clock, r.answered_at)! } : null }]));
}
