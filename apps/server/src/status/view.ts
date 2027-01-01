/**
 * The status as each reader reads it (docs/reports-and-sponsor.md sections 9.2, 9.6 and 15;
 * docs/architecture.md section 3.9). The pipeline runs first, then `app.project_status` says what
 * this reader gets: the managers every reason, those still building up among them, with the names
 * behind the confidence reason from the check-ins they already read; the sponsor, team members and
 * observers the reasons that count, the sponsor with the amounts of the two cost reasons and the
 * others without; the organisation's leaders without a project role the word, since when and when
 * it was updated. Guests read no status. The reasons' words are composed in the app from these parts
 * by packages/i18n, the same for every reader of the same kind.
 */
import { calendarFor, countsForConfidence, currencyDigits, firstStatusAhead, projectDayOf, shownStatus, STATUS_RULE, statusRuleFor, withOff, type AgileFinishForecast, type DayOff, type ShownStatus, type FinishChances, type FinishForecast, type NoStatusReason, type ReleaseChances, type ProjectStatus, type StatusResult, type StatusReason, type StatusReasonView } from '@almodeer/domain';

import { sql, type Db, type Tx } from '@almodeer/db';
import { daysOff } from '../living/daysOff';
import { clockIn } from '../plan/clock';
import { runAs } from '../today/shared';
import { changedWhen, refreshStatus, type StatusRun } from './pipeline';

/** How a reader reads the status: their words, and whether they read it in full. */
export type StatusReaderKind = 'manager' | 'sponsor' | 'other' | 'leader';

/**
 * A reason as a reader receives it: what its words name, and nothing the reader may not read. The
 * payment request's title and amount go to the managers only, everyone else reading the day it fell
 * due; the budget's amounts go to the readers of `app.budget_summary` only, the managers and the
 * sponsor. Its shape is the domain's, which One Today's warning carries too.
 */
export type ReasonView = StatusReasonView;

/**
 * The finish forecast as its words and its drawing read it, with the calendar its method names; on a
 * project with sprints, each release's forecast and why it may be too early (docs/delivery-and-agile.md
 * section 17.3), which its method text names before step 3c's.
 */
export type ForecastView = Pick<FinishForecast, 'case' | 'today' | 'key' | 'contract' | 'earliest' | 'likely' | 'latest' | 'pace' | 'remaining' | 'needed' | 'baselineSavedOn' | 'against' | 'oneDate' | 'done' | 'delivered' | 'unlinked'> & {
  calendar: { workingWeekdays: number[]; holidays: string[] };
  agile: Pick<AgileFinishForecast['agile'], 'method' | 'releases' | 'tooEarly' | 'stepPace'> | null;
  /**
   * The chances (docs/foresight.md section 5): the same for every reader of the forecast, the sponsor
   * included, with the stretches they rest on one tap away. Null on work in sprints or flow, whose
   * releases carry theirs. `off` is the contract's own day, as in `contract`.
   */
  chances: (FinishChances & { off?: DayOff }) | null;
  releaseChances: ReleaseChances[] | null;
};

export interface NoteView {
  id: string;
  body: string;
  byName: string;
  /** The project's day it was written. */
  on: string;
  /** The status it was written under, and whether the status has changed since; null where there was none to show. */
  under: ProjectStatus | null;
  changedSince: boolean;
}

export interface StatusView {
  projectId: string;
  reader: StatusReaderKind;
  status: ProjectStatus;
  /**
   * The status as every screen shows it (packages/domain `shownStatus`): "Finished" once the key date's
   * milestone is done with nothing counting against the project, else the rule's status. The leaders read it too.
   * Null while there is none to show, and `noStatus` says why.
   */
  shown: ShownStatus | null;
  noStatus: NoStatusReason | null;
  since: string;
  /** "Last changed": the project's day the rule first read it as it stands, and the moment that was recorded. */
  updated: { on: string; at: string };
  /** The project's today, for which this was read; on an archived project, the day it was archived. A page counts its days from here, never from the day the status last changed. */
  today: string;
  timeZone: string;
  /** The snapshot a comment on the status is about; null for the leaders, who read no comment. */
  snapshotId: string | null;
  /** The reasons that count. */
  reasons: ReasonView[];
  /** The managers' "Not counting yet". Empty while those reasons keep the first status back: then `first` holds them. */
  building: ReasonView[];
  /**
   * While something that builds up keeps the project's first status back (`noStatus` is `building`): what that is, by the day it
   * counts from, and the status that day brings. The managers and the sponsor read it, each in their own words; the sponsor is told
   * of no other reason that doesn't count yet (docs/prd.md, decision E185).
   */
  first: { on: string; status: ProjectStatus; reasons: ReasonView[] }[];
  /** For the managers: the commitments behind the confidence reason, each with its owners. */
  owedNames: { task: string; owners: string[] }[];
  forecast: ForecastView | null;
  money: { currency: string; digits: number };
  /**
   * "How this status is set": the key date, the rule's version and the day it came into use, and the
   * form of version 2's paragraph: work in sprints, or in continuous flow (docs/delivery-and-agile.md section 17.3).
   */
  rule: { key: { name: string; due: string; source: string | null; off?: DayOff } | null; version: number; since: string; agile: 'sprints' | 'flow' | null };
  note: NoteView | null;
  /** The project's sponsor, whom the managers' sentences name; null when the project has none. */
  sponsorName: string | null;
}

