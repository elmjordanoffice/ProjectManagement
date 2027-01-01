/**
 * The project conversation through its routes (docs/conversation.md sections 5, 7, 8, 9 and 17; gate items
 * 1, 3, 11 to 13, 15 to 18, 20 and 22, the server's part), as each person: who is refused, posting and its
 * limits, editing and removing, announcements and "Got it", the people and records a message names, words
 * said elsewhere, files and their links, pins, search, the live stream and an archived project.
 */
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO } from '@almodeer/db';
import { CONVERSATION_LIMITS, RECORD_MARK, uuidv7 } from '@almodeer/domain';
import { OTHER_TALK } from '../../../packages/db/test/conversation-fixture';
import { OTHER, TEST_DB } from '../../../packages/db/test/harness';
import { FIXTURE, TITLES } from '../../../packages/db/test/registers-fixture';
import { env } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { fileNameOf } from '../src/conversation/routes';
import { lastMinute } from '../src/conversation/post';
import { conversationRouter } from '../src/routers/conversation';
import { client, code, message, signIn } from './helpers';
import { DAY, FILES, OTHERS, P, READERS, startConversation, USER, type Conversation, type OpenStream, type Who } from './conversation-setup';

let c: Conversation;
beforeAll(async () => {
  c = await startConversation();
}, 180_000);
afterAll(async () => c?.close());
beforeEach(() => {
  c.setToday(DAY);
  // The limit of twenty a minute is of real time, and these tests write faster than people do.
  lastMinute['sent'].clear();
});

const refusalOf = (run: Promise<unknown>) =>
  run.then(
    () => null,
    (e: unknown) => [code(e), message(e)],
  );
type Post = Partial<Parameters<ReturnType<Conversation['talk']>['post']['mutate']>[0]>;
const post = (who: Who, words: string, o: Post = {}) => c.talk(who).post.mutate({ projectId: P, channelId: null, id: uuidv7(), words, ...o });
const announce = (who: Who, words: string, until: string | null = null) => c.talk(who).announce.mutate({ projectId: P, id: uuidv7(), words, until });
const page = (who: Who, o: { around?: string; before?: number; after?: number } = {}) => c.talk(who).page.query({ projectId: P, ...o });
const uploaded = async (who: Who, bytes = FILES.pdf, name = 'interfaces.pdf') => {
  const res = await c.upload(who, bytes, name);
  expect(res.status).toBe(201);
  return (await res.json()) as { id: string; channelId: string; name: string; size: number; kind: string; contentType: string };
};

describe('someone who does not read the conversation', () => {
  let ids: { channel: string; message: string; file: string; waiting: string };
  beforeAll(async () => {
    c.setToday(DAY);
    const file = await uploaded('yousef');
    const saved = await post('yousef', 'Section 5 is half written. I will send the interface list by Thursday.', { files: [file.id] });
    ids = { channel: saved.channelId, message: saved.id, file: file.id, waiting: (await uploaded('yousef')).id };
  });

  /** Every route of the conversation, asked for this project's rows. */
  const routes = (who: Who): Record<keyof typeof conversationRouter._def.procedures, () => Promise<unknown>> => {
    const t = c.talk(who);
    const task = { type: 'plan_task', id: planId('ux') } as const;
    const words = { projectId: P, id: uuidv7(), words: 'May I join?' };
    return {
      channels: () => t.channels.query({ projectId: P }),
      page: () => t.page.query({ projectId: P }),
      newer: () => t.newer.query({ channelId: ids.channel, after: 0, asOf: new Date().toISOString() }),
      replies: () => t.replies.query({ messageId: ids.message }),
      post: () => t.post.mutate({ ...words, channelId: null }),
      addSaid: () => t.addSaid.mutate({ ...words, personId: DEMO.people.sami, where: 'phone', on: DAY }),
      edit: () => t.edit.mutate({ messageId: ids.message, words: 'Changed.' }),
      remove: () => t.remove.mutate({ messageId: ids.message }),
      pin: () => t.pin.mutate({ messageId: ids.message, pinned: true }),
      announce: () => t.announce.mutate(words),
      endAnnouncement: () => t.endAnnouncement.mutate({ messageId: ids.message }),
      gotIt: () => t.gotIt.mutate({ messageId: ids.message }),
      keepPlace: () => t.keepPlace.mutate({ channelId: ids.channel, number: 1 }),
      details: () => t.details.query({ projectId: P }),
      setDetails: () => t.setDetails.mutate({ projectId: P, changes: { deputyReads: false } }),
      mentionable: () => t.mentionable.query({ projectId: P }),
      recordable: () => t.recordable.query({ projectId: P, query: 'design' }),
      previews: () => t.previews.query({ projectId: P, records: [task] }),
      mentionedOn: () => t.mentionedOn.query({ projectId: P, record: task }),
      search: () => t.search.query({ projectId: P, query: 'interface' }),
      fileLink: () => t.fileLink.mutate({ fileId: ids.file }),
      dropFile: () => t.dropFile.mutate({ fileId: ids.waiting }),
      fileText: () => t.fileText.query({ fileId: ids.file }),
      keepFile: () => t.keepFile.mutate({ fileId: ids.file, kind: 'other', title: 'A file', lifecycle: 'received', description: null, tags: [], roles: ['team'] }),
      marks: () => t.marks.query({ projectId: P }),
    };
  };

  it.each(OTHERS)('%s is answered "not found" by every route, as for a conversation that is not there', async (who) => {
    const asked = routes(who);
    expect(Object.keys(asked).sort()).toEqual(Object.keys(conversationRouter._def.procedures).sort());
    const before = (await c.owner.query('select * from message where project_id = $1 order by number', [P])).rows;
    const answers: Record<string, unknown> = {};
    for (const [name, ask] of Object.entries(asked)) answers[name] = await refusalOf(ask());
    expect(answers).toEqual(Object.fromEntries(Object.keys(asked).map((name) => [name, ['NOT_FOUND', 'notFound']])));

    expect(await (await c.upload(who, FILES.pdf, 'mine.pdf')).json()).toEqual({ error: 'not_found' });
    // Their page hears what they may read of the project, and nothing of a conversation.
    const [stream, reader] = [await c.stream(who), await c.stream('layla')];
    await c.owner.query("select pg_notify('almodeer_talk', $1)", [JSON.stringify({ org: DEMO.org, project: P, channel: ids.channel })]);
    await vi.waitFor(() => expect(reader.events.map((e) => e.event)).toContain('talk'), { timeout: 5000 });
    await new Promise((r) => setTimeout(r, 100));
    expect([stream.status, stream.events.map((e) => e.event)]).toEqual([200, ['ready']]);
    await stream.close();
    await reader.close();
    expect((await c.owner.query('select * from message where project_id = $1 order by number', [P])).rows).toEqual(before);
  });

  it('nobody signed out, and nobody of ours in the other organisation’s', async () => {
    const ours = { channelId: ids.channel, after: 0, asOf: new Date().toISOString() };
    expect(await refusalOf(client(c.built.app, null).conversation.newer.query(ours))).toEqual(['UNAUTHORIZED', 'signInRequired']);
    expect(await refusalOf(client(c.built.app, c.cookies.hana, null).conversation.newer.query(ours))).toEqual(['BAD_REQUEST', 'organisationRequired']);
    expect((await c.upload(null, FILES.pdf, 'mine.pdf')).status).toBe(401);
    const stream = await c.stream(null);
    expect(stream.status).toBe(401);
    await stream.close();
    for (const who of READERS) {
      expect(await refusalOf(c.talk(who).page.query({ projectId: OTHER.project }))).toEqual(['NOT_FOUND', 'notFound']);
      expect(await refusalOf(c.talk(who).replies.query({ messageId: OTHER_TALK.announcement }))).toEqual(['NOT_FOUND', 'notFound']);
      // What is newer is asked in one transaction, so its own rule stands alone: naming the other organisation as one's own changes nothing.
      const newer = { channelId: OTHER_TALK.channel, after: 0, asOf: new Date().toISOString() };
      for (const org of [DEMO.org, OTHER.org]) expect(await refusalOf(client(c.built.app, c.cookies[who], org).conversation.newer.query(newer))).toEqual(['NOT_FOUND', 'notFound']);
      expect(await refusalOf(c.talk(who).gotIt.mutate({ messageId: OTHER_TALK.announcement }))).toEqual(['NOT_FOUND', 'notFound']);
      expect((await c.upload(who, FILES.pdf, 'mine.pdf', { projectId: OTHER.project })).status).toBe(404);
      const theirs = await c.stream(who, OTHER.org);
      expect(theirs.status).toBe(403);
      await theirs.close();
    }
  });
});

