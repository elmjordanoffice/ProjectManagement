/**
 * "Ask for a date" on late work (docs/ui/house-style.md section 20). A line of Not heard yet can only be
 * asked about while nothing has been heard; late work needs a day even when its owner checked in last
 * week without one. So any commitment that is past its date and can move may be asked about, and the ask
 * is the same record as an ask for word (`not_heard_answer`): it stands for ten working days, its owner
 * reads it beside their own commitment (`notHeard.mine`), and it ends when they check in. Whoever asked
 * can take it back on the same day while nobody has answered. For the managers only, under their
 * row-level security; no line carries a person's id.
 */
import { sql, type Tx } from '@almodeer/db';
import { requireManager } from '../access';
import { loadCommitments, myPerson } from '../commitments/load';
import { todayOf } from '../living/load';

export interface StandingAsk {
  taskId: string;
  askedOn: string;
  /** The reader asked today, in the app or in person, so they can still take it back (app.take_back_ask). */
  mayTakeBack: boolean;
}

/** The late work asked about while the ask stands: no owner has checked in on it since, and a letter it went in is not cancelled. */
export async function standingAsks(tx: Tx, projectId: string, pinned: string | undefined): Promise<StandingAsk[]> {
  await requireManager(tx, projectId);
  const today = await todayOf(tx, projectId, pinned);
  return (
    await tx.execute<{ task_id: string; asked_on: string; may_take_back: boolean }>(
      sql`select split_part(n.line_key, ':', 2) as task_id, max(n.answered_on)::text as asked_on,
                 bool_and(n.outgoing_id is null and n.answered_by = app.user_id() and n.answered_on = ${today}::date) as may_take_back
          from not_heard_answer n left join outgoing o on o.id = n.outgoing_id
          where n.project_id = ${projectId} and n.answer = 'asked' and n.line_key like 'commitment:%'
            and n.quiet_until >= ${today}::date and (o.id is null or o.status <> 'cancelled')
            and not exists (select 1 from commitment_checkin c where c.task_id = split_part(n.line_key, ':', 2)::uuid and c.created_at >= n.answered_at)
          group by 1 order by 2, 1`,
    )
  ).rows.map((r) => ({ taskId: r.task_id, askedOn: r.asked_on, mayTakeBack: r.may_take_back }));
}

export interface AskedForDate {
  /** The work whose owners have been asked now: each reads it beside their own commitment. */
  asked: string[];
  /** The asks as they are kept, for taking them back (`notHeard.takeBack`). */
  answerIds: string[];
  /**
   * The work whose owners the app cannot reach, with their names: no account, or in another company. The
   * manager asks them, by phone or by letter, and says so with `inPerson`.
   */
  notReached: { taskId: string; name: string; owners: { name: string; ours: boolean }[] }[];
  /** The asker's own work, held by no one else: there is nobody to ask, so the page asks them for the day. */
  yours: { taskId: string; name: string }[];
}

/**
 * Asks the owners of late work for a day. Work that is not late, is held up by other work, or was asked
 * about already is passed over, so asking twice asks once. With `inPerson` the manager says they have
 * asked owners the app cannot reach, and that is kept in the same way.
 */
export async function askForDate(tx: Tx, args: { projectId: string; userId: string; pinned: string | undefined; taskIds: readonly string[]; inPerson: boolean }): Promise<AskedForDate> {
  const { projectId } = args;
  await requireManager(tx, projectId);
  const data = await loadCommitments(tx, projectId, args.userId, args.pinned);
  if (!data) throw new Error('The managers read the plan.');
  const me = await myPerson(tx, projectId);
  const standing = new Set((await standingAsks(tx, projectId, args.pinned)).map((a) => a.taskId));
  const people = new Map(data.snapshot.people.map((p) => [p.id, p]));
  const wanted = new Set(args.taskIds);
  const out: AskedForDate = { asked: [], answerIds: [], notReached: [], yours: [] };
  for (const c of data.commitments) {
    if (!wanted.has(c.taskId) || !c.overdue || c.heldUp || standing.has(c.taskId)) continue;
    const owners = c.owners.flatMap((o) => people.get(o.personId) ?? []).filter((p) => p.id !== me);
    const reached = owners.filter((p) => p.partyKind === 'internal' && p.hasAccount);
    const asked = args.inPerson ? owners : reached;
    if (asked.length === 0) {
      if (owners.length === 0) out.yours.push({ taskId: c.taskId, name: c.name });
      else out.notReached.push({ taskId: c.taskId, name: c.name, owners: owners.map((p) => ({ name: p.name, ours: p.partyKind === 'internal' })) });
      continue;
    }
    const kept = await tx.execute<{ id: string }>(
      sql`insert into not_heard_answer (id, org_id, project_id, line_key, answer, answered_on, quiet_until, asked_person_ids, answered_by)
          values (app.uuidv7(), app.org_id(), ${projectId}, ${`commitment:${c.taskId}`}, 'asked', ${data.snapshot.today}::date,
                  app.add_working_days(${projectId}, ${data.snapshot.today}::date, 10), ${sql.param(asked.map((p) => p.id))}::uuid[], app.user_id())
          returning id`,
    );
    out.answerIds.push(kept.rows[0]!.id);
    out.asked.push(c.taskId);
  }
  return out;
}

/** Takes back what the caller asked today, as if it had not been asked. Gives back the work it was about; refused when nothing of it can be taken back. */
export async function takeBackAsk(tx: Tx, args: { projectId: string; pinned: string | undefined; taskIds: readonly string[] }): Promise<{ takenBack: string[] }> {
  await requireManager(tx, args.projectId);
  const today = await todayOf(tx, args.projectId, args.pinned);
  const rows = (await tx.execute<{ id: string }>(sql`select app.take_back_ask(${args.projectId}, ${sql.param([...args.taskIds])}::uuid[], ${today}::date) as id`)).rows;
  return { takenBack: rows.map((r) => r.id) };
}
