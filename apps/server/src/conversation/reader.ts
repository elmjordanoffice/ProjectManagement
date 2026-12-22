/**
 * The person reading a project's conversation, asked of the database once for each request. Someone who does
 * not read the channel is answered as for a project that has none, whatever they asked for: "not found",
 * never "not allowed", which would tell them there is something here (docs/conversation.md section 9).
 */
import { sql, type Tx } from '@almodeer/db';
import type { ChannelReader, OrgRole, ProjectRole } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import type { Env } from '../env';
import { todayIn } from '../plan/snapshot';
import { signLink } from '../transfer/links';

/** What a request brings: who asks, for which organisation, and the server's settings. */
export interface Asking {
  userId: string;
  orgId: string;
  config: Env;
}

export interface Reader extends ChannelReader {
  orgId: string;
  projectId: string;
  archived: boolean;
  /** The project's own date and time zone, which the messages' days and times are read in. */
  today: string;
  timeZone: string;
  /** Signs a path for this person alone, for five minutes. */
  link(path: string, params?: Record<string, string>): string;
}

export const notFound = () => new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });

/** The reader of a project's team channel. Refused as not found to anyone else. */
export async function readerOf(tx: Tx, ask: Asking, projectId: string): Promise<Reader> {
  const r = (
    await tx.execute<{ org_role: OrgRole; project_role: ProjectRole; person_id: string | null; archived: boolean; time_zone: string }>(
      sql`select app.org_role() as org_role, app.project_role(p.id) as project_role, app.project_archived(p.id) as archived, p.time_zone,
            (select m.person_id from project_member m where m.project_id = p.id and m.user_id = app.user_id()) as person_id
          from project p where p.id = ${projectId} and app.reads_team_channel(p.id)`,
    )
  ).rows[0];
  if (!r) throw notFound();
  return {
    userId: ask.userId,
    orgId: ask.orgId,
    projectId,
    orgRole: r.org_role,
    projectRole: r.project_role,
    personId: r.person_id,
    archived: r.archived,
    timeZone: r.time_zone,
    today: todayIn(r.time_zone, ask.config.ALMODEER_TODAY),
    link: (path, params = {}) => signLink(ask.config.FILE_SIGNING_SECRET, path, params, { userId: ask.userId, orgId: ask.orgId }),
  };
}

/** The project of a channel, a message or a file, for those who read it: the row is not there for anyone else. */
export async function projectOf(tx: Tx, table: 'conversation_channel' | 'message' | 'message_file', id: string): Promise<string> {
  const row = (await tx.execute<{ project_id: string }>(sql`select project_id from ${sql.identifier(table)} where id = ${id}`)).rows[0];
  if (!row) throw notFound();
  return row.project_id;
}