/** A reason in the parts this reader may read. `off`: the contract's own day behind a due date, by its task; `goLive`: behind the contract date the finish is measured against. */
export function reasonView(r: StatusReason, reader: Exclude<StatusReaderKind, 'leader'>, off: ReadonlyMap<string, DayOff> = new Map(), goLive?: DayOff): ReasonView {
  const base = { since: r.since, counting: r.counting, countsFrom: r.countsFrom, held: r.held, count: r.count };
  const amounts = reader === 'manager' || reader === 'sponsor';
  switch (r.key) {
    case 'key_date_missed':
    case 'contract_date_missed':
      return { ...base, key: r.key, items: r.items.map(({ taskId, name, due, source, other, owedToParty }) => ({ name, due, source, other, ...withOff({ off: off.get(taskId) }), owedToParty })) };
    case 'duty_missed':
      return { ...base, key: r.key, items: r.items.map(({ label, due, clause }) => ({ label, due, clause })) };
    case 'payment_overdue':
      return { ...base, key: r.key, items: r.items.map((i) => ({ label: reader === 'manager' ? i.label : null, due: i.due, amountMinor: reader === 'manager' ? i.amountMinor : null })) };
    case 'spent_over_budget':
      return { ...base, key: r.key, spentMinor: amounts ? r.spentMinor : null, plannedMinor: amounts ? r.plannedMinor : null, currency: r.currency, digits: r.digits };
    case 'likely_after_contract':
      return { ...base, key: r.key, firstOn: r.firstOn, likely: r.likely, contract: r.contract, ...withOff({ off: goLive }), back: r.back, ...(r.unlinked ? { unlinked: r.unlinked } : {}) };
    case 'cost_forecast_over':
      return { ...base, key: r.key, firstOn: r.firstOn, forecastMinor: amounts ? r.forecastMinor : null, plannedMinor: amounts ? r.plannedMinor : null, currency: r.currency, digits: r.digits, back: r.back };
    case 'owed_work_at_risk':
      return { ...base, key: r.key, firstOn: r.firstOn, back: r.back };
  }
}

/** A reason that keeps the first status back. For how many days it has held is the managers' alone, as for every reason that doesn't count yet. */
const firstReason = (said: ReasonView, reader: 'manager' | 'sponsor'): ReasonView => (reader === 'manager' ? said : { ...said, held: null });

/**
 * The forecast as a reader reads it. The day the client accepted a finished project's milestone is for those
 * who read acceptances, the managers and the sponsor: a team member or an observer reads that it is accepted,
 * and the day it was done. `off`: the contract's own day behind its contract date, for whoever may read the clause.
 */
export function forecastView(run: StatusRun, reader: Exclude<StatusReaderKind, 'leader'>, off?: DayOff): ForecastView {
  const f = run.result.forecast;
  const cal = run.read.evidence.schedule.calendar;
  return {
    case: f.case,
    today: f.today,
    key: f.key,
    contract: f.contract && { ...f.contract, ...withOff({ off }) },
    earliest: f.earliest,
    likely: f.likely,
    latest: f.latest,
    pace: f.pace,
    remaining: f.remaining,
    needed: f.needed,
    baselineSavedOn: f.baselineSavedOn,
    against: f.against,
    oneDate: f.oneDate,
    done: f.done && reader === 'other' ? { on: f.done.on, days: f.done.days } : f.done,
    ...(f.delivered ? { delivered: f.delivered } : {}),
    ...(f.unlinked ? { unlinked: f.unlinked } : {}),
    calendar: { workingWeekdays: [...cal.workingWeekdays], holidays: [...cal.holidays] },
    agile: 'agile' in f ? { method: (f as AgileFinishForecast).agile.method, releases: (f as AgileFinishForecast).agile.releases, tooEarly: (f as AgileFinishForecast).agile.tooEarly, stepPace: (f as AgileFinishForecast).agile.stepPace } : null,
    chances: run.replay.finish && { ...run.replay.finish, ...withOff({ off }) },
    releaseChances: run.replay.releases,
  };
}

