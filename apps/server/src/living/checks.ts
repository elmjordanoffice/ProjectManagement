/** One check on a deliverable or a task, in the words of whoever adds it or the contract's: confirmed as it is saved. */
import { sql, type Tx } from '@almodeer/db';
import type { FactLink } from '@almodeer/domain';

export interface NewCheck {
  projectId: string;
  subject: { kind: 'deliverable'; fact: FactLink } | { kind: 'task'; taskId: string };
  check: string;
  /** The acceptance criterion it carries. */
  criterion: FactLink | null;
}

export async function addCheck(tx: Tx, orgId: string, { projectId, subject, check, criterion }: NewCheck): Promise<{ id: string; version: number }> {
  const d = subject.kind === 'deliverable' ? subject.fact : null;
  return (
    await tx.execute<{ id: string; version: number }>(
      sql`insert into quality_check (id, org_id, project_id, subject_kind, deliverable_fact_id, deliverable_fact_key, deliverable_fact_hash, deliverable_fact_label, task_id,
            check_text, criterion_fact_id, criterion_fact_key, criterion_fact_hash, criterion_fact_label, state, origin, created_by)
          values (app.uuidv7(), ${orgId}, ${projectId}, ${subject.kind}, ${d?.id ?? null}, ${d?.key ?? null}, ${d?.hash ?? null}, ${d?.label ?? null},
            ${subject.kind === 'task' ? subject.taskId : null}, ${check}, ${criterion?.id ?? null}, ${criterion?.key ?? null}, ${criterion?.hash ?? null}, ${criterion?.label ?? null},
            'confirmed', 'manager', app.user_id())
          returning id, version`,
    )
  ).rows[0]!;
}
