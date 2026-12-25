/**
 * Backlog items as the screens show them (docs/delivery-and-agile.md sections 6.2, 8.2 and 9.3): each
 * item with its kind, epic, estimate, sprint, release, owners, the parties it is shared with and what
 * its card says ("Returned", "Added after the start", "Accepted", "Carried over from Sprint {n}",
 * "Stuck"). An estimate is the team's, so no person is named beside it.
 */
import { sql, type Tx } from '@almodeer/db';
import { activeSprint, pointsOf, type ColumnCategory, type ItemKind } from '@almodeer/domain';
import { addedOn, currentSprint, sharedWith, type AgileData, type AnswerView, type ItemView, type SprintView } from './load';

export interface SprintRef {
  id: string;
  number: number;
  /** The team's name, or null for "Sprint {n}". */
  name: string | null;
  state: SprintView['state'];
  startsOn: string;
  endsOn: string;
}

export interface ReleaseRef {
  id: string;
  number: number;
  /** The team's name, or null for "Release {n}". */
  name: string | null;
}

export interface ItemOut {
  id: string;
  kind: Exclude<ItemKind, 'epic'>;
  name: string;
  rank: string;
  epic: { id: string; name: string } | null;
  /** The team's estimate in points, or none. */
  estimate: number | null;
  sprint: SprintRef | null;
  release: ReleaseRef | null;
  status: ColumnCategory;
  columnId: string | null;
  owners: string[];
  ownerIds: string[];
  /** The parties it is shared with, by name. */
  sharedWith: string[];
  answer: Pick<AnswerView, 'outcome' | 'reason' | 'productOwner' | 'recordedBy' | 'evidence'> | null;
  /** The sprint whose close moved it on, by number. */
  carriedFrom: number | null;
  addedAfterStart: boolean;
  /** The day it was added, when that was after the sprint had started. */
  addedOn: string | null;
  stuck: boolean;
  criteria: string[];
  /** The Jira key it came in under, for those who read the plan: its row says "From Jira · WGA-6". */
  jiraKey: string | null;
  version: number;
}

export const sprintRef = (s: SprintView): SprintRef => ({ id: s.id, number: s.number, name: s.name, state: s.state, startsOn: s.startsOn, endsOn: s.endsOn });

/** What a day's stand-up belongs to: the sprint that runs, or the project itself in continuous flow. */
interface StandupOf extends Pick<AgileData, 'projectId' | 'cadence' | 'today'> {
  sprints: readonly Pick<SprintView, 'id' | 'state'>[];
}

/** The items said to be stuck in today's stand-up of the active sprint, as those who read the team's records read them. */
export async function stuckToday(tx: Tx, data: StandupOf): Promise<Set<string>> {
  // In continuous flow, today's stand-up belongs to no sprint (section 14.1).
  const sprint = data.cadence === 'flow' ? null : activeSprint(data.sprints);
  if (!sprint && data.cadence !== 'flow') return new Set();
  const rows = (
    await tx.execute<{ task_id: string }>(
      sql`select distinct x->>'taskId' as task_id from standup_answer a, jsonb_array_elements(a.stuck) x
          where a.project_id = ${data.projectId} and a.sprint_id is not distinct from ${sprint?.id ?? null}::uuid and a.on_day = ${data.today}::date`,
    )
  ).rows;
  return new Set(rows.map((r) => r.task_id));
}

/**
 * The same, as the reason a commitment is at risk (section 17.2): for whoever reads the team's own records, and none for
 * anyone else, a client's or a vendor's people on the team included. Which items, never what was said about them.
 */
export async function stuckCommitments(tx: Tx, projectId: string, agile: { cadence: StandupOf['cadence']; sprints: StandupOf['sprints'] } | null, today: string): Promise<Set<string>> {
  if (!agile || !(await tx.execute<{ reads: boolean }>(sql`select app.reads_team_records(${projectId}) as reads`)).rows[0]!.reads) return new Set();
  return stuckToday(tx, { projectId, cadence: agile.cadence, sprints: agile.sprints, today });
}

/** Each item as the screens show it, with what its card says. */
export function presenter(data: AgileData, stuck: ReadonlySet<string>): (item: ItemView) => ItemOut {
  const sprints = new Map(data.sprints.map((s) => [s.id, s]));
  const releases = new Map(data.releases.map((r) => [r.id, r]));
  const epics = new Map(data.items.filter((i) => i.kind === 'epic').map((e) => [e.id, e]));
  const parties = new Map(data.parties.map((p) => [p.id, p.name]));
  const active = currentSprint(data);
  return (item) => {
    const sprint = item.sprintId ? sprints.get(item.sprintId) : undefined;
    const release = item.releaseId ? releases.get(item.releaseId) : undefined;
    const epic = item.epicId ? epics.get(item.epicId) : undefined;
    const answer = data.answers.get(item.id);
    const from = data.carriedFrom.get(item.id);
    const added = active && item.sprintId === active.id ? addedOn(data, active, item.id) : null;
    return {
      id: item.id,
      kind: item.kind as ItemOut['kind'],
      name: item.name,
      rank: item.rank!,
      epic: epic ? { id: epic.id, name: epic.name } : null,
      estimate: item.estimateTenths === null ? null : pointsOf(item.estimateTenths),
      sprint: sprint ? sprintRef(sprint) : null,
      release: release ? { id: release.id, number: release.number, name: release.name } : null,
      status: item.status,
      columnId: item.columnId,
      owners: item.owners.map((o) => o.name),
      ownerIds: item.owners.map((o) => o.id),
      sharedWith: sharedWith(data, item).map((p) => parties.get(p) ?? ''),
      answer: answer ? { outcome: answer.outcome, reason: answer.reason, productOwner: answer.productOwner, recordedBy: answer.recordedBy, evidence: answer.evidence } : null,
      carriedFrom: from ? (sprints.get(from)?.number ?? null) : null,
      addedAfterStart: added !== null,
      addedOn: added,
      stuck: stuck.has(item.id),
      criteria: item.criteria,
      jiraKey: item.jiraKey,
      version: item.version,
    };
  };
}
