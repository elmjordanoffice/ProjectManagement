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
  /** The last answers on the same piece of work that the person had before them then, as far as the device knew any. */
  seen: z.array(z.uuid()).max(3).default([]),
});

interface Answer {
  projectId: string;
  taskId: string;
  personId: string;
  /** Null with a day: how sure its owner is follows from that. */
  confidence: Confidence | null;
  expectedOn: string | null;
  percent?: number | null;
  note?: string | null;
  waited: z.infer<typeof waitedInput>;
}

/** How long it may have been on its way here, which the device can't count: until then an answer it hadn't seen may be the newer one. */
const ON_ITS_WAY_S = 60;
/** Longer ago than this, it says nothing of how the work stands. */
const MOST_MS = 30 * 24 * 60 * 60 * 1000;
/** The same answer sent again: the way here may have taken a while, once or both times. */
const SAME_WITHIN_S = 300;

type Recorded = { id: string; version: number; same: boolean };
type Task = { percent: number; done: boolean; given_at: Date; time_zone: string; last_on: string | null };

export type Given = { on: string; at: Date } | { checkinId: string; taskVersion: number };

/** The day and the moment it was given, or what was recorded of it when it was sent before. */
export async function given(tx: Tx, userId: string, answer: Answer, today: string, pinnedToday: string | undefined): Promise<Given> {
  const { projectId, taskId, personId, waited } = answer;
  if (waited.by !== userId) throw new TRPCError({ code: 'FORBIDDEN', message: 'otherAccount' });
  if (waited.ms > MOST_MS) throw new TRPCError({ code: 'BAD_REQUEST', message: 'answerTooOld' });
  // Two tabs can send the same one at once: the second finds what the first recorded.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`${taskId}:${personId}`} || ':waited', 0))`);
  // Never before the work was there.
  const at = sql`greatest(now() - make_interval(secs => ${waited.ms / 1000}), t.created_at)`;
  const seen = sql`(select max(s.created_at) from commitment_checkin s
                     where s.project_id = ${projectId} and s.task_id = ${taskId} and s.person_id = ${personId} and s.id = any(${sql.param(waited.seen)}::uuid[]))`;
  const since = (
    await tx.execute<Recorded>(
      sql`select * from (
            select c.id, t.version, coalesce(c.given_at, c.created_at) as said_at, ${at} as at,
                   (abs(extract(epoch from coalesce(c.given_at, c.created_at) - ${at})) < ${SAME_WITHIN_S} and c.created_by = ${userId}::uuid
                    and (${answer.confidence}::confidence is null or c.confidence = ${answer.confidence}::confidence) and c.expected_on is not distinct from ${answer.expectedOn}::date
                    and c.percent_complete is not distinct from ${answer.percent ?? null}::smallint and c.note is not distinct from ${answer.note || null}::text) as same
            from commitment_checkin c join plan_task t on t.id = c.task_id
            where c.project_id = ${projectId} and c.task_id = ${taskId} and c.person_id = ${personId} and c.created_at > coalesce(${seen}, '-infinity')) c
          where c.same or c.said_at > c.at - make_interval(secs => ${ON_ITS_WAY_S})
          order by c.same desc, c.said_at desc limit 1`,
    )
  ).rows[0];
  if (since?.same) return { checkinId: since.id, taskVersion: since.version };
  const task = (
    await tx.execute<Task>(sql`
      select t.percent_complete as percent, t.status = 'done' as done, ${at} as given_at, p.time_zone,
             (select max(c.checked_on)::text from commitment_checkin c where c.task_id = t.id and c.person_id = ${personId}) as last_on
      from plan_task t join project p on p.id = t.project_id
      where t.id = ${taskId} and t.project_id = ${projectId}`)
  ).rows[0];
  if (!task) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  const moved = typeof answer.percent === 'number' && task.percent !== waited.percent;
  if (since || task.done || moved) throw new TRPCError({ code: 'CONFLICT', message: 'answeredSince' });
  const givenAt = new Date(task.given_at);
  // Nor before the answer it follows.
  const day = [todayIn(task.time_zone, pinnedToday, givenAt), task.last_on ?? ''].sort().at(-1)!;
  return { on: day < today ? day : today, at: givenAt };
}

/** Keeps the moment beside an answer that was recorded just now. */
export const keepGiven = (tx: Tx, checkinId: string, at: Date) => tx.execute(sql`select app.checkin_given(${checkinId}::uuid, ${at.toISOString()}::timestamptz)`);
