/**
 * The status pipeline (docs/reports-and-sponsor.md section 9.5; docs/architecture.md section 3.9):
 * before every read of the status, for any reader, the sponsor included, and after every change to
 * the evidence made through the server, the server reads the evidence, runs the rule of
 * packages/domain/src/status.ts on it with the latest snapshot, and records any change through
 * `app.record_status`, which recomputes the evidence's fingerprint and refuses a snapshot computed
 * from other evidence. No route takes a status, a reason or a finish: the rule's result is the only
 * one ever recorded.
 *
 * The rule needs the latest snapshot in full, with the reasons still building up, which only the
 * managers read; so the pipeline runs as a manager of the project, the project manager first,
 * whoever's request it serves. The snapshot names no author and holds nothing that reader chose.
 */
import { calendarFor, firstStatuses, projectDayOf, projectStatus, STATUS_REASON_RULES, type ProjectClock, type ProjectStatus, type ShownSnapshot, type StatusInput, type StatusResult, type StoredReason, type StoredStatus } from '@almodeer/domain';
import type { Calendar } from '@almodeer/schedule';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { todayIn } from '../plan/snapshot';
import { log } from '../logger';
import { sharedLoad } from '../today/shared';
import { readStatusEvidence, type ReadEvidence } from './evidence';
import { readHistory, workOutReplay, type Replay } from './replay';

/** A reason as a snapshot keeps it (`app.valid_status_reasons`): its key, count, whether it counts, its day, and the ids of a dated reason's records. */
export interface DbReason {
  key: StoredReason['key'];
  count: number;
  counting: boolean;
  /** The day it began to count or, while it builds up, the day it was first recorded. */
  from: string;
  ids?: string[];
  /** A figure's reason still counting: the first working day it did not hold (migration 0029). */
  absent?: string;
}

export type SnapshotRow = {
  id: string;
  status: ProjectStatus;
  since_on: string;
  computed_on: string;
  computed_at: string;
  likely_on: string | null;
  earliest_on: string | null;
  latest_on: string | null;
  reasons: DbReason[];
  rule_version: number;
};

const DATED = new Set<StoredReason['key']>(['key_date_missed', 'contract_date_missed', 'duty_missed', 'payment_overdue']);

/** The reasons as the snapshot keeps them: no amount, name or word, the confidence reason a count and a day only. */
export function dbReasonsOf(stored: StoredStatus): DbReason[] {
  return stored.reasons.map((r): DbReason => {
    switch (r.key) {
      case 'key_date_missed':
      case 'contract_date_missed':
      case 'duty_missed':
      case 'payment_overdue':
        return { key: r.key, count: r.count, counting: true, from: r.since, ids: [...r.ids] };
      case 'spent_over_budget':
        return { key: r.key, count: r.count, counting: true, from: r.since };
      case 'likely_after_contract':
      case 'cost_forecast_over':
        return r.counting && r.absentSince ? { key: r.key, count: r.count, counting: true, from: r.since, absent: r.absentSince } : { key: r.key, count: r.count, counting: r.counting, from: r.since };
      case 'owed_work_at_risk':
        return { key: r.key, count: r.count, counting: r.counting, from: r.since };
    }
  });
}

/**
 * A snapshot as the rule reads it again. A figure's reason that counts began to hold the 10 working
 * days before the day it counts from; one still building up was first recorded on its day.
 */
export function storedOf(row: Pick<SnapshotRow, 'status' | 'since_on' | 'likely_on' | 'earliest_on' | 'latest_on' | 'reasons' | 'rule_version'>, calendar: Calendar): StoredStatus {
  return {
    ruleVersion: row.rule_version,
    status: row.status,
    since: row.since_on,
    finish: { earliest: row.earliest_on, likely: row.likely_on, latest: row.latest_on },
    reasons: row.reasons.map((r): StoredReason => {
      if (DATED.has(r.key) || r.key === 'spent_over_budget') return { key: r.key as Exclude<StoredReason['key'], 'likely_after_contract' | 'cost_forecast_over' | 'owed_work_at_risk'>, counting: true, count: r.count, since: r.from, ids: r.ids ?? [] };
      if (r.key === 'likely_after_contract' || r.key === 'cost_forecast_over') {
        const firstOn = r.counting ? calendar.dateAt(calendar.index(r.from) - STATUS_REASON_RULES[r.key].holdDays) : r.from;
        return { key: r.key, counting: r.counting, count: r.count, since: r.from, firstOn, absentSince: r.absent ?? null };
      }
      return { key: 'owed_work_at_risk', counting: r.counting, count: r.count, since: r.from };
    }),
  };
}

/** The latest snapshot in full; the managers alone read it (`status_snapshot_select`). */
export async function latestSnapshot(tx: Tx, projectId: string): Promise<SnapshotRow | null> {
  return (
    (
      await tx.execute<SnapshotRow>(
        sql`select id, status, since_on::text, computed_on::text, computed_at, likely_on::text, earliest_on::text, latest_on::text, reasons, rule_version
            from status_snapshot where project_id = ${projectId} order by computed_at desc, id desc limit 1`,
      )
    ).rows[0] ?? null
  );
}

