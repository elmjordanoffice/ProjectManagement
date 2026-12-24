/** The project of what an address names, so that a link opened with another project on the page changes to the right one. */
import { sql, type Tx } from '@almodeer/db';

/** What an address of the app can name by its id, each with a project of its own. */
const NAMED = ['message', 'plan_task', 'register_entry', 'decision', 'change_request', 'stakeholder', 'source_document', 'outgoing', 'saved_report', 'meeting_brief', 'private_review', 'rehearsal', 'scenario'] as const;

/** Row-level security reads each of them, so a record this person may not read is as good as none: they are never told that it exists. */
export async function whereIs(tx: Tx, id: string): Promise<string | null> {
  const each = NAMED.map((table) => sql`select project_id from ${sql.identifier(table)} where id = ${id}`);
  return (await tx.execute<{ project_id: string }>(sql`${sql.join(each, sql` union all `)} limit 1`)).rows[0]?.project_id ?? null;
}