describe('posting, replying and reading', () => {
  it('keeps the words as they were typed, in the order they were saved, for all three readers', async () => {
    const first = await post('yousef', 'Two lines:\r\nthe list,\n\nand the form.  ');
    expect(first.message).toMatchObject({ words: 'Two lines:\nthe list,\n\nand the form.', author: 'Yousef Karim', authorId: USER.yousef, onDay: DAY, edited: false, removed: null, may: { edit: true, remove: 'writer' } });
    const reply = await post('hana', 'Thanks.', { replyTo: first.id });
    expect(reply.number).toBe(first.number + 1);
    for (const who of READERS) {
      const seen = await page(who);
      const at = seen.messages.find((m) => m.id === first.id)!;
      expect([at.words, at.replies.count, at.replies.shown.map((r) => r.words)]).toEqual([first.message.words, 1, ['Thanks.']]);
      expect(seen.messages.map((m) => m.number)).toEqual([...seen.messages.map((m) => m.number)].sort((a, b) => a - b));
      expect(seen.lastNumber).toBe(reply.number);
      expect(seen.readers.map((r) => r.name).sort()).toEqual(['Hana Aziz', 'Layla Haddad', 'Yousef Karim']);
      expect(seen.channel).toMatchObject({ kind: 'team', deputyReads: true, teamsUrl: null, may: { read: true, write: true, run: who === 'layla' } });
      expect(at.may).toEqual({ edit: who === 'yousef', remove: who === 'yousef' ? 'writer' : who === 'layla' ? 'manager' : null });
    }
  });

  it('keeps a message sent twice once, answers it both times, and refuses the id to anyone else', async () => {
    const id = uuidv7();
    const [a, b] = await Promise.all([post('hana', 'Sent as the connection dropped.', { id }), post('hana', 'Sent as the connection dropped.', { id })]);
    expect(a.number).toBe(b.number);
    expect(await refusalOf(post('yousef', 'Mine now.', { id }))).toEqual(['BAD_REQUEST', 'messageTaken']);
    expect((await page('layla')).messages.filter((m) => m.words === 'Sent as the connection dropped.')).toHaveLength(1);
  });

  it('refuses by name what cannot be sent, and nothing of it is kept', async () => {
    const before = (await page('layla')).lastNumber;
    const reply = (await page('hana')).messages.flatMap((m) => m.replies.shown)[0]!;
    const mark = RECORD_MARK;
    expect(await refusalOf(post('hana', ' \n '))).toEqual(['BAD_REQUEST', 'messageEmpty']);
    expect(await refusalOf(post('hana', 'a'.repeat(CONVERSATION_LIMITS.words + 1)))).toEqual(['BAD_REQUEST', 'messageTooLong']);
    expect(await refusalOf(post('hana', 'To a reply.', { replyTo: reply.id }))).toEqual(['BAD_REQUEST', 'replyToReply']);
    expect(await refusalOf(post('hana', 'To nothing.', { replyTo: uuidv7() }))).toEqual(['NOT_FOUND', 'notFound']);
    expect(await refusalOf(post('hana', 'With files.', { files: Array.from({ length: 11 }, () => uuidv7()) }))).toEqual(['BAD_REQUEST', 'tooManyFiles']);
    expect(await refusalOf(post('hana', 'With a file.', { files: [uuidv7()] }))).toEqual(['BAD_REQUEST', 'unknownFile']);
    expect(await refusalOf(post('hana', 'With nothing at its mark.', { records: [{ type: 'plan_task', id: planId('ux') }] }))).toEqual(['BAD_REQUEST', 'badReferences']);
    expect(await refusalOf(post('hana', `See ${mark}`, { records: [{ type: 'plan_task', id: uuidv7() }] }))).toEqual(['BAD_REQUEST', 'recordNotReadable']);
    expect(await refusalOf(post('hana', 'Elsewhere.', { channelId: uuidv7() }))).toEqual(['NOT_FOUND', 'notFound']);
    // The longest message there can be is kept whole.
    const long = await post('hana', '😀'.repeat(CONVERSATION_LIMITS.words));
    expect([...long.message.words!]).toHaveLength(CONVERSATION_LIMITS.words);
    expect((await page('layla')).lastNumber).toBe(before + 1);
    await c.talk('hana').remove.mutate({ messageId: long.id });
  });

  it('refuses the twenty-first message of a minute, counts one sent again once, and lets the person write again a minute later', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 120_000 });
    try {
      const taken = Array.from({ length: CONVERSATION_LIMITS.aMinute - 1 }, () => lastMinute.take(USER.hana, uuidv7()));
      const id = uuidv7();
      await post('hana', 'The twentieth.', { id });
      await post('hana', 'The twentieth.', { id });
      expect(await refusalOf(post('hana', 'The twenty-first.'))).toEqual(['TOO_MANY_REQUESTS', 'tooManyAtOnce']);
      // Another person's messages are their own.
      await post('yousef', 'Mine is my first.');
      vi.setSystemTime(Date.now() + 60_000);
      await post('hana', 'A minute later.');
      taken.forEach((forget) => forget());
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not count a message that was refused', async () => {
    const forget = lastMinute.take(USER.layla, uuidv7());
    for (let i = 0; i < CONVERSATION_LIMITS.aMinute + 2; i++) expect(await refusalOf(post('layla', 'With a file.', { files: [uuidv7()] }))).toEqual(['BAD_REQUEST', 'unknownFile']);
    forget();
  });

  it('gives pages of fifty, older and newer, and opens at a message or at the message a reply belongs to', async () => {
    // Written straight to the table: a page is about reading, and posting sixty by hand would only meet the minute's limit.
    const team = (await page('layla')).channel.id!;
    const start = (await page('layla')).lastNumber;
    await c.owner.query(
      `insert into message (id, org_id, project_id, channel_id, number, author_id, author_person_id, words, origin, on_day)
       select app.uuidv7(), $1, $2, $3, $4::int + n, $5, $6, 'Paged ' || n, 'app', $7 from generate_series(1, 120) n`,
      [DEMO.org, P, team, start, USER.yousef, DEMO.people.yousef, DAY],
    );
    await c.owner.query('update conversation_channel set last_number = $2 where id = $1', [team, start + 120]);
    const newest = await page('hana');
    expect([newest.messages.length, newest.messages[0]!.words, newest.messages.at(-1)!.words, newest.hasOlder, newest.hasNewer]).toEqual([50, 'Paged 71', 'Paged 120', true, false]);
    const older = await page('hana', { before: newest.messages[0]!.number });
    expect([older.messages[0]!.words, older.messages.at(-1)!.words, older.hasOlder, older.hasNewer]).toEqual(['Paged 21', 'Paged 70', true, true]);
    const newer = await page('hana', { after: older.messages.at(-1)!.number });
    expect([newer.messages[0]!.words, newer.messages.at(-1)!.words, newer.hasOlder, newer.hasNewer]).toEqual(['Paged 71', 'Paged 120', true, false]);

    const target = older.messages.find((m) => m.words === 'Paged 40')!;
    const reply = await post('hana', 'About the fortieth.', { replyTo: target.id });
    for (const around of [target.id, reply.id]) {
      const opened = await page('yousef', { around });
      expect(opened.focus).toEqual({ messageId: around, replyTo: around === reply.id ? target.id : null });
      expect(opened.messages).toHaveLength(50);
      expect(opened.messages.find((m) => m.id === target.id)!.replies.shown.map((r) => r.id)).toEqual([reply.id]);
      expect([opened.hasOlder, opened.hasNewer]).toEqual([true, true]);
    }
    expect(await refusalOf(page('hana', { around: uuidv7() }))).toEqual(['NOT_FOUND', 'notFound']);

    // A long thread: the newest twenty with the message, the rest when asked for.
    await c.owner.query(
      `insert into message (id, org_id, project_id, channel_id, number, reply_to, author_id, author_person_id, words, origin, on_day)
       select app.uuidv7(), $1, $2, $3, $4::int + n, $5, $6, $7, 'Reply ' || n, 'app', $8 from generate_series(1, 70) n`,
      [DEMO.org, P, team, reply.number, target.id, USER.yousef, DEMO.people.yousef, DAY],
    );
    await c.owner.query('update conversation_channel set last_number = $2 where id = $1', [team, reply.number + 70]);
    const thread = (await page('hana', { around: target.id })).messages.find((m) => m.id === target.id)!.replies;
    expect([thread.count, thread.shown.length, thread.shown[0]!.words, thread.shown.at(-1)!.words]).toEqual([71, 20, 'Reply 51', 'Reply 70']);
    const earlier = await c.talk('hana').replies.query({ messageId: target.id, before: thread.shown[0]!.number });
    expect([earlier.replies.length, earlier.replies[0]!.words, earlier.replies.at(-1)!.words, earlier.hasOlder]).toEqual([50, 'Reply 1', 'Reply 50', true]);
    // Opened at a reply far back, the page holds that reply.
    const back = await page('hana', { around: reply.id });
    expect(back.messages.find((m) => m.id === target.id)!.replies.shown[0]!.id).toBe(reply.id);
    await c.owner.query("delete from message where channel_id = $1 and (words like 'Paged %' and id <> $2 or words like 'Reply %')", [team, target.id]);
  });

  it('gives a browser what is newer, edited or removed since it last asked, and says when to read the page again', async () => {
    const seen = await page('hana');
    const old = seen.messages.find((m) => m.authorId === USER.yousef && m.words)!;
    const sent = await post('yousef', 'Something new.', { replyTo: old.id });
    await c.talk('yousef').edit.mutate({ messageId: old.id, words: 'Changed since.' });
    const news = await c.talk('hana').newer.query({ channelId: seen.channel.id!, after: seen.lastNumber, asOf: seen.asOf });
    // Changes of the minute before are given again: the browser holds them by id. One removed a moment ago is among them.
    expect(news.messages.filter((m) => !m.removed).map((m) => [m.id, m.words, m.edited])).toEqual([[old.id, 'Changed since.', true], [sent.id, 'Something new.', false]]);
    expect(news.replyCounts).toEqual([{ messageId: old.id, count: expect.any(Number) as number }]);
    expect([news.gap, news.lastNumber]).toEqual([false, sent.number]);
    const again = await c.talk('hana').newer.query({ channelId: seen.channel.id!, after: news.lastNumber, asOf: new Date(Date.now() + 120_000).toISOString() });
    expect(again.messages).toEqual([]);

    await c.owner.query(
      `insert into message (id, org_id, project_id, channel_id, number, author_id, author_person_id, words, origin, on_day)
       select app.uuidv7(), $1, $2, $3, $4::int + n, $5, $6, 'Flood ' || n, 'app', $7 from generate_series(1, 201) n`,
      [DEMO.org, P, seen.channel.id, sent.number, USER.yousef, DEMO.people.yousef, DAY],
    );
    await c.owner.query('update conversation_channel set last_number = $2 where id = $1', [seen.channel.id, sent.number + 201]);
    const gap = await c.talk('hana').newer.query({ channelId: seen.channel.id!, after: sent.number, asOf: seen.asOf });
    expect([gap.gap, gap.messages.length]).toEqual([true, 0]);
    await c.owner.query("delete from message where channel_id = $1 and words like 'Flood %'", [seen.channel.id]);
  });
});

