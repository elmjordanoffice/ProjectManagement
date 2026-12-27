/**
 * Nothing about people comes from the conversation (docs/conversation.md section 10, decision E152; gate
 * item 19, the server's part). On the demo as its fixtures play it, on Wednesday 10 March 2027, Yousef Karim
 * writes forty more messages and Hana Aziz none, and then: every people prompt, the status, the health
 * rings, the portfolio's figures, "Not heard yet" and "Since you last looked" read as before, for everyone;
 * no table outside the conversation holds one row more or a time that moved; nothing was logged, so there is
 * nothing to count; the two audit rows the design allows hold ids alone; no answer of `conversation.*` has a
 * field that says who read, who is there or how much anyone writes; what Deputy did for one manager gives the
 * other no name and no time; and Ask is given no message, though the search beside it finds one by its words
 * for the people who read it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEMO } from '@almodeer/db';
import { uuidv7 } from '@almodeer/domain';
import { CONVERSATION_TABLES } from '../../../packages/db/test/conversation-fixture';
import { TEST_DB } from '../../../packages/db/test/harness';
import { env, roleUrl } from '../../../packages/db/scripts/env';
import { askSetup, type AskSetup } from './ask-setup';
import { code, message } from './helpers';
import { playedPortfolio, WHO, type PlayedPortfolio, type Who } from './portfolio-setup';

const P = DEMO.project;
/** Words no other row of the demo holds, so finding one anywhere is finding a message. */
const WORDS = ['Marmalade', 'zeppelin', 'برتقالة'];

const json = (x: unknown) => JSON.stringify(x, (_, v: unknown) => (typeof v === 'bigint' ? String(v) : v));

