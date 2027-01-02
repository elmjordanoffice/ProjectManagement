/**
 * "Since you last looked" (docs/reports-and-sponsor.md section 13; docs/architecture.md sections 3.9
 * and 4.1), composed for one reader under their own access: every query runs in their session, so
 * each source's own row-level security, and the definer functions built for this list, decide what
 * they may read. The audit trail is read only through app.changes_since, the status only through
 * app.status_changes, and documents shared with them only through app.shared_outgoing.
 *
 * Which reader gets which kind of line is packages/domain's (`SINCE_KINDS_FOR`). A line says what
 * changed, names who changed it where the record names its author, gives when, and opens its item.
 * Nobody's own changes are listed back to them where the record says who made them. Each line's id is
 * drawn from what it is about, so the same change keeps the same id from one visit to the next and
 * `last_seen` can hold the ids of the lines opened.
 */
import { createHash } from 'node:crypto';
import { sql, type Tx } from '@almodeer/db';
import {
  addCalendarDays,
  calendarFor,
  currencyDigits,
  finishOf,
  fromOwnDay,
  inSpace,
  newlyOverdue,
  overdueFrom,
  projectDayOf,
  SINCE_KINDS_FOR,
  SINCE_MAX_LINES,
  SINCE_TASK_FIELDS,
  VERDICTS,
  sinceFloor,
  sinceList,
  sinceReader,
  shownStatus,
  type Commitment,
  type Confidence,
  type DecisionKind,
  type ProjectClock,
  type ProjectRole,
  type ProjectStatus,
  type ShownStatus,
  type SinceKind,
  type SinceReader,
  type SinceSpace,
} from '@almodeer/domain';
import type { SinceAsksWord, SinceChoiceWord, SinceLineForWords } from '@almodeer/i18n';
import type { Calendar } from '@almodeer/schedule';
import { TRPCError } from '@trpc/server';
import { loadCommitments } from '../commitments/load';
import { optionsOf } from '../decisions/load';
import { daysOff, type DatedBy } from '../living/daysOff';
import { todayIn, type PlanTaskView } from '../plan/snapshot';
import type { StatusRun } from '../status/pipeline';
import { agileLines } from './agile';

/** What a line opens: its task, the reader's own tasks, the status, a risk, a decision, a report, a closure pack, another document, the budget, the Schedule or the deliveries waiting for an answer. */
export type SinceTarget =
  | { task: string }
  | { mine: true }
  | { status: true }
  | { entry: string }
  | { decision: string }
  | { report: string }
  | { document: string }
  | { budget: true }
  | { schedule: true }
  | { deliveries: true }
  /** Work in sprints: a sprint by its number, the backlog or its releases, a client request, the stand-up. */
  | { sprint: number }
  | { backlog: 'backlog' | 'releases' }
  | { change: string }
  | { standup: true }
  /** Phase 5b: a benefit's page. */
  | { benefit: string }
  /** Phase 5's join: a closure pack's page. */
  | { pack: string };

/** A line as the app shows it: what changed (the words read it), who and when, and what it opens. */
export type SinceLine = SinceLineForWords & {
  id: string;
  /** When it changed, as an ISO timestamp. */
  at: string;
  /** The project's day it is dated on, where the record keeps one, as a status snapshot does. */
  day?: string;
  /** Who changed it, where the record names its author and the reader may read the name. */
  who: string | null;
  opens: SinceTarget;
  /** For a change to a task: whether it is a milestone, which Plan's home lists. */
  milestone?: boolean;
  /** For an item newly overdue: the project's day it became overdue. */
  overdueOn?: string;
  /** In place of that day, for the reader's own work that earlier work holds up: it waits, and is never told to them as late. */
  waits?: true;
};

/** A line as the list gives it, with `day`, the project's day it changed, on the project's own calendar, which dates it. */
export type SinceViewLine = SinceLine & { day: string };

export interface SinceView {
  /** The person's first visit to this list: it starts now, and holds nothing yet. */
  firstVisit: boolean;
  /** The project's day of the last clearing, for "since you last looked, on {date}". */
  lastLookDay: string;
  /** The project's own, whose clock each line's time is told by. */
  timeZone: string;
  lines: SinceViewLine[];
  /** Lines newer than the last clearing that the list, full at 200, does not hold; they clear with the rest. */
  earlier: number;
  /** The last clearing is more than 30 days ago, so older changes are not listed. */
  olderCut: boolean;
  /** The time of the newest line of the window, opened or not, where clearing moves `seen_at`. */
  newest: string | null;
}

