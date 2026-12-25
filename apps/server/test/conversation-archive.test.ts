/**
 * The project conversation where the rest of the product meets it (docs/conversation.md sections 7 and 14;
 * decision E158; gate items 15, 17 and 22, the server's part). On Qamar lab results app, which is closing,
 * with a conversation of four messages and one file: the search finds a message by its words for its readers
 * alone; Documents lists the file beside the archive's own; the archive check says what was said and is not
 * recorded; the export holds the file and no message, and its index says so; archived, all of it is
 * read-only; deleted, every row and file goes. Then the same reads for each person who does not read the
 * conversation, on a project where guests are given our own side's roles.
 */
import { readdir, utimes } from 'node:fs/promises';
import path from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, createPool, DEMO, withContext } from '@almodeer/db';
import { readPdf, readXlsx } from '@almodeer/documents';
import { uuidv7 } from '@almodeer/domain';
import { thingsSaidOnToday } from '@almodeer/i18n';
import { CONVERSATION_TABLES } from '../../../packages/db/test/conversation-fixture';
import { CONVERSATIONS, playConversation, type ConversationIds } from '../scripts/conversation';
import { packOffers } from '../src/closure/store';
import { LocalEncryptedStore } from '../src/files';
import { FILES, OTHERS, P, startConversation, type Conversation } from './conversation-setup';
import { code, message } from './helpers';
import { playedQamarLab, type PlayedQlr, type Who } from './qamar-lab-setup';

const refused = async (doing: Promise<unknown>) => {
  const e = await doing.then(
    () => null,
    (error: unknown) => error,
  );
  return e ? [code(e), message(e)] : null;
};

