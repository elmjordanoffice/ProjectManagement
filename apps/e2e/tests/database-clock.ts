/**
 * Moves of the clock that no screen makes, written through the database as its owner: a person's last
 * look, to start their "Since you last looked" afresh or as if they last looked earlier (journey C12),
 * and a live link's age, as if the days it was made for had passed (journey C5), as the server's own
 * tests move them; a colleague more on a project that runs already, whom New project alone adds; and
 * Deputy held still at its work. Everything else the journeys do goes through the app's screens and routes.
 *
 * Run as the table owner of the end-to-end database, the one the global setup seeds; `pg` is the
 * database package's own.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { E2E_DB } from '../server-env';
import { DEMO } from './helpers';

type Query = (text: string, params?: readonly unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>;
type Client = { connect(): Promise<void>; query: Query; end(): Promise<void> };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const pg = createRequire(path.join(root, 'packages/db/package.json'))('pg') as { Client: new (o: { connectionString: string }) => Client };
/** The end-to-end database, as its owner. */
const OWNER = `postgres://almodeer_owner:almodeer_owner@${process.env.PG_HOST ?? 'localhost:5432'}/${E2E_DB}`;

/** Runs statements in one transaction as the table owner. */
async function run<T>(fn: (q: Query) => Promise<T>): Promise<T> {
  const c = new pg.Client({ connectionString: OWNER });
  await c.connect();
  try {
    await c.query('begin');
    const out = await fn((text, params) => c.query(text, params));
    await c.query('commit');
    return out;
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    await c.end();
  }
}

/** Starts a person's list for a space afresh: their next visit is their first. */
export function forgetLastLook(email: string, space: 'today' | 'sponsor_home' = 'today'): Promise<void> {
  return run(async (q) => {
    await q('delete from last_seen where project_id = $1 and space = $2 and user_id = (select id from app_user where email = $3)', [DEMO.project, space, email]);
  });
}

/** Moves a person's last look back, as if they last cleared their list that long ago, with nothing opened since. */
export function lastLookedAgo(email: string, interval: string, space: 'today' | 'sponsor_home' | 'plan' | 'run' = 'today', projectId: string = DEMO.project): Promise<void> {
  return run(async (q) => {
    await q(
      `insert into last_seen (org_id, project_id, user_id, space, seen_at)
       values ($1, $2, (select id from app_user where email = $3), $4, now() - $5::interval)
       on conflict (user_id, project_id, space) do update set seen_at = now() - $5::interval, opened = '{}'`,
      [DEMO.org, projectId, email, space, interval],
    );
  });
}