describe('forty more messages by one person and none by another', () => {
  let p: PlayedPortfolio;
  beforeAll(async () => {
    p = await playedPortfolio();
    // A dependency nobody has said a word on, needed within the week, so "Not heard yet" has a line: work that waits for something late is not asked about.
    await p.owner.query(
      `insert into register_entry (id, org_id, project_id, kind, number, title, owner_person_id, status, raised_on, fields, state, origin, confirmed_by, confirmed_at, created_by)
       select app.uuidv7(), $1, $2, 'dependency', coalesce(max(number), 0) + 1, 'The client’s written approval of the hosting company.', $3, 'open', '2027-02-24', '{"neededBy": "2027-03-15"}', 'confirmed', 'manager', $4, now(), $4
       from register_entry where project_id = $2 and kind = 'dependency'`,
      [DEMO.org, P, DEMO.people.hana, DEMO.users.layla.id],
    );
    // One announcement, so the channel is there and everyone has something to press "Got it" on.
    await p.api('layla').conversation.announce.mutate({ projectId: P, id: uuidv7(), words: 'The design review has not started.' });
  }, 600_000);
  afterAll(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    await p?.close();
  });

  /** What each person may read that judges or prompts anyone, an answer or its refusal. */
  async function readings(who: Who): Promise<Record<string, string>> {
    const api = p.api(who);
    const project = { projectId: P };
    const asked: [string, () => Promise<unknown>][] = [
      ['people prompts', () => api.people.prompts.query(project)],
      ['the status', () => api.status.read.query(project)],
      ['its warning', () => api.status.warning.query(project)],
      ['the health rings', () => api.status.health.query(project)],
      ['their trend', () => api.status.trend.query(project)],
      ['the Report home', () => api.status.reportHome.query(project)],
      ['the portfolio', () => api.portfolio.list.query()],
      ['the project in it', () => api.portfolio.project.query(project)],
      ['Not heard yet', () => api.notHeard.list.query(project)],
      ['what is asked of me', () => api.notHeard.mine.query(project)],
      ...(['today', 'plan', 'run', 'sponsor_home'] as const).map((space): [string, () => Promise<unknown>] => [`since I last looked, ${space}`, () => api.since.list.query({ ...project, space })]),
      ['commitments', () => api.commitments.list.query(project)],
      ['the stand-up', () => api.standup.summary.query(project)],
      ['the rehearsal', () => api.rehearsal.offer.query(project)],
      ['the private review', () => api.privateReview.list.query(project)],
      ['the sponsor’s home', () => api.sponsor.home.query(project)],
      ['the projects', () => api.projects.list.query()],
    ];
    const out: Record<string, string> = {};
    for (const [name, ask] of asked)
      out[name] = await ask().then(
        (x) => json(x),
        (e: unknown) => `refused ${code(e)} ${message(e)}`,
      );
    return out;
  }
  const everyone = async () => {
    // As the app does when Layla opens People prompts, and as it would after forty messages.
    await p.api('layla').people.refresh.mutate({ projectId: P });
    const all = {} as Record<Who, Record<string, string>>;
    for (const who of WHO) all[who] = await readings(who);
    return all;
  };
  /** One fingerprint for each table of the database, the sign-in ones too: every row, whole. */
  async function tables(): Promise<Record<string, string>> {
    const root = new pg.Client({ connectionString: env.superuserUrl.replace(/\/[^/]*$/, `/${TEST_DB}`) });
    await root.connect();
    try {
      const names = (await root.query<{ t: string }>("select format('%I.%I', schemaname, tablename) as t from pg_tables where schemaname in ('public', 'auth') order by 1")).rows.map((r) => r.t);
      const out: Record<string, string> = {};
      for (const t of names) out[t] = (await root.query<{ h: string }>(`select count(*) || ' ' || md5(coalesce(string_agg(x::text, '|' order by x::text), '')) as h from ${t} x`)).rows[0]!.h;
      return out;
    } finally {
      await root.end();
    }
  }

  it('move no people prompt, status, health ring, portfolio figure, "Not heard yet" line or line since anyone last looked', async () => {
    await everyone();
    const before = await everyone();
    // They say something to begin with, so finding them unchanged means something.
    expect((JSON.parse(before.layla['people prompts']!) as { prompts: unknown[] }).prompts.length).toBeGreaterThan(0);
    for (const [who, name] of [['layla', 'the status'], ['layla', 'the health rings'], ['noura', 'the portfolio'], ['noura', 'the project in it'], ['layla', 'Not heard yet'], ['layla', 'commitments']] as const)
      expect([name, before[who][name]!.startsWith('refused') || before[who][name]!.length < 40]).toEqual([name, false]);

    const rowsBefore = await tables();
    const logged: string[] = [];
    const keep = (chunk: string | Uint8Array) => {
      logged.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'));
      return true;
    };
    vi.spyOn(process.stdout, 'write').mockImplementation(keep);
    vi.spyOn(process.stderr, 'write').mockImplementation(keep);
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void logged.push(args.map(String).join(' ')));

    // Forty in a row, eighteen to a minute: a person who writes a great deal.
    const yousef = p.api('yousef').conversation;
    const start = Date.now();
    vi.useFakeTimers({ toFake: ['Date'], now: start });
    const sent: string[] = [];
    for (let i = 0; i < 40; i++) {
      vi.setSystemTime(start + Math.floor(i / 18) * 61_000);
      const id = uuidv7();
      sent.push(id);
      await yousef.post.mutate({ projectId: P, channelId: null, id, words: `${WORDS[i % 3]} ${i}: @Layla Haddad, @Hana Aziz`, replyTo: i % 4 === 3 ? sent[i - 3] : null });
    }
    vi.useRealTimers();
    // And everything else a person does there: reading, "Got it", a place kept, an edit, a pin, a search, one removed.
    for (const who of ['layla', 'hana', 'yousef'] as const) {
      const t = p.api(who).conversation;
      const page = await t.page.query({ projectId: P });
      expect(page.messages.length).toBe(31);
      for (const a of page.onTop) await t.gotIt.mutate({ messageId: a.id });
      await t.keepPlace.mutate({ channelId: page.channel.id!, number: page.lastNumber });
      await t.search.query({ projectId: P, query: WORDS[0]! });
      await t.marks.query({ projectId: P });
    }
    await yousef.edit.mutate({ messageId: sent[0]!, words: `${WORDS[0]} again` });
    await yousef.pin.mutate({ messageId: sent[0]!, pinned: true });
    await yousef.remove.mutate({ messageId: sent[39]! });

    // Not one line, of any kind, for any of it: a line for each message would be a count of them.
    expect(logged).toEqual([]);
    vi.restoreAllMocks();
    // Read before anything asks again, so a time that moved would show.
    const rowsAfter = await tables();
    const moved = Object.keys(rowsAfter).filter((t) => rowsAfter[t] !== rowsBefore[t]);
    expect(moved.sort()).toEqual(['public.announcement_read', 'public.channel_place', 'public.conversation_channel', 'public.message', 'public.message_mention']);
    expect(await everyone()).toEqual(before);
  }, 240_000);

  it('are not in the audit trail, which holds an announcement and a message the project manager removed, by their ids', async () => {
    const layla = p.api('layla').conversation;
    const newest = (await layla.page.query({ projectId: P })).messages.filter((m) => m.authorId === DEMO.users.yousef.id && !m.removed).at(-1)!;
    expect(await layla.remove.mutate({ messageId: newest.id })).toEqual({ how: 'manager' });
    const rows = (
      await p.owner.query<{ action: string; actor: string; subject: string; details: unknown; whole: string }>(
        "select action, actor_user_id as actor, subject_id as subject, details, e::text as whole from audit_event e where action like 'conversation%' or subject_type = 'message' order by at, cmin::text::bigint",
      )
    ).rows;
    const channel = (await layla.page.query({ projectId: P })).channel.id;
    expect(rows.map((r) => [r.action, r.actor, r.details])).toEqual([
      ['conversation.announce', DEMO.users.layla.id, { channel }],
      ['conversation.remove', DEMO.users.layla.id, { channel }],
    ]);
    expect(rows[1]!.subject).toBe(newest.id);
    // Neither names the person whose message it was, nor holds a word of it.
    for (const r of rows) for (const not of [DEMO.users.yousef.id, DEMO.people.yousef, 'design review', ...WORDS]) expect(r.whole).not.toContain(not);
    const jobs = (await p.owner.query("select count(*)::int as n from job where kind = 'message_thumbnail'")).rows[0].n as number;
    expect(jobs).toBe(0);
  });

  it('are counted nowhere in what the conversation answers: no field says who read, who is there, who writes or how much', async () => {
    const t = p.api('layla').conversation;
    const page = await t.page.query({ projectId: P });
    const channelId = page.channel.id!;
    const anyMessage = page.messages[0]!;
    const answers = {
      channels: await t.channels.query({ projectId: P }),
      page,
      newer: await t.newer.query({ channelId, after: 0, asOf: new Date(0).toISOString() }),
      replies: await t.replies.query({ messageId: page.messages.find((m) => m.replies.count > 0)!.id }),
      details: await t.details.query({ projectId: P }),
      mentionable: await t.mentionable.query({ projectId: P }),
      search: await t.search.query({ projectId: P, query: WORDS[1]! }),
      marks: await p.api('hana').conversation.marks.query({ projectId: P }),
      posted: await t.post.mutate({ projectId: P, channelId: null, id: uuidv7(), words: 'And one more.' }),
    };
    expect(anyMessage).toBeDefined();
    const paths = new Set<string>();
    const walk = (x: unknown, at: string): void => {
      if (Array.isArray(x)) x.forEach((v) => walk(v, at));
      else if (x && typeof x === 'object')
        for (const [k, v] of Object.entries(x)) {
          paths.add(k);
          walk(v, `${at}.${k}`);
        }
    };
    walk(answers, '');
    // Every field there is. A new one has to be read against section 10 before it is added here.
    expect([...paths].sort()).toEqual(
      [
        // The channel, who reads it (the list "@" is made from), what this reader may do, and whether this copy of the app has Deputy at all.
        'channel', 'channelId', 'channels', 'id', 'kind', 'deputyReads', 'deputy', 'teamsUrl', 'may', 'read', 'write', 'run', 'readers', 'userId', 'personId', 'name', 'archived', 'today', 'timeZone',
        // A message.
        'message', 'messages', 'number', 'replyTo', 'authorId', 'authorPersonId', 'author', 'words', 'origin', 'said', 'saidBy', 'onDay', 'at', 'edited', 'removed', 'pinned', 'announcement', 'until', 'ended', 'people', 'records', 'files', 'edit', 'remove',
        // The page and where to read on from; `replies.count` and `replyCounts` count one message's replies.
        'me', 'place', 'onTop', 'hasOlder', 'hasNewer', 'focus', 'asOf', 'lastNumber', 'gap', 'thumbnails', 'replies', 'replyCounts', 'messageId', 'count', 'shown', 'moreFiles', 'hits', 'fileId', 'more',
        // This reader's own marks: the messages that name them, a dot, and how many things said wait to be recorded by them, which counts no message.
        'mentions', 'first', 'announcements', 'fresh', 'waiting',
        // The names of the answers themselves, above.
        ...Object.keys(answers),
      ].filter((k, i, all) => all.indexOf(k) === i).sort(),
    );
    // One's own marks are the only ones: Hana's "Got it" and place are in nothing Layla reads.
    await p.api('hana').conversation.keepPlace.mutate({ channelId, number: 5 });
    const again = await t.page.query({ projectId: P });
    expect(json({ ...again, asOf: '' })).toBe(json({ ...(await t.page.query({ projectId: P })), asOf: '' }));
    expect(answers.channels.channels[0]!.readers).toHaveLength(3);
  });

  it('cannot be asked for by person: no route of the conversation takes one but the words someone quotes', async () => {
    const { conversationRouter } = await import('../src/routers/conversation');
    const fields = Object.entries(conversationRouter._def.procedures).flatMap(([name, procedure]) => {
      const inputs = (procedure as unknown as { _def: { inputs: { shape?: Record<string, unknown> }[] } })._def.inputs;
      return inputs.flatMap((i) => Object.keys(i.shape ?? {}).map((field) => `${name}.${field}`));
    });
    expect(fields).toContain('search.query');
    expect(fields.filter((f) => /person|user|author|who|by$/i.test(f))).toEqual(['addSaid.personId']);
  });

  it('never start the status rule, which would leave the time of a message in the status’s history', async () => {
    const snapshots = async () => (await p.owner.query('select count(*)::int as n from status_snapshot where project_id = $1', [P])).rows[0].n as number;
    // Seven weeks on, with a new status waiting to be recorded by whatever runs the rule next.
    p.day('2027-04-28');
    const before = await snapshots();
    const [layla, yousef] = [p.api('layla').conversation, p.api('yousef').conversation];
    const { message: posted } = await yousef.post.mutate({ projectId: P, channelId: null, id: uuidv7(), words: 'Good morning.' });
    await yousef.edit.mutate({ messageId: posted.id, words: 'Good morning, everyone.' });
    await layla.announce.mutate({ projectId: P, id: uuidv7(), words: 'The office is closed on Thursday.' });
    await layla.setDetails.mutate({ projectId: P, changes: { deputyReads: false } });
    await yousef.remove.mutate({ messageId: posted.id });
    expect(await snapshots()).toBe(before);
    await p.api('layla').status.read.query({ projectId: P });
    expect(await snapshots()).toBe(before + 1);
  });
});