/** The project's sponsor by name: the person who holds the sponsor's role on the project. */
export async function sponsorName(tx: Tx, projectId: string): Promise<string | null> {
  return (
    (
      await tx.execute<{ name: string }>(
        sql`select coalesce(pe.name, u.name) as name from project_member m join app_user u on u.id = m.user_id left join person pe on pe.id = m.person_id
            where m.project_id = ${projectId} and m.role = 'sponsor' order by m.created_at limit 1`,
      )
    ).rows[0]?.name ?? null
  );
}

/**
 * For the managers: the commitments owed to another party or carrying a contract date whose owners'
 * latest answer is at risk or will miss, each with those owners, from the check-ins they read.
 */
export async function owedNamesOf(tx: Tx, projectId: string, run: StatusRun): Promise<{ task: string; owners: string[] }[]> {
  const counted = new Map(run.read.evidence.schedule.tasks.filter((t) => t.status !== 'done' && countsForConfidence(t)).map((t) => [t.id, t.name]));
  if (counted.size === 0) return [];
  const rows = (
    await tx.execute<{ task_id: string; name: string; confidence: string }>(
      sql`select distinct on (k.task_id, k.person_id) k.task_id, pe.name, k.confidence
          from commitment_checkin k
          join task_assignment a on a.task_id = k.task_id and a.person_id = k.person_id
          join person pe on pe.id = k.person_id
          where k.project_id = ${projectId} and k.checked_on <= ${run.day}::date
          order by k.task_id, k.person_id, k.checked_on desc, k.created_at desc, k.id desc`,
    )
  ).rows;
  const byTask = new Map<string, string[]>();
  for (const r of rows) {
    if (!counted.has(r.task_id) || (r.confidence !== 'at_risk' && r.confidence !== 'will_miss')) continue;
    byTask.set(r.task_id, [...(byTask.get(r.task_id) ?? []), r.name]);
  }
  return [...byTask].map(([id, owners]) => ({ task: counted.get(id)!, owners: owners.sort() })).sort((a, b) => a.task.localeCompare(b.task));
}

type ProjectStatusRow = {
  snapshot_id: string | null;
  status: ProjectStatus;
  since_on: string;
  updated_at: string;
  note_id: string | null;
  note: string | null;
  note_by_name: string | null;
  note_at: string | null;
  note_status: ProjectStatus | null;
};

/** Who reads the status, and how much: null for a guest or anyone who cannot see the project. */
export async function readerKind(tx: Tx, projectId: string): Promise<StatusReaderKind | null> {
  const row = (await tx.execute<{ r: string | null; role: string | null }>(sql`select app.status_reader(${projectId}) as r, app.project_role(${projectId})::text as role`)).rows[0];
  if (!row?.r) return null;
  if (row.r === 'manager') return 'manager';
  if (row.r === 'leader') return 'leader';
  return row.role === 'sponsor' ? 'sponsor' : 'other';
}

/** The status the note was written under; null where there was none to show then. */
async function noteUnder(tx: Tx, row: Pick<ProjectStatusRow, 'note_id' | 'note_status'>, run: StatusRun): Promise<ProjectStatus | null> {
  if (!row.note_id || row.note_status !== 'on_track' || run.none.length === 0) return row.note_status;
  const snapshot = (await tx.execute<{ snapshot_id: string }>(sql`select snapshot_id from status_note where id = ${row.note_id}`)).rows[0]?.snapshot_id;
  return run.none.some(({ id }) => id === snapshot) ? null : row.note_status;
}

/**
 * The status as this reader reads it, inside their own transaction, from the run the pipeline just
 * made. `as` reads it as another kind of reader would, never as more: the managers' preview of the
 * sponsor's home reads it as the sponsor does.
 */