/** A snapshot and what it showed, told apart by its id or, for a reader who is given none, by the moment it was recorded. */
export interface SnapshotMark {
  id: string;
  at: string;
}

/** What each of the project's snapshots showed, the oldest first: the first status rests on all of them (packages/domain `FirstStatus`). */
async function shownSnapshots(tx: Tx, projectId: string): Promise<(ShownSnapshot & SnapshotMark & { same: boolean })[]> {
  const rows = await tx.execute<Pick<SnapshotRow, 'id' | 'status' | 'computed_on' | 'computed_at' | 'likely_on' | 'earliest_on' | 'rule_version'> & { building: boolean; same: boolean }>(
    sql`select id, status, computed_on::text, computed_at, likely_on::text, earliest_on::text, rule_version, jsonb_path_exists(reasons, '$[*] ? (@.counting == false)') as building,
               (status, since_on, likely_on, earliest_on, latest_on, reasons) is not distinct from
                 (lag(status) over w, lag(since_on) over w, lag(likely_on) over w, lag(earliest_on) over w, lag(latest_on) over w, lag(reasons) over w) as same
        from status_snapshot where project_id = ${projectId} window w as (order by computed_at, id) order by computed_at, id`,
  );
  return rows.rows.map((r) => ({ id: r.id, at: isoOf(r.computed_at), day: r.computed_on, ruleVersion: r.rule_version, status: r.status, finish: { earliest: r.earliest_on, likely: r.likely_on }, building: r.building, same: r.same }));
}

/** What a snapshot records besides the rule's version, to compare it with the one before. */
const factsOf = (s: SnapshotRow): string => JSON.stringify([s.status, s.since_on, s.likely_on, s.earliest_on, s.latest_on, s.reasons]);

/**
 * When what the last snapshot shows was first recorded: a snapshot that differs from the one before by the rule's version alone,
 * and reads the same, changed nothing of the status.
 */
export function lastChange(snapshots: readonly { day: string; at: string; /** It records what the one before it did. */ same: boolean; /** It was shown as no status yet. */ none: boolean }[]): { on: string; at: string } | null {
  let i = snapshots.length - 1;
  if (i < 0) return null;
  while (i > 0 && snapshots[i]!.same && snapshots[i]!.none === snapshots[i - 1]!.none) i -= 1;
  return { on: snapshots[i]!.day, at: snapshots[i]!.at };
}

/** The moment a snapshot was recorded, as every page is given it. */
const isoOf = (at: string | Date): string => new Date(at).toISOString();

/** One run of the rule: the day, what it read, what it found, and the snapshot that stands after it. */
export interface StatusRun {
  day: string;
  timeZone: string;
  read: ReadEvidence;
  result: StatusResult;
  /** The snapshot the rule read as the latest before this run, as the rule reads it. */
  previous: StatusInput['previous'];
  /** The snapshots that were shown as no status yet, the latest among them where it is. */
  none: SnapshotMark[];
  /** The latest snapshot once the run is recorded: the day it was computed for and the moment it was recorded. */
  snapshot: { id: string; computedOn: string; computedAt: string; appended: boolean } | null;
  /** The project's day and the moment that the status, its finish or its reasons last changed. */
  changed: { on: string; at: string } | null;
  /** The finish forecast's chances for the day (docs/foresight.md section 5), which the rule does not read. */
  replay: Replay;
}

/**
 * Runs the rule for the project's today and records any change, inside the caller's transaction, as
 * a manager of the project. A day before the latest snapshot's is computed but not recorded: the
 * database refuses it (`staleDay`), and the latest snapshot stands.
 */
