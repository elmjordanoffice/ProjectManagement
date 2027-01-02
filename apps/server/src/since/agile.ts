/**
 * "Since you last looked" on a project whose work runs in sprints (docs/delivery-and-agile.md section
 * 17.6; docs/architecture.md section 3.14): a sprint started or closed, an item accepted or returned,
 * items added to the running sprint after its start, a release delivered, accepted, or now likely
 * after its milestone's due date, the client's product owner's reorders and requests, and to them what
 * became of a request, what was newly shared with a party, a stuck item on the stand-up, and a change to how the status is set. Composed
 * under the reader's own access: the audit trail through `app.changes_since`, which gives each line
 * only to the readers of its subject, the records through their own row-level security, and a
 * client's representative's items through `app.shared_backlog`. Which kinds a reader gets is
 * packages/domain's (`agileSinceKindsFor`). No line counts anything by person.
 */
import { sql, type Tx } from '@almodeer/db';
import { agileSinceKindsFor, likelyAfterDue, releaseForecasts, sprintCount, type AgileSinceKind, type SinceReader } from '@almodeer/domain';
import { readAgile, type AgileRecords } from '../sprintRecords/load';
import { lineId, type SinceLine } from './compose';

const iso = (at: Date | string) => new Date(at).toISOString();

export interface AgileReading {
  tx: Tx;
  projectId: string;
  reader: SinceReader;
  floor: Date;
  seenAt: Date;
  /** The project's day of the last clearing. */
  lastLookDay: string;
  pinned: string | undefined;
}

type AskedFor = { id: string; request: string; state: 'looking' | 'in_scope' | 'added' | 'change'; answered_at: Date };
type Row = { at: Date; subject_type: string; subject_id: string | null; action: string; fields: string[] | null; actor_id: string | null; actor_name: string | null; events: number };

/**
 * The release forecasts as they stood at a past moment: the items' history up to it, and each sprint as
 * it was then, so a release that has since moved after its due date can be told from one that already was.
 */
function forecastsAt(records: AgileRecords, at: Date, day: string) {
  const moment = at.getTime();
  const rows = records.rows.filter((r) => Date.parse(r.at) <= moment);
  const latest = new Map<string, (typeof rows)[number]>();
  for (const r of rows) latest.set(r.itemId, r);
  const sprints = records.sprints.map((s) => {
    const started = s.startedAt !== null && Date.parse(s.startedAt) <= moment;
    const closed = s.closedAt !== null && Date.parse(s.closedAt) <= moment;
    return { ...s, state: closed ? ('closed' as const) : started ? ('active' as const) : s.state === 'cancelled' ? s.state : ('planned' as const), done: closed ? s.done : null };
  });
  return releaseForecasts({
    today: day,
    releases: records.releases,
    items: [...latest.values()].map((s) => ({ id: s.itemId, releaseId: s.releaseId, estimateTenths: s.estimateTenths, done: s.category === 'done' })),
    sprints,
    estimates: records.setup.estimates,
    sprintWeeks: records.setup.sprintWeeks,
    calendar: records.calendar,
  });
}

