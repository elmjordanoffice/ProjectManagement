/**
 * The bench of One Today across a person's projects (docs/one-today.md section 8.2; decision E139).
 * Development only, by hand, on the development machine; never against the demo or any database in
 * use: it makes its own throwaway database, `almodeer_bench_today`, afresh each run.
 *
 * The throwaway database is migrated and seeded with the demo, the seed's first status recorded, and
 * then the Qamar patient portal's rows are copied, ten and then twenty-five times, each copy a project
 * named by its code only (BPA, BPB, …), with every id of its rows renewed and Layla Haddad as each
 * one's project manager, as on the original. The rows are copied as they are, by the throwaway
 * database's superuser with triggers and reference checks off for the copy alone, so no trigger writes
 * a history the original never had.
 *
 * The server runs in process with Deputy off and its pool of ten connections, the day pinned to
 * Wednesday 10 March 2027, and is asked as the app asks it: one HTTP request, through tRPC's batching
 * link, for every project's digest. It measures, warm (every status already recorded) and cold (after a
 * change to every project's records, made in the database so nothing has run the status since):
 * - one project's digest as its project manager, and as a team member (Yousef Karim);
 * - All my projects for 10 projects, and for 25, the one request;
 * - the connections one person's All my projects holds at once, and the HTTP requests it sends;
 * - `today.prepare` for 10 projects.
 *
 * Run: pnpm --filter @almodeer/server exec tsx scripts/bench-today.ts
 */
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import superjson from 'superjson';
import { createTRPCClient, httpBatchLink, httpLink } from '@trpc/client';
import { createPool, DEMO } from '@almodeer/db';
import type { AiSetup } from '@almodeer/ai';
import { env as dbEnv, roleUrl } from '../../../packages/db/scripts/env';
import { setup } from '../../../packages/db/scripts/setup';
import { seedDemo } from '../../../packages/db/seed/demo';
import { createApp, ORG_HEADER } from '../src/app';
import { loadEnv } from '../src/env';
import type { AppRouter } from '../src/router';
import { recordSeededStatus } from '../src/status/seed';
import { DIGESTS_AT_ONCE } from '../src/today/limit';

if (process.env.NODE_ENV === 'production') throw new Error('The bench is for development only.');

const DB = 'almodeer_bench_today';
const TODAY = '2027-03-10';
const ROUNDS = 20;

const superuserUrl = (() => {
  const u = new URL(dbEnv.superuserUrl);
  u.pathname = `/${DB}`;
  return u.toString();
})();

/** The tables a project's rows live in, and the two that hang from its documents. */
async function projectTables(db: pg.Client): Promise<{ table: string; columns: string[] }[]> {
  const rows = (
    await db.query<{ table_name: string; columns: string[] }>(
      `select c.table_name, array_agg(c.column_name::text order by c.ordinal_position) filter (where c.is_generated = 'NEVER' and c.generation_expression is null) as columns
       from information_schema.columns c join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
       where c.table_schema = 'public' and t.table_type = 'BASE TABLE'
         and (c.table_name in (select table_name from information_schema.columns where table_schema = 'public' and column_name = 'project_id') or c.table_name in ('project', 'passage', 'document_text'))
       group by c.table_name order by c.table_name`,
    )
  ).rows;
  return rows.map((r) => ({ table: r.table_name, columns: r.columns }));
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

/** Copies the Qamar patient portal once, as a project named by its code, every id of its rows renewed. */
async function copyQpp(db: pg.Client, tables: { table: string; columns: string[] }[], code: string): Promise<string> {
  const rowsOf = async (table: string): Promise<string[]> => {
    const where =
      table === 'project'
        ? 'id = $1'
        : table === 'passage' || table === 'document_text'
          ? 'document_id in (select id from source_document where project_id = $1)'
          : 'project_id = $1';
    return (await db.query<{ j: string }>(`select row_to_json(t)::text as j from ${table} t where ${where}`, [DEMO.project])).rows.map((r) => r.j);
  };
  const all = new Map<string, string[]>();
  for (const { table } of tables) all.set(table, await rowsOf(table));
  // Every id of a copied row is renewed, and every mention of it in the copy follows.
  const renewed = new Map<string, string>();
  for (const [table, rows] of all) {
    for (const j of rows) {
      const id = (JSON.parse(j) as { id?: unknown }).id;
      if (typeof id === 'string' && table !== 'organisation') renewed.set(id, randomUUID());
    }
  }
  const project = renewed.get(DEMO.project)!;
  await db.query('begin');
  try {
    await db.query("set local session_replication_role = 'replica'");
    for (const { table, columns } of tables) {
      for (const j of all.get(table)!) {
        const row = JSON.parse(j.replace(UUID, (id) => renewed.get(id) ?? id)) as Record<string, unknown>;
        if (table === 'project') Object.assign(row, { name: code, code });
        const list = columns.map((c) => `"${c}"`).join(', ');
        await db.query(`insert into ${table} (${list}) select ${list} from json_populate_record(null::${table}, $1::json)`, [JSON.stringify(row)]);
      }
    }
    await db.query('commit');
  } catch (error) {
    await db.query('rollback');
    throw error;
  }
  return project;
}

/** Changes every project's records so the status must be worked out again on the next read: a task a percent further on. */
async function changeEach(db: pg.Client, projects: readonly string[]): Promise<void> {
  for (const id of projects) {
    await db.query(
      `update plan_task set percent_complete = least(99, percent_complete + 1)
       where id = (select id from plan_task where project_id = $1 and percent_complete between 1 and 98 order by position limit 1)`,
      [id],
    );
  }
}

const p95 = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(0.95 * s.length) - 1)]!;
};
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const ms = (x: number) => `${Math.round(x)} ms`;