/** Moves a live link back by whole days, as if the clock had moved on that long since it was made: the token in its address names it. */
export function linkMadeDaysAgo(token: string, days: number): Promise<void> {
  return run(async (q) => {
    const moved = await q(
      `update report_link set created_at = created_at - make_interval(days => $2), expires_at = expires_at - make_interval(days => $2)
       where token_hash = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
      [token, days],
    );
    if (moved.rowCount !== 1) throw new Error('No live link holds that token');
  });
}

/**
 * Moves a document's approval back by whole days, as if the clock had moved on that long since it was approved: the
 * matrix approves and sends a closure pack on its demo day and then moves the day on for the party's answer, while
 * the approval's real moment stayed where it was, so its day would follow the moved day. Once only: an approval
 * already moved is left as it is. A sent document keeps how it was sent (`app.freeze_outgoing`), so its triggers
 * are held for this one change, as the table's owner, in the end-to-end database alone.
 */
export function approvedDaysAgo(outgoingId: string, days: number): Promise<void> {
  return run(async (q) => {
    const fresh = await q('select 1 from outgoing where id = $1 and approved_at > now() - make_interval(days => $2)', [outgoingId, days]);
    if (fresh.rowCount !== 1) return;
    await q('alter table outgoing disable trigger user');
    await q('update outgoing set approved_at = approved_at - make_interval(days => $2) where id = $1', [outgoingId, days]);
    await q('alter table outgoing enable trigger user');
    await q('update outgoing_approval set approved_at = approved_at - make_interval(days => $2) where outgoing_id = $1', [outgoingId, days]);
  });
}

/**
 * Forgets every status that was recorded on a day after this one. The app's own day never goes back, so its rule reads the
 * newest status there is: after a picture taken in April, a project would keep April's status on every picture of March.
 * A status and the notes under it are only ever added (`app.append_only`), so their triggers are held for this one change, as
 * the table's owner, in the end-to-end database alone.
 */
export function forgetStatusAfter(day: string): Promise<void> {
  return run(async (q) => {
    const later = await q('select 1 from status_snapshot where computed_on > $1 limit 1', [day]);
    if (later.rowCount !== 1) return;
    for (const table of ['status_snapshot', 'status_note']) await q(`alter table ${table} disable trigger user`);
    await q('delete from status_snapshot where computed_on > $1', [day]);
    for (const table of ['status_snapshot', 'status_note']) await q(`alter table ${table} enable trigger user`);
  });
}

/**
 * Raises a project's register entry on an earlier day, as if it had been entered then, while nothing
 * has been reviewed on it since: the demo's dependency on the client's written approval of the hosting
 * company was raised on 24 February 2027 (docs/foresight.md section 14.4), and the matrix drafts the
 * registers on the demo's day for the registers' own shots.
 */
export function dependencyRaisedOn(title: string, day: string, projectId: string = DEMO.project): Promise<void> {
  return run(async (q) => {
    await q(`update register_entry set raised_on = $3 where project_id = $1 and kind = 'dependency' and title = $2 and last_reviewed_on is null and raised_on > $3`, [projectId, title, day]);
  });
}

/**
 * Deputy's writing of the words that open a report, held still. The end-to-end server answers for it from hand-written
 * words within a moment of being asked, and a person meets it while it takes its time: whatever is asked for from here on waits
 * its turn until `deputyGoesOn`, and the app reads it meanwhile as Deputy at work. The table's owner sets this up for the
 * end-to-end database alone.
 */
export function deputyWaits(): Promise<void> {
  return run(async (q) => {
    await q(`create or replace function public.e2e_waits() returns trigger language plpgsql as $$ begin new.run_after := now() + interval '1 day'; return new; end $$`);
    await q('drop trigger if exists e2e_waits on public.job');
    await q(`create trigger e2e_waits before insert on public.job for each row when (new.kind = 'draft_report') execute function public.e2e_waits()`);
  });
}

/** Lets Deputy write what waits, and whatever it is asked for later. */
export function deputyGoesOn(): Promise<void> {
  return run(async (q) => {
    await q('drop trigger if exists e2e_waits on public.job');
    await q('drop function if exists public.e2e_waits()');
    await q(`update public.job set run_after = now() where kind = 'draft_report' and status = 'queued'`);
  });
}

/** Takes a person off the project, or puts them back on it as they were. Only leaving the organisation does it in the app, and from that there is no way back. */
export function onTheProject(email: string, is: boolean): Promise<void> {
  return run(async (q) => {
    const moved = await q(`update project_member set access_ended_at = case when $3 then null else now() end where project_id = $1 and user_id = (select id from app_user where email = $2)`, [DEMO.project, email, is]);
    if (moved.rowCount !== 1) throw new Error(`${email} was never on the project`);
  });
}

/** Gives a person another role on the project, as one does who takes it over from them. */
export function roleOnTheProject(email: string, role: string): Promise<void> {
  return run(async (q) => {
    const moved = await q('update project_member set role = $3::project_role, updated_at = now(), version = version + 1 where project_id = $1 and user_id = (select id from app_user where email = $2)', [DEMO.project, email, role]);
    if (moved.rowCount !== 1) throw new Error(`${email} was never on the project`);
  });
}

/** Ends every sign-in of a person, as the night does, or signing out on another device. */
export function signInsEnd(email: string): Promise<void> {
  return run(async (q) => {
    const ended = await q('delete from auth.session where user_id = (select id from app_user where email = $1)', [email]);
    if (!ended.rowCount) throw new Error(`${email} isn't signed in`);
  });
}

/** Somebody more on our side of the demo project, with no account and no work yet. Their id. */
export function newColleague(name: string): Promise<string> {
  return run(async (q) => {
    const { rows } = await q(
      "insert into person (id, org_id, project_id, party_id, name) select app.uuidv7(), org_id, project_id, id, $2 from party where project_id = $1 and kind = 'internal' order by created_at limit 1 returning id",
      [DEMO.project, name],
    );
    return rows[0]!.id as string;
  });
}
