/**
 * The steps of journey C12 whose screens other tracks of step 3c build: the project manager's note
 * beside the status, a question asked of the sponsor and a weekly status shared with them, and the
 * status recorded as the rule records it on the first read. Each is written here as the person who
 * does it, through the database functions those screens call, as the database's own fixtures write
 * them (packages/db/test/reports-fixture.ts); integration switches each to its screen or route. They
 * also move a person's last look, to start their list afresh or as if they last looked earlier.
 *
 * Run as the table owner of the end-to-end database, the one the global setup seeds; `pg` is the
 * database package's own.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO } from './helpers';

type Query = (text: string, params?: readonly unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
type Client = { connect(): Promise<void>; query: Query; end(): Promise<void> };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const pg = createRequire(path.join(root, 'packages/db/package.json'))('pg') as { Client: new (o: { connectionString: string }) => Client };
/** The end-to-end database (playwright.config.ts), as its owner. */
const OWNER = `postgres://almodeer_owner:almodeer_owner@${process.env.PG_HOST ?? 'localhost:5432'}/almodeer_e2e`;
const TODAY = '2027-03-10';

/** Runs statements in one transaction as the table owner, acting as the person with this email where one is given. */
async function run<T>(email: string | null, fn: (q: Query) => Promise<T>): Promise<T> {
  const c = new pg.Client({ connectionString: OWNER });
  await c.connect();
  try {
    await c.query('begin');
    if (email) await c.query("select set_config('app.user_id', (select id::text from app_user where email = $1), true), set_config('app.org_id', $2, true)", [email, DEMO.org]);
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
  return run(null, async (q) => {
    await q('delete from last_seen where project_id = $1 and space = $2 and user_id = (select id from app_user where email = $3)', [DEMO.project, space, email]);
  });
}

/** Moves a person's last look back, as if they last cleared their list that long ago, with nothing opened since. */
export function lastLookedAgo(email: string, interval: string, space: 'today' | 'sponsor_home' | 'plan' | 'run' = 'today'): Promise<void> {
  return run(null, async (q) => {
    await q(
      `insert into last_seen (org_id, project_id, user_id, space, seen_at)
       values ($1, $2, (select id from app_user where email = $3), $4, now() - $5::interval)
       on conflict (user_id, project_id, space) do update set seen_at = now() - $5::interval, opened = '{}'`,
      [DEMO.org, DEMO.project, email, space, interval],
    );
  });
}

/**
 * The status as the rule records it on the seed's first read (docs/reports-and-sponsor.md sections
 * 9.8 and 18.1), when none is recorded yet: At risk since 8 March 2027, with the likely finish and the
 * cost forecast building up. Recorded through app.record_status, on the evidence as it stands.
 */
export function recordFirstStatus(): Promise<void> {
  return run('layla@sarab.example', async (q) => {
    const [{ n }] = (await q('select count(*)::int as n from status_snapshot where project_id = $1', [DEMO.project])).rows as [{ n: number }];
    if (n > 0) return;
    const [{ fingerprint }] = (await q('select fingerprint from app.status_evidence($1, $2)', [DEMO.project, TODAY])).rows as [{ fingerprint: string }];
    const reasons = [
      { key: 'contract_date_missed', count: 1, counting: true, from: '2027-03-08', ids: [(await q("select id from plan_task where project_id = $1 and name = 'Solution design accepted'", [DEMO.project])).rows[0]!.id] },
      { key: 'likely_after_contract', count: 1, counting: false, from: TODAY },
      { key: 'cost_forecast_over', count: 1, counting: false, from: TODAY },
    ];
    await q("select * from app.record_status($1, $2, $3, 'at_risk', '2027-03-08', '2027-12-08', '2027-09-26', '2027-12-08', $4, 1)", [DEMO.project, TODAY, fingerprint, JSON.stringify(reasons)]);
  });
}

/** Layla Haddad's note beside the status, written under the status as it stands. */
export function writeNote(body: string): Promise<void> {
  return run('layla@sarab.example', async (q) => {
    await q('insert into status_note (id, org_id, project_id, snapshot_id, body, written_by) values (app.uuidv7(), $1, $2, (select snapshot_id from app.project_status($2)), $3, app.user_id())', [
      DEMO.org, DEMO.project, body,
    ]);
  });
}

/** A question Layla Haddad asks Omar Saleh to decide, with its two options. */
export function askTheSponsor(question: string, options: readonly string[]): Promise<void> {
  return run('layla@sarab.example', async (q) => {
    await q(
      `insert into decision (id, org_id, project_id, kind, question, options, raised_on, created_by, addressed_to_person_id, asks, asked_by, asked_at)
       values (app.uuidv7(), $1, $2, 'general', $3, $4, $5, app.user_id(),
               (select pe.id from person pe join app_user u on u.id = pe.user_id where pe.project_id = $2 and u.email = 'omar@sarab.example'),
               'decide', app.user_id(), now())`,
      [DEMO.org, DEMO.project, question, JSON.stringify(options.map((label, i) => ({ id: `manager-${i + 1}`, label, origin: 'manager', consequence: null }))), TODAY],
    );
  });
}

/**
 * A weekly status for the sponsor, drafted, approved and marked sent to Omar Saleh by Layla Haddad,
 * shared with the sponsor in the app. Returns the report's id.
 */
export function shareWeeklyStatus(title: string): Promise<string> {
  return run('layla@sarab.example', async (q) => {
    const [{ id }] = (await q('select app.uuidv7() as id')).rows as [{ id: string }];
    const content = { kind: 'report', blocks: [{ key: 'heading' }, { key: 'summary' }], figures: {}, entries: [], includedOnPurpose: [] };
    await q(
      `insert into outgoing (id, org_id, project_id, kind, title, language, period_from, period_to, content, created_by)
       values ($1, $2, $3, 'report', $4, 'en', '2027-03-04', $5, $6, app.user_id())`,
      [id, DEMO.org, DEMO.project, title, TODAY, content],
    );
    await q("insert into report (outgoing_id, org_id, project_id, kind, audience) values ($1, $2, $3, 'weekly_status', 'sponsor')", [id, DEMO.org, DEMO.project]);
    await q('select app.approve_outgoing($1, 1)', [id]);
    await q("select app.mark_outgoing_sent($1, 2, $2, '{sponsor}'::project_role[], null, null, $3)", [id, TODAY, JSON.stringify([{ name: 'Omar Saleh', party: 'Sarab Systems' }])]);
    return id;
  });
}