async function main() {
  const started = Date.now();
  await setup(DB, true);
  await seedDemo(roleUrl('owner', DB));
  await recordSeededStatus(roleUrl('owner', DB));
  const superuser = new pg.Client({ connectionString: superuserUrl });
  await superuser.connect();
  const tables = await projectTables(superuser);
  const codes = Array.from({ length: 25 }, (_, i) => `BP${String.fromCharCode(65 + i)}`);
  const projects: string[] = [];
  for (const code of codes) projects.push(await copyQpp(superuser, tables, code));
  const sizes = (
    await superuser.query<{ tasks: number; commitments: number }>(
      `select (select count(*)::int from plan_task where project_id = $1 and not exists (select 1 from plan_task c where c.parent_id = plan_task.id)) as tasks,
              (select count(*)::int from task_assignment where project_id = $1) as commitments`,
      [projects[0]],
    )
  ).rows[0]!;

  const env = loadEnv({
    NODE_ENV: 'development',
    DATABASE_URL: roleUrl('app', DB),
    AUTH_DATABASE_URL: roleUrl('auth', DB),
    BETTER_AUTH_SECRET: 'bench-secret-that-is-long-enough-for-better-auth',
    BETTER_AUTH_URL: 'http://localhost:8787',
    APP_ORIGIN: 'http://localhost:8787',
    ALMODEER_DEV_SIGNIN: '1',
    ALMODEER_TODAY: TODAY,
    FILE_STORAGE_DIR: mkdtempSync(path.join(os.tmpdir(), 'almodeer-bench-')),
    FILE_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
    FILE_SIGNING_SECRET: 'bench-signing-secret-that-is-long-enough',
  });
  const pools = { app: createPool(env.DATABASE_URL), auth: createPool(env.AUTH_DATABASE_URL) };
  const off: AiSetup = { available: false, reason: 'off', effort: 'high' };
  const built = createApp(env, pools, { ai: () => off });
  let requests = 0;
  const fetchIn = ((url: string, init?: RequestInit) => {
    requests++;
    return built.app.fetch(new Request(url, init));
  }) as never;
  const signIn = async (email: string) => {
    const res = await built.app.fetch(new Request('http://localhost:8787/api/auth/dev/sign-in', { method: 'POST', headers: { 'content-type': 'application/json', origin: env.APP_ORIGIN }, body: JSON.stringify({ email }) }));
    return res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  };
  const clients = async (email: string) => {
    const cookie = await signIn(email);
    const headers = () => ({ cookie, [ORG_HEADER]: DEMO.org });
    return {
      one: createTRPCClient<AppRouter>({ links: [httpLink({ url: 'http://localhost:8787/trpc', transformer: superjson, headers, fetch: fetchIn })] }),
      batch: createTRPCClient<AppRouter>({ links: [httpBatchLink({ url: 'http://localhost:8787/trpc', transformer: superjson, headers, fetch: fetchIn })] }),
    };
  };
  const layla = await clients(DEMO.users.layla.email);
  const yousef = await clients(DEMO.users.yousef.email);

  // The connections taken from the pool while a request runs, sampled every millisecond.
  const held = async <T>(fn: () => Promise<T>): Promise<{ value: T; most: number }> => {
    let most = 0;
    const timer = setInterval(() => {
      most = Math.max(most, pools.app.totalCount - pools.app.idleCount);
    }, 1);
    try {
      return { value: await fn(), most };
    } finally {
      clearInterval(timer);
    }
  };
  const time = async (fn: () => Promise<unknown>) => {
    const at = performance.now();
    await fn();
    return performance.now() - at;
  };
  const all = (client: Awaited<ReturnType<typeof clients>>, ids: readonly string[]) => () => Promise.all(ids.map((projectId) => client.batch.today.project.query({ projectId })));

  const ten = projects.slice(0, 10);
  const twentyFive = projects.slice(0, 25);
  // Warm: every status recorded and the server's code paths run, as on a server that has been up a while.
  for (let i = 0; i < 3; i++) {
    await all(layla, twentyFive)();
    await all(yousef, ten)();
  }

  const one = { pm: [] as number[], team: [] as number[] };
  for (let i = 0; i < ROUNDS; i++) {
    one.pm.push(await time(() => layla.one.today.project.query({ projectId: ten[i % ten.length]! })));
    one.team.push(await time(() => yousef.one.today.project.query({ projectId: ten[i % ten.length]! })));
  }
  const warm10: number[] = [];
  const warm25: number[] = [];
  let mostHeld = 0;
  let sent = 0;
  for (let i = 0; i < ROUNDS; i++) {
    requests = 0;
    const r = await held(() => time(all(layla, ten)));
    sent = Math.max(sent, requests);
    mostHeld = Math.max(mostHeld, r.most);
    warm10.push(r.value);
    warm25.push(await time(all(layla, twentyFive)));
  }
  const cold10: number[] = [];
  for (let i = 0; i < 5; i++) {
    await changeEach(superuser, ten);
    cold10.push(await time(all(layla, ten)));
  }
  const prepare: number[] = [];
  for (let i = 0; i < 3; i++) prepare.push(await time(() => layla.one.today.prepare.mutate({ projectIds: ten, language: 'en' })));

  const lines = [
    `Bench of One Today (apps/server/scripts/bench-today.ts), ${new Date().toISOString().slice(0, 10)}, Node ${process.version}, ${os.cpus().length} × ${os.cpus()[0]?.model.trim() ?? 'CPU'}`,
    `Copies of the Qamar patient portal: ${sizes.tasks} tasks without subtasks and ${sizes.commitments} assignments each; the pool of 10 connections; ${DIGESTS_AT_ONCE} digests at once per person.`,
    `One project's digest, as its project manager: median ${ms(median(one.pm))}, p95 ${ms(p95(one.pm))} (to meet: 400 ms p95, warm)`,
    `One project's digest, as a team member: median ${ms(median(one.team))}, p95 ${ms(p95(one.team))} (to meet: 200 ms p95, warm)`,
    `All my projects, 10 projects, the one request, warm: median ${ms(median(warm10))}, p95 ${ms(p95(warm10))} (to meet: 1.5 s p95)`,
    `All my projects, 10 projects, cold (after a change to each): median ${ms(median(cold10))}, p95 ${ms(p95(cold10))} (to meet: 2.5 s)`,
    `All my projects, 25 projects, warm: median ${ms(median(warm25))}, p95 ${ms(p95(warm25))} (to meet: 4 s)`,
    `HTTP requests for every project's digest: ${sent} (to meet: 1)`,
    `Database connections held by one person's All my projects at once: at most ${mostHeld} (to meet: at most 4)`,
    `today.prepare for 10 projects: median ${ms(median(prepare))}, longest ${ms(Math.max(...prepare))} (to meet: within 5 s)`,
    `The bench took ${Math.round((Date.now() - started) / 1000)} s in all.`,
  ];
  for (const line of lines) process.stdout.write(`${line}\n`);

  await built.pdf.stop();
  await Promise.all([pools.app.end(), pools.auth.end()]);
  await superuser.end();
}

await main();