describe('editing and removing', () => {
  it('lets the writer alone change their words, which then read as edited', async () => {
    const m = await post('yousef', 'I will send the list by Wednesday.');
    for (const who of ['layla', 'hana'] as const) expect(await refusalOf(c.talk(who).edit.mutate({ messageId: m.id, words: 'By Tuesday.' }))).toEqual(['FORBIDDEN', 'notAllowed']);
    expect(await c.talk('yousef').edit.mutate({ messageId: m.id, words: 'I will send the list by Thursday.' })).toMatchObject({ id: m.id, number: m.number, words: 'I will send the list by Thursday.', edited: true });
    expect(await refusalOf(c.talk('yousef').edit.mutate({ messageId: m.id, words: '  ' }))).toEqual(['BAD_REQUEST', 'messageEmpty']);
  });

  it('takes a removed message’s words, names, records and file from every place at once, and leaves who and the day', async () => {
    const file = await uploaded('hana', FILES.pdf, 'Clinic list.pdf');
    const m = await post('hana', `@Layla Haddad the clinics are in ${RECORD_MARK} and in Zanzibarword`, { files: [file.id], records: [{ type: 'plan_task', id: planId('ux') }] });
    const { url } = await c.talk('hana').fileLink.mutate({ fileId: file.id });
    expect((await c.follow(url)).status).toBe(200);
    expect((await c.talk('layla').search.query({ projectId: P, query: 'zanzibarword' })).hits.map((h) => h.message.id)).toEqual([m.id]);
    expect((await c.talk('layla').mentionedOn.query({ projectId: P, record: { type: 'plan_task', id: planId('ux') } })).messages.map((x) => x.id)).toContain(m.id);

    expect(await refusalOf(c.talk('yousef').remove.mutate({ messageId: m.id }))).toEqual(['FORBIDDEN', 'notAllowed']);
    expect(await c.talk('hana').remove.mutate({ messageId: m.id })).toEqual({ how: 'writer' });
    for (const who of READERS) {
      const left = (await page(who)).messages.find((x) => x.id === m.id)!;
      expect(left).toMatchObject({ words: null, removed: 'writer', author: 'Hana Aziz', onDay: DAY, at: null, people: [], records: [], files: [], may: { edit: false, remove: null } });
      expect((await c.talk(who).search.query({ projectId: P, query: 'zanzibarword' })).hits).toEqual([]);
      expect((await c.talk(who).search.query({ projectId: P, query: 'clinic list' })).hits).toEqual([]);
      expect(JSON.stringify(await page(who))).not.toContain('Zanzibarword');
      expect((await c.talk(who).details.query({ projectId: P })).files.map((f) => f.id)).not.toContain(file.id);
    }
    expect((await c.talk('layla').marks.query({ projectId: P })).mentions.first).not.toBe(m.id);
    expect((await c.talk('layla').mentionedOn.query({ projectId: P, record: { type: 'plan_task', id: planId('ux') } })).messages.map((x) => x.id)).not.toContain(m.id);
    expect((await c.follow(url)).status).toBe(404);
    expect(await refusalOf(c.talk('hana').remove.mutate({ messageId: m.id }))).toEqual(['BAD_REQUEST', 'messageRemoved']);
    expect(await refusalOf(c.talk('hana').edit.mutate({ messageId: m.id, words: 'Back.' }))).toEqual(['BAD_REQUEST', 'messageRemoved']);
  });

  it('lets the project manager remove anyone’s, and says so', async () => {
    const m = await post('hana', 'Something that should not stay.');
    expect(await c.talk('layla').remove.mutate({ messageId: m.id })).toEqual({ how: 'manager' });
    expect((await page('yousef')).messages.find((x) => x.id === m.id)).toMatchObject({ removed: 'manager', words: null, author: 'Hana Aziz' });
  });

  it('takes the stored file out of storage at the worker’s sweep, with its thumbnail, and never one another message still has', async () => {
    const stored = async (id: string) => (await c.owner.query<{ file_key: string; thumbnail_key: string | null }>('select file_key, thumbnail_key from message_file where id = $1', [id])).rows[0]!;
    const { LocalEncryptedStore } = await import('../src/files');
    const files = new LocalEncryptedStore(c.env.FILE_STORAGE_DIR, c.env.FILE_ENCRYPTION_KEY);
    const there = (key: string) => files.get(key).then(() => true, () => false);

    const own = new TextEncoder().encode(`only here ${uuidv7()}`);
    const shared = new TextEncoder().encode(`in two messages ${uuidv7()}`);
    const [a, b, kept] = [await uploaded('hana', own, 'a.txt'), await uploaded('hana', shared, 'b.txt'), await uploaded('yousef', shared, 'c.txt')];
    const keys = { own: (await stored(a.id)).file_key, shared: (await stored(b.id)).file_key };
    const m = await post('hana', 'Two files.', { files: [a.id, b.id] });
    await post('yousef', 'The same one.', { files: [kept.id] });
    await c.talk('hana').remove.mutate({ messageId: m.id });
    // A file stored again a moment ago might be waiting for its row, so nothing goes at once.
    expect(await c.built.worker.sweepConversation()).toBe(0);
    expect(await there(keys.own)).toBe(true);
    await c.owner.query("update conversation_file_removed set removed_at = removed_at - interval '1 hour'");
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60 * 60_000 });
    try {
      expect(await c.built.worker.sweepConversation()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
    expect([await there(keys.own), await there(keys.shared)]).toEqual([false, true]);
    expect(await c.built.worker.sweepConversation()).toBe(0);
  });
});

