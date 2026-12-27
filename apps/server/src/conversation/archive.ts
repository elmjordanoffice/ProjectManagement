/**
 * What the archive reads of a project's conversation (docs/conversation.md sections 7.2 and 7.3), as the
 * person asking, so row-level security gives each of these to the channel's readers alone: the files sent in
 * it, which the export packs; the message a file kept in the archive came from, for its page; and whether
 * anything was said at all, for the line that says the messages are not in the export.
 */
import { sql, type Tx } from '@almodeer/db';

/** A sent file as it is stored. */
export type StoredFile = { id: string; file_key: string; content_type: string; file_name: string; file_size: number };

export async function sentFiles(tx: Tx, projectId: string): Promise<StoredFile[]> {
  return (
    await tx.execute<StoredFile>(sql`select id, file_key, content_type, file_name, file_size from message_file where project_id = ${projectId} and message_id is not null`)
  ).rows;
}

/** The message whose file was kept as this one of the archive, with the day it was said; null when there is none, when it was removed, and for anyone who does not read it. */
export async function keptFrom(tx: Tx, documentId: string): Promise<{ messageId: string; channelId: string; on: string } | null> {
  const row = (
    await tx.execute<{ message_id: string; channel_id: string; on_day: string }>(
      sql`select f.message_id, f.channel_id, coalesce(m.said_on, m.on_day)::text as on_day from message_file f join message m on m.id = f.message_id where f.kept_as = ${documentId} limit 1`,
    )
  ).rows[0];
  return row ? { messageId: row.message_id, channelId: row.channel_id, on: row.on_day } : null;
}

/** The file of the archive that holds the same stored file, where there is one; one that a newer version took the place of is none. */
export async function keptAs(tx: Tx, f: { project_id: string; file_key: string }): Promise<string | null> {
  const row = (
    await tx.execute<{ id: string }>(
      sql`select id from source_document where project_id = ${f.project_id} and purpose = 'archive' and file_key = ${f.file_key} and lifecycle is distinct from 'replaced' limit 1`,
    )
  ).rows[0];
  return row?.id ?? null;
}

/** Whether the project's conversation holds a message this person reads. */
export async function hasMessages(tx: Tx, projectId: string): Promise<boolean> {
  return (await tx.execute<{ ok: boolean }>(sql`select exists (select 1 from message where project_id = ${projectId}) as ok`)).rows[0]!.ok;
}
