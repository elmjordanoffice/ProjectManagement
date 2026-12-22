/**
 * The bench of the project conversation (docs/conversation.md section 13.6; decision E159). Development
 * only, by hand, on the development machine; never against the demo or any database in use: it makes its own
 * throwaway database, `almodeer_bench_talk`, afresh each run, and drops it at the end.
 *
 * The database is migrated and seeded with the demo, and the Qamar patient portal is given 200 generated
 * team members and a team channel of 50,000 generated messages: a fifth of them replies, one in ten naming a
 * person and one in ten a row of the plan, one in twelve with a photo or a document, a fifth in Arabic. The
 * rows are written by the database's superuser with triggers off for that alone, as the functions would have
 * left them.
 *
 * The server runs as it does in production, one process of its own with its pool of ten connections and its
 * worker. This process is the browsers: each of the 200 people has the channel open with one live stream, and
 * reads what is newer each time the stream says that something changed, as the app does. For five minutes they
 * write five messages a second between them, replies, names, tasks and photos in the same shares, while
 * someone opens the channel every second and someone searches it every five. Then, with nobody writing, the
 * channel is opened and searched again.
 *
 * A message's time is from the moment its writer sends it to the moment another browser holds it, measured
 * for every message in every other browser. Opening and searching are measured from here, so they hold the
 * request's own journey too.
 *
 * Run: pnpm --filter @almodeer/server exec tsx scripts/bench-conversation.ts [--minutes 5]
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { createTRPCClient, httpLink } from '@trpc/client';
import pg from 'pg';
import { chromium } from 'playwright-core';
import superjson from 'superjson';
import { DEMO } from '@almodeer/db';
import { RECORD_MARK, uuidv7 } from '@almodeer/domain';
import { env as dbEnv, roleUrl } from '../../../packages/db/scripts/env';
import { setup } from '../../../packages/db/scripts/setup';
import { seedDemo } from '../../../packages/db/seed/demo';
import { ORG_HEADER } from '../src/app';
import type { AppRouter } from '../src/router';

if (process.env.NODE_ENV === 'production') throw new Error('The bench is for development only.');

const DB = 'almodeer_bench_talk';
/** The day of the last generated message. The server takes the day from the clock, as it does in production. */
const LAST_DAY = '2027-03-10';
const MESSAGES = 50_000;
const BROWSERS = 200;
const A_SECOND = 5;
const minutesAt = process.argv.indexOf('--minutes');
const MINUTES = minutesAt > 0 ? Number(process.argv[minutesAt + 1]) : 5;
const P = DEMO.project;
/** The demo's own photo of a whiteboard. */
const PHOTO = readFileSync(new URL('../../e2e/fixtures/conversation/qpp-booking-flow-whiteboard.png', import.meta.url));

/** What the design asks (section 13.6), in milliseconds. */
const WITHIN = { open: 200, arrive: 1000, search: 500 };

const superuserUrl = (() => {
  const u = new URL(dbEnv.superuserUrl);
  u.pathname = `/${DB}`;
  return u.toString();
})();

const at = (xs: readonly number[], share: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(share * s.length) - 1))]!;
};
const ms = (x: number) => `${Math.round(x)} ms`;
const spread = (xs: readonly number[]) => `half within ${ms(at(xs, 0.5))}, 95% within ${ms(at(xs, 0.95))}, the longest ${ms(at(xs, 1))} (${xs.length.toLocaleString('en')} measured)`;
const timed = async <T>(fn: () => Promise<T>): Promise<number> => {
  const from = performance.now();
  await fn();
  return performance.now() - from;
};

const emailOf = (n: number) => `bench-${n}@sarab.example`;