describe('announcements and "Got it"', () => {
  it('are the project manager’s alone, stand on top for each reader until their own "Got it", and are never on the manager’s own Today', async () => {
    const words = 'The design review has not started. Until the solution design document is complete, please send no draft of it to Qamar.';
    for (const who of ['hana', 'yousef'] as const) expect(await refusalOf(announce(who, words))).toEqual(['FORBIDDEN', 'notAllowed']);
    const a = await announce('layla', words, '2027-03-14');
    expect(a.message.announcement).toEqual({ until: '2027-03-14', ended: false });
    const top = async (who: Who) => (await page(who)).onTop.map((m) => m.id);
    const today = async (who: Who) => (await c.talk(who).marks.query({ projectId: P })).announcements.map((m) => m.id);
    expect([await top('layla'), await top('hana'), await top('yousef')]).toEqual([[a.id], [a.id], [a.id]]);
    expect([await today('layla'), await today('hana'), await today('yousef')]).toEqual([[], [a.id], [a.id]]);

    const before = { layla: await page('layla'), hana: await page('hana') };
    expect(await c.talk('yousef').gotIt.mutate({ messageId: a.id })).toBeUndefined();
    await c.talk('yousef').gotIt.mutate({ messageId: a.id });
    expect([await top('yousef'), await today('yousef'), await today('hana')]).toEqual([[], [], [a.id]]);
    // Nobody else's page says anything of it: not the project manager's who announced it.
    const same = (x: Awaited<ReturnType<typeof page>>) => ({ ...x, asOf: '' });
    expect(same(await page('layla'))).toEqual(same(before.layla));
    expect(same(await page('hana'))).toEqual(same(before.hana));

    // On its last day it is still on top; on 15 March 2027 for no one.
    c.setToday('2027-03-14');
    expect(await top('hana')).toEqual([a.id]);
    c.setToday('2027-03-15');
    expect([await top('layla'), await top('hana'), await today('hana')]).toEqual([[], [], []]);
    expect((await page('hana', { around: a.id })).messages.find((m) => m.id === a.id)!.words).toBe(words);
  });

  it('stand for seven days unless told otherwise, at most fourteen and three at once, and end when the manager says', async () => {
    const a = await announce('layla', 'The test environments are down today.');
    expect(a.message.announcement).toEqual({ until: '2027-03-15', ended: false });
    expect(await refusalOf(announce('layla', 'Too far.', '2027-03-23'))).toEqual(['BAD_REQUEST', 'badLastDay']);
    expect(await refusalOf(announce('layla', 'Already over.', '2027-03-07'))).toEqual(['BAD_REQUEST', 'badLastDay']);
    const third = await announce('layla', 'The third.', '2027-03-22');
    expect(await refusalOf(announce('layla', 'The fourth.'))).toEqual(['BAD_REQUEST', 'tooManyAnnouncements']);
    expect(await refusalOf(c.talk('hana').endAnnouncement.mutate({ messageId: third.id }))).toEqual(['FORBIDDEN', 'notAllowed']);
    await c.talk('layla').endAnnouncement.mutate({ messageId: third.id });
    await c.talk('layla').endAnnouncement.mutate({ messageId: a.id });
    const plain = await post('layla', 'Not an announcement.');
    expect(await refusalOf(c.talk('layla').endAnnouncement.mutate({ messageId: plain.id }))).toEqual(['BAD_REQUEST', 'notAnAnnouncement']);
    expect((await page('yousef')).onTop).toEqual([]);
    expect((await page('yousef')).messages.find((m) => m.id === third.id)!.announcement).toEqual({ until: '2027-03-22', ended: true });
  });
});

describe('the people and the records a message names', () => {
  it('offers people who read the channel and have an account, and never Dana Yassin or the sponsor', async () => {
    const { people } = await c.talk('yousef').mentionable.query({ projectId: P });
    expect(people.map((p) => p.name).sort()).toEqual(['Hana Aziz', 'Layla Haddad', 'Yousef Karim']);
    const m = await post('yousef', '@Dana Yassin @Omar Saleh @Layla Haddad can the clinicians see it on Thursday?');
    expect(m.message.people).toEqual([{ id: DEMO.people.layla, name: 'Layla Haddad' }]);
  });

  it('counts for each person the messages that name them or answer theirs, after their own place, and never their own', async () => {
    const waits = async (who: Who) => (await c.talk(who).marks.query({ projectId: P })).mentions;
    const last = (await page('layla')).lastNumber;
    const channelId = (await page('layla')).channel.id!;
    for (const who of READERS) await c.talk(who).keepPlace.mutate({ channelId, number: last });
    expect([await waits('layla'), await waits('hana'), await waits('yousef')]).toEqual(Array(3).fill({ count: 0, first: null }));
    const q = await post('yousef', '@Layla Haddad can the clinicians see the booking flow?');
    expect((await c.talk('yousef').marks.query({ projectId: P })).fresh).toBe(false);
    const r = await post('hana', 'I would like to know too.', { replyTo: q.id });
    expect(await waits('layla')).toEqual({ count: 1, first: q.id });
    expect(await waits('yousef')).toEqual({ count: 1, first: r.id });
    expect(await waits('hana')).toEqual({ count: 0, first: null });
    expect((await c.talk('hana').marks.query({ projectId: P })).fresh).toBe(true);
    await c.talk('layla').keepPlace.mutate({ channelId, number: r.number });
    expect(await waits('layla')).toEqual({ count: 0, first: null });
    // A place only goes forward, and only its own person's page knows it.
    await c.talk('layla').keepPlace.mutate({ channelId, number: 1 });
    expect([(await page('layla')).place, (await page('hana')).place]).toEqual([r.number, last]);
  });

  it('shows each reader a record as they may see it, and one they cannot open as nothing at all', async () => {
    const records = [
      { type: 'plan_task', id: planId('ux') },
      { type: 'decision', id: FIXTURE.sponsorDecision },
      { type: 'register_entry', id: FIXTURE.risk('hosting') },
    ] as const;
    const m = await post('layla', `${RECORD_MARK} waits for ${RECORD_MARK}, see ${RECORD_MARK}`, { records: [...records] });
    const cards = async (who: Who) => (await page(who)).messages.find((x) => x.id === m.id)!.records;
    const manager = await cards('hana');
    expect(manager).toMatchObject([
      { open: true, type: 'plan_task', id: planId('ux'), owners: ['Dana Yassin'] },
      { open: true, type: 'decision', question: 'Who asks Qamar for the hosting approval?', decided: false, decideBy: '2027-03-12' },
      { open: true, type: 'register_entry', title: TITLES.hosting, entryKind: 'risk' },
    ]);
    const yousef = await cards('yousef');
    expect(yousef[1]).toEqual({ open: false });
    expect(JSON.stringify(await page('yousef'))).not.toContain('Who asks Qamar');
    expect(yousef[0]).toEqual(manager[0]);
    // The same through every other way in: the preview, the "#" list and the record's own "In the conversation".
    expect((await c.talk('yousef').previews.query({ projectId: P, records: [...records] })).records).toEqual(yousef);
    expect((await c.talk('yousef').recordable.query({ projectId: P, query: 'hosting approval' })).records.filter((r) => r.type === 'decision')).toEqual([]);
    expect((await c.talk('hana').recordable.query({ projectId: P, query: 'hosting approval' })).records.map((r) => r.id)).toContain(FIXTURE.sponsorDecision);
    expect(await refusalOf(c.talk('yousef').mentionedOn.query({ projectId: P, record: records[1] }))).toEqual(['NOT_FOUND', 'notFound']);
    expect((await c.talk('hana').mentionedOn.query({ projectId: P, record: records[1] })).messages.map((x) => x.id)).toEqual([m.id]);
    // Yousef cannot name what he cannot open, and an entry still a draft is the managers' alone.
    expect(await refusalOf(post('yousef', RECORD_MARK, { records: [records[1]] }))).toEqual(['BAD_REQUEST', 'recordNotReadable']);
    expect(await refusalOf(post('yousef', RECORD_MARK, { records: [{ type: 'register_entry', id: FIXTURE.draftAssumption }] }))).toEqual(['BAD_REQUEST', 'recordNotReadable']);
  });

  it('keeps a record its writer can no longer open when they change the words around it', async () => {
    // Yousef's own risk, until it is given to someone else.
    const risk = FIXTURE.risk('hosting');
    const give = (to: string) => c.owner.query('update register_entry set owner_person_id = $2 where id = $1', [risk, to]);
    const m = await post('yousef', `See ${RECORD_MARK} first`, { records: [{ type: 'register_entry', id: risk }] });
    await give(DEMO.people.layla);
    try {
      expect((await page('yousef')).messages.find((x) => x.id === m.id)!.records).toEqual([{ open: false }]);
      const edited = await c.talk('yousef').edit.mutate({ messageId: m.id, words: `Look at ${RECORD_MARK} first`, records: [{ keep: 0 }] });
      expect([edited.words, edited.records]).toEqual([`Look at ${RECORD_MARK} first`, [{ open: false }]]);
      expect((await page('hana')).messages.find((x) => x.id === m.id)!.records).toMatchObject([{ open: true, id: risk }]);
      expect(await refusalOf(c.talk('yousef').edit.mutate({ messageId: m.id, words: RECORD_MARK, records: [{ keep: 4 }] }))).toEqual(['BAD_REQUEST', 'badReferences']);
    } finally {
      await give(DEMO.people.yousef);
    }
  });

  it('offers nothing in the "#" list until something is typed, and finds a task by its row', async () => {
    expect((await c.talk('hana').recordable.query({ projectId: P, query: ' ' })).records).toEqual([]);
    const { records } = await c.talk('yousef').recordable.query({ projectId: P, query: 'environments' });
    expect(records.map((r) => r.type)).toContain('plan_task');
    for (const type of ['plan_task', 'decision', 'register_entry', 'source_document', 'outgoing']) expect(records.filter((r) => r.type === type).length).toBeLessThanOrEqual(6);
  });
});

