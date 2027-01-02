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

/** What `app.channel_reader` gives, or `readerOf` for a project whose channel may not be there yet. */
export type ReaderRow = { project_id: string; org_role: OrgRole; project_role: ProjectRole; person_id: string | null; archived: boolean; time_zone: string };

/** The reader a row describes. Refused as not found when there is none. */
export function asReader(ask: Asking, r: ReaderRow | undefined): Reader {
  if (!r) throw notFound();
  return {
    userId: ask.userId,
    orgId: ask.orgId,
    projectId: r.project_id,
    orgRole: r.org_role,
    projectRole: r.project_role,
    personId: r.person_id,
    archived: r.archived,
    timeZone: r.time_zone,
    today: todayIn(r.time_zone, ask.config.ALMODEER_TODAY),
    link: (path, params = {}) => signLink(ask.config.FILE_SIGNING_SECRET, path, params, { userId: ask.userId, orgId: ask.orgId }),
  };
}

/** The reader of a project's team channel, there or not yet written in. Refused as not found to anyone else. */
export async function readerOf(tx: Tx, ask: Asking, projectId: string): Promise<Reader> {
  const rows = await tx.execute<ReaderRow>(
    sql`select p.id as project_id, app.org_role() as org_role, app.project_role(p.id) as project_role, app.project_archived(p.id) as archived, p.time_zone,
          (select m.person_id from project_member m where m.project_id = p.id and m.user_id = app.user_id()) as person_id
        from project p where p.id = ${projectId} and app.reads_team_channel(p.id)`,
  );
  return asReader(ask, rows.rows[0]);
}

/** The reader of a message's channel, or a file's. Neither row is there for anyone else. */
export async function readerAt(tx: Tx, ask: Asking, table: 'message' | 'message_file', id: string): Promise<Reader> {
  return asReader(ask, (await tx.execute<ReaderRow>(sql`select r.* from ${sql.identifier(table)} x, app.channel_reader(x.channel_id) r where x.id = ${id}`)).rows[0]);
}

/** Every channel the person reads, in all their projects: whoever tells them of a change asks this first. */
export async function channelsRead(tx: Tx): Promise<string[]> {
  return (await tx.execute<{ id: string }>(sql`select id from conversation_channel`)).rows.map((c) => c.id);
}
