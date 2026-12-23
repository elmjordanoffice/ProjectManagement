/**
 * The days of a demo project's story (docs/knowledge-and-archive.md section 21.1). A history of months is
 * played through the server's routes in a minute, with the project's day pinned to the day played. What the
 * routes keep as a day is right as it is; what they keep as a time is the real clock's. Once the history
 * has played, `placeInStory` moves each of those times back by as many days as the story's day was before
 * the day the demo is read on, so it reads as the day it belongs to: an approval never reads as given after
 * the document was sent. Development and CI only.
 */
import pg from 'pg';
import { env } from '../../../packages/db/scripts/env';

/** The days as they were played: each with the real time it began. */
export type StoryMarks = { at: Date; day: string }[];

const DAY_MS = 86_400_000;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** Worked out again whenever they are read, so they keep the time they were worked out. */
const NOT_RECORDS = ['portfolio_figures', 'project_tombstone'];

/** No page shows when a project was made: it only sets the order a person's projects are listed in, and a new device opens on the first, which stays the running one. */
const SETS_THE_ORDER = { table: 'project', column: 'created_at' };

/** Rewrites kept times, in one transaction, as the database's superuser: approvals, events and snapshots refuse every change, their own times included. */
export async function rewriteTimes(database: string, write: (db: pg.Client) => Promise<unknown>): Promise<void> {
  const url = new URL(env.superuserUrl);
  url.pathname = `/${database}`;
  const db = new pg.Client({ connectionString: url.toString() });
  await db.connect();
  try {
    await db.query('begin');
    await db.query("set local session_replication_role = 'replica'");
    await write(db);
    await db.query('commit');
  } catch (error) {
    await db.query('rollback');
    throw error;
  } finally {
    await db.end();
  }
}

/**
 * Places the times written on a project while it was played on the days of its story, as they read on
 * `readOn`. Times outside the play, such as the day a link ends, stay as they are.
 */
export async function placeInStory(database: string, projectId: string, marks: StoryMarks, readOn: string): Promise<void> {
  await rewriteTimes(database, async (db) => {
    await db.query('create temp table story_day (starts timestamptz not null, ends timestamptz not null, days integer not null) on commit drop');
    const end = new Date();
    for (const [i, mark] of marks.entries()) {
      await db.query('insert into story_day values ($1, $2, $3)', [mark.at, marks[i + 1]?.at ?? end, daysBetween(mark.day, readOn)]);
    }
    const columns = (
      await db.query<{ table: string; columns: string[] }>(
        `select c.table_name as "table", array_agg(c.column_name::text order by c.ordinal_position) as columns
         from information_schema.columns c join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
         where c.table_schema = 'public' and c.data_type = 'timestamp with time zone' and c.is_generated = 'NEVER' and c.table_name <> all($1)
           and not (c.table_name = $2 and c.column_name = $3)
           and (c.table_name = 'project' or exists (select 1 from information_schema.columns p where p.table_schema = c.table_schema and p.table_name = c.table_name and p.column_name = 'project_id'))
         group by c.table_name`,
        [NOT_RECORDS, SETS_THE_ORDER.table, SETS_THE_ORDER.column],
      )
    ).rows;
    for (const { table, columns: times } of columns) {
      const placed = times.map((c) => `"${c}" = coalesce((select t."${c}" - make_interval(days => s.days) from story_day s where t."${c}" >= s.starts and t."${c}" < s.ends), t."${c}")`);
      await db.query(`update "${table}" t set ${placed.join(', ')} where t.${table === 'project' ? 'id' : 'project_id'} = $1`, [projectId]);
    }
  });
}