describe('what was said elsewhere', () => {
  it('is kept with who said it, where and the day, as the message of the person who added it', async () => {
    const words = 'If the test environments are not open by the end of the month, we cannot test messaging with real data.';
    const said = (o: Partial<Parameters<ReturnType<typeof c.talk>['addSaid']['mutate']>[0]> = {}) =>
      c.talk('hana').addSaid.mutate({ projectId: P, id: uuidv7(), words, personId: DEMO.people.sami, where: 'teams', on: DAY, ...o });
    const m = await said();
    expect(m.message).toMatchObject({ origin: 'added', author: 'Hana Aziz', saidBy: 'Sami Odeh', said: { personId: DEMO.people.sami, where: 'teams', on: DAY }, words });
    expect((await page('yousef')).messages.find((x) => x.id === m.id)).toMatchObject({ saidBy: 'Sami Odeh', author: 'Hana Aziz' });
    expect(await refusalOf(said({ on: '2027-03-09' }))).toEqual(['BAD_REQUEST', 'badSaid']);
    expect(await refusalOf(said({ personId: uuidv7() }))).toEqual(['BAD_REQUEST', 'badSaid']);
    expect(await refusalOf(said({ words: ' ' }))).toEqual(['BAD_REQUEST', 'messageEmpty']);

    // Yousef may not remove another person's words; the person they quote may, once they have an account.
    expect(await refusalOf(c.talk('yousef').remove.mutate({ messageId: m.id }))).toEqual(['FORBIDDEN', 'notAllowed']);
    const quoted = await said({ personId: DEMO.people.yousef, where: 'phone' });
    expect(quoted.message.saidBy).toBe('Yousef Karim');
    expect((await page('yousef')).messages.find((x) => x.id === quoted.id)!.may).toEqual({ edit: false, remove: 'quoted' });
    expect(await c.talk('yousef').remove.mutate({ messageId: quoted.id })).toEqual({ how: 'quoted' });
    expect((await page('layla')).messages.find((x) => x.id === quoted.id)).toMatchObject({ removed: 'quoted', said: null, saidBy: null, words: null, author: 'Hana Aziz' });
  });

  it('is removed by the person it quotes once they have an account, and by no one else on the team', async () => {
    const m = await c.talk('hana').addSaid.mutate({ projectId: P, id: uuidv7(), words: 'The access form was never signed.', personId: DEMO.people.sami, where: 'phone', on: DAY });
    // Sami Odeh is invited, and joins the team as the person already recorded.
    const user = uuidv7();
    const email = 'sami@sarab.example';
    await c.owner.query('insert into auth."user" (id, name, email, email_verified) values ($1, $2, $3, true)', [user, 'Sami Odeh', email]);
    await c.owner.query('insert into app_user (id, email, name, email_verified) values ($1, $2, $3, true)', [user, email, 'Sami Odeh']);
    await c.owner.query("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'member')", [DEMO.org, user]);
    await c.owner.query('update person set user_id = $2 where id = $1', [DEMO.people.sami, user]);
    await c.owner.query("insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) values (app.uuidv7(), $1, $2, $3, 'team', $4, $5)", [DEMO.org, P, user, DEMO.partyUs, DEMO.people.sami]);
    const sami = client(c.built.app, await signIn(c.built.app, email)).conversation;
    try {
      expect((await sami.page.query({ projectId: P })).messages.find((x) => x.id === m.id)!.may).toEqual({ edit: false, remove: 'quoted' });
      expect(await refusalOf(sami.edit.mutate({ messageId: m.id, words: 'Signed.' }))).toEqual(['FORBIDDEN', 'notAllowed']);
      expect(await sami.remove.mutate({ messageId: m.id })).toEqual({ how: 'quoted' });
      expect((await page('hana')).messages.find((x) => x.id === m.id)).toMatchObject({ removed: 'quoted', words: null, saidBy: null });
    } finally {
      await c.owner.query('delete from project_member where user_id = $1', [user]);
      await c.owner.query('update person set user_id = null where id = $1', [DEMO.people.sami]);
      await c.owner.query('delete from membership where user_id = $1', [user]);
    }
  });
});