describe('on Qamar lab results app, closing', () => {
  let p: PlayedQlr;
  let talk: ConversationIds;
  const before = {} as Record<Who, string>;
  const NOTICE = 'qlr-lab-desk-notice.png';
  const EVERYONE = ['hana', 'yousef', 'omar', 'salma', 'layla', 'lina', 'faris', 'maha', 'noura'] as const satisfies readonly Who[];
  /** Hana Aziz manages it and Yousef Karim is on its team; nobody else reads its conversation. */
  const READERS: readonly Who[] = ['hana', 'yousef'];
  const Q = () => p.qlr.project;
  const documents = (who: Who) => p.api(who).archive.items.query({ projectId: Q() });
  const fetched = (link: string) => p.built.app.fetch(new Request(`http://localhost:8787${link}`));
  /** What was written, each message by a few of its own words. */
  const SAID = ['notice we made for the lab desks', 'as the clinics printed it', 'questions the clinics still ask', 'nothing left to hand over'];

  beforeAll(async () => {
    p = await playedQamarLab();
    for (const who of EVERYONE) before[who] = JSON.stringify((await documents(who)).items);
    talk = await playConversation({ app: p.built.app, env: p.env }, 'qlr');
    p.day('2027-03-10');
    await p.built.worker.drain();
  }, 300_000);
  afterAll(async () => p?.close());

  it('Documents lists the file beside the archive’s own, under "In the conversation", for its readers alone, and does not say who sent it', async () => {
    for (const who of EVERYONE) {
      const { items, conversationFiles } = await documents(who);
      expect([who, JSON.stringify(items) === before[who]]).toEqual([who, true]);
      expect([who, conversationFiles.map((f) => [f.type, f.title, f.subKind, f.lifecycle, f.datedOn, f.linkedId, f.addedBy, f.waits, f.hasThumbnail])]).toEqual([
        who,
        READERS.includes(who) ? [['conversation_file', NOTICE, 'photo', 'in_conversation', '2027-03-08', talk.messages[1], null, false, true]] : [],
      ]);
    }
    // The index's own figures stay as an earlier step states them: 17 items, one waiting for Hana Aziz.
    expect(await documents('hana')).toMatchObject({ waiting: 1, items: { length: 17 } });
    const file = (await documents('yousef')).conversationFiles[0]!.id;
    const drawn = (await p.api('yousef').archive.thumbnails.query({ projectId: Q() }))[file]!;
    const shown = await fetched(drawn);
    expect([shown.status, shown.headers.get('content-type')]).toEqual([200, 'image/png']);
    expect(Object.keys(await p.api('omar').archive.thumbnails.query({ projectId: Q() }))).not.toContain(file);
  });

  it('a message is found by its words, and by the name of its file, across all of a person’s projects and in this one, by its readers alone', async () => {
    for (const who of EVERYONE) {
      const mine = READERS.includes(who);
      const { messages } = await p.api(who).search.everywhere.query({ query: 'questions the clinics' });
      expect([who, messages]).toEqual([
        who,
        mine
          ? [
              {
                project: { id: Q(), name: 'Qamar lab results app', code: 'QLR', archived: false },
                message: { id: talk.messages[2], channelId: talk.channel, by: 'Yousef Karim', on: '2027-03-09', snippet: CONVERSATIONS.qlr.messages[2].words, file: null },
              },
            ]
          : [],
      ]);
      const here = await p.api(who).search.find.query({ projectId: Q(), query: 'lab desk notice' });
      expect([who, here.messages.map((m) => [m.id, m.file, m.by])]).toEqual([
        who,
        mine
          ? [
              [talk.messages[0], null, 'Hana Aziz'],
              [talk.messages[1], NOTICE, 'Yousef Karim'],
            ].sort((a, b) => here.messages.findIndex((m) => m.id === a[0]) - here.messages.findIndex((m) => m.id === b[0]))
          : [],
      ]);
      // Beside the results and never among them.
      for (const said of SAID) expect([who, JSON.stringify([here.hits, (await p.api(who).search.everywhere.query({ query: said })).hits]).includes(said)]).toEqual([who, false]);
    }
    // One letter finds nothing, and a person's name only what says it.
    expect((await p.api('hana').search.find.query({ projectId: Q(), query: 'Yousef Karim' })).messages).toEqual([]);
    expect(await p.api('hana').search.everywhere.query({ query: 'q' })).toEqual({ hits: [], messages: [] });
  });

  it('the archive check says one thing said is not recorded yet, beneath its ten checks and not as one of them', async () => {
    const check = await p.api('hana').archive.check.query({ projectId: Q() });
    expect(check.lines.map((l) => l.check)).toHaveLength(10);
    expect(check.summary).toEqual({ met: 9, total: 10, gaps: 1 });
    expect(check.thingsSaid).toBe(1);
    expect(check.talked).toBe(true);
    expect(thingsSaidOnToday('en', check.thingsSaid)).toBe('1 thing said is not recorded yet.');
    expect(thingsSaidOnToday('ar', check.thingsSaid)).toBe('أمر واحد قيل ولم يُسجَّل بعد.');
    const { cards } = await p.api('hana').conversationRecords.waiting.query({ projectId: Q() });
    // Sunday 14 March 2027, as "by Sunday" said on Tuesday 9 March reads.
    expect(cards).toMatchObject([{ id: talk.proposals[0], origin: 'person', proposedBy: 'Yousef Karim', due: '2027-03-14', dateWords: 'by Sunday', messageIds: [talk.messages[2]] }]);
    // It waits for the manager, and not for the person who proposed it.
    expect((await p.api('hana').conversation.marks.query({ projectId: Q() })).waiting).toBe(1);
    expect((await p.api('yousef').conversation.marks.query({ projectId: Q() })).waiting).toBe(0);
  });

  it('a closure pack offers nothing of it to the client', async () => {
    const pool = createPool(p.env.DATABASE_URL);
    try {
      const party = (await p.owner.query("select id from party where project_id = $1 and kind = 'client'", [Q()])).rows[0].id as string;
      const offers = await withContext(createDb(pool), { userId: DEMO.users.hana.id, orgId: DEMO.org }, (tx) => packOffers(tx, Q(), party));
      expect(offers.length).toBeGreaterThan(10);
      expect(offers.filter((o) => o.title === NOTICE)).toEqual([]);
    } finally {
      await pool.end();
    }
  });

  it('the export holds the file and not one message, and its index says so', async () => {
    const LEFT_OUT = {
      en: 'The team channel’s messages are not in this export. What they became is in the registers, the Schedule and the decision log.',
      ar: 'رسائل قناة الفريق ليست في هذا التصدير. وما نتج عنها في السجلات والجدول الزمني وسجل القرارات.',
    };
    for (const language of ['en', 'both'] as const) {
      await p.api('hana').archive.requestExport.mutate({ projectId: Q(), language });
      await p.built.worker.drain();
      const ready = (await p.api('hana').archive.exports.query({ projectId: Q() })).exports.find((e) => e.language === language)!;
      expect([language, ready.state, ready.items]).toEqual([language, 'ready', 18]);
      const zip = unzipSync(new Uint8Array(await (await fetched(ready.download!)).arrayBuffer()));
      const folder = language === 'en' ? 'In the conversation' : 'In the conversation - في المحادثة';
      const files = Object.keys(zip).filter((n) => n.includes(`/${folder}/`));
      expect(files).toEqual([expect.stringMatching(/^\d .+\/qlr-lab-desk-notice\.png$/)]);
      expect(zip[files[0]!]!.byteLength).toBeGreaterThan(1000);
      const read = readXlsx(zip['Index.xlsx']!);
      if (!('sheets' in read)) throw new Error('the index did not read');
      const rows = read.sheets[0]!.rows.map((r) => r.map((c) => (c.value === null ? '' : String(c.value))));
      const lines = language === 'en' ? [LEFT_OUT.en] : [LEFT_OUT.en, LEFT_OUT.ar];
      expect(rows.slice(2, 2 + lines.length).map((r) => r[0])).toEqual(lines);
      const listed = rows.find((r) => r[9] === files[0])!;
      // Its title, its kind and its state; and, where another file says who added it, nothing.
      expect([listed[1], listed[2], listed[4], listed[7]]).toEqual([NOTICE, folder, folder, '']);
      for (const [name, bytes] of Object.entries(zip)) {
        let text: string;
        if (/\.(xlsx|docx|pptx)$/.test(name)) text = Object.values(unzipSync(bytes)).map((part) => strFromU8(part)).join('\n');
        else if (name.endsWith('.pdf')) {
          const pdf = await readPdf(bytes);
          text = 'paragraphs' in pdf ? pdf.paragraphs.map((x) => x.text).join('\n') : '';
        } else text = strFromU8(bytes, true);
        for (const said of SAID) expect([name, text.includes(said)]).toEqual([name, false]);
        if (name === 'Index.pdf') expect(text.replace(/\s+/g, ' ')).toContain(LEFT_OUT.en);
      }
    }
  }, 240_000);

  it('a file kept in the archive names its message to the people who read the conversation, and shared with the sponsor says nothing of it', async () => {
    const file = (await documents('hana')).conversationFiles[0]!.id;
    const { id } = await p.api('hana').conversation.keepFile.mutate({
      fileId: file, kind: 'deliverable', title: 'The lab desk notice', lifecycle: 'approved', datedOn: '2027-03-05', description: 'The notice as the clinics printed it for their desks.', tags: ['clinics'], roles: ['sponsor'],
    });
    await p.built.worker.drain();
    // Kept once, listed once, for whoever finds it in the archive. Yousef Karim, whom it is not shared with, still finds it in the conversation.
    expect((await documents('hana')).conversationFiles).toEqual([]);
    expect((await documents('hana')).items.map((i) => i.id)).toContain(id);
    expect((await documents('yousef')).conversationFiles.map((f) => f.id)).toEqual([file]);
    expect((await p.api('hana').archive.file.query({ id })).fromConversation).toEqual({ messageId: talk.messages[1], channelId: talk.channel, on: '2027-03-08' });
    const shared = await p.api('omar').archive.file.query({ id });
    expect(shared).toMatchObject({ title: 'The lab desk notice', datedOn: '2027-03-05', fromConversation: null });
    for (const theirs of [talk.channel, file, ...talk.messages]) expect(JSON.stringify([shared, await documents('omar')])).not.toContain(theirs);
    // Shared with the team, its page takes Yousef Karim to the message too.
    const version = (await p.api('hana').archive.file.query({ id })).version;
    await p.api('hana').archive.setSharing.mutate({ id, version, roles: ['team'], parties: [] });
    expect((await p.api('yousef').archive.file.query({ id })).fromConversation).toEqual({ messageId: talk.messages[1], channelId: talk.channel, on: '2027-03-08' });
    expect((await documents('yousef')).conversationFiles).toEqual([]);
  });

  it('archived, it is still read, searched and listed, one’s own marks still save, and every write is refused', async () => {
    const last = await p.api('yousef').conversation.post.mutate({ projectId: Q(), channelId: null, id: uuidv7(), words: 'The archive opens on Thursday.' });
    await p.api('hana').archive.archive.mutate({ projectId: Q(), note: 'Closed with one signed copy to come.' });
    for (const who of READERS) {
      const t = p.api(who).conversation;
      expect([who, (await t.page.query({ projectId: Q() })).messages.length]).toEqual([who, 4]);
      expect((await p.api(who).search.find.query({ projectId: Q(), query: 'questions the clinics' })).messages.map((m) => m.id)).toEqual([talk.messages[2]]);
      const everywhere = (await p.api(who).search.everywhere.query({ query: 'questions the clinics' })).messages;
      expect(everywhere.map((m) => [m.message.id, m.project.archived])).toEqual([[talk.messages[2], true]]);
      await t.keepPlace.mutate({ channelId: talk.channel, number: 5 });
      expect(await refused(t.post.mutate({ projectId: Q(), channelId: null, id: uuidv7(), words: 'One more thing.' }))).toEqual(['BAD_REQUEST', 'projectArchived']);
      // Nobody removes a message until the project is restored, their own included.
      expect(await refused(t.remove.mutate({ messageId: last.id }))).toEqual(['BAD_REQUEST', 'projectArchived']);
      // Nothing waits to be recorded where nothing can be.
      expect((await t.marks.query({ projectId: Q() })).waiting).toBe(0);
    }
    expect((await p.api('hana').archive.check.query({ projectId: Q() })).thingsSaid).toBe(1);
  });

  it('deleted, every row of it and every file no other row uses is gone, and what stays counts its file with the others', async () => {
    const store = new LocalEncryptedStore(p.env.FILE_STORAGE_DIR, p.env.FILE_ENCRYPTION_KEY);
    const keys = (await p.owner.query<{ file_key: string; thumbnail_key: string }>('select file_key, thumbnail_key from message_file where project_id = $1', [Q()])).rows.flatMap((f) => [f.file_key, f.thumbnail_key]);
    expect(keys).toHaveLength(2);
    const files = (
      await p.owner.query(
        `select (select count(*)::int from source_document where project_id = $1) + (select count(*)::int from task_attachment where project_id = $1) + (select count(*)::int from message_file where project_id = $1) as n`,
        [Q()],
      )
    ).rows[0].n as number;
    await p.api('faris').retention.setYears.mutate({ years: 7 });
    p.day('2034-03-11');
    await p.api('faris').retention.requestDeletion.mutate({ projectId: Q(), code: 'QLR', note: 'Past its keeping period.' });
    p.day('2034-04-10');
    // The files as stored long ago: one put just now is kept by the sweep, since a row may be about to use it.
    const when = new Date(Date.now() - 3600_000);
    for (const entry of await readdir(p.env.FILE_STORAGE_DIR, { recursive: true, withFileTypes: true })) if (entry.isFile()) await utimes(path.join(entry.parentPath, entry.name), when, when);
    for (const key of keys) expect((await store.get(key)).byteLength).toBeGreaterThan(0);
    expect(await p.built.worker.sweepDeletions()).toBe(1);
    for (const table of [...CONVERSATION_TABLES, 'message_proposal', 'record_link']) expect([table, (await p.owner.query(`select count(*)::int as n from ${table} where project_id = $1`, [Q()])).rows[0].n]).toEqual([table, 0]);
    expect((await p.owner.query('select files from project_tombstone where project_id = $1', [Q()])).rows).toEqual([{ files }]);
    for (const key of keys) await expect(store.get(key)).rejects.toThrow();
  });
});