export async function composeStatus(tx: Tx, projectId: string, run: StatusRun | null, pinned: string | undefined, as?: 'sponsor'): Promise<StatusView | null> {
  const own = await readerKind(tx, projectId);
  if (!own) return null;
  const reader: StatusReaderKind = as === 'sponsor' && own === 'manager' ? 'sponsor' : own;
  const row = (await tx.execute<ProjectStatusRow>(sql`select snapshot_id, status, since_on::text, updated_at, note_id, note, note_by_name, note_at, note_status from app.project_status(${projectId})`)).rows[0];
  if (!row?.status) return null;
  const project = (await tx.execute<{ time_zone: string; currency: string }>(sql`select time_zone, currency from project where id = ${projectId}`)).rows[0]!;
  const timeZone = project.time_zone;
  const clock = clockIn(timeZone, pinned);
  const currency = project.currency.trim();
  const updated = changedWhen(run, row.updated_at, clock);
  const noStatus = row.status === 'on_track' ? (run?.result.noStatus ?? null) : null;
  const base = { projectId, reader, status: row.status, shown: noStatus ? null : shownStatus(row.status, run?.result.forecast.case === 'finished'), noStatus, since: row.since_on, updated, today: run?.day ?? clock.today, timeZone, money: { currency, digits: currencyDigits(currency) } };
  // "How this status is set": version 2 on a project whose work runs in sprints, version 1 otherwise (docs/delivery-and-agile.md section 17.3).
  const used = run ? statusRuleFor(run.read.evidence, run.day) : STATUS_RULE;
  const rule: StatusView['rule'] = { key: null, version: used.version, since: used.since, agile: run?.read.evidence.agile ? (run.read.evidence.agile.cadence === 'flow' ? 'flow' : 'sprints') : null };
  if (reader === 'leader' || !run) {
    return { ...base, snapshotId: null, reasons: [], building: [], first: [], owedNames: [], forecast: null, rule, note: null, sponsorName: null };
  }
  const result: StatusResult = run.result;
  const f = result.forecast;
  const named = new Set([...result.reasons, ...result.building].flatMap((r) => (r.key === 'key_date_missed' || r.key === 'contract_date_missed' ? r.items.map((i) => i.taskId) : [])));
  const { schedule } = run.read.evidence;
  const off = await daysOff(tx, projectId, schedule.tasks.filter((t) => named.has(t.id) || t.id === f.key?.taskId), calendarFor(schedule), reader === 'sponsor' && own === 'manager' ? 'sponsor' : undefined);
  const goLive = off.get(f.key?.taskId ?? '');
  const said = (r: StatusReason) => reasonView(r, reader, off, goLive);
  const keyName = f.key && f.contract ? { name: f.key.name, due: f.contract.date, source: f.contract.source, ...withOff({ off: goLive }) } : null;
  const under = await noteUnder(tx, row, run);
  return {
    ...base,
    snapshotId: row.snapshot_id,
    reasons: result.reasons.map(said),
    building: reader === 'manager' && noStatus !== 'building' ? result.building.map(said) : [],
    first: noStatus === 'building' && reader !== 'other' ? firstStatusAhead(result.building).map(({ on: from, status, reasons }) => ({ on: from, status, reasons: reasons.map((r) => firstReason(said(r), reader)) })) : [],
    owedNames: reader === 'manager' && result.reasons.concat(result.building).some((r) => r.key === 'owed_work_at_risk') ? await owedNamesOf(tx, projectId, run) : [],
    forecast: forecastView(run, reader, goLive),
    rule: { ...rule, key: keyName },
    note:
      row.note_id && row.note && row.note_at && row.note_status
        ? { id: row.note_id, body: row.note, byName: row.note_by_name ?? '', on: projectDayOf(clock, row.note_at), under, changedSince: under !== (noStatus ? null : row.status) }
        : null,
    sponsorName: await sponsorName(tx, projectId),
  };
}

/** Runs the pipeline for the reader, then composes what they read. */
export async function readStatus(db: Db, ctx: { orgId: string; userId: string; pinned: string | undefined }, projectId: string, as?: 'sponsor'): Promise<{ view: StatusView | null; run: StatusRun | null }> {
  const run = await refreshStatus(db, ctx.orgId, ctx.userId, projectId, ctx.pinned);
  const view = await runAs({ db, userId: ctx.userId, orgId: ctx.orgId, pinned: ctx.pinned }, (tx) => composeStatus(tx, projectId, run, ctx.pinned, as));
  return { view, run };
}