it('no other part of the server names one of the conversation’s tables or its functions', () => {
  const src = path.join(__dirname, '../src');
  const own = (file: string) => /^conversation(Records)?\//.test(file) || /^routers\/conversation(Records)?\.ts$/.test(file);
  const named = new RegExp(`\\b(${CONVERSATION_TABLES.filter((t) => t !== 'message').join('|')}|search_messages|channel_readers|reads_team_channel)\\b|\\b(from|join|into|update)\\s+message\\b`);
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
  expect(files.filter((f) => own(f) && named.test(readFileSync(path.join(src, f), 'utf8'))).length).toBeGreaterThan(3);
  expect(files.filter((f) => !own(f) && named.test(readFileSync(path.join(src, f), 'utf8')))).toEqual([]);
});

describe('Deputy', () => {
  let s: AskSetup;
  beforeAll(async () => {
    s = await askSetup();
  }, 300_000);
  afterAll(async () => s?.close());

  it('reads the channel when a manager opens the page, and leaves the other manager no name and no time of it', async () => {
    await s.api('yousef').conversation.post.mutate({ projectId: P, channelId: null, id: uuidv7(), words: 'I will send the interface list by Thursday.' });
    // It would leave an exchange of the last minutes alone (section 12.1).
    s.env.ALMODEER_DEPUTY_WAIT_MINUTES = 0;
    s.sent.length = 0;
    expect(await s.api('layla').conversationRecords.prepare.mutate({ projectId: P, language: 'en' })).toEqual({ asked: true });
    await s.built.worker.drain();
    expect(s.sent.map((r) => r.task)).toEqual(['propose_from_conversation']);
    // What Deputy did, on its page.
    const { actions } = await s.api('hana').deputy.actions.query({ projectId: P });
    const runs = actions.filter((a) => a.task === 'propose_from_conversation');
    const { day } = (await s.owner.query<{ day: Date }>("select date_trunc('day', now(), time_zone) as day from project where id = $1", [P])).rows[0]!;
    expect(runs.map((a) => [a.requestedBy, a.at])).toEqual([['', day]]);
    expect(json(runs)).not.toContain(DEMO.users.layla.id);
    // And everything she may read of a run by asking the database herself.
    const mine = new pg.Client({ connectionString: roleUrl('app', TEST_DB) });
    await mine.connect();
    await mine.query("select set_config('app.user_id', $1, false), set_config('app.org_id', $2, false)", [DEMO.users.hana.id, DEMO.org]);
    const read = async (from: string, by: string) => json((await mine.query(`select to_jsonb(r) as r from ${from} r where ${by}`, [P])).rows);
    const rows = await read('assistant_action', "project_id = $1 and task = 'propose_from_conversation'");
    const said = await read('app.conversation_runs((select id from conversation_channel where project_id = $1))', 'true');
    await mine.end();
    expect([rows, said].map((r) => (JSON.parse(r) as unknown[]).length)).toEqual([1, 1]);
    for (const r of [rows, said]) {
      expect(r).not.toContain(DEMO.users.layla.id);
      expect(r.replaceAll(day.toISOString().slice(0, 19), 'the day')).not.toMatch(/T\d\d:\d\d/);
    }
  }, 60_000);

  it('is given no message to answer what is asked, however well its words answer the question, though the search finds it by them for those who read it', async () => {
    const question = 'How long did Qamar take to approve hosting?';
    // Everyone who asks here reads the conversation the message is in.
    await s.api('hana').conversation.post.mutate({ projectId: P, channelId: null, id: uuidv7(), words: `Qamar took seven weeks to approve hosting. ${WORDS.join(' ')}` });
    expect((await s.api('hana').conversation.search.query({ projectId: P, query: 'approve hosting' })).hits).toHaveLength(1);
    for (const projectId of [null, P]) {
      s.sent.length = 0;
      const { id } = await s.api('hana').ask.ask.mutate({ question, projectId });
      await s.built.worker.drain();
      const answered = await s.api('hana').ask.question.query({ id });
      expect(s.sent.length).toBeGreaterThan(0);
      // Nor is one among what was searched, which "Nothing in the records you can read" shows beneath it.
      const searched = await s.api('hana').ask.results.query({ id });
      expect(searched.hits.length).toBeGreaterThan(0);
      for (const word of WORDS) expect(json([s.sent, answered, searched])).not.toContain(word);
    }
    // The palette's search finds it by any of its words, in the project and across all of a person's, beside the results and never among them.
    for (const who of ['hana', 'layla', 'yousef'] as const)
      for (const word of WORDS) {
        const [here, everywhere] = [await s.api(who).search.find.query({ projectId: P, query: word }), await s.api(who).search.everywhere.query({ query: word })];
        expect([who, word, here.messages.length, everywhere.messages.length]).toEqual([who, word, 1, 1]);
        expect(json([here.hits, everywhere.hits])).not.toContain(word);
      }
  }, 60_000);
});