describe('for everyone who does not read the conversation, guests given our own side’s roles among them', () => {
  let c: Conversation;
  let file: string;
  beforeAll(async () => {
    c = await startConversation();
    const sent = await c.upload('yousef', FILES.png, 'zeppelin plan.png');
    file = ((await sent.json()) as { id: string }).id;
    const posted = await c.talk('yousef').post.mutate({ projectId: P, channelId: null, id: uuidv7(), words: 'I will send the zeppelin plan by Thursday.', files: [file] });
    const { draft, mark } = await c.api('hana').conversationRecords.prefill.query({ projectId: P, messageId: posted.id, kind: 'task' });
    await c.api('hana').conversationRecords.propose.mutate({ projectId: P, messageId: posted.id, pressId: uuidv7(), mark, draft: draft as never });
  }, 240_000);
  afterAll(async () => c?.close());

  it('search, Documents and the archive check hold nothing of it', async () => {
    expect((await c.api('hana').search.find.query({ projectId: P, query: 'zeppelin' })).messages).toHaveLength(1);
    expect((await c.api('hana').archive.items.query({ projectId: P })).conversationFiles.map((f) => f.id)).toEqual([file]);
    expect(await c.api('hana').archive.check.query({ projectId: P })).toMatchObject({ thingsSaid: 1, talked: true });
    for (const who of OTHERS) {
      const api = c.api(who);
      expect([who, await api.search.find.query({ projectId: P, query: 'zeppelin' })]).toEqual([who, { hits: [], messages: [] }]);
      expect([who, await api.search.everywhere.query({ query: 'zeppelin' })]).toEqual([who, { hits: [], messages: [] }]);
      const documents = await api.archive.items.query({ projectId: P });
      expect([who, documents.conversationFiles, JSON.stringify(documents).includes('zeppelin')]).toEqual([who, [], false]);
      // A guest given a manager's role runs the check, and is told of nothing that waits here.
      const check = await api.archive.check.query({ projectId: P }).then(
        (x) => [x.thingsSaid, x.talked],
        (e: unknown) => code(e),
      );
      expect([who, check]).toEqual([who, who === 'guestManager' || who === 'guestCoManager' ? [0, false] : 'FORBIDDEN']);
    }
  });

  it('a search shows ten messages at most, whoever wrote them, and finds Arabic typed with another alef', async () => {
    const say = (who: 'hana' | 'yousef', words: string) => c.talk(who).post.mutate({ projectId: P, channelId: null, id: uuidv7(), words });
    for (let i = 0; i < 12; i++) await say(i % 2 ? 'hana' : 'yousef', `Quokka number ${i}.`);
    const { messages } = await c.api('layla').search.find.query({ projectId: P, query: 'quokka' });
    expect(messages).toHaveLength(10);
    // Equally good results stand in no person's order.
    expect(new Set(messages.map((m) => m.by))).toEqual(new Set(['Hana Aziz', 'Yousef Karim']));
    const said = await say('yousef', 'سأرسل أسئلة العيادات قبل الاجتماع.');
    for (const typed of ['اسئلة العيادات', 'أسئلة العيادات']) {
      expect((await c.api('hana').search.find.query({ projectId: P, query: typed })).messages.map((m) => m.id)).toEqual([said.id]);
      expect((await c.api('hana').search.everywhere.query({ query: typed })).messages.map((m) => m.message.id)).toEqual([said.id]);
    }
  });
});