/** The 200 people and the 50,000 messages. Everything is worked out from a message's number, so every run has the same channel. */
async function generate(db: pg.Client): Promise<void> {
  await db.query('begin');
  await db.query("set local session_replication_role = 'replica'");
  await db.query(
    `create temporary table bench_person on commit drop as
     select n, app.uuidv7() as user_id, app.uuidv7() as person_id, 'Bench Person ' || n as name, 'bench-' || n || '@sarab.example' as email from generate_series(1, ${BROWSERS}) n`,
  );
  await db.query('insert into auth."user" (id, name, email, email_verified) select user_id, name, email, true from bench_person');
  await db.query('insert into app_user (id, email, name, email_verified) select user_id, email, name, true from bench_person');
  await db.query("insert into membership (id, org_id, user_id, role) select app.uuidv7(), $1, user_id, 'member' from bench_person", [DEMO.org]);
  await db.query('insert into person (id, org_id, project_id, party_id, name, email, user_id) select person_id, $1, $2, $3, name, email, user_id from bench_person', [DEMO.org, P, DEMO.partyUs]);
  await db.query("insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) select app.uuidv7(), $1, $2, user_id, 'team', $3, person_id from bench_person", [DEMO.org, P, DEMO.partyUs]);
  const channel = uuidv7();
  await db.query("insert into conversation_channel (id, org_id, project_id, kind, deputy_reads, last_number) values ($1, $2, $3, 'team', true, $4)", [channel, DEMO.org, P, MESSAGES]);
  const english = 'the booking flow needs another look before clinic staff try it and we agree on dates for testing messaging results screens with real names out of hours phone line contract annex report steering training'.split(' ');
  const arabic = 'مسار الحجز يحتاج مراجعة أخرى قبل أن يجربه موظفو العيادات ونتفق على مواعيد الاختبار والرسائل والنتائج وخط الهاتف والتدريب والتقرير'.split(' ');
  await db.query(
    `create temporary table bench_message on commit drop as
     select n, app.uuidv7() as id, (n * 7919) % ${BROWSERS} + 1 as author,
            case when n % 5 = 0 then (select string_agg(($1::text[])[1 + (n * 31 + k * k * 17) % cardinality($1::text[])], ' ') from generate_series(1, 6 + n % 14) k)
                 else (select string_agg(($2::text[])[1 + (n * 37 + k * k * 13) % cardinality($2::text[])], ' ') from generate_series(1, 6 + n % 24) k) end
              || case when n % 5000 = 7 then ' pomegranate' else '' end as words
     from generate_series(1, ${MESSAGES}) n`,
    [arabic, english],
  );
  await db.query('create unique index on bench_message (n)');
  await db.query('analyze bench_message');
  // Every fifth message answers one of the four before it. One in ten names a person, one in ten a row of the plan, and one in twelve has a photo or, one time in five, a document.
  await db.query(
    `insert into message (id, org_id, project_id, channel_id, number, reply_to, author_id, author_person_id, words, origin, on_day, saved_at)
     select b.id, $1, $2, $3, b.n, case when b.n % 5 = 4 then (select x.id from bench_message x where x.n = b.n - 1 - (b.n / 5) % 3) end, p.user_id, p.person_id,
            case when b.n % 10 = 3 then '@Bench Person ' || (b.n % ${BROWSERS} + 1) || ' ' else '' end || b.words || case when b.n % 10 = 7 then ' ' || U&'\\FFFC' else '' end,
            'app', $4::date - ((${MESSAGES} - b.n) / 250), now() - (${MESSAGES} - b.n) * interval '5 minutes'
     from bench_message b join bench_person p on p.n = b.author`,
    [DEMO.org, P, channel, LAST_DAY],
  );
  await db.query(
    `insert into message_mention (org_id, project_id, channel_id, message_id, person_id)
     select $1, $2, $3, b.id, p.person_id from bench_message b join bench_person p on p.n = b.n % ${BROWSERS} + 1 where b.n % 10 = 3`,
    [DEMO.org, P, channel],
  );
  await db.query(
    `insert into message_ref (org_id, project_id, channel_id, message_id, place, record_type, record_id)
     select $1, $2, $3, b.id, 0, 'plan_task', (select array_agg(id order by position) from plan_task where project_id = $2)[1 + b.n % (select count(*)::int from plan_task where project_id = $2)]
     from bench_message b where b.n % 10 = 7`,
    [DEMO.org, P, channel],
  );
  await db.query(
    `insert into message_file (id, org_id, project_id, channel_id, message_id, place, kind, file_key, sha256, file_name, file_size, content_type, thumbnail_key, uploaded_by)
     select app.uuidv7(), $1::uuid, $2, $3, b.id, 0, case when b.n % 60 = 1 then 'file' else 'photo' end, $1::text || '/' || h.sha, h.sha,
            case when b.n % 60 = 1 then 'clinic-visit-notes-' || b.n || '.pdf' else 'whiteboard-' || b.n || '.png' end, 20000 + b.n,
            case when b.n % 60 = 1 then 'application/pdf' else 'image/png' end, case when b.n % 60 <> 1 then $1::text || '/t' || h.sha end, p.user_id
     from bench_message b join bench_person p on p.n = b.author cross join lateral (select encode(sha256(b.n::text::bytea), 'hex') as sha) h where b.n % 12 = 1`,
    [DEMO.org, P, channel],
  );
  await db.query('commit');
  await db.query('vacuum analyze');
}

