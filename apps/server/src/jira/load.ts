/**
 * The project as a Jira import meets it (docs/delivery-and-agile.md section 16), read under the
 * manager's own access: its approach, the phase that runs in sprints, the board's columns, the
 * releases, the people and the keys earlier imports brought in. And the file, read again from the
 * store under its fingerprint.
 */
import type { JiraFile } from '@almodeer/documents';
import { readApart } from '../apart';
import { sql, type Tx } from '@almodeer/db';
import type { ColumnCategory } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import type { FileStore } from '../files';
import { storedBytes, type StoredFile } from '../storedFile';
import type { JiraProject } from './mapping';

export async function jiraProject(tx: Tx, projectId: string): Promise<JiraProject> {
  const project = (
    await tx.execute<{ approach: string; works: boolean; manages: boolean }>(
      sql`select approach::text, app.works_in_sprints(id) as works, app.manages_project(id) as manages from project where id = ${projectId}`,
    )
  ).rows[0];
  if (!project) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  if (!project.manages) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
  // Only a project whose work runs in sprints has a backlog to bring issues into.
  if (!project.works || (project.approach !== 'agile' && project.approach !== 'hybrid')) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  const phase = (await tx.execute<{ id: string }>(sql`select id from plan_task where project_id = ${projectId} and in_sprints order by position, id limit 1`)).rows[0];
  if (project.approach === 'hybrid' && !phase) throw new TRPCError({ code: 'BAD_REQUEST', message: 'noSprintPhase' });
  const columns = (
    await tx.execute<{ id: string; name: string | null; preset: JiraProject['columns'][number]['preset']; category: ColumnCategory }>(
      sql`select id, name, preset, category from board_column where project_id = ${projectId} order by position`,
    )
  ).rows;
  const releases = (
    await tx.execute<{ id: string; number: number; name: string | null; delivered: boolean }>(sql`select id, number, name, delivered_on is not null as delivered from release where project_id = ${projectId} order by number`)
  ).rows;
  const people = (await tx.execute<{ id: string; name: string; email: string | null }>(sql`select id, name, email from person where project_id = ${projectId} order by name, id`)).rows;
  const keys = (
    await tx.execute<{ external_key: string; id: string; kind: 'epic' | 'story' | 'bug' | 'task' }>(
      sql`select external_key, id, kind from plan_task where project_id = ${projectId} and external_key is not null`,
    )
  ).rows;
  return {
    approach: project.approach === 'agile' ? 'agile' : 'hybrid',
    sprintPhaseId: project.approach === 'hybrid' ? phase!.id : null,
    columns,
    releases,
    people,
    keys: new Map(keys.map((k) => [k.external_key, { id: k.id, kind: k.kind }])),
  };
}

/** The Jira file this organisation stored, read again: it was read once when uploaded, so a refusal here means it changed in the store. */
export async function storedJira(files: FileStore, orgId: string, file: StoredFile): Promise<JiraFile> {
  const read = await readApart('jira', await storedBytes(files, orgId, file));
  if (!read.ok) throw new TRPCError({ code: 'BAD_REQUEST', message: 'unreadable' });
  return read.file;
}