/** The lines of work in sprints the reader gets, newest first. Nothing on a project whose work does not run in sprints. */
export async function agileLines(r: AgileReading): Promise<SinceLine[]> {
  const { tx, projectId } = r;
  const head = (
    await tx.execute<{ sprints: boolean; po: boolean; lead: boolean }>(
      sql`select exists (select 1 from agile_setup where project_id = ${projectId}) as sprints, app.is_product_owner(${projectId}) as po, app.runs_sprints(${projectId}) as lead`,
    )
  ).rows[0]!;
  const kinds = new Set<AgileSinceKind>(agileSinceKindsFor({ reader: r.reader, productOwner: head.po, teamLead: head.lead && r.reader === 'team' }));
  // A project converted back to Step by step keeps the line that says how the status is set changed (section 15).
  if (!head.sprints) return kinds.has('rule_changed') ? ruleChangedLines(r) : [];
  if (kinds.size === 0) return [];
  const records = await readAgile(tx, projectId, r.pinned);
  const itemName = new Map(records?.items.map((i) => [i.id, i.name]) ?? []);
  const releaseOf = new Map(records?.releases.map((x) => [x.id, x]) ?? []);
  // A client's or vendor's representative reads the items and releases shared with their party only.
  if (!records && (r.reader === 'client_rep' || r.reader === 'vendor_rep')) {
    for (const i of (await tx.execute<{ id: string; name: string }>(sql`select id, name from app.shared_backlog(${projectId})`)).rows) itemName.set(i.id, i.name);
    for (const x of (await tx.execute<{ id: string; number: number; name: string | null }>(sql`select id, number, name from app.shared_releases(${projectId})`)).rows) {
      releaseOf.set(x.id, { id: x.id, number: x.number, name: x.name ?? '', milestoneId: null, plannedOn: null, deliveredOn: null, milestone: null });
    }
  }
  const releaseName = (id: string | null) => {
    const x = id ? releaseOf.get(id) : undefined;
    return x ? x.name || String(x.number) : '';
  };

  const lines: SinceLine[] = [];
  const rows = (
    await tx.execute<Row>(
      sql`select at, subject_type, subject_id, action, fields, actor_id, actor_name, events from app.changes_since(${projectId}, ${r.floor})
          where subject_type in ('sprint', 'release', 'backlog', 'backlog_share', 'standup_answer') or action like 'item_acceptance.%' or action = 'backlog.client_request'`,
    )
  ).rows;
  const sprintOf = new Map(records?.sprints.map((s) => [s.id, s]) ?? []);
  for (const row of rows) {
    const base = { at: iso(row.at), who: row.actor_name };
    const id = row.subject_id ?? '';
    if ((row.action === 'sprint.start' || row.action === 'sprint.close') && kinds.has(row.action === 'sprint.start' ? 'sprint_started' : 'sprint_closed')) {
      const s = sprintOf.get(id);
      if (!s) continue;
      if (row.action === 'sprint.start') {
        lines.push({ kind: 'sprint_started', number: s.number, goal: s.goal, id: lineId(`sprint_started:${id}`), ...base, opens: { sprint: s.number } });
      } else {
        const count = sprintCount(records!.rows, s, records!.setup.estimates);
        if (!count) continue;
        lines.push({ kind: 'sprint_closed', number: s.number, unit: count.unit, done: count.done, scope: count.total, id: lineId(`sprint_closed:${id}`), ...base, opens: { sprint: s.number } });
      }
    } else if (row.action.startsWith('item_acceptance.') && kinds.has('item_answered')) {
      const outcome = row.action === 'item_acceptance.accepted' ? 'accepted' : 'returned';
      // One that was taken back isn't told: nothing was accepted.
      const answer = records?.acceptances.filter((a) => a.itemId === id && a.outcome === outcome && Math.abs(Date.parse(a.at) - new Date(row.at).getTime()) < 1000).at(-1);
      if (records && !answer) continue;
      lines.push({ kind: 'item_answered', item: itemName.get(id) ?? '', outcome, reason: answer?.reason ?? null, id: lineId(`item_answered:${id}:${iso(row.at)}`), ...base, opens: { task: id } });
    } else if ((row.action === 'release.deliver' || row.action === 'release.accept') && kinds.has(row.action === 'release.deliver' ? 'release_delivered' : 'release_accepted')) {
      lines.push({ kind: row.action === 'release.deliver' ? 'release_delivered' : 'release_accepted', release: releaseName(id), id: lineId(`${row.action}:${id}:${iso(row.at)}`), ...base, opens: { backlog: 'releases' } });
    } else if (row.action === 'backlog.order_shared' && kinds.has('client_reordered')) {
      lines.push({ kind: 'client_reordered', count: row.events, id: lineId(`client_reordered:${iso(row.at)}`), ...base, opens: { backlog: 'backlog' } });
    } else if (row.action === 'backlog.client_request' && kinds.has('client_asked')) {
      const request = (await tx.execute<{ request: string }>(sql`select request from change_request where id = ${id}`)).rows[0];
      if (request) lines.push({ kind: 'client_asked', text: request.request, id: lineId(`client_asked:${id}`), ...base, opens: { change: id } });
    } else if (row.action === 'backlog_share.share' && kinds.has('newly_shared')) {
      const what = (row.fields?.[0] ?? 'item') as 'item' | 'epic' | 'release';
      const name = what === 'release' ? releaseName(id) : (itemName.get(id) ?? '');
      lines.push({ kind: 'newly_shared', what, name, id: lineId(`newly_shared:${id}:${iso(row.at)}`), at: iso(row.at), who: null, opens: { backlog: what === 'release' ? 'releases' : 'backlog' } });
    } else if (row.action === 'standup_answer.stuck' && kinds.has('item_stuck')) {
      const answer = (await tx.execute<{ stuck: { taskId: string }[] }>(sql`select stuck from standup_answer where id = ${id}`)).rows[0];
      for (const s of answer?.stuck ?? []) {
        lines.push({ kind: 'item_stuck', item: itemName.get(s.taskId) ?? '', id: lineId(`item_stuck:${id}:${s.taskId}`), at: iso(row.at), who: null, opens: { standup: true } });
      }
    }
  }

  if (kinds.has('request_answered')) {
    for (const q of (await tx.execute<AskedFor>(sql`select id, request, state, answered_at from app.my_requests(${projectId}) where answered_at > ${r.floor}`)).rows) {
      if (q.state !== 'looking') lines.push({ kind: 'request_answered', text: q.request, state: q.state, id: lineId(`request_answered:${q.id}:${q.state}`), at: iso(q.answered_at), who: null, opens: { backlog: 'backlog' } });
    }
  }

  if (records && kinds.has('added_after_start')) {
    // Items that came into the running sprint after its start, since the reader last looked.
    const active = records.sprints.find((s) => s.state === 'active' && s.startedAt);
    if (active) {
      const before = new Map<string, string | null>();
      const added: { at: string }[] = [];
      for (const row of records.rows) {
        if (row.sprintId === active.id && before.get(row.itemId) !== active.id && Date.parse(row.at) > Date.parse(active.startedAt!) && Date.parse(row.at) > r.floor.getTime()) added.push({ at: row.at });
        before.set(row.itemId, row.sprintId);
      }
      if (added.length > 0) {
        const at = added.map((a) => a.at).sort().at(-1)!;
        lines.push({ kind: 'added_after_start', number: active.number, count: added.length, id: lineId(`added_after_start:${active.id}:${at}`), at, who: null, opens: { sprint: active.number } });
      }
    }
  }

  if (records && kinds.has('release_likely_late') && r.seenAt.getTime() > r.floor.getTime() - 1) {
    // A release likely after its milestone's due date now that was not when the reader last looked.
    const now = releaseForecasts({
      today: records.today,
      releases: records.releases,
      items: records.items.map((i) => ({ id: i.id, releaseId: i.releaseId, estimateTenths: i.estimateTenths, done: i.category === 'done' })),
      sprints: records.sprints,
      estimates: records.setup.estimates,
      sprintWeeks: records.setup.sprintWeeks,
      calendar: records.calendar,
    });
    const then = forecastsAt(records, r.seenAt, r.lastLookDay);
    for (const f of now) {
      const release = releaseOf.get(f.releaseId);
      const due = release?.milestone?.due ?? null;
      const was = then.find((x) => x.releaseId === f.releaseId);
      if (!f.likely || !due || !likelyAfterDue(f, due) || (was && likelyAfterDue(was, due))) continue;
      lines.push({ kind: 'release_likely_late', release: releaseName(f.releaseId), likely: f.likely, due, id: lineId(`release_likely_late:${f.releaseId}:${f.likely}`), at: iso(new Date()), who: null, opens: { backlog: 'releases' } });
    }
  }

  if (kinds.has('rule_changed')) lines.push(...(await ruleChangedLines(r)));
  return lines;
}

/**
 * How the status is set changed: a snapshot recorded since the last look under another version of the rule than the one before
 * it. However often it changed, the reader is told once, by the last time: the rule that holds is the one they can open.
 */
async function ruleChangedLines(r: AgileReading): Promise<SinceLine[]> {
  const snaps = (await r.tx.execute<{ computed_on: string; updated_at: Date; rule_version: number }>(sql`select computed_on::text, updated_at, rule_version from app.status_changes(${r.projectId}, null)`)).rows.reverse();
  const last = snaps.findLast((s, i) => i > 0 && snaps[i - 1]!.rule_version !== s.rule_version && new Date(s.updated_at).getTime() > r.floor.getTime());
  return last ? [{ kind: 'rule_changed', on: last.computed_on, version: last.rule_version, id: lineId(`rule_changed:${last.rule_version}:${last.computed_on}`), at: iso(last.updated_at), day: last.computed_on, who: null, opens: { status: true } }] : [];
}