export async function runStatus(tx: Tx, projectId: string, userId: string, pinned: string | undefined, options: { record: boolean } = { record: true }): Promise<StatusRun | null> {
  const project = (await tx.execute<{ time_zone: string; archived_on: string | null }>(sql`select time_zone, archived_on::text from project where id = ${projectId}`)).rows[0];
  if (!project) return null;
  // An archived project's records no longer change, and its status stands as it was on the day it was archived:
  // the rule reads it for that day and records nothing (docs/knowledge-and-archive.md section 10.2).
  const today = todayIn(project.time_zone, pinned);
  const day = project.archived_on && project.archived_on < today ? project.archived_on : today;
  if (project.archived_on) options = { record: false };
  // The outside view is kept apart for the managers, and only a run that is recorded keeps one.
  const [read, latest, snapshots, history, view] = await Promise.all([
    readStatusEvidence(tx, projectId, day, userId, pinned),
    latestSnapshot(tx, projectId),
    shownSnapshots(tx, projectId),
    readHistory(tx, projectId, day),
    options.record ? tx.execute<{ v: unknown }>(sql`select app.outside_view(${projectId}) as v`) : null,
  ]);
  if (!read) return null;
  const calendar = calendarFor(read.evidence.schedule);
  const firsts = firstStatuses(snapshots, calendar);
  const none = snapshots.filter((_, i) => firsts[i]!.none).map(({ id, at }) => ({ id, at }));
  const shown = snapshots.map((s, i) => ({ day: s.day, at: s.at, same: s.same, none: firsts[i]!.none }));
  const before = snapshots.findLastIndex((s) => s.day <= day);
  const previous = latest && before >= 0 ? { stored: latest.computed_on <= day ? storedOf(latest, calendar) : null, first: firsts[before]! } : null;
  const result = projectStatus({ day, evidence: read.evidence, previous });
  const replay = workOutReplay(read, result, history);
  const asStored = latest ? { id: latest.id, computedOn: latest.computed_on, computedAt: isoOf(latest.computed_at), appended: false } : null;
  if (!options.record || (latest && latest.computed_on > day)) return { day, timeZone: project.time_zone, read, result, previous, none, snapshot: asStored, changed: lastChange(shown), replay };
  const s = result.stored;
  // A snapshot keeps the replay of its day, and the outside view apart for the managers: both go in with the row.
  const outside = view?.rows[0]?.v ?? null;
  await tx.execute(sql`select set_config('app.status_replay', ${JSON.stringify(replay)}, true), set_config('app.status_replay_managers', ${outside === null ? '' : JSON.stringify({ outside })}, true)`);
  const recorded = (
    await tx.execute<{ snapshot_id: string; appended: boolean }>(
      sql`select snapshot_id, appended from app.record_status(${projectId}, ${day}::date, ${read.fingerprint}, ${s.status}::project_status, ${s.since}::date,
                 ${s.finish.likely}::date, ${s.finish.earliest}::date, ${s.finish.latest}::date, ${JSON.stringify(dbReasonsOf(s))}::jsonb, ${s.ruleVersion})`,
    )
  ).rows[0]!;
  const now = recorded.appended ? await latestSnapshot(tx, projectId) : latest;
  if (now && recorded.appended) {
    const at = isoOf(now.computed_at);
    if (result.first.none) none.push({ id: now.id, at });
    shown.push({ day: now.computed_on, at, same: latest !== null && factsOf(latest) === factsOf(now), none: result.first.none });
  }
  return {
    day,
    timeZone: project.time_zone,
    read,
    result,
    previous,
    none,
    snapshot: now ? { id: now.id, computedOn: now.computed_on, computedAt: isoOf(now.computed_at), appended: recorded.appended } : null,
    changed: lastChange(shown),
    replay,
  };
}

/**
 * "Last changed" of the status recorded last (`recordedAt`), on the project's day it was worked out for, which the pipeline's run
 * knows. A snapshot that only names another version of the rule changed nothing of what is shown.
 */
export function changedWhen(run: StatusRun | null, recordedAt: string | Date, clock: ProjectClock): { on: string; at: string } {
  const at = isoOf(recordedAt);
  return (run?.snapshot?.computedAt === at && run.changed) || { on: projectDayOf(clock, at), at };
}

/** Who the pipeline runs as: the project manager, else a co-manager; null when the project has neither. */
export async function actingManager(tx: Tx, projectId: string): Promise<string | null> {
  return (
    (
      await tx.execute<{ user_id: string }>(
        sql`select user_id from project_member where project_id = ${projectId} and role in ('manager', 'co_manager')
            order by (role = 'manager') desc, created_at limit 1`,
      )
    ).rows[0]?.user_id ?? null
  );
}

/**
 * Runs the rule and records any change in a transaction of its own, as a manager of the project,
 * whoever's request it serves (`readerId`, who must see the project). Its own transaction commits
 * before the reader's read, so what they read is current. A run that loses a race with another
 * request (`evidenceChanged`) is left to that request, whose snapshot then stands.
 */
export function refreshStatus(db: Db, orgId: string, readerId: string, projectId: string, pinned: string | undefined): Promise<StatusRun | null> {
  // Within one digest of All my projects, run once for the reader and handed to each route that reads the status (apps/server/src/today/shared.ts).
  return sharedLoad({ userId: readerId, orgId }, `status:${projectId}:${pinned ?? ''}`, () => refreshStatusNow(db, orgId, readerId, projectId, pinned));
}

async function refreshStatusNow(db: Db, orgId: string, readerId: string, projectId: string, pinned: string | undefined): Promise<StatusRun | null> {
  const manager = await withContext(db, { userId: readerId, orgId }, (tx) => actingManager(tx, projectId));
  if (!manager) return null;
  try {
    return await withContext(db, { userId: manager, orgId }, (tx) => runStatus(tx, projectId, manager, pinned));
  } catch (error) {
    const found = error as { code?: string; message?: string; cause?: { code?: string; message?: string } };
    const pg = found?.code ? found : found?.cause;
    if (pg?.code === '22023' && (pg.message === 'evidenceChanged' || pg.message === 'staleDay')) {
      log('info', 'status.raced', { projectId });
      return withContext(db, { userId: manager, orgId }, (tx) => runStatus(tx, projectId, manager, pinned, { record: false }));
    }
    throw error;
  }
}
