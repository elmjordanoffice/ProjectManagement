/** Checks shared by the routers, so a refusal reads clearly before row-level security refuses it anyway. */
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';

/**
 * The project's manager or co-manager (app.manages_project). Organisation owners and admins without
 * one of those project roles do not pass; checks that should include them use app.runs_project.
 */
export async function requireManager(tx: Tx, projectId: string): Promise<void> {
  const ok = (await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${projectId}) as ok`)).rows[0]?.ok;
  if (!ok) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
}

/**
 * The project manager alone: the acts that are theirs to decide, such as approving a document,
 * marking it sent, or counting a delivery as accepted (docs/living-plans.md 13).
 */
export async function requireProjectManager(tx: Tx, projectId: string): Promise<void> {
  const ok = (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${projectId}) as ok`)).rows[0]?.ok;
  if (!ok) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
}

/** Changes a row only if it is still at the version the person saw; otherwise says it changed elsewhere. */
export async function expectUpdated(tx: Tx, rows: { version: number }[], table: string, id: string): Promise<number> {
  if (rows[0]) return rows[0].version;
  const exists = (await tx.execute(sql`select 1 from ${sql.identifier(table)} where id = ${id}`)).rows.length > 0;
  throw new TRPCError(exists ? { code: 'CONFLICT', message: 'changedElsewhere' } : { code: 'NOT_FOUND', message: 'notFound' });
}