describe('files', () => {
  it('are seen by their sender alone until the message is sent, then by the channel, each through a link of their own', async () => {
    const f = await uploaded('hana', FILES.pdf, 'Interfaces.pdf');
    expect(f).toMatchObject({ name: 'Interfaces.pdf', kind: 'file', contentType: 'application/pdf', size: FILES.pdf.byteLength });
    expect(await refusalOf(c.talk('yousef').fileLink.mutate({ fileId: f.id }))).toEqual(['NOT_FOUND', 'notFound']);
    expect(await refusalOf(post('yousef', 'Not mine to send.', { files: [f.id] }))).toEqual(['BAD_REQUEST', 'unknownFile']);
    const own = await c.talk('hana').fileLink.mutate({ fileId: f.id });
    expect((await c.follow(own.url)).status).toBe(200);
    const m = await post('hana', '', { files: [f.id] });
    expect(m.message).toMatchObject({ words: null, files: [{ id: f.id, name: 'Interfaces.pdf', kind: 'file', thumbnail: null }] });

    const { url } = await c.talk('yousef').fileLink.mutate({ fileId: f.id });
    const res = await c.follow(url);
    // A document is only ever downloaded, never opened by the browser as what its name or type says.
    expect(Object.fromEntries(['content-type', 'x-content-type-options', 'cache-control', 'content-disposition'].map((h) => [h, res.headers.get(h)]))).toEqual({
      'content-type': 'application/octet-stream',
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, no-store',
      'content-disposition': `attachment; filename="file"; filename*=UTF-8''Interfaces.pdf`,
    });
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(FILES.pdf);

    // The link names Yousef: changed, for another file, past its five minutes, or once he has left the channel, it opens nothing.
    expect((await c.follow(url.replace(USER.yousef, USER.omar))).status).toBe(403);
    expect((await c.follow(url.replace(f.id, uuidv7()))).status).toBe(403);
    expect((await c.follow(`${url}&save=1`)).status).toBe(403);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 6 * 60_000 });
    expect((await c.follow(url)).status).toBe(403);
    vi.useRealTimers();
    await c.owner.query("update project_member set role = 'observer' where project_id = $1 and user_id = $2", [P, USER.yousef]);
    expect((await c.follow(url)).status).toBe(404);
    await c.owner.query("update project_member set role = 'team' where project_id = $1 and user_id = $2", [P, USER.yousef]);
    expect((await c.follow(url)).status).toBe(200);
  });

  it('draws a photo’s thumbnail once, shows the photo as its bytes say it is, and tells an open browser when it is ready', async () => {
    const f = await uploaded('yousef', FILES.png, 'whiteboard.exe');
    expect(f).toMatchObject({ kind: 'photo', contentType: 'image/png' });
    const sent = await post('yousef', 'The whiteboard from this morning.', { files: [f.id] });
    expect(sent.message.files[0]!.thumbnail).toBeNull();
    const seen = await page('hana');
    await c.built.worker.drain();
    const news = await c.talk('hana').newer.query({ channelId: sent.channelId, after: seen.lastNumber, asOf: seen.asOf, photos: [f.id] });
    expect(news.thumbnails.map((t) => t.fileId)).toEqual([f.id]);
    const picture = await c.follow(news.thumbnails[0]!.thumbnail);
    expect([picture.status, picture.headers.get('content-type'), picture.headers.get('content-disposition')]).toEqual([200, 'image/png', 'inline']);
    expect((await picture.arrayBuffer()).byteLength).toBeLessThan(FILES.png.byteLength * 4);
    const shown = await c.follow((await c.talk('hana').fileLink.mutate({ fileId: f.id })).url);
    expect([shown.headers.get('content-type'), shown.headers.get('content-disposition')]).toEqual(['image/png', 'inline']);
    const saved = await c.follow((await c.talk('hana').fileLink.mutate({ fileId: f.id, save: true })).url);
    expect([saved.headers.get('content-type'), saved.headers.get('content-disposition')]).toEqual(['application/octet-stream', `attachment; filename="file"; filename*=UTF-8''whiteboard.exe`]);
    // A picture that cannot be drawn is shown by its name, and nothing is tried again.
    const broken = await uploaded('yousef', FILES.png.slice(0, 16), 'half.png');
    await c.built.worker.drain();
    expect((await c.owner.query('select status, last_error as error from job where subject_id = $1', [broken.id])).rows).toEqual([{ status: 'failed', error: 'preview.failed' }]);
    await c.talk('yousef').dropFile.mutate({ fileId: broken.id });
    // One that can be drawn, asked for while the store of files doesn't answer, is drawn a little later.
    const late = await uploaded('yousef', FILES.png, 'late.png');
    const store = vi.spyOn(c.built.files, 'get').mockRejectedValueOnce(new Error('no answer'));
    await c.built.worker.drain();
    store.mockRestore();
    const job = async () => (await c.owner.query('select status, last_error as error from job where subject_id = $1', [late.id])).rows[0];
    expect(await job()).toEqual({ status: 'queued', error: 'internal' });
    await c.owner.query('update job set run_after = now() where subject_id = $1', [late.id]);
    await c.built.worker.drain();
    expect(await job()).toEqual({ status: 'done', error: null });
    await c.talk('yousef').dropFile.mutate({ fileId: late.id });
  }, 90_000);

  it('are taken back before they are sent, by their sender alone, and refused past 20 MB or with nothing in them', async () => {
    const f = await uploaded('hana');
    expect(await refusalOf(c.talk('yousef').dropFile.mutate({ fileId: f.id }))).toEqual(['NOT_FOUND', 'notFound']);
    await c.talk('hana').dropFile.mutate({ fileId: f.id });
    expect(await refusalOf(post('hana', 'Gone.', { files: [f.id] }))).toEqual(['BAD_REQUEST', 'unknownFile']);
    expect((await c.upload('hana', new Uint8Array(0), 'empty.txt')).status).toBe(400);
    const big = await c.upload('hana', new Uint8Array(CONVERSATION_LIMITS.fileBytes + 1), 'big.bin');
    expect([big.status, await big.json()]).toEqual([413, { error: 'too_large' }]);
    expect((await c.upload('hana', new Uint8Array(CONVERSATION_LIMITS.fileBytes), 'just.bin')).status).toBe(201);
    expect((await c.upload('hana', FILES.pdf, 'x.pdf', { origin: 'https://elsewhere.example' })).status).toBe(403);
    expect((await c.upload('hana', FILES.pdf, 'x.pdf', { channel: 'not-an-id' })).status).toBe(400);
    expect((await c.upload('hana', FILES.pdf, 'x.pdf', { channel: uuidv7() })).status).toBe(404);
  });

  it('leave nothing in storage when the upload is refused: nothing is stored for a channel that is not there, and what was stored goes at the sweep, however often it was sent again', async () => {
    const { LocalEncryptedStore, sha256 } = await import('../src/files');
    const store = new LocalEncryptedStore(c.env.FILE_STORAGE_DIR, c.env.FILE_ENCRYPTION_KEY);
    const there = (bytes: Uint8Array) => store.get(`${DEMO.org}/${sha256(bytes)}`).then(() => true, () => false);
    /** The sweep an hour on, with nothing stored or let go since. */
    const later = async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60 * 60_000 });
      await c.owner.query("update conversation_file_removed set removed_at = removed_at - interval '1 hour'");
      try {
        return await c.built.worker.sweepConversation();
      } finally {
        vi.useRealTimers();
        await c.owner.query("update conversation_file_removed set removed_at = removed_at + interval '1 hour'");
      }
    };
    await later();
    const nowhere = new TextEncoder().encode(`to no channel ${uuidv7()}`);
    expect((await c.upload('yousef', nowhere, 'a.txt', { channel: uuidv7() })).status).toBe(404);
    expect(await there(nowhere)).toBe(false);

    // Archived between the check and the save, which only the database can still refuse.
    const late = new TextEncoder().encode(`archived meanwhile ${uuidv7()}`);
    await c.owner.query(`create function refuse_file() returns trigger language plpgsql as $$ begin raise exception 'projectArchived' using errcode = '22023'; end $$`);
    await c.owner.query('create trigger a_refuse_file before insert on message_file for each row execute function refuse_file()');
    try {
      expect((await c.upload('yousef', late, 'b.txt')).status).toBe(403);
      expect(await there(late)).toBe(true);
      expect(await later()).toBe(1);
      expect(await there(late)).toBe(false);

      // Of a message removed, then sent again and refused: stored just now when the sweep comes, and gone at the next.
      const wrong = new TextEncoder().encode(`the wrong photo ${uuidv7()}`);
      await c.owner.query('alter table message_file disable trigger a_refuse_file');
      const m = await post('yousef', 'The wrong one.', { files: [(await uploaded('yousef', wrong, 'c.txt')).id] });
      await c.owner.query('alter table message_file enable trigger a_refuse_file');
      await c.talk('yousef').remove.mutate({ messageId: m.id });
      await c.owner.query("update conversation_file_removed set removed_at = removed_at - interval '1 hour'");
      await store.put(DEMO.org, wrong);
      expect(await c.built.worker.sweepConversation()).toBe(0);
      expect(await there(wrong)).toBe(true);
      expect(await later()).toBe(1);
      expect(await there(wrong)).toBe(false);
      expect((await c.owner.query('select 1 from conversation_file_removed')).rows).toEqual([]);
    } finally {
      await c.owner.query('drop trigger a_refuse_file on message_file');
      await c.owner.query('drop function refuse_file()');
    }
  });

  it('keep a name as it was sent, without what would make it read as another', () => {
    expect(fileNameOf('C:\\Users\\hana\\قائمة العيادات.xlsx')).toBe('قائمة العيادات.xlsx');
    expect(fileNameOf('../../etc/passwd')).toBe('passwd');
    expect(fileNameOf('photo\u202Egnp.exe')).toBe('photognp.exe');
    expect(fileNameOf('a\r\nb.txt')).toBe('ab.txt');
    expect(fileNameOf('/')).toBe('file');
    expect([...fileNameOf('😀'.repeat(300))]).toHaveLength(255);
  });

  it('are kept in the archive by a manager as a file of their own, once, which stays when the message goes', async () => {
    const f = await uploaded('yousef', FILES.jpeg, 'Go-live.jpg');
    const waiting = { fileId: f.id, kind: 'other', title: 'The booking flow on the whiteboard', lifecycle: 'received', description: null, tags: [], roles: ['team'] } satisfies Parameters<ReturnType<Conversation['talk']>['keepFile']['mutate']>[0];
    expect(await refusalOf(c.talk('hana').keepFile.mutate(waiting))).toEqual(['NOT_FOUND', 'notFound']);
    const m = await post('yousef', 'The whiteboard.', { files: [f.id] });
    expect(await refusalOf(c.talk('yousef').keepFile.mutate(waiting))).toEqual(['FORBIDDEN', 'notAllowed']);
    expect(await c.talk('hana').fileText.query({ fileId: f.id })).toEqual({ textState: 'image', keptAs: null });
    expect(await refusalOf(c.talk('hana').keepFile.mutate(waiting))).toEqual(['BAD_REQUEST', 'descriptionNeeded']);
    const { id } = await c.talk('hana').keepFile.mutate({ ...waiting, description: 'The booking flow drawn with the clinicians.' });
    expect(await refusalOf(c.talk('hana').keepFile.mutate({ ...waiting, description: 'Again.' }))).toEqual(['CONFLICT', 'duplicate']);
    // Asked for once more, it says so before anything is filled in.
    expect(await c.talk('hana').fileText.query({ fileId: f.id })).toEqual({ textState: 'image', keptAs: id });
    await c.talk('yousef').remove.mutate({ messageId: m.id });
    const items = (await c.api('yousef').archive.items.query({ projectId: P })).items;
    expect(items.find((i) => i.id === id)).toMatchObject({ title: 'The booking flow on the whiteboard' });
    const kept = (await c.owner.query('select file_key from source_document where id = $1', [id])).rows[0].file_key as string;
    await c.owner.query("update conversation_file_removed set removed_at = removed_at - interval '1 hour'");
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60 * 60_000 });
    await c.built.worker.sweepConversation();
    vi.useRealTimers();
    const { LocalEncryptedStore } = await import('../src/files');
    expect((await new LocalEncryptedStore(c.env.FILE_STORAGE_DIR, c.env.FILE_ENCRYPTION_KEY).get(kept)).byteLength).toBe(FILES.jpeg.byteLength);
  });
});