async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const { port } = probe.address() as { port: number };
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

/** One person's browser with the channel open: one live stream, and one question at a time about what is newer. */
class Browser {
  private after = 0;
  private since = '';
  private asking = false;
  private again = false;
  /** Photos it shows with no thumbnail yet. */
  private photos: string[] = [];
  private readonly closing = new AbortController();
  asked = 0;
  failed = 0;

  constructor(
    readonly n: number,
    readonly cookie: string,
    readonly api: ReturnType<typeof clientOf>,
    private readonly base: string,
    private readonly holds: (browser: Browser, messageId: string) => void,
  ) {}

  /** Opens the channel's newest page, then the stream, and resolves once it is listening. */
  async open(): Promise<void> {
    const page = await this.api.conversation.page.query({ projectId: P });
    this.after = page.lastNumber;
    this.since = page.since;
    const res = await fetch(`${this.base}/api/projects/${P}/conversation/events?org=${DEMO.org}`, { headers: { cookie: this.cookie }, signal: this.closing.signal });
    if (res.status !== 200) throw new Error(`A stream was refused: ${res.status}`);
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
    await reader.read();
    void this.listen(reader, page.channel.id!);
  }

  private async listen(reader: ReadableStreamDefaultReader<string>, channelId: string): Promise<void> {
    for (;;) {
      const { done, value } = await reader.read().catch(() => ({ done: true as const, value: undefined }));
      if (done) return;
      if (value.includes('event: talk')) void this.ask(channelId);
    }
  }

  private async ask(channelId: string): Promise<void> {
    if (this.asking) {
      this.again = true;
      return;
    }
    this.asking = true;
    do {
      this.again = false;
      this.asked++;
      try {
        const news = await this.api.conversation.newer.query({ channelId, after: this.after, since: this.since, photos: this.photos });
        if (news.gap) this.failed++;
        for (const m of news.messages) if (m.number > this.after) this.holds(this, m.id);
        this.after = Math.max(this.after, news.lastNumber);
        this.since = news.since;
        const drawn = new Set(news.thumbnails.map((t) => t.fileId));
        const waiting = news.messages.flatMap((m) => m.files.filter((f) => f.kind === 'photo' && !f.thumbnail).map((f) => f.id));
        this.photos = [...new Set([...this.photos, ...waiting])].filter((id) => !drawn.has(id)).slice(-100);
      } catch {
        this.failed++;
      }
    } while (this.again);
    this.asking = false;
  }

  /** Sends a photo to go with this person's next message, and gives its id. */
  async attach(): Promise<string> {
    const form = new FormData();
    form.set('file', new Blob([PHOTO], { type: 'image/png' }), 'booking-flow.png');
    const res = await fetch(`${this.base}/api/projects/${P}/conversation/files`, { method: 'POST', headers: { cookie: this.cookie, origin: this.base, [ORG_HEADER]: DEMO.org }, body: form });
    if (res.status !== 201) throw new Error(`A photo was refused: ${res.status}`);
    return ((await res.json()) as { id: string }).id;
  }

  close(): void {
    this.closing.abort();
  }
}

function clientOf(base: string, cookie: string) {
  return createTRPCClient<AppRouter>({ links: [httpLink({ url: `${base}/trpc`, transformer: superjson, headers: () => ({ cookie, [ORG_HEADER]: DEMO.org }) })] });
}