/** A stable id for a line, drawn from what it is about (a version 8 UUID, so `last_seen.opened` can hold it). */
export function lineId(key: string): string {
  const h = createHash('sha256').update(`almodeer-since:${key}`).digest('hex');
  const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const iso = (at: Date | string) => new Date(at).toISOString();

/** Everything one composition reads once and the sources share. */
interface Reading {
  tx: Tx;
  projectId: string;
  reader: SinceReader;
  kinds: ReadonlySet<SinceKind>;
  /** The last clearing, and the earliest moment the list reaches back to. */
  seenAt: Date;
  floor: Date;
  clock: ProjectClock;
  lastLookDay: string;
  /** The reader's person on the project, if they have one. */
  me: string | null;
  /** How the project finished, once it has, and whether the reader is a leader, who reads the status word alone. */
  finish: SinceFinish | null;
  leader: boolean;
  /** The plan as the reader sees it, for those who read it. */
  plan: { tasks: Map<string, PlanTaskView>; commitments: Commitment[] } | null;
  /** The documents sent and shared with the reader, by id. */
  shared: Map<string, { title: string; kind: string; who: string | null; at: Date | null }>;
  /** Lines the sources had beyond the 200 each returns: earlier than any listed, so never listed. */
  unreturned: number;
}

/** Counts the lines a source had beyond those it returned. */
function beyond(r: Reading, rows: readonly { total: number }[]): void {
  r.unreturned += Math.max(0, (rows[0]?.total ?? 0) - rows.length);
}

/** The tasks a team member owns and those they wait on with work of their own: what their lines about tasks are about. */
function teamTasks(r: Reading): { own: Set<string>; waitedOn: Set<string> } {
  const commitments = r.plan?.commitments ?? [];
  return {
    own: new Set(commitments.filter((c) => c.owners.some((o) => o.personId === r.me)).map((c) => c.taskId)),
    waitedOn: new Set(commitments.filter((c) => c.waitingSource === 'linked' && r.me !== null && c.waiting.includes(r.me)).map((c) => c.taskId)),
  };
}

/** Comments on a task: the managers every task's, a team member their own tasks'. Never the reader's own. */
async function taskComments(r: Reading): Promise<SinceLine[]> {
  const own = r.reader === 'team' ? [...teamTasks(r).own] : null;
  const rows = await r.tx.execute<{ id: string; task_id: string; task: string; at: Date; who: string | null; total: number }>(
    sql`select c.id, c.task_id, t.name as task, c.created_at as at, u.name as who, count(*) over ()::int as total
        from task_comment c
        join plan_task t on t.id = c.task_id
        left join app_user u on u.id = c.author_id
        where c.project_id = ${r.projectId} and c.created_at > ${r.floor} and c.author_id <> app.user_id()
          ${own ? sql`and c.task_id = any(${sql.param(own)}::uuid[])` : sql``}
        order by c.created_at desc, c.id
        limit ${SINCE_MAX_LINES}`,
  );
  beyond(r, rows.rows);
  return rows.rows.map((c) => ({ kind: 'task_comment', task: c.task, id: lineId(`task_comment:${c.id}`), at: iso(c.at), who: c.who, opens: { task: c.task_id } }));
}

/**
 * Comments on the status, a register entry, a decision or a report: the managers every one; a team
 * member and the sponsor the replies to their own. Each is read only where its subject is (the
 * comment table's own policy), and never the reader's own.
 */
async function comments(r: Reading): Promise<SinceLine[]> {
  const repliesOnly = r.reader !== 'manager';
  const rows = await r.tx.execute<{ id: string; subject_type: string; subject_id: string; at: Date; who: string | null; reply: boolean; entry_kind: string | null; name: string | null; total: number }>(
    sql`select c.id, c.subject_type, c.subject_id, c.created_at as at, u.name as who, coalesce(r.author_id = app.user_id(), false) as reply,
               e.kind::text as entry_kind,
               coalesce(e.title, d.question, o.title) as name, count(*) over ()::int as total
        from comment c
        left join comment r on r.id = c.reply_to_id
        left join app_user u on u.id = c.author_id
        left join register_entry e on c.subject_type = 'register_entry' and e.id = c.subject_id
        left join decision d on c.subject_type = 'decision' and d.id = c.subject_id
        left join outgoing o on c.subject_type = 'report' and o.id = c.subject_id
        where c.project_id = ${r.projectId} and c.created_at > ${r.floor} and c.author_id <> app.user_id()
          ${repliesOnly ? sql`and r.author_id = app.user_id()` : sql``}
        order by c.created_at desc, c.id
        limit ${SINCE_MAX_LINES}`,
  );
  beyond(r, rows.rows);
  return rows.rows.flatMap((c): SinceLine[] => {
    const base = { id: lineId(`comment:${c.id}`), at: iso(c.at), who: c.who, reply: c.reply };
    if (c.subject_type === 'status_snapshot') return [{ ...base, kind: 'comment', on: 'status', opens: { status: true } }];
    if (c.subject_type === 'register_entry' && c.name) return [{ ...base, kind: 'comment', on: c.entry_kind === 'risk' ? 'risk' : 'other', name: c.name, opens: { entry: c.subject_id } }];
    if (c.subject_type === 'decision' && c.name) return [{ ...base, kind: 'comment', on: 'decision', name: c.name, opens: { decision: c.subject_id } }];
    // A report's title: the managers read the document; anyone else reads it as it was shared with them.
    const title = c.name ?? r.shared.get(c.subject_id)?.title;
    if (c.subject_type === 'report' && title) return [{ ...base, kind: 'comment', on: 'other', name: title, opens: { report: c.subject_id } }];
    return [];
  });
}

/** What each owner says now of a commitment: the managers of every one, a team member of those they wait on. Never the sponsor, and never the reader's own. What was said before that was taken back by it. */
async function checkins(r: Reading): Promise<SinceLine[]> {
  const waitedOn = r.reader === 'team' ? [...teamTasks(r).waitedOn] : null;
  if (waitedOn?.length === 0) return [];
  const rows = await r.tx.execute<{ id: string; task_id: string; task: string; said: Confidence; at: Date; who: string; total: number }>(
    sql`select k.id, k.task_id, t.name as task, k.confidence as said, k.created_at as at, pe.name as who, count(*) over ()::int as total
        from commitment_checkin k
        join plan_task t on t.id = k.task_id
        join person pe on pe.id = k.person_id
        where k.project_id = ${r.projectId} and k.created_at > ${r.floor}
          and k.created_by <> app.user_id() and pe.user_id is distinct from app.user_id()
          and not exists (select 1 from commitment_checkin newer
                          where newer.task_id = k.task_id and newer.person_id = k.person_id and (newer.created_at, newer.id) > (k.created_at, k.id))
          ${waitedOn ? sql`and k.task_id = any(${sql.param(waitedOn)}::uuid[])` : sql``}
        order by k.created_at desc, k.id
        limit ${SINCE_MAX_LINES}`,
  );
  beyond(r, rows.rows);
  return rows.rows.map((k) => ({ kind: 'checkin', task: k.task, said: k.said, id: lineId(`checkin:${k.id}`), at: iso(k.at), who: k.who, opens: { task: k.task_id } }));
}

type ChangeRow = { at: Date; subject_type: string; subject_id: string | null; action: string; fields: string[] | null; actor_id: string | null; actor_name: string | null; events: number; total: number };

/**
 * What app.changes_since gives the reader: changes to tasks and their links, to register entries and,
 * as totals, to the budget. Of a task's changes the list says its dates, length, date rule, deadline
 * and links, and a milestone marked done, each with who made it; a team member hears of their own
 * tasks and those they wait on, the sponsor of milestones done and deadlines changed. Of the
 * registers it says a risk added, closed or changed.
 */
async function auditLines(r: Reading, userId: string): Promise<SinceLine[]> {
  const rows = (await r.tx.execute<ChangeRow>(sql`select at, subject_type, subject_id, action, fields, actor_id, actor_name, events, total from app.changes_since(${r.projectId}, ${r.seenAt})`)).rows;
  beyond(r, rows);
  const out: SinceLine[] = [];
  const team = r.reader === 'team' ? teamTasks(r) : null;
  // A guest reads no plan: the names of their side's commitments come from their own list.
  const guestNames =
    r.reader === 'client_rep' || r.reader === 'vendor_rep'
      ? new Map((await r.tx.execute<{ task_id: string; name: string }>(sql`select task_id, name from app.my_party_commitments(${r.projectId})`)).rows.map((c) => [c.task_id, c.name]))
      : null;
  const entries = rows.some((e) => e.subject_type === 'register_entry')
    ? new Map(
        (
          await r.tx.execute<{ id: string; kind: string; title: string; status: string; state: string }>(
            sql`select id, kind::text, title, status, state::text from register_entry where project_id = ${r.projectId}`,
          )
        ).rows.map((e) => [e.id, e]),
      )
    : new Map<string, { id: string; kind: string; title: string; status: string; state: string }>();
  const budget = rows.some((e) => e.subject_type === 'budget')
    ? (await r.tx.execute<{ currency: string; budget_minor: string; spent_minor: string }>(sql`select currency, budget_minor::text, spent_minor::text from app.budget_summary(${r.projectId})`)).rows[0]
    : undefined;
  // The closure packs answered, by their titles, for the managers, who read every pack; anyone else reads a pack shared with them (r.shared).
  const packTitles =
    r.reader === 'manager' && rows.some((e) => e.subject_type === 'outgoing')
      ? new Map(
          (await r.tx.execute<{ id: string; title: string }>(sql`select id, title from outgoing where project_id = ${r.projectId} and kind = 'closure_pack'`)).rows.map((o) => [o.id, o.title]),
        )
      : new Map<string, string>();
  const doneSaid = new Set<string>();
  for (const e of rows) {
    if (e.subject_type === 'plan_task' && e.subject_id) {
      if (e.actor_id === userId) continue;
      const task = r.plan?.tasks.get(e.subject_id);
      const name = task?.name ?? guestNames?.get(e.subject_id);
      if (!name) continue;
      // A team member hears only of their own tasks and those they wait on.
      if (team && !team.own.has(e.subject_id) && !team.waitedOn.has(e.subject_id)) continue;
      const changed = e.fields ?? [];
      const base = { at: iso(e.at), who: e.actor_name, opens: { task: e.subject_id }, milestone: task?.milestone ?? false };
      // A milestone marked done: the newest change to its progress, once it is done.
      if (r.kinds.has('milestone_done') && task?.milestone && task.status === 'done' && changed.includes('progress') && !doneSaid.has(task.id)) {
        doneSaid.add(task.id);
        out.push({ ...base, kind: 'milestone_done', task: name, id: lineId(`milestone_done:${task.id}:${iso(e.at)}`) });
      }
      // The sponsor hears of a task's dates only where a contract deadline changed.
      const fields = SINCE_TASK_FIELDS.filter((f) => changed.includes(f) && (r.reader !== 'sponsor' || f === 'deadline'));
      if (fields.length > 0) out.push({ ...base, kind: 'task_changed', task: name, fields, id: lineId(`task_changed:${e.subject_id}:${e.action}:${iso(e.at)}:${fields.join(',')}`) });
    } else if (e.subject_type === 'register_entry' && e.subject_id && e.action.startsWith('benefit_verdict.')) {
      // A benefit's verdict (docs/closure-and-portfolio.md section 5.10); app.changes_since gives it only to the benefit's readers.
      const entry = entries.get(e.subject_id);
      const verdict = e.action.slice('benefit_verdict.'.length);
      if (!r.kinds.has('benefit') || !entry || e.actor_id === userId || !(VERDICTS as readonly string[]).includes(verdict)) continue;
      out.push({
        kind: 'benefit',
        benefit: entry.title,
        verdict: verdict as (typeof VERDICTS)[number],
        id: lineId(`benefit:${entry.id}:${e.action}:${iso(e.at)}`),
        at: iso(e.at),
        who: e.actor_name,
        opens: { benefit: entry.id },
      });
    } else if (e.subject_type === 'outgoing' && e.subject_id && e.action.startsWith('closure_pack.')) {
      // The party's answer to a closure pack (docs/closure-and-portfolio.md section 4.8); app.changes_since gives it to
      // the managers, and to the sponsor when the pack was shared with them. Its title as the reader reads the pack.
      const title = packTitles.get(e.subject_id) ?? r.shared.get(e.subject_id)?.title;
      const answer = e.fields?.[0];
      if (!r.kinds.has('pack_answer') || !title || e.actor_id === userId || (answer !== 'accepted' && answer !== 'signed' && answer !== 'returned')) continue;
      out.push({ kind: 'pack_answer', title, answer, id: lineId(`pack_answer:${e.subject_id}:${e.action}:${iso(e.at)}`), at: iso(e.at), who: e.actor_name, opens: { pack: e.subject_id } });
    } else if (e.subject_type === 'register_entry' && e.subject_id && r.kinds.has('risk')) {
      const entry = entries.get(e.subject_id);
      if (!entry || entry.kind !== 'risk' || entry.state !== 'confirmed') continue;
      const change = e.action === 'register_entry.add' || e.action === 'register_entry.confirm' ? 'added'
        : e.action === 'register_entry.status' ? (entry.status === 'closed' ? 'closed' : 'changed')
        : e.action === 'register_entry.change' || e.action === 'register_entry.apply' ? 'changed'
        : null;
      if (!change) continue;
      out.push({ kind: 'risk', risk: entry.title, change, id: lineId(`risk:${entry.id}:${e.action}:${iso(e.at)}`), at: iso(e.at), who: null, opens: { entry: entry.id } });
    } else if (e.subject_type === 'budget' && budget && r.kinds.has('budget')) {
      const part = e.action === 'budget.lines' ? 'lines' : 'costs';
      const minor = part === 'lines' ? budget.budget_minor : budget.spent_minor;
      out.push({
        kind: 'budget',
        part,
        count: e.events,
        amount: { minor, currency: budget.currency, digits: currencyDigits(budget.currency) },
        id: lineId(`budget:${part}:${iso(e.at)}`),
        at: iso(e.at),
        who: null,
        opens: { budget: true },
      });
    }
  }
  return out;
}

/** Under way or not, a change of these alone is a change of days. */
const DAY_FIELDS: readonly string[] = ['dates', 'duration', 'constraint'];

/**
 * The reader's own work that has other days because someone else's was given new ones (decision E183): the day it starts now, or
 * ends where it is under way, and the task that moved it, where one alone did. All of it is one line, however many tasks there are.
 * Read from the plan as it is, so work whose days were put back isn't in it, nor is a day that has gone. Who moved it isn't said.
 */
async function movedLine(r: Reading): Promise<{ line: SinceLine | null; causes: Set<string> }> {
  const rows = (
    await r.tx.execute<{ task_id: string; start_was: string; finish_was: string; cause_id: string | null; at: Date }>(
      // A list is cleared to the millisecond, and what was in it is behind the reader to the last microsecond of that one: the days
      // that work had are those it had when they last looked.
      sql`select task_id, start_was::text, finish_was::text, cause_id, at from app.my_moves(${r.projectId}, ${r.seenAt}::timestamptz + interval '999 microseconds')`,
    )
  ).rows;
  const moved = rows
    .flatMap(({ task_id, start_was, finish_was, cause_id, at }) => {
      const task = r.plan?.tasks.get(task_id);
      if (!task || task.summary || task.status === 'done' || task.delivered) return [];
      const begun = task.status === 'in_progress';
      const [day, was] = begun || task.milestone ? [task.finish, finish_was] : [task.start, start_was];
      return day === was || day < r.clock.today ? [] : [{ task, says: task.milestone ? ('is' as const) : begun ? ('ends' as const) : ('starts' as const), to: day, cause_id, at }];
    })
    .sort((x, y) => x.to.localeCompare(y.to) || x.task.name.localeCompare(y.task.name));
  const causes = new Set(moved.flatMap(({ cause_id }) => cause_id ?? []));
  const [first] = moved;
  if (!first) return { line: null, causes };
  const cause = moved.every(({ cause_id }) => cause_id === first.cause_id) && first.cause_id ? r.plan!.tasks.get(first.cause_id) : undefined;
  return {
    line: {
      kind: 'task_moved',
      moved: moved.map(({ task, says, to }) => ({ task: task.name, says, to })),
      cause: cause?.name ?? null,
      today: r.clock.today,
      // Another day for any of it is something new to read.
      id: lineId(`task_moved:${moved.map(({ task, to }) => `${task.id}:${to}`).join()}`),
      at: iso(moved.reduce((last, { at }) => (at > last ? at : last), first.at)),
      who: null,
      opens: moved.length === 1 ? { task: first.task.id } : { mine: true },
    },
    causes,
  };
}

/** Items newly overdue: the managers every commitment, a team member their own, the sponsor milestones only. */
function overdue(r: Reading): SinceLine[] {
  const items = (r.plan?.commitments ?? []).filter(
    (c) => r.reader === 'manager' || (r.reader === 'team' && c.owners.some((o) => o.personId === r.me)) || (r.reader === 'sponsor' && c.milestone),
  );
  return newlyOverdue(
    // Delivered and waiting for its party, it is not overdue (E168).
    items.map((c) => ({ c, due: c.due, done: c.kept || !!c.delivered })),
    r.lastLookDay,
    r.clock.today,
  ).map(({ c }) => ({
    kind: 'overdue',
    task: c.name,
    due: c.due,
    id: lineId(`overdue:${c.taskId}:${c.due}`),
    at: iso(overdueFrom(r.clock, c.due)),
    who: null,
    opens: { task: c.taskId },
    milestone: c.milestone,
    ...(c.heldUp && c.owners.some((o) => o.personId === r.me) ? { waits: true as const } : { overdueOn: addCalendarDays(c.due, 1) }),
  }));
}

/** The baseline saved, or saved again, by someone else: the managers and the sponsor. */
async function baselines(r: Reading): Promise<SinceLine[]> {
  const rows = await r.tx.execute<{ id: string; at: Date; who: string | null; again: boolean; total: number }>(
    sql`select b.id, b.saved_at as at, u.name as who,
               exists (select 1 from plan_baseline x where x.project_id = b.project_id and (x.saved_at, x.id) < (b.saved_at, b.id)) as again, count(*) over ()::int as total
        from plan_baseline b
        left join app_user u on u.id = b.saved_by
        where b.project_id = ${r.projectId} and b.saved_at > ${r.floor} and b.saved_by <> app.user_id()
        order by b.saved_at desc, b.id
        limit ${SINCE_MAX_LINES}`,
  );
  beyond(r, rows.rows);
  return rows.rows.map((b) => ({ kind: 'baseline', again: b.again, id: lineId(`baseline:${b.id}`), at: iso(b.at), who: b.who, opens: { schedule: true } }));
}

/** What the status run says of a project that has finished: its status as shown, the day it finished, and the first day it counted as finished. */
export interface SinceFinish {
  shown: ShownStatus | null;
  finished: { on: string | null; days: number | null } | null;
  /** The milestone whose contract date the finish is counted to, and the calendar that tells whether that date is a day off. */
  goLive: (DatedBy & { deadline: string }) | null;
  calendar: Calendar;
  /** The contract date's own milestone is delivered and waits for its party: no line then gives a date the finish is expected on. */
  delivered: boolean;
  /** When the plan was marked done or the client accepted, which can come after the day it was delivered; null with no such day recorded. */
  from: string | null;
  /** The moments of the snapshots that were shown as no status yet. */
  none: ReadonlySet<string>;
}

/** The finish a list reads, from the run of the rule that every reading of the list makes first; null when nobody could run it. */
export const sinceFinish = (run: StatusRun | null): SinceFinish | null => {
  if (!run) return null;
  const { finished, key, contract, delivered } = finishOf(run.result.forecast);
  return {
    shown: run.result.noStatus ? null : shownStatus(run.result.status, finished !== null),
    finished: finished && { on: finished.on, days: finished.days },
    goLive: finished && key && contract ? { id: key.taskId, deadline: contract.date, deadlineSource: contract.source } : null,
    calendar: calendarFor(run.read.evidence.schedule),
    delivered: !!delivered,
    from: (finished && key && run.read.doneFrom.get(key.taskId)) ?? null,
    none: new Set(run.none.map(({ at }) => at)),
  };
};

/**
 * The status changed, or the finish at the pace so far moved: each snapshot recorded since the last
 * clearing, against the one before it. A snapshot that changed only its reasons says nothing new here.
 * Once the project has finished, the first snapshot that holds the day it was done says so, and no line gives
 * a date it was once expected on (docs/architecture.md section 3.19); nor while its milestone is delivered and waits. The organisation's leaders without a
 * project role get the status word alone (app.status_changes).
 * A project that has no status yet is no news (packages/domain `NoStatusReason`): the word is only kept back until it can be said.
 * What counted against it and no longer does is told, without a word.
 */
async function statusLines(r: Reading): Promise<SinceLine[]> {
  const rows = (
    await r.tx.execute<{ snapshot_id: string | null; status: ProjectStatus; since_on: string; updated_at: Date; likely_on: string | null; computed_on: string }>(
      sql`select snapshot_id, status::text as status, since_on::text, updated_at, likely_on::text, computed_on::text from app.status_changes(${r.projectId}, null)`,
    )
  ).rows;
  const finished = r.finish?.finished ?? null;
  // The line names the contract's date, so it counts from the contract's own day, for whoever can read its clause.
  const goLive = r.finish?.goLive;
  const off = goLive && (await daysOff(r.tx, r.projectId, [goLive], r.finish!.calendar)).get(goLive.id);
  const ended = finished && goLive && finished.days !== null ? { ...finished, days: fromOwnDay(finished.days, goLive.deadline, off) } : finished;
  // A snapshot of a finished project holds the day it was done as its finish, and was recorded once it counted as done:
  // one recorded on the day it was delivered, before the client answered, may give that same day as its likely finish.
  // A leader's rows hold no date, so theirs is the newest.
  const leader = r.leader;
  const from = r.finish?.from ?? finished?.on ?? null;
  const done = (s: (typeof rows)[number], i: number) => finished !== null && (leader ? i === 0 : s.likely_on === finished.on && (from === null || s.computed_on >= from));
  const none = (s: (typeof rows)[number]) => !finished && (r.finish?.none.has(iso(s.updated_at)) ?? false);
  const read = (s: (typeof rows)[number], i: number) => ({ status: shownStatus(s.status, done(s, i)), none: none(s), likely: finished || r.finish?.delivered ? null : s.likely_on, finished: done(s, i) });
  return rows.flatMap((s, i): SinceLine[] => {
    if (new Date(s.updated_at).getTime() <= r.seenAt.getTime()) return [];
    const now = read(s, i);
    const older = rows[i + 1] ? read(rows[i + 1]!, i + 1) : null;
    const before = older ? { status: older.status, likely: older.likely } : null;
    const finishedNow = now.finished && !older?.finished;
    if (older && !finishedNow && older.status === now.status && older.likely === now.likely) return [];
    if (now.none && (!older || older.status === 'on_track')) return [];
    return [
      {
        kind: 'status',
        status: now.none ? null : now.status,
        since: s.since_on,
        likely: now.likely,
        finished: finishedNow && !leader ? ended : null,
        before,
        id: lineId(`status:${s.snapshot_id ?? `${iso(s.updated_at)}:${s.status}`}`),
        at: iso(s.updated_at),
        // Dated on the day the rule ran for, as the status block dates its "Last changed" line.
        day: s.computed_on,
        who: null,
        opens: { status: true },
      },
    ];
  });
}

/** The project manager's notes beside the status, to those who read the note. */
async function notes(r: Reading): Promise<SinceLine[]> {
  const rows = await r.tx.execute<{ id: string; body: string; at: Date; who: string | null; total: number }>(
    sql`select n.id, n.body, n.written_at as at, u.name as who, count(*) over ()::int as total
        from status_note n
        left join app_user u on u.id = n.written_by
        where n.project_id = ${r.projectId} and n.written_at > ${r.floor} and n.written_by <> app.user_id()
        order by n.written_at desc, n.id
        limit ${SINCE_MAX_LINES}`,
  );
  beyond(r, rows.rows);
  return rows.rows.map((n) => ({ kind: 'note', body: n.body, id: lineId(`note:${n.id}`), at: iso(n.at), who: n.who, opens: { status: true } }));
}

/** The questions the project manager asked the sponsor reading the list. */
async function questions(r: Reading): Promise<SinceLine[]> {
  const rows = await r.tx.execute<{ id: string; question: string; asks: SinceAsksWord; at: Date; who: string | null; total: number }>(
    sql`select d.id, d.question, d.asks, d.asked_at as at, u.name as who, count(*) over ()::int as total
        from decision d
        left join app_user u on u.id = d.asked_by
        where d.project_id = ${r.projectId} and d.asked_at > ${r.floor}
          and d.addressed_to_person_id in (select pe.id from person pe where pe.project_id = ${r.projectId} and pe.user_id = app.user_id())
        order by d.asked_at desc, d.id
        limit ${SINCE_MAX_LINES}`,
  );
  beyond(r, rows.rows);
  return rows.rows.map((d) => ({ kind: 'question', asks: d.asks, question: d.question, id: lineId(`question:${d.id}`), at: iso(d.at), who: d.who, opens: { decision: d.id } }));
}

/**
 * The decisions made, the sponsor's answers among them, each with what was chosen and why. The table's own policy
 * (`decision_select`) says who reads which: the managers every one, a team member and the sponsor those that name them.
 */
async function answers(r: Reading): Promise<SinceLine[]> {
  const rows = await r.tx.execute<{ id: string; kind: DecisionKind; question: string; asks: SinceAsksWord | null; chosen: string; options: unknown; reason: string | null; at: Date; who: string | null; total: number }>(
    sql`select d.id, d.kind, d.question, d.asks, d.chosen_option as chosen, d.options, d.reason, d.decided_at as at, u.name as who, count(*) over ()::int as total
        from decision d
        left join app_user u on u.id = d.decided_by
        where d.project_id = ${r.projectId} and d.status = 'decided' and d.decided_at > ${r.floor} and d.decided_by <> app.user_id()
        order by d.decided_at desc, d.id
        limit ${SINCE_MAX_LINES}`,
  );
  beyond(r, rows.rows);
  return rows.rows.map((d) => {
    const choice = d.asks && d.asks !== 'decide' ? (d.chosen as SinceChoiceWord) : null;
    const option = choice ? undefined : optionsOf(d).find((o) => o.id === d.chosen);
    return {
      kind: 'answer',
      choice,
      option: option?.label ?? null,
      ...(option?.origin === 'code' ? { coded: { id: option.id, words: option.words } } : {}),
      ...(d.kind === 'slip' ? { slip: true } : {}),
      question: d.question,
      reason: d.reason,
      id: lineId(`answer:${d.id}`),
      at: iso(d.at),
      who: d.who,
      opens: { decision: d.id },
    };
  });
}

/** Reports prepared, for the managers: on schedule, or by someone else. */
async function reportsPrepared(r: Reading): Promise<SinceLine[]> {
  const rows = await r.tx.execute<{ id: string; title: string; at: Date; scheduled: boolean; who: string | null; total: number }>(
    sql`select o.id, o.title, o.created_at as at, o.rule_id is not null as scheduled, u.name as who, count(*) over ()::int as total
        from outgoing o
        left join app_user u on u.id = o.created_by
        where o.project_id = ${r.projectId} and o.kind = 'report' and o.status <> 'cancelled' and o.created_at > ${r.floor}
          and (o.rule_id is not null or o.created_by <> app.user_id())
        order by o.created_at desc, o.id
        limit ${SINCE_MAX_LINES}`,
  );
  beyond(r, rows.rows);
  return rows.rows.map((o) => ({
    kind: 'report_prepared',
    title: o.title,
    scheduled: o.scheduled,
    id: lineId(`report_prepared:${o.id}`),
    at: iso(o.at),
    // A report prepared on schedule is the rule's, whoever confirmed it.
    who: o.scheduled ? null : o.who,
    opens: { report: o.id },
  }));
}

/** Documents and reports sent or shared to the reader, from the moment each was sent. */
function shared(r: Reading): SinceLine[] {
  return [...r.shared.entries()].flatMap(([id, d]): SinceLine[] =>
    d.at && d.at.getTime() > r.floor.getTime()
      ? [{ kind: 'shared', title: d.title, id: lineId(`shared:${id}`), at: iso(d.at), who: d.who, opens: d.kind === 'report' ? { report: id } : d.kind === 'closure_pack' ? { pack: id } : { document: id } }]
      : [],
  );
}

/** Deliveries waiting for a client representative's answer, from when they were asked. */
async function deliveries(r: Reading): Promise<SinceLine[]> {
  const rows = await r.tx.execute<{ id: string; task_name: string; delivered_on: string; review_due: string | null; at: Date }>(
    sql`select id, task_name, delivered_on::text, review_due::text, shared_at as at
        from app.my_party_acceptances(${r.projectId})
        where status = 'delivered' and answered_at is null and shared_at > ${r.floor}`,
  );
  return rows.rows.map((a) => ({
    kind: 'delivery',
    task: a.task_name,
    deliveredOn: a.delivered_on,
    reviewDue: a.review_due,
    id: lineId(`delivery:${a.id}:${a.delivered_on}`),
    at: iso(a.at),
    who: null,
    opens: { deliveries: true },
  }));
}

/** The reader's own `last_seen` row for a space, read without a visit; none when they never opened it. */
async function lastSeen(tx: Tx, projectId: string, space: SinceSpace): Promise<{ seen_at: Date; opened: string[]; first_visit: boolean } | undefined> {
  const row = (
    await tx.execute<{ seen_at: Date; opened: string[] }>(
      sql`select l.seen_at, l.opened::text[] as opened from last_seen l where l.user_id = app.user_id() and l.project_id = ${projectId} and l.space = ${space}`,
    )
  ).rows[0];
  return row ? { ...row, first_visit: false } : undefined;
}

/**
 * The reader's list for a space. A visit reads the reader's `last_seen` row through
 * app.visit_seen, which creates it on the first visit and clears nothing.
 *
 * `readOnly` reads the row without a visit, for the mark on a project's row of All my projects
 * (docs/one-today.md section 9.3): it starts no list, moves no `seen_at` and clears no line, and a
 * reader with no row yet reads as on their first visit, with nothing listed. `finish` is `sinceFinish`
 * of the status run the caller has just made.
 */
export async function composeSince(
  tx: Tx,
  input: { projectId: string; space: SinceSpace; userId: string; pinned: string | undefined; finish: SinceFinish | null; upTo?: string; readOnly?: boolean },
): Promise<SinceView & { window: string[] }> {
  const { projectId, space } = input;
  const visit = input.readOnly
    ? ((await lastSeen(tx, projectId, space)) ?? { seen_at: new Date(), opened: [], first_visit: true })
    : (
        await tx.execute<{ seen_at: Date; opened: string[]; first_visit: boolean }>(sql`select seen_at, opened::text[] as opened, first_visit from app.visit_seen(${projectId}, ${space})`)
      ).rows[0];
  const head = (
    await tx.execute<{ now: Date; time_zone: string; role: ProjectRole | null; status_reader: string | null }>(
      sql`select now() as now, p.time_zone, app.project_role(p.id)::text as role, app.status_reader(p.id) as status_reader from project p where p.id = ${projectId}`,
    )
  ).rows[0];
  if (!visit || !head) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  const now = new Date(head.now);
  const seenAt = new Date(visit.seen_at);
  const clock: ProjectClock = { today: todayIn(head.time_zone, input.pinned), timeZone: head.time_zone, now };
  const lastLookDay = projectDayOf(clock, seenAt);
  if (visit.first_visit) return { firstVisit: true, lastLookDay, timeZone: clock.timeZone, lines: [], earlier: 0, olderCut: false, newest: null, window: [] };

  const reader = sinceReader(head.role);
  const kinds = new Set(SINCE_KINDS_FOR[reader]);
  const readsPlan = reader === 'manager' || reader === 'team' || reader === 'sponsor';
  const loaded = readsPlan ? await loadCommitments(tx, projectId, input.userId, input.pinned) : null;
  const me = (await tx.execute<{ id: string }>(sql`select id from person where project_id = ${projectId} and user_id = app.user_id() limit 1`)).rows[0]?.id ?? null;
  const sharedRows = kinds.has('shared')
    ? (
        await tx.execute<{ id: string; title: string; kind: string; who: string | null; at: Date | null }>(
          sql`select s.id, s.title, s.kind::text, s.sent_by_name as who, t.sent_at as at
              from app.shared_outgoing(${projectId}) s left join app.shared_outgoing_sent_at(${projectId}) t on t.id = s.id`,
        )
      ).rows
    : [];
  const r: Reading = {
    tx,
    projectId,
    reader,
    kinds,
    seenAt,
    floor: sinceFloor(seenAt, now),
    clock,
    lastLookDay,
    me,
    finish: input.finish,
    leader: head.status_reader === 'leader',
    plan: loaded ? { tasks: new Map(loaded.snapshot.tasks.map((t) => [t.id, t])), commitments: loaded.commitments } : null,
    shared: new Map(sharedRows.map((s) => [s.id, { title: s.title, kind: s.kind, who: s.who, at: s.at ? new Date(s.at) : null }])),
    unreturned: 0,
  };

  const lines: SinceLine[] = [];
  if (kinds.has('task_comment')) lines.push(...(await taskComments(r)));
  if (kinds.has('comment')) lines.push(...(await comments(r)));
  if (kinds.has('checkin')) lines.push(...(await checkins(r)));
  if (kinds.has('task_changed') || kinds.has('milestone_done') || kinds.has('risk') || kinds.has('budget') || kinds.has('benefit') || kinds.has('pack_answer'))
    lines.push(...(await auditLines(r, input.userId)));
  if (kinds.has('task_moved')) {
    const { line, causes } = await movedLine(r);
    // Said once: a team member who waits for the task that moved theirs isn't told of its days as well.
    const own = reader === 'team' ? teamTasks(r).own : null;
    const said = (l: SinceLine) => own !== null && l.kind === 'task_changed' && 'task' in l.opens && causes.has(l.opens.task) && !own.has(l.opens.task) && l.fields.every((f) => DAY_FIELDS.includes(f));
    lines.splice(0, lines.length, ...lines.filter((l) => !said(l)), ...(line ? [line] : []));
  }
  if (kinds.has('overdue')) lines.push(...overdue(r));
  if (kinds.has('baseline')) lines.push(...(await baselines(r)));
  if (kinds.has('status') && head.status_reader) lines.push(...(await statusLines(r)));
  if (kinds.has('note') && (head.status_reader === 'manager' || head.status_reader === 'reader')) lines.push(...(await notes(r)));
  if (kinds.has('question')) lines.push(...(await questions(r)));
  if (kinds.has('answer')) lines.push(...(await answers(r)));
  if (kinds.has('report_prepared')) lines.push(...(await reportsPrepared(r)));
  if (kinds.has('shared')) lines.push(...shared(r));
  if (kinds.has('delivery')) lines.push(...(await deliveries(r)));
  // Work in sprints: its own kinds, each by its own readers (docs/delivery-and-agile.md section 17.6).
  lines.push(...(await agileLines({ tx, projectId, reader, floor: r.floor, seenAt, lastLookDay, pinned: input.pinned })));

  // Each source returns its newest 200 lines, so the window, the newest 200 of all, is always among them.
  const list = sinceList(
    lines.filter((l) => inSpace(space, l)),
    { seenAt, opened: visit.opened, now },
    input.upTo,
  );
  // Each line is dated on the project's calendar, as its other days are, so a pinned day dates the list too.
  const dated = list.lines.map((l): SinceViewLine => Object.assign({}, l, { day: l.day ?? projectDayOf(clock, new Date(l.at)) }));
  return { firstVisit: false, lastLookDay, timeZone: clock.timeZone, ...list, lines: dated, earlier: list.earlier + r.unreturned };
}
