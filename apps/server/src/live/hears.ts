/**
 * What a person hears of while a page is open: the projects they may see and how much of each, and the channels they read. It is
 * asked of the database under their own access when their page opens, about once a minute while it stands open, and whenever
 * something about their own place changes. Migration 0226 says of each change whom it is for.
 */
import { sql, withContext, type Db } from '@almodeer/db';

/** Whom a change is for (migration 0226). */
export type Audience = 'all' | 'ours' | 'managers' | 'leads' | 'org';

/** What the database says of a change: ids and whom it is for, never what was changed. */
export interface Change {
  /** Null for the end of a session, which belongs to no organisation. */
  org: string | null;
  /** Null for something of the organisation's own. */
  project: string | null;
  for: Audience;
  /** The person whose own place it is about. Nobody else is told. */
  who: string | null;
  /** Whose change it was. They alone are told that it was theirs. */
  by: string | null;
  /** Somebody is writing in what stands as it did. */
  words?: true;
}

/** How much of a project they may read: they run it, they read its plan, or they read a part of it. */
type Reads = 'managers' | 'ours' | 'all';
export interface Hears {
  projects: ReadonlyMap<string, Reads>;
  channels: ReadonlySet<string>;
  /** Of the organisation's own people, and not a guest from outside. */
  member: boolean;
  /** Leads the organisation, and so sees every project's figures. */
  leads: boolean;
}

/** Somebody who is in the organisation no more. */
export const NOTHING: Hears = { projects: new Map(), channels: new Set(), member: false, leads: false };

export function heardBy({ projects, member, leads }: Hears, { project, for: whom }: Pick<Change, 'project' | 'for'>): boolean {
  if (project === null) return whom === 'org' ? member : whom === 'leads' && leads;
  const reads = projects.get(project);
  switch (whom) {
    case 'all':
      return reads !== undefined;
    case 'ours':
      return reads === 'ours' || reads === 'managers';
    case 'managers':
      return reads === 'managers';
    case 'leads':
      return reads === 'managers' || (reads !== undefined && leads);
    case 'org':
      return member;
  }
}

/** What Deputy or a colleague proposes to record from a message is our own side's: a party is never told that there is anything. */
export const readsProposals = ({ projects }: Hears, project: string): boolean => (projects.get(project) ?? 'all') !== 'all';

/** Asks the database. Null where the person isn't in the organisation. */
export async function hearsOf(db: Db, who: { userId: string; orgId: string }): Promise<Hears | null> {
  return withContext(db, who, async (tx) => {
    const { rows } = await tx.execute<{ role: string | null; projects: Record<string, Reads>; channels: string[] }>(sql`
      select app.org_role() as role,
        coalesce((select jsonb_object_agg(p.id, case when app.manages_project(p.id) then 'managers' when app.sees_plan(p.id) then 'ours' else 'all' end) from project p), '{}') as projects,
        array(select id::text from conversation_channel) as channels`);
    const { role, projects, channels } = rows[0]!;
    if (!role) return null;
    return { projects: new Map(Object.entries(projects)), channels: new Set(channels), member: role !== 'guest', leads: ['owner', 'admin', 'portfolio_lead'].includes(role) };
  });
}