async function main() {
  await setup(DB, true);
  await seedDemo(roleUrl('owner', DB));
  const root = new pg.Client({ connectionString: superuserUrl });
  await root.connect();
  const making = await timed(() => generate(root));
  console.log(`Made ${MESSAGES.toLocaleString('en')} messages by ${BROWSERS} people in ${Math.round(making / 1000)} s.`);

  const files = mkdtempSync(path.join(os.tmpdir(), 'almodeer-bench-'));
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['--import', 'tsx', fileURLToPath(new URL('../src/index.ts', import.meta.url))], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    stdio: ['ignore', 'pipe', 'inherit'],
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      NODE_ENV: 'development',
      PORT: String(port),
      DATABASE_URL: roleUrl('app', DB),
      AUTH_DATABASE_URL: roleUrl('auth', DB),
      BETTER_AUTH_SECRET: 'bench-secret-that-is-long-enough-for-better-auth',
      BETTER_AUTH_URL: base,
      APP_ORIGIN: base,
      ALMODEER_DEV_SIGNIN: '1',
      ALMODEER_WORKER: '1',
      FILE_STORAGE_DIR: files,
      FILE_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
      FILE_SIGNING_SECRET: 'bench-signing-secret-that-is-long-enough',
      // What draws the photos' thumbnails, which the server would otherwise look for in an environment it is not given here.
      CHROMIUM_PATH: chromium.executablePath(),
    },
  });
  // However this ends, the server it started ends with it.
  const end = () => server.kill('SIGTERM');
  process.once('exit', end);
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => process.exit(1));
  /** Everything the server logged, and how often: a file sent has its lines, and a message may have none, which would be a mark that could be counted. */
  const logged = new Map<string, number>();
  createInterface(server.stdout!).on('line', (line) => {
    const name = /"event":"([^"]+)"/.exec(line)?.[1] ?? 'a line of another kind';
    logged.set(name, (logged.get(name) ?? 0) + 1);
  });

  const browsers: Browser[] = [];
  try {
    for (let tries = 0; !(await fetch(`${base}/api/auth/ok`).then(() => true, () => false)); tries++) {
      if (tries > 100) throw new Error('The server did not start.');
      await sleep(200);
    }
    /** When each message was sent, and by which browser. */
    const sent = new Map<string, { from: number; by: number }>();
    const arrived: number[] = [];
    const holds = (browser: Browser, id: string) => {
      const m = sent.get(id);
      if (m && m.by !== browser.n) arrived.push(performance.now() - m.from);
    };
    for (let n = 1; n <= BROWSERS; n++) {
      const res = await fetch(`${base}/api/auth/dev/sign-in`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ email: emailOf(n) }) });
      const cookie = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
      browsers.push(new Browser(n, cookie, clientOf(base, cookie), base, holds));
    }
    for (let i = 0; i < BROWSERS; i += 8) await Promise.all(browsers.slice(i, i + 8).map((b) => b.open()));
    // Longer than a connection rests in the pool, so what is left are the streams' own.
    await sleep(15_000);
    const held = (await root.query<{ n: number }>("select count(*)::int as n from pg_stat_activity where datname = $1 and application_name = 'almodeer' and query ilike 'listen %'", [DB])).rows[0]!.n;

    const words = ['booking', 'pomegranate', 'clinic visit notes 48061', 'مواعيد الاختبار', 'steering report', 'Bench Person 17'];
    const open = (i: number) => timed(() => browsers[(i * 13) % BROWSERS]!.api.conversation.page.query({ projectId: P }));
    const search = (i: number) => timed(() => browsers[(i * 29) % BROWSERS]!.api.conversation.search.query({ projectId: P, query: words[i % words.length]! }));
    const tasks = (await root.query<{ id: string }>('select id from plan_task where project_id = $1 order by position, id', [P])).rows.map((t) => t.id);
    /** Messages of the channel itself already saved, for the replies. */
    const tops: string[] = [];
    /** Writes one message as a person would, the photo sent first, and says how long saving it took. */
    const write = async (i: number): Promise<number> => {
      const writer = browsers[i % BROWSERS]!;
      const files = i % 12 === 1 ? [await writer.attach()] : [];
      const id = uuidv7();
      const task = i % 10 === 7;
      const replyTo = i % 5 === 4 ? (tops.at(-1 - (i % 3)) ?? null) : null;
      const words = `${i % 10 === 3 ? `@Bench Person ${(i % BROWSERS) + 1} ` : ''}Message ${i} of the bench, about the booking flow.${task ? ` ${RECORD_MARK}` : ''}`;
      sent.set(id, { from: performance.now(), by: writer.n });
      const took = await timed(() =>
        writer.api.conversation.post.mutate({ projectId: P, channelId: null, id, words, replyTo, files, records: task ? [{ type: 'plan_task', id: tasks[i % tasks.length]! }] : [] }),
      );
      if (!replyTo) tops.push(id);
      return took;
    };
    const busy = { opening: [] as number[], searching: [] as number[], posting: [] as number[] };
    const waiting: Promise<unknown>[] = [];
    let refused = 0;
    const count = Math.round(MINUTES * 60 * A_SECOND);
    const cpu = () => Number(execFileSync('ps', ['-o', 'cputimes=', '-p', String(server.pid)], { encoding: 'utf8' }));
    const [cpuBefore, began] = [cpu(), performance.now()];
    for (let i = 0; i < count; i++) {
      await sleep(Math.max(0, began + (i * 1000) / A_SECOND - performance.now()));
      waiting.push(write(i).then((t) => busy.posting.push(t), () => refused++));
      if (i % A_SECOND === 2) waiting.push(open(i).then((t) => busy.opening.push(t), () => refused++));
      if (i % (A_SECOND * 5) === 3) waiting.push(search((i - 3) / (A_SECOND * 5)).then((t) => busy.searching.push(t), () => refused++));
    }
    await Promise.all(waiting);
    const writing = (performance.now() - began) / 1000;
    const worked = cpu() - cpuBefore;
    await sleep(3000);
    const expected = busy.posting.length * (BROWSERS - 1);
    const asked = browsers.reduce((sum, b) => sum + b.asked, 0);
    const failed = browsers.reduce((sum, b) => sum + b.failed, 0);

    const quiet = { opening: [] as number[], searching: [] as number[] };
    for (let i = 0; i < 100; i++) quiet.opening.push(await open(i));
    for (let i = 0; i < 60; i++) quiet.searching.push(await search(i));
    const memory = Number(execFileSync('ps', ['-o', 'rss=', '-p', String(server.pid)], { encoding: 'utf8' })) / 1024;

    const met = {
      'Opening the channel, while they write': at(busy.opening, 0.95) <= WITHIN.open,
      'A message in another browser': at(arrived, 0.95) <= WITHIN.arrive && arrived.length === expected,
      Searching: at([...busy.searching, ...quiet.searching], 0.95) <= WITHIN.search,
      'The streams’ connections': held === 1,
    };
    console.log(`
${count.toLocaleString('en')} messages written in ${Math.round(writing)} s, ${(count / writing).toFixed(1)} a second, with ${BROWSERS} browsers open. Load on the machine: ${os.loadavg().map((x) => x.toFixed(1)).join(', ')} on ${os.cpus().length} cores.
Opening the channel, while they write: ${spread(busy.opening)}
Opening the channel, with nobody writing: ${spread(quiet.opening)}
A message in another browser: ${spread(arrived)}, of ${expected.toLocaleString('en')} there should be
Saving a message: ${spread(busy.posting)}
Searching, while they write: ${spread(busy.searching)}
Searching, with nobody writing: ${spread(quiet.searching)}
Connections to the database the ${BROWSERS} streams hold: ${held}
Requests for what is newer: ${asked.toLocaleString('en')} (${Math.round(asked / writing)} a second), ${failed} of them failed, and ${refused} other requests
The server: ${Math.round((worked / writing) * 100)}% of one core while they wrote, everything it did counted, ${((worked * 1000) / asked).toFixed(1)} ms for each of those requests; ${Math.round(memory)} MB
What the server logged: ${[...logged].map(([name, times]) => `${name} ${times}`).join(', ')}
${Object.entries(met).map(([what, yes]) => `${yes ? 'Met' : 'MISSED'}: ${what}`).join('\n')}`);
    if (Object.values(met).includes(false)) process.exitCode = 1;
  } finally {
    for (const b of browsers) b.close();
    const gone = new Promise((resolve) => server.once('exit', resolve));
    end();
    await Promise.race([gone, sleep(10_000).then(() => server.kill('SIGKILL'))]);
    await root.end();
    rmSync(files, { recursive: true, force: true });
    const admin = new pg.Client({ connectionString: dbEnv.superuserUrl });
    await admin.connect();
    await admin.query(`drop database if exists ${DB} with (force)`);
    await admin.end();
  }
}

await main();
