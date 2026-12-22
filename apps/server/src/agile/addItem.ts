/**
 * Adding an item or an epic to the backlog: the one place it is done, whoever asks for it. Plan → Backlog
 * calls it (routers/backlog.ts), and so does a message of the project conversation turned into a task on a
 * project that works in sprints (conversationRecords/record.ts; docs/conversation.md section 6.2). The
 * database decides who may add what, and gives the item its place (app.save_backlog_item).
 */
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { todayIn } from '../plan/snapshot';
import { agileFacts, requireSprints } from './load';

export const ADDED_KINDS = ['story', 'bug', 'task', 'epic'] as const;

export interface NewItem {
  projectId: string;
  kind: (typeof ADDED_KINDS)[number];
  name: string;
  parentId: string | null;
  criteria: readonly string[];
}

export async function addBacklogItem(tx: Tx, pinned: string | undefined, input: NewItem): Promise<{ id: string; version: number }> {
  const f = await agileFacts(tx, input.projectId);
  requireSprints(f.works);
  // On a Mixed project an item sits in a phase that runs in sprints: under the epic chosen, or else the first such phase.
  let parent = input.parentId;
  if (parent === null && f.approach === 'hybrid') {
    parent = (await tx.execute<{ id: string }>(sql`select id from plan_task where project_id = ${input.projectId} and in_sprints order by position, id limit 1`)).rows[0]?.id ?? null;
    if (!parent) throw new TRPCError({ code: 'BAD_REQUEST', message: 'noSprintPhase' });
  }
  const today = todayIn(f.timeZone, pinned);
  const row = (
    await tx.execute<{ task_id: string; version: number }>(
      sql`select task_id, version from app.save_backlog_item(${input.projectId}, null, null, ${input.kind}::task_kind, ${input.name}, ${parent}::uuid,
                                                            ${JSON.stringify(input.criteria)}::jsonb, ${today}::date)`,
    )
  ).rows[0]!;
  return { id: row.task_id, version: row.version };
}
