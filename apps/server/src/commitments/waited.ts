/**
 * An answer given without a connection, which comes once the device has one again (apps/app/src/task/waiting.ts). It is
 * recorded for the day it was given and for the person who gave it, once however often it is sent, and never over something newer.
 * It is given on a task of the plan, so by somebody who reads the plan.
 */
import { sql, type Tx } from '@almodeer/db';
import type { Confidence } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { todayIn } from '../plan/snapshot';

export const waitedInput = z.object({
  /** Who gave it. Whoever is signed in on the device by now may be somebody else. */
  by: z.uuid(),
  /** How long ago that was. The device's clock may be wrong, and is as wrong now as it was then. */
  ms: z.number().int().min(0),
  /** The share of the work that was done when it was given. */
  percent: z.number().int().min(0).max(100),
});

interface Answer {
  projectId: string;
  taskId: string;
  personId: string;
  confidence: Confidence;
  expectedOn: string | null;
  percent?: number | null;
  note?: string | null;
  waited: z.infer<typeof waitedInput>;
}

type Recorded = { id: string; same: boolean; version: number };

/** The day it was given, or what was recorded of it when it was sent before. */
export async function given(tx: Tx, userId: string, answer: Answer, today: string, pinnedToday: string | undefined): Promise<{ on: string } | { checkinId: string; taskVersion: number }> {
  const { projectId, taskId, personId, waited } = answer;
  if (waited.by !== userId) throw new TRPCError({ code: 'FORBIDDEN', message: 'otherAccount' });
  // Two tabs can send the same one at once: the second finds what the first recorded.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${taskId}:${personId}`} || ':waited', 0))`);
  const since = (
    await tx.execute<Recorded>(
      sql`select c.id, t.version, (c.created_by = ${userId}::uuid and c.confidence = ${answer.confidence}::confidence and c.expected_on is not distinct from ${answer.expectedOn}::date
              and c.percent_complete is not distinct from ${answer.percent ?? null}::smallint and c.note is not distinct from ${answer.note || null}::text) as same
          from commitment_checkin c join plan_task t on t.id = c.task_id
          where c.project_id = ${projectId} and c.task_id = ${taskId} and c.person_id = ${personId} and c.created_at > now() - make_interval(secs => ${waited.ms / 1000})
          order by c.created_at desc limit 1`,
    )
  ).rows[0];
  if (since?.same) return { checkinId: since.id, taskVersion: since.version };
  const task = (await tx.execute<{ percent: number; done: boolean; time_zone: string }>(sql`
    select t.percent_complete as percent, t.status = 'done' as done, p.time_zone from plan_task t join project p on p.id = t.project_id
    where t.id = ${taskId} and t.project_id = ${projectId}`)).rows[0];
  if (!task) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  const moved = typeof answer.percent === 'number' && task.percent !== waited.percent;
  if (since || task.done || moved) throw new TRPCError({ code: 'CONFLICT', message: 'answeredSince' });
  const on = todayIn(task.time_zone, pinnedToday, new Date(Date.now() - waited.ms));
  return { on: on < today ? on : today };
}