describe('pins, search and the channel’s details', () => {
  it('holds ten pins, refuses the eleventh, and lets anyone who writes take one off', async () => {
    const ids: string[] = [];
    for (let i = 0; i < CONVERSATION_LIMITS.pins + 1; i++) ids.push((await post(i % 2 ? 'hana' : 'yousef', `Pinned ${i}`)).id);
    for (const id of ids.slice(0, -1)) await c.talk('yousef').pin.mutate({ messageId: id, pinned: true });
    expect(await refusalOf(c.talk('hana').pin.mutate({ messageId: ids.at(-1)!, pinned: true }))).toEqual(['BAD_REQUEST', 'tooManyPins']);
    await c.talk('hana').pin.mutate({ messageId: ids[0]!, pinned: false });
    await c.talk('hana').pin.mutate({ messageId: ids.at(-1)!, pinned: true });
    const details = await c.talk('layla').details.query({ projectId: P });
    expect(details.pinned.map((m) => m.id)).toEqual(ids.slice(1).reverse());
    expect(new Set((await page('layla')).pinned)).toEqual(new Set(ids.slice(1)));
    // Nothing says who pinned it.
    expect(JSON.stringify(details.pinned)).not.toMatch(/pinnedBy|pinned_by/i);
    for (const id of ids.slice(1)) await c.talk('layla').pin.mutate({ messageId: id, pinned: false });
  });

  it('finds a message by its words in either language and a file by its name, for its readers', async () => {
    const m = await post('hana', 'أحتاج إلى قائمة العيادات الإضافية قبل الأحد');
    const f = await uploaded('yousef', FILES.pdf, 'Quarterly interface register.pdf');
    const withFile = await post('yousef', 'Here it is.', { files: [f.id] });
    const find = async (query: string) => (await c.talk('layla').search.query({ projectId: P, query })).hits.map((h) => [h.message.id, h.fileId]);
    // Typed with another form of the alef.
    expect(await find('الاضافية')).toEqual([[m.id, null]]);
    expect(await find('quarterly')).toEqual([[withFile.id, f.id]]);
    // A person's name is a word like any other: it finds what says it, never what they wrote.
    expect(await find('Hana Aziz')).toEqual([]);
    expect(await find('')).toEqual([]);
  });

  it('lets the project manager alone switch Deputy’s reading and set a Teams address, kept as Teams writes it', async () => {
    const set = (who: Who, changes: { deputyReads?: boolean; teamsUrl?: string | null }) => c.talk(who).setDetails.mutate({ projectId: P, changes });
    expect(await refusalOf(set('hana', { deputyReads: false }))).toEqual(['FORBIDDEN', 'notAllowed']);
    expect(await refusalOf(set('layla', { teamsUrl: 'https://teams.microsoft.com.example.com/l/x' }))).toEqual(['BAD_REQUEST', 'badTeamsLink']);
    await set('layla', { deputyReads: false, teamsUrl: ' https://Teams.Microsoft.com/l/channel/demo ' });
    const { channels } = await c.talk('yousef').channels.query({ projectId: P });
    expect(channels).toMatchObject([{ kind: 'team', deputyReads: false, teamsUrl: 'https://teams.microsoft.com/l/channel/demo', may: { run: false } }]);
    await set('layla', { deputyReads: true, teamsUrl: null });
    expect((await c.talk('hana').details.query({ projectId: P })).channel).toMatchObject({ deputyReads: true, teamsUrl: null });
  });
});

