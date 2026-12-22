/**
 * A manager's own entry in a register, confirmed when saved, numbered by the database and raised on the
 * project's today: the one place it is made, whoever asks for it. The registers' pages call it
 * (routers/registers.ts), and so does a message of the project conversation turned into a risk, an issue or a
 * lesson (conversationRecords/record.ts; docs/conversation.md section 6.2).
 */
import { ENTRY_FIELDS, ENTRY_STATUSES_3B, type EntryInputSchema, type LessonScope, type RegisterKind } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import type { z } from 'zod';
import { requireManager } from '../access';
import { todayOf } from '../living/load';

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

/** A kind's fields, checked by its schema; a refusal reads as invalid. */
export function checkedFields(kind: RegisterKind, fields: unknown): Record<string, unknown> {
  const parsed = ENTRY_FIELDS[kind].safeParse(fields);
  if (!parsed.success) throw bad('invalid');
  return parsed.data as Record<string, unknown>;
}

export interface NewEntry {
  projectId: string;
  kind: RegisterKind;
  entry: z.output<typeof EntryInputSchema>;
  fields: Record<string, unknown>;
  tags: readonly string[];
  /** For a lesson, who may learn from it (docs/knowledge-and-archive.md section 13.2). */
  scope?: LessonScope | undefined;
}

export async function addEntry(tx: Tx, who: { orgId: string; pinned: string | undefined }, input: NewEntry): Promise<{ id: string; number: number; version: number }> {
  await requireManager(tx, input.projectId);
  const fields = checkedFields(input.kind, input.fields);
  const today = await todayOf(tx, input.projectId, who.pinned);
  const e = input.entry;
  const status = ENTRY_STATUSES_3B[input.kind][0]!;
  const row = (
    await tx.execute<{ id: string; number: number; version: number }>(
      sql`insert into register_entry (id, org_id, project_id, kind, title, description, owner_person_id, named_person_ids, status, raised_on, review_on,
            fields, state, origin, sharing, tags, scope, created_by)
          values (app.uuidv7(), ${who.orgId}, ${input.projectId}, ${input.kind}, ${e.title}, ${e.description}, ${e.ownerPersonId},
            ${sql.param(e.namedPersonIds)}::uuid[], ${status}, ${today}, ${e.reviewOn}, ${JSON.stringify(fields)}::jsonb, 'confirmed', 'manager',
            ${e.sharing}, ${sql.param(input.tags)}::text[], ${input.kind === 'lesson' ? (input.scope ?? 'project') : 'project'}, app.user_id())
          returning id, number, version`,
    )
  ).rows[0]!;
  return row;
}