describe('the live stream', () => {
  const talks = (s: OpenStream) => s.events.filter((e) => e.event === 'talk').map((e) => JSON.parse(e.data) as { project: string; channel: string });
  const until = (check: () => void) => vi.waitFor(check, { timeout: 5000, interval: 20 });

  it('tells every open browser which channel changed, and nothing else', async () => {
    const [layla, yousef] = [await c.stream('layla'), await c.stream('yousef')];
    await until(() => expect([layla.events[0]?.event, yousef.events[0]?.event]).toEqual(['ready', 'ready']));
    const m = await post('hana', 'Heard at once.');
    await until(() => expect(talks(layla).length).toBeGreaterThan(0));
    await until(() => expect(talks(yousef).length).toBeGreaterThan(0));
    for (const s of [layla, yousef]) expect(new Set(s.events.slice(1).map((e) => `${e.event} ${e.data}`))).toEqual(new Set([`talk {"project":"${P}","channel":"${m.channelId}"}`]));
    await layla.close();
    await yousef.close();
  });

  it('is answered in turns: of twenty browsers that ask at once what is newer, eight are being answered, finding out who asks included', async () => {
    const cookies = await Promise.all(Array.from({ length: 20 }, () => signIn(c.built.app, DEMO.users.hana.email)));
    await post('yousef', 'Asked about by all of them.');
    const seen = await page('hana');
    const { api } = c.built.auth;
    const getSession = api.getSession;
    let go!: () => void;
    const gate = new Promise<void>((resolve) => (go = resolve));
    const asked = vi.spyOn(api, 'getSession').mockImplementation((async (o: Parameters<typeof getSession>[0]) => {
      await gate;
      return getSession(o);
    }) as unknown as typeof getSession);
    const answers = cookies.map((cookie) => client(c.built.app, cookie).conversation.newer.query({ channelId: seen.channel.id!, after: seen.lastNumber, asOf: seen.asOf }));
    // A page opened after them does not wait for a turn.
    const opened = page('layla');
    await until(() => expect(asked.mock.calls.length).toBeGreaterThanOrEqual(9));
    await new Promise((r) => setTimeout(r, 100));
    expect(asked).toHaveBeenCalledTimes(9);
    go();
    expect((await opened).lastNumber).toBe(seen.lastNumber);
    expect((await Promise.all(answers)).map((n) => n.lastNumber)).toEqual(Array(20).fill(seen.lastNumber));
    expect(asked).toHaveBeenCalledTimes(21);
    asked.mockRestore();
  });

  it('finds out who a browser is once in five seconds for what is newer, for no other question, and forgets it the moment anyone signs out', async () => {
    await post('yousef', 'Asked about again and again.');
    const seen = await page('hana');
    const cookie = await signIn(c.built.app, DEMO.users.hana.email);
    const mine = client(c.built.app, cookie).conversation;
    const newer = () => mine.newer.query({ channelId: seen.channel.id!, after: seen.lastNumber, asOf: seen.asOf });
    const asked = vi.spyOn(c.built.auth.api, 'getSession');
    const times = async (run: () => Promise<unknown>) => {
      asked.mockClear();
      await run();
      return asked.mock.calls.length;
    };
    expect(await times(async () => Promise.all([newer(), newer(), newer()]))).toBe(1);
    expect(await times(newer)).toBe(0);
    // Any other question is asked as ever, alone or in one request with this one.
    expect(await times(() => mine.marks.query({ projectId: P }))).toBe(1);
    const input = encodeURIComponent(JSON.stringify({ 0: { json: { channelId: seen.channel.id, after: seen.lastNumber, asOf: seen.asOf } }, 1: { json: null } }));
    const together = () => c.built.app.fetch(new Request(`http://localhost:8787/trpc/conversation.newer,projects.list?batch=1&input=${input}`, { headers: { cookie, 'x-almodeer-org': DEMO.org } }));
    expect(await times(async () => expect((await together()).status).toBe(200))).toBe(1);

    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 5_001 });
    expect(await times(newer)).toBe(1);
    vi.useRealTimers();
    // Someone taken off the project is refused at once: what they read is asked of the database every time.
    await c.owner.query("update project_member set role = 'observer' where project_id = $1 and user_id = $2", [P, DEMO.users.hana.id]);
    expect(await times(async () => expect(await refusalOf(newer())).toEqual(['NOT_FOUND', 'notFound']))).toBe(0);
    await c.owner.query("update project_member set role = 'co_manager' where project_id = $1 and user_id = $2", [P, DEMO.users.hana.id]);

    const out = await c.built.app.fetch(new Request('http://localhost:8787/api/auth/sign-out', { method: 'POST', headers: { cookie, origin: 'http://localhost:8787', 'content-type': 'application/json' }, body: '{}' }));
    expect(out.status).toBe(200);
    expect(await refusalOf(newer())).toEqual(['UNAUTHORIZED', 'signInRequired']);
    asked.mockRestore();
  });

  it('is told of an edit, a removal, a pin and an announcement, and of nothing when someone presses "Got it" or keeps their place', async () => {
    const m = await post('yousef', 'To be changed.');
    const a = await announce('layla', 'Standing for the stream.');
    await new Promise((r) => setTimeout(r, 700));
    const s = await c.stream('hana');
    await until(() => expect(s.events).toHaveLength(1));
    await c.talk('yousef').gotIt.mutate({ messageId: a.id });
    await c.talk('yousef').keepPlace.mutate({ channelId: m.channelId, number: a.number });
    await new Promise((r) => setTimeout(r, 300));
    expect(talks(s)).toEqual([]);
    for (const change of [
      () => c.talk('yousef').edit.mutate({ messageId: m.id, words: 'Changed.' }),
      () => c.talk('hana').pin.mutate({ messageId: m.id, pinned: true }),
      () => c.talk('yousef').remove.mutate({ messageId: m.id }),
      () => c.talk('layla').endAnnouncement.mutate({ messageId: a.id }),
    ]) {
      const heard = talks(s).length;
      await change();
      await until(() => expect(talks(s).length).toBeGreaterThan(heard));
    }
    await s.close();
  });

  it('listens again after its database connection is cut, and tells every open browser to ask for what it missed', async () => {
    const s = await c.stream('hana');
    await until(() => expect(s.events).toHaveLength(1));
    const root = new pg.Client({ connectionString: env.superuserUrl });
    await root.connect();
    // The one connection that last asked to listen, or whether it is still there.
    const cut = await root.query("select pg_terminate_backend(pid) from pg_stat_activity where datname = $1 and usename = 'almodeer_app' and query in ('listen almodeer_presence', 'select 1')", [TEST_DB]);
    await root.end();
    expect(cut.rowCount).toBe(1);
    const missed = await post('yousef', 'Written while nobody listened.');
    await until(() => expect(s.events.at(-1)).toEqual({ event: 'ready', data: '{"quiet":0}' }));
    const after = talks(s).length;
    const next = await post('yousef', 'Heard again.');
    await until(() => expect(talks(s).slice(after)).toContainEqual({ project: P, channel: next.channelId }));
    const read = (await page('hana')).messages.map((m) => m.id);
    expect([read.filter((id) => id === missed.id), read.filter((id) => id === next.id)]).toEqual([[missed.id], [next.id]]);
    await s.close();
  });

  it('says nothing more to someone taken off the project, and nothing of anyone’s presence to another server', async () => {
    const listener = await c.pools.app.connect();
    const heard: string[] = [];
    listener.on('notification', (n) => heard.push(n.channel));
    await listener.query('listen almodeer_presence');
    const m = await post('yousef', 'I will be at the clinic on Sunday.');
    const s = await c.stream('yousef');
    await until(() => expect(s.events).toHaveLength(1));
    await c.owner.query("update project_member set role = 'observer' where project_id = $1 and user_id = $2", [P, USER.yousef]);
    await until(() => expect(s.events.at(-1)?.event).toBe('you'));
    await post('hana', 'Written once he was off the project.');
    await new Promise((r) => setTimeout(r, 300));
    expect([s.ended, talks(s)]).toEqual([false, []]);
    // What he wrote stays, under his name; the line of who reads the channel no longer holds him.
    const left = await page('hana');
    expect(left.messages.find((x) => x.id === m.id)).toMatchObject({ author: 'Yousef Karim', words: 'I will be at the clinic on Sunday.' });
    expect(left.readers.map((r) => r.name)).toEqual(['Layla Haddad', 'Hana Aziz']);
    await c.owner.query("update project_member set role = 'team' where project_id = $1 and user_id = $2", [P, USER.yousef]);
    await listener.query('select 1');
    expect(heard).toEqual([]);
    await listener.query('unlisten *');
    listener.release();
    await s.close();
  });
});

describe('an archived project', () => {
  it('is read and searched by its readers and written by nobody, but for their own place', async () => {
    const file = await uploaded('hana');
    const m = await post('hana', 'The last word before the archive.', { files: [file.id] });
    const waiting = await uploaded('hana');
    const channelId = m.channelId;
    await c.owner.query("update project set phase = 'closing' where id = $1", [P]);
    await c.owner.query('begin');
    await c.owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [USER.layla, DEMO.org]);
    await c.owner.query("select app.archive_project($1, 'Closed for the test.', '{}'::jsonb)", [P]);
    await c.owner.query('commit');
    for (const who of READERS) {
      const seen = await page(who);
      expect([seen.archived, seen.channel.may, seen.messages.at(-1)!.words, seen.messages.at(-1)!.may]).toEqual([true, { read: true, write: false, run: false }, 'The last word before the archive.', { edit: false, remove: null }]);
      expect((await c.talk(who).search.query({ projectId: P, query: 'last word' })).hits.map((h) => h.message.id)).toEqual([m.id]);
      expect((await c.follow((await c.talk(who).fileLink.mutate({ fileId: file.id })).url)).status).toBe(200);
      const t = c.talk(who);
      const words = { projectId: P, id: uuidv7(), words: 'After the archive.' };
      for (const write of [
        () => t.post.mutate({ ...words, channelId: null }),
        () => t.addSaid.mutate({ ...words, personId: DEMO.people.sami, where: 'phone', on: DAY }),
        () => t.pin.mutate({ messageId: m.id, pinned: true }),
      ]) expect(await refusalOf(write())).toEqual([expect.any(String), 'projectArchived']);
      const uploadedNow = await c.upload(who, FILES.pdf, 'late.pdf');
      expect([uploadedNow.status, await uploadedNow.json()]).toEqual([403, { error: 'project_archived' }]);
      // Their own place still saves: it is theirs, and changes nothing anyone else reads.
      await t.keepPlace.mutate({ channelId, number: m.number });
      expect((await page(who)).place).toBe(m.number);
    }
    for (const write of [
      () => c.talk('hana').edit.mutate({ messageId: m.id, words: 'Changed.' }),
      () => c.talk('hana').remove.mutate({ messageId: m.id }),
      () => c.talk('hana').dropFile.mutate({ fileId: waiting.id }),
      () => announce('layla', 'Closed.'),
      () => c.talk('layla').setDetails.mutate({ projectId: P, changes: { deputyReads: false } }),
    ]) expect(await refusalOf(write())).toEqual([expect.any(String), 'projectArchived']);
  });
});

it('nothing logged through all of this holds a message’s words, a file’s name or who wrote', () => {
  const lines = c.logs.filter((l) => /"event":"(conversation|files)/.test(l));
  expect(new Set(lines.map((l) => (JSON.parse(l) as { event: string }).event))).toEqual(new Set(['conversation.file', 'files.removed', 'conversation.thumbnail_failed']));
  for (const l of lines) expect(Object.keys(JSON.parse(l) as object).filter((k) => !['at', 'level', 'event', 'kind', 'bytes', 'files', 'job', 'error'].includes(k))).toEqual([]);
  const all = c.logs.join('\n');
  for (const said of ['Zanzibarword', 'interface list', 'design review', 'whiteboard', 'العيادات', '.pdf', 'Heard at once']) expect(all).not.toContain(said);
});
