/**
 * What is said in the project conversation becomes a record (migration 0113; docs/conversation.md sections 6,
 * 8, 9, 12 and 13), at the database, by direct SQL as the app role, for every role:
 *
 * - who reads a proposal, and that every write of one is a function that decides who may;
 * - what Deputy read is saved only when it is whole sentences of the message, a commitment only when the person who
 *   said it owes it, and the same sentence once;
 * - a record's link to its message is written by one function, read by whoever reads both ends, and by nobody
 *   else, with nothing said about there being more;
 * - what goes when a message, a link, a task or the project goes.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RECORD_KINDS, RECORD_LIMITS, sentencesIn, talkEvent, uuidv7, uuidv7Time } from '@almodeer/domain';
import { roleUrl } from '../scripts/env';
import { planId } from '../seed/plan';
import { GUESTS, addGuests } from './conversation-fixture';
import { Conn, DEMO, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { FIXTURE, OBSERVER, addObserver, insertRegisterFixture } from './registers-fixture';

let app: Conn;
let owner: Conn;

const P = DEMO.project;
const ORG = DEMO.org;
const PEOPLE = DEMO.people;
const DAY = '2027-03-10';

beforeAll(async () => {
  await prepareTestDatabase();
  const c = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await c.connect();
  try {
    await insertRegisterFixture(c);
    await addObserver(c);
    await addGuests(c);
  } finally {
    await c.end();
  }
  app = await Conn.open('app');
  owner = await Conn.open('owner');
}, 120_000);

afterAll(async () => {
  await app?.close();
  await owner?.close();
});

const OUTSIDE: { id: string; name: string }[] = [U.omar, U.salma, U.rami, OBSERVER, U.faris, U.maha, U.noura, U.lina, GUESTS.team, GUESTS.coManager, GUESTS.manager];

const actAs = (q: Query, userId: string) => q("select set_config('app.user_id', $1, true)", [userId]);
const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);

async function refusal(q: Query, text: string, params: unknown[] = []): Promise<string | null> {
  await q('savepoint attempt');
  try {
    await q(text, params);
    await q('release savepoint attempt');
    return null;
  } catch (e) {
    await q('rollback to savepoint attempt');
    return (e as Error).message;
  }
}

/** Runs as Layla Haddad on Wednesday 10 March 2027, and rolls back. */
const inChannel = <T>(fn: (q: Query) => Promise<T>) =>
  app.as(U.layla.id, ORG, async (q) => {
    await q("select set_config('app.today', $1, true)", [DAY]);
    return fn(q);
  });

const SAYS = 'Section 5 is half written. I will send the interface list by Thursday.';
const PROMISE = 'I will send the interface list by Thursday.';

const tasks = (ids: string[]) => JSON.stringify(ids.map((id) => ({ type: 'plan_task', id })));
/** `names`: the tasks its marks stand for, in their order. */
async function post(q: Query, who: { id: string }, words: string, replyTo: string | null = null, id = uuidv7(), names: string[] = []): Promise<{ id: string; channel: string }> {
  await actAs(q, who.id);
  const [row] = await q('select * from app.post_message($1, null, $2, $3, $4, null, null, $5)', [P, id, words, replyTo, tasks(names)]);
  return { id, channel: row!.channel_id as string };
}
/** A task made from a message, as the manager acting. */
async function taskMade(q: Query, name = 'Send the interface list'): Promise<string> {
  const id = uuidv7();
  await q("insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values ($1, $2, $3, 999999, $4, 1, app.user_id())", [id, ORG, P, name]);
  return id;
}
/** "Undo", with the version its task is at. */
const undoing = (proposal: string): [string, unknown[]] => ['select app.undo_record($1, $2, (select t.version from message_proposal p join plan_task t on t.id = p.record_id where p.id = $2))', [P, proposal]];
const undo = (q: Query, proposal: string) => q(...undoing(proposal));

const COMMITMENT = { title: 'Send the interface list', ownerPersonId: PEOPLE.yousef, due: '2027-03-11', dateWords: 'by Thursday', waits: { who: 'manager' }, place: null };
const DECISION = { question: 'When do the clinicians see the booking flow?', context: null, decideBy: null, taskId: null, involved: [], chosen: 'Before the design review', reason: null, decided: true };

interface Read {
  kind: 'commitment' | 'decision';
  /** Whole sentences of a message: `asked`, those that are answered, and `reason`, those that say why. `before`: the records its message names before them. */
  quotes: { messageId: string; words: string; before?: number; asked?: true; reason?: true }[];
  /** The messages that say nothing else of its kind. */
  alone?: string[];
  needsTitle?: boolean;
  fields?: object;
}
/** What Deputy read, saved by its job as the person acting: with the marks of the messages as they were sent, and those that were read again. */
const save = (q: Query, channel: string, read: Read[], { sent = {}, again = [] }: { sent?: Record<string, string>; again?: string[] } = {}) =>
  q('select id, kind from app.save_proposals($1, $2, $3, $4)', [
    channel,
    JSON.stringify(read.map((r) => ({ fields: r.kind === 'commitment' ? COMMITMENT : DECISION, ...r }))),
    JSON.stringify(sent),
    again,
  ]);
/** The messages Deputy is to read again, each with those to read beside it. */
const toReadAgain = async (q: Query, channel: string, waitMinutes = 0) =>
  (await q('select id, beside from app.messages_to_read_again($1, $2)', [channel, waitMinutes])).map((r) => [r.id, [...(r.beside as string[])].sort()]);
const marks = async (q: Query, ids: string[]): Promise<Record<string, string>> =>
  Object.fromEntries((await q('select id, app.words_mark(array[id]) as mark from message where id = any($1)', [ids])).map((r) => [r.id, r.mark]));

/** Yousef's message with the commitment Deputy read in it, waiting. */
async function yousefsCard(q: Query): Promise<{ message: string; channel: string; proposal: string }> {
  const m = await post(q, U.yousef, SAYS);
  await actAs(q, U.layla.id);
  const [saved] = await save(q, m.channel, [{ kind: 'commitment', quotes: [{ messageId: m.id, words: PROMISE }] }]);
  return { message: m.id, channel: m.channel, proposal: saved!.id as string };
}

const propose = async (q: Query, message: string, kind: string, fields: object = { title: 'x' }): Promise<string> =>
  (await q(...proposing(message, kind, fields)))[0]!.id as string;
/** Proposing and recording as the sheet does: with a press of its own, and the mark of the words it was filled from, those of now unless given. */
const proposing = (message: string, kind: string, fields: object = {}, more: { press?: string; again?: boolean; mark?: string } = {}): [string, unknown[]] => [
  'select app.propose_record($1, $2, $3, $4, $5, $6, coalesce($7, app.words_mark(array[$2::uuid]))) as id',
  [P, message, kind, JSON.stringify(fields), more.press ?? uuidv7(), more.again ?? false, more.mark ?? null],
];
const settle = (from: { message?: string; proposal?: string }, kind: string, record: string, made = false, more: { press?: string; again?: boolean; mark?: string } = {}): [string, unknown[]] => [
  `select app.settle_proposal($1, $2, $3, $4, $5, $6, $7, $8,
     coalesce($9, (select app.words_mark(messages) from message_proposal where id = $3), app.words_mark(array[$2::uuid]))) as id`,
  [P, from.message ?? null, from.proposal ?? null, kind, record, made, more.press ?? uuidv7(), more.again ?? false, more.mark ?? null],
];
const visible = async (q: Query) => (await q('select id, state, kind from message_proposal order by id')).map((r) => [r.id, r.state, r.kind]);

describe('who reads what waits', () => {
  it('the managers read every proposal; a team member what they proposed and Deputy’s reading of their own words; nobody outside the channel any, a guest given any role of ours included', async () => {
    await inChannel(async (q) => {
      const mine = await yousefsCard(q);
      const hanas = await post(q, U.hana, 'Decided: the clinicians see the booking flow before the design review.');
      await actAs(q, U.layla.id);
      const [decision] = await save(q, hanas.channel, [{ kind: 'decision', quotes: [{ messageId: hanas.id, words: 'Decided: the clinicians see the booking flow before the design review.' }] }]);
      const [hanasPromise] = await save(q, hanas.channel, [
        { kind: 'commitment', quotes: [{ messageId: hanas.id, words: 'Decided: the clinicians see the booking flow before the design review.' }], fields: { ...COMMITMENT, ownerPersonId: PEOPLE.hana } },
      ]);
      await actAs(q, U.hana.id);
      const byHana = await propose(q, mine.message, 'risk');
      await actAs(q, U.yousef.id);
      const byYousef = await propose(q, hanas.id, 'lesson');
      const all = [mine.proposal, decision!.id, hanasPromise!.id, byHana, byYousef].sort();
      for (const [who, ids] of [[U.layla, all], [U.hana, all], [U.yousef, [mine.proposal, byYousef].sort()]] as const) {
        await actAs(q, who.id);
        expect([who.name, (await visible(q)).map((r) => r[0])]).toEqual([who.name, ids]);
      }
      for (const who of OUTSIDE) {
        await actAs(q, who.id);
        expect([who.name, await visible(q), await q('select * from app.conversation_runs($1)', [mine.channel])]).toEqual([who.name, [], []]);
      }
      // Recorded, Deputy's reading of someone's words is the managers' alone; what a person proposed stays theirs.
      await actAs(q, U.layla.id);
      await q(...settle({ proposal: mine.proposal }, 'commitment', planId('his')));
      await q(...settle({ proposal: byYousef }, 'lesson', FIXTURE.lesson));
      await actAs(q, U.yousef.id);
      expect((await visible(q)).map((r) => r.slice(0, 2))).toEqual([[byYousef, 'recorded']]);
    });
  });

  it('every write is refused to all but who may: not found outside the channel, and only the managers record, set aside and take back', async () => {
    await inChannel(async (q) => {
      const { message, channel, proposal } = await yousefsCard(q);
      const calls: [string, [string, unknown[]]][] = [
        ['propose', proposing(message, 'lesson')],
        ['save', ['select * from app.save_proposals($1, $2)', [channel, '[]']]],
        ['right', ['select app.say_right($1)', [proposal]]],
        ['not mine', ['select app.not_a_commitment($1)', [proposal]]],
        ['dismiss', ['select app.dismiss_proposal($1)', [proposal]]],
        ['record', settle({ message }, 'task', planId('sdd'))],
        ['record the card', settle({ proposal }, 'commitment', planId('sdd'))],
        ['undo', undoing(proposal)],
        ['drop the words', ['select app.drop_quotes($1)', [proposal]]],
      ];
      for (const who of OUTSIDE) {
        await actAs(q, who.id);
        for (const [name, [sql, params]] of calls) expect([who.name, name, await refusal(q, sql, params)]).toEqual([who.name, name, expect.stringMatching(/^(message|channel|proposal) not found$/)]);
      }
      // The team member: their own words to mark, and their own proposals; never a record.
      await actAs(q, U.yousef.id);
      const answers: Record<string, string | null> = {};
      for (const [name, [sql, params]] of calls.filter(([n]) => !['right', 'not mine'].includes(n))) answers[name] = await refusal(q, sql, params);
      expect(answers).toEqual({
        propose: null,
        save: 'Deputy proposes for the project\'s managers',
        dismiss: 'a manager dismisses a proposal, or the person who made it',
        record: 'the project\'s managers record',
        'record the card': 'the project\'s managers record',
        undo: 'the project\'s managers record',
        'drop the words': 'proposal not found',
      });
      // A manager is not the person whose words they are.
      for (const who of [U.layla, U.hana]) {
        await actAs(q, who.id);
        for (const f of ['say_right', 'not_a_commitment']) expect([who.name, f, await refusal(q, `select app.${f}($1)`, [proposal])]).toEqual([who.name, f, 'proposal not found']);
      }
      // Nothing is granted beside the functions, to anyone.
      await actAs(q, U.layla.id);
      for (const sql of ["update message_proposal set state = 'dismissed'", 'delete from message_proposal', `insert into message_proposal (id, org_id, project_id, channel_id, kind, state, keys) values (app.uuidv7(), '${ORG}', '${P}', '${channel}', 'task', 'dismissed', array[repeat('a', 64)])`])
        expect(await refusal(q, sql)).toBe('permission denied for table message_proposal');
    });
  });
});

describe('what a person proposes', () => {
  it('keeps the message’s words as they stand, who said them and the day, one card at a time for a message and a kind', async () => {
    await inChannel(async (q) => {
      const m = await post(q, U.hana, 'The booking form should have been tested with clinicians earlier.');
      await q("select * from app.add_said($1, $2, 'Could the portal show it?', $3, 'phone', '2027-03-08', null, null)", [P, '01a2309f-0000-7000-8000-00000000f001', PEOPLE.khalid]);
      await actAs(q, U.yousef.id);
      const lesson = await propose(q, m.id, 'lesson', { title: 'Test the booking form with clinicians earlier' });
      expect(await refusal(q, ...proposing(m.id, 'lesson'))).toBe('alreadyProposed');
      const asked = await propose(q, '01a2309f-0000-7000-8000-00000000f001', 'request');
      await actAs(q, U.hana.id);
      expect(await refusal(q, ...proposing(m.id, 'lesson'))).toBe('alreadyProposed');
      expect(await q('select kind, state, origin, proposed_by, proposed_on::text as proposed_on, messages, quotes, fields, needs_title, speaker_person_id from message_proposal order by id')).toEqual([
        {
          kind: 'lesson', state: 'waiting', origin: 'person', proposed_by: U.yousef.id, proposed_on: DAY, messages: [m.id],
          quotes: [{ messageId: m.id, words: 'The booking form should have been tested with clinicians earlier.', personId: PEOPLE.hana, on: DAY, records: [] }],
          fields: { title: 'Test the booking form with clinicians earlier' }, needs_title: false, speaker_person_id: null,
        },
        // What was said elsewhere is said by the person quoted, on the day they said it.
        expect.objectContaining({ kind: 'request', quotes: [{ messageId: '01a2309f-0000-7000-8000-00000000f001', words: 'Could the portal show it?', personId: PEOPLE.khalid, on: '2027-03-08', records: [] }] }),
      ]);
      expect(await refusal(q, ...proposing(m.id, 'risk', { description: 'x'.repeat(RECORD_LIMITS.fieldsLength) }))).toBe('proposalTooLong');
      // Set aside by a manager, it holds a digest and nothing else, and nobody reads it; its proposer may set aside their own.
      await q('select app.dismiss_proposal($1)', [lesson]);
      await actAs(q, U.yousef.id);
      await q('select app.dismiss_proposal($1)', [asked]);
      for (const who of [U.yousef, U.hana, U.layla]) {
        await actAs(q, who.id);
        expect(await visible(q)).toEqual([]);
        expect(await refusal(q, 'select app.dismiss_proposal($1)', [lesson])).toBe('proposalSettled');
      }
      // A person may put it forward again.
      expect(await refusal(q, ...proposing(m.id, 'lesson'))).toBeNull();
    });
  });

  it('set aside, a row holds its project, its kind and a digest of each sentence, and no word, person, message or day', async () => {
    const audit = () => owner.as(null, null, (q) => count(q, 'select count(*) as n from audit_event where org_id = $1', [ORG]));
    const before = await audit();
    const channel = await app.commitAs(U.layla.id, ORG, async (q) => {
      await q("select set_config('app.today', $1, true)", [DAY]);
      const card = await yousefsCard(q);
      await q('select app.dismiss_proposal($1)', [card.proposal]);
      return card.channel;
    });
    try {
      await owner.as(null, null, async (q) => {
        const [row] = await q('select * from message_proposal where project_id = $1', [P]);
        expect(row).toEqual({
          id: expect.any(String), org_id: ORG, project_id: P, channel_id: channel, kind: 'commitment', state: 'dismissed', keys: [expect.stringMatching(/^[0-9a-f]{64}$/)],
          origin: null, proposed_by: null, proposed_on: null, messages: [], quotes: [], fields: null, needs_title: false, speaker_person_id: null, speaker_agreed: false,
          record_type: null, record_id: null, record_made: false, waited_as: null, changed: false, press_id: null,
        });
        for (const sets of ["quotes = '[{}]'", 'needs_title = true', "fields = '{}'"]) expect(await refusal(q, `update message_proposal set ${sets} where project_id = $1`, [P])).toMatch(/message_proposal_emptied/);
        expect(await refusal(q, "update message_proposal set keys = array['Mariam'] where project_id = $1", [P])).toMatch(/keys_check/);
      });
      expect(await audit()).toBe(before);
    } finally {
      await owner.commitAs(null, null, (q) => q('delete from conversation_channel where project_id = $1', [P]));
    }
  });
});

describe('what Deputy read', () => {
  it('is saved only when it is whole sentences of a message of the channel, word for word, and a commitment only when the person who said them owes it', async () => {
    await inChannel(async (q) => {
      const y = await post(q, U.yousef, SAYS);
      const h = await post(q, U.hana, 'Yousef will also finish section 6 by Sunday.');
      const gone = await post(q, U.yousef, 'I will finish section 6 on Sunday.');
      await q('select app.remove_message($1)', [gone.id]);
      await actAs(q, U.layla.id);
      const one = (messageId: string, words: string, more: Partial<Read> = {}): Read => ({ kind: 'commitment', quotes: [{ messageId, words }], ...more });
      expect(
        await save(q, y.channel, [
          one(y.id, 'I will send the interface list by Friday.'),
          // Hana says what Yousef will do: that is Yousef's to say.
          one(h.id, 'Yousef will also finish section 6 by Sunday.'),
          one(gone.id, 'I will finish section 6 on Sunday.'),
          one(uuidv7(), PROMISE),
          { kind: 'decision', quotes: [{ messageId: y.id, words: 'Section 5 is half written.' }, { messageId: h.id, words: 'Before Sunday.' }] },
        ]),
      ).toEqual([]);
      // Nor when they are a part of a sentence, which the message may go on to take back.
      expect(await save(q, y.channel, [one(y.id, 'I will send the interface list'), one(y.id, 'is half written. I will send the interface list by Thursday.')])).toEqual([]);
      expect(await visible(q)).toEqual([]);
      // Agreed in a reply, both messages are its words, and the person who agreed owes it.
      const ask = await post(q, U.layla, 'Can we see the list by Sunday?');
      const yes = await post(q, U.yousef, 'Yes, on Sunday.', ask.id);
      await actAs(q, U.layla.id);
      const saved = await save(q, y.channel, [one(y.id, PROMISE), { kind: 'commitment', quotes: [{ messageId: yes.id, words: 'Yes, on Sunday.' }, { messageId: ask.id, words: 'Can we see the list by Sunday?', asked: true }], needsTitle: true }]);
      expect(saved.map((r) => r.kind)).toEqual(['commitment', 'commitment']);
      const [agreed] = await q('select quotes, speaker_person_id, speaker_agreed, needs_title, messages from message_proposal where id = $1', [saved[1]!.id]);
      expect(agreed).toEqual({
        quotes: [
          { messageId: ask.id, words: 'Can we see the list by Sunday?', personId: PEOPLE.layla, on: DAY, records: [], asked: true },
          { messageId: yes.id, words: 'Yes, on Sunday.', personId: PEOPLE.yousef, on: DAY, records: [] },
        ],
        speaker_person_id: PEOPLE.yousef, speaker_agreed: false, needs_title: true, messages: [ask.id, yes.id],
      });
      // What someone asked for says nothing of who will do it: the one who asked owes it no more than a third.
      const mine = { ...COMMITMENT, ownerPersonId: PEOPLE.layla };
      expect(await save(q, y.channel, [{ kind: 'commitment', quotes: [{ messageId: ask.id, words: 'Can we see the list by Sunday?', asked: true }, { messageId: h.id, words: 'Yousef will also finish section 6 by Sunday.' }], fields: mine }])).toEqual([]);
      // Only the two kinds, from words that say the thing, five at most.
      for (const wrong of [[{ ...one(y.id, PROMISE), kind: 'risk' }], [{ ...one(y.id, PROMISE), quotes: [] }], [{ ...one(y.id, PROMISE), quotes: [{ messageId: y.id, words: PROMISE, asked: true }] }], Array.from({ length: 6 }, () => one(y.id, PROMISE))])
        expect(await refusal(q, 'select * from app.save_proposals($1, $2)', [y.channel, JSON.stringify(wrong)])).toMatch(/^(Deputy proposes commitments and decisions|five proposals at most)/);
    });
  });

  it('is not saved for the same sentence again, waiting, recorded, set aside or put forward by a person; nor when the channel’s switch is off', async () => {
    await inChannel(async (q) => {
      const { message, channel, proposal } = await yousefsCard(q);
      const again = (kind: Read['kind'] = 'commitment', words = PROMISE) => save(q, channel, [{ kind, quotes: [{ messageId: message, words }] }]);
      // However much more is quoted with it, and whatever Deputy calls it. Another sentence is another reading.
      expect([await again(), await again('commitment', SAYS)]).toEqual([[], []]);
      await q('select app.dismiss_proposal($1)', [proposal]);
      expect([await again(), await again('commitment', SAYS)]).toEqual([[], []]);
      const [other] = await again('commitment', 'Section 5 is half written.');
      await q(...settle({ proposal: other!.id as string }, 'task', planId('his')));
      // On record, it is that record, of whatever kind; set aside as one thing, it may still be another.
      expect([await again('commitment', 'Section 5 is half written.'), await again('decision', 'Section 5 is half written.')]).toEqual([[], []]);
      expect(await again('decision')).toHaveLength(1);
      const third = await post(q, U.yousef, 'I will call the vendor today.');
      await actAs(q, U.layla.id);
      await q(`select app.set_channel($1, $2, '{"deputyReads": false}')`, [P, channel]);
      expect(await save(q, channel, [{ kind: 'commitment', quotes: [{ messageId: third.id, words: 'I will call the vendor today.' }] }])).toEqual([]);
    });
  });

  it('is what people made of a message whole, where the message says one such thing: waiting, recorded or set aside, by a manager or by anyone', async () => {
    await inChannel(async (q) => {
      const m = await post(q, U.hana, 'I will book the room. Is the lift working?');
      const words = 'I will book the room.';
      const read = (kind: Read['kind'], alone: string[]) => save(q, m.channel, [{ kind, quotes: [{ messageId: m.id, words }], alone, fields: kind === 'decision' ? DECISION : { ...COMMITMENT, ownerPersonId: PEOPLE.hana } }]);
      const byYousef = async () => (await actAs(q, U.yousef.id), await propose(q, m.id, 'task'));
      const card = await byYousef();
      await actAs(q, U.layla.id);
      expect(await read('commitment', [m.id])).toEqual([]);
      await q('select app.dismiss_proposal($1)', [card]);
      expect(await read('commitment', [m.id])).toEqual([]);
      await q(...settle({ message: m.id }, 'task', planId('his'), true));
      expect(await read('commitment', [m.id])).toEqual([]);
      // Of another kind it is another thing; and where the message says two, nothing tells which of them a person meant.
      expect(await read('decision', [m.id])).toHaveLength(1);
      expect(await read('commitment', [])).toHaveLength(1);
    });
  });

  it('cuts a message into sentences where packages/domain does, so that what the job widens a quote to is one here', async () => {
    let seed = 7;
    const pick = <T>(items: readonly T[]): T => items[(seed = (seed * 48271) % 2147483647) % items.length]!;
    const texts = Array.from({ length: 400 }, () => Array.from({ length: 1 + (seed % 24) }, () => pick(['a', 'ب', 'I', '3', '.', '!', '?', '؟', '…', ' ', ' ', '\u00a0', '\n', '\t', '،', '\uFFFC'])).join(''));
    const trimmed = (s: string) => s.replace(/\s+/gu, ' ').replace(/[\s.!…]+$/u, '').trim();
    await owner.as(null, null, async (q) => {
      const rows = await q('select t, app.sentences(t) as cut from unnest($1::text[]) with ordinality as x(t, n) order by n', [texts]);
      expect(rows.map((r) => r.cut)).toEqual(texts.map((t) => sentencesIn(t).map(trimmed).filter((s) => s !== '')));
    });
  });

  it('reads on from the message the switch was turned on again at, and never what was written while it was off', async () => {
    await inChannel(async (q) => {
      const { channel } = await post(q, U.yousef, 'I will book the room.');
      const from = async () => (await q('select deputy_reads as reads, deputy_reads_after as after, last_number as last from conversation_channel where id = $1', [channel]))[0]!;
      const turn = (on: boolean) => q('select app.set_channel($1, $2, $3)', [P, channel, JSON.stringify({ deputyReads: on })]);
      await actAs(q, U.layla.id);
      // On from the start, and left on: it reads from the first message.
      await turn(true);
      expect(await from()).toMatchObject({ reads: true, after: 0 });
      await turn(false);
      await post(q, U.hana, 'Nobody reads this but us.');
      await actAs(q, U.layla.id);
      expect(await from()).toMatchObject({ reads: false, after: 0 });
      await turn(true);
      const on = await from();
      expect(on).toEqual({ reads: true, after: on.last, last: on.last });
      await post(q, U.hana, 'Read from here on.');
      await actAs(q, U.layla.id);
      expect(await from()).toEqual({ reads: true, after: on.last, last: Number(on.last) + 1 });
      expect(await refusal(q, 'update conversation_channel set deputy_reads_after = 0')).toBe('permission denied for table conversation_channel');
    });
  });

  it('is first the person’s whose words they are: "That’s right" marks the card, "Not a commitment" takes it from every list', async () => {
    await inChannel(async (q) => {
      const { proposal } = await yousefsCard(q);
      await actAs(q, U.yousef.id);
      await q('select app.say_right($1)', [proposal]);
      await q('select app.say_right($1)', [proposal]);
      await actAs(q, U.hana.id);
      expect(await q('select speaker_agreed, state from message_proposal where id = $1', [proposal])).toEqual([{ speaker_agreed: true, state: 'waiting' }]);
      await actAs(q, U.yousef.id);
      await q('select app.not_a_commitment($1)', [proposal]);
      for (const who of [U.yousef, U.layla, U.hana]) {
        await actAs(q, who.id);
        expect(await visible(q)).toEqual([]);
      }
      // A decision in their words is not theirs to mark.
      const m = await post(q, U.yousef, 'Decided: we keep one booking form.');
      await actAs(q, U.layla.id);
      const [decision] = await save(q, m.channel, [{ kind: 'decision', quotes: [{ messageId: m.id, words: 'Decided: we keep one booking form.' }] }]);
      await actAs(q, U.yousef.id);
      expect(await refusal(q, 'select app.say_right($1)', [decision!.id])).toBe('proposal not found');
    });
  });
});

describe('a record and its message', () => {
  it('are joined by a link both pages read, with the words kept as they stood, and ids alone in the audit trail', async () => {
    await owner.as(U.layla.id, ORG, async (q) => {
      await q("select set_config('app.today', $1, true)", [DAY]);
      const { message, proposal } = await yousefsCard(q);
      const audit = () => q('select action, subject_type, details from audit_event where project_id = $1 order by at, cmin::text::bigint', [P]);
      const before = (await audit()).length;
      const [settled] = await q(...settle({ proposal }, 'commitment', planId('his'), true));
      expect(settled!.id).toBe(proposal);
      const [link] = await q("select id, from_type, from_id, to_type, to_id, relation, created_by from record_link where from_type = 'message' and project_id = $1", [P]);
      expect(link).toEqual({ id: expect.any(String), from_type: 'message', from_id: message, to_type: 'plan_task', to_id: planId('his'), relation: 'became', created_by: U.layla.id });
      const written = (await audit()).slice(before);
      expect(written.map((r) => r.action)).toEqual(['record_link.link']);
      expect(JSON.stringify(written)).not.toMatch(/interface list|Thursday/);
      expect((await q('select state, record_type, record_id, record_made, waited_as, quotes from message_proposal where id = $1', [proposal]))[0]).toEqual({
        state: 'recorded', record_type: 'plan_task', record_id: planId('his'), record_made: true, waited_as: 'commitment', quotes: [{ messageId: message, words: PROMISE, personId: PEOPLE.yousef, on: DAY, records: [] }],
      });
      expect(await refusal(q, ...settle({ proposal }, 'commitment', planId('his')))).toBe('proposalSettled');
      // Straight from the message too, once for a message and a record.
      await q(...settle({ message }, 'task', planId('sdd')));
      expect(await refusal(q, ...settle({ message }, 'task', planId('sdd')))).toBe('alreadyLinked');
      // The words can be taken off the record; the record and the link stay.
      await q('select app.drop_quotes($1)', [proposal]);
      expect((await q('select state, quotes from message_proposal where id = $1', [proposal]))[0]).toEqual({ state: 'recorded', quotes: [] });
      expect(await count(q, "select count(*) as n from record_link where from_type = 'message' and from_id = $1", [message])).toBe(2);
    });
  });

  it('only with a record of the kind asked for, confirmed and of this project; and only through that function', async () => {
    await inChannel(async (q) => {
      const { id: message } = await post(q, U.yousef, SAYS);
      await actAs(q, U.layla.id);
      for (const [kind, record] of [
        ['risk', FIXTURE.issue], ['risk', FIXTURE.setAside], ['lesson', FIXTURE.risk('testing')], ['decision', FIXTURE.requestDecision], ['decision', planId('sdd')],
        ['task', FIXTURE.change], ['request', FIXTURE.sponsorDecision], ['task', uuidv7()], ['benefit', FIXTURE.benefit(1)],
      ] as const)
        expect([kind, await refusal(q, ...settle({ message }, kind, record))]).toEqual([kind, 'recordUnfit']);
      for (const [kind, record] of [['risk', FIXTURE.risk('testing')], ['issue', FIXTURE.issue], ['lesson', FIXTURE.lesson], ['decision', FIXTURE.sponsorDecision], ['request', FIXTURE.change], ['task', planId('sdd')]] as const)
        expect([kind, await refusal(q, ...settle({ message }, kind, record))]).toEqual([kind, null]);
      const link = (from: string, to: string, relation: string) =>
        refusal(q, 'insert into record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by) values (app.uuidv7(), $1, $2, $3, $4, $5, $6, $7, $8)', [
          ORG, P, from, from === 'message' ? message : planId('sdd'), to, to === 'message' ? message : FIXTURE.risk('annex'), relation, U.layla.id,
        ]);
      expect(await link('message', 'register_entry', 'became')).toBe('new row violates row-level security policy for table "record_link"');
      expect(await link('plan_task', 'message', 'relates')).toMatch(/check constraint/);
    });
    // Nor by the table's owner, as anything but what the message became.
    await owner.as(U.layla.id, ORG, async (q) => {
      const { message } = await yousefsCard(q);
      for (const [relation, type, id] of [['relates', 'plan_task', planId('sdd')], ['became', 'stakeholder', FIXTURE.stakeholder('salma')]])
        expect(
          await refusal(q, "insert into record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by) values (app.uuidv7(), $1, $2, 'message', $3, $4, $5, $6, $7)", [ORG, P, message, type, id, relation, U.layla.id]),
        ).toMatch(/check constraint/);
    });
  });

  it('is told only to who reads both ends: Omar reads the risk and no link, Yousef reads it once they are named on the risk', async () => {
    await inChannel(async (q) => {
      const { message } = await yousefsCard(q);
      const risk = FIXTURE.risk('integration');
      await q(...settle({ message }, 'risk', risk));
      const reads = async () => ({
        risk: (await q('select id from register_entry where id = $1', [risk])).length,
        links: await count(q, "select count(*) as n from record_link where from_type = 'message' or to_id = $1", [risk]),
        ends: (await q('select app.reads_link_end($1, $2, $3) as r', ['message', message, P]))[0]!.r,
      });
      for (const who of [U.layla, U.hana]) {
        await actAs(q, who.id);
        expect([who.name, await reads()]).toEqual([who.name, { risk: 1, links: 1, ends: true }]);
      }
      await actAs(q, U.omar.id);
      expect(await reads()).toEqual({ risk: 1, links: 0, ends: false });
      await actAs(q, U.yousef.id);
      expect(await reads()).toEqual({ risk: 0, links: 0, ends: true });
      await actAs(q, U.layla.id);
      await q('update register_entry set named_person_ids = array[$2::uuid] where id = $1', [risk, PEOPLE.yousef]);
      await actAs(q, U.yousef.id);
      expect(await reads()).toEqual({ risk: 1, links: 1, ends: true });
      for (const who of [U.faris, U.maha, U.noura, U.salma, U.rami, OBSERVER, GUESTS.team]) {
        await actAs(q, who.id);
        expect([who.name, await reads()]).toEqual([who.name, { risk: 0, links: 0, ends: false }]);
      }
    });
  });

  it('taken back, a card that waited waits again as it was, and a record made at once leaves nothing; only for a task or a link to a record the project held', async () => {
    await inChannel(async (q) => {
      const { message, proposal } = await yousefsCard(q);
      const task = await taskMade(q);
      await q(...settle({ proposal }, 'task', task, true));
      await undo(q, proposal);
      expect(await count(q, 'select count(*) as n from plan_task where id = $1', [task])).toBe(0);
      expect((await q('select state, kind, record_id, waited_as, fields from message_proposal where id = $1', [proposal]))[0]).toEqual({ state: 'waiting', kind: 'commitment', record_id: null, waited_as: null, fields: COMMITMENT });
      expect(await count(q, "select count(*) as n from record_link where from_type = 'message'")).toBe(0);
      expect(await refusal(q, ...undoing(proposal))).toBe('proposalSettled');
      const [direct] = await q(...settle({ message }, 'risk', FIXTURE.risk('testing')));
      await undo(q, direct!.id as string);
      expect(await count(q, 'select count(*) as n from register_entry where id = $1', [FIXTURE.risk('testing')])).toBe(1);
      expect(await visible(q)).toEqual([[proposal, 'waiting', 'commitment']]);
      const [made] = await q(...settle({ message }, 'risk', FIXTURE.risk('testing'), true));
      expect(await refusal(q, ...undoing(made!.id as string))).toBe('recordUnfit');
      // Put forward again by a person while it was recorded, one card is enough.
      const m = await post(q, U.hana, 'We should record this.');
      const first = await propose(q, m.id, 'task');
      await q(...settle({ proposal: first }, 'task', planId('sdd')));
      const second = (await q(...proposing(m.id, 'task', { title: 'x' }, { again: true })))[0]!.id;
      await undo(q, first);
      expect((await visible(q)).filter((r) => r[2] === 'task')).toEqual([[second, 'waiting', 'task']]);
    });
  });
});

describe('a card never outlives the words it rests on', () => {
  const DECIDED = 'Decided: the clinicians see the booking flow before the design review.';
  const BECAUSE = 'Because Dr Farouk failed the audit last week.';
  const card = async (q: Query, proposal: string) => (await q('select to_jsonb(p) as row from message_proposal p where id = $1', [proposal]))[0]?.row;
  const edit = (q: Query, message: string, words: string | null) => q('select app.edit_message($1, $2, null, null)', [message, words]);

  /** Hana's decision with the reason Deputy took from Yousef's message. */
  async function decided(q: Query): Promise<{ hanas: string; yousefs: string; channel: string; save: () => Promise<string | undefined> }> {
    const yousefs = await post(q, U.yousef, BECAUSE);
    const hanas = await post(q, U.hana, DECIDED);
    await actAs(q, U.layla.id);
    const read = { kind: 'decision' as const, quotes: [{ messageId: hanas.id, words: DECIDED }, { messageId: yousefs.id, words: BECAUSE, reason: true as const }], fields: { ...DECISION, reason: 'Dr Farouk failed the audit last week' } };
    return { hanas: hanas.id, yousefs: yousefs.id, channel: hanas.channel, save: async () => (await save(q, hanas.channel, [read]))[0]?.id as string | undefined };
  }

  it('a decision’s reason is one of the messages its card rests on, named as the reason with who said it: removed or edited out, before or after it is saved, the card goes', async () => {
    await inChannel(async (q) => {
      const { hanas, yousefs, save: read } = await decided(q);
      const saved = (await read())!;
      expect(await card(q, saved)).toMatchObject({
        messages: [yousefs, hanas],
        quotes: [
          { messageId: yousefs, words: BECAUSE, personId: PEOPLE.yousef, on: DAY, reason: true },
          { messageId: hanas, words: DECIDED, personId: PEOPLE.hana, on: DAY },
        ],
      });
      // The message that gives the reason does not say the thing, so it does not open as the card.
      expect(await q("select app.card_on($1, 'decision') as his, app.card_on($2, 'decision') as hers", [yousefs, hanas])).toEqual([{ his: null, hers: saved }]);
      // What he takes out of his words is nobody's to read or record.
      await actAs(q, U.yousef.id);
      await edit(q, yousefs, 'Because of the audit last week.');
      await actAs(q, U.layla.id);
      expect(await visible(q)).toEqual([]);
      expect(await read()).toBeUndefined();
      await actAs(q, U.yousef.id);
      await edit(q, yousefs, BECAUSE);
      await actAs(q, U.layla.id);
      expect(await read()).toEqual(expect.any(String));
      await q('select app.remove_message($1)', [yousefs]);
      expect(await visible(q)).toEqual([]);
      // Removed while Deputy was reading, its words are not saved either.
      expect(await read()).toBeUndefined();
      expect(await visible(q)).toEqual([]);
    });
  });

  it('a reason is saved only with the sentence that holds it', async () => {
    await inChannel(async (q) => {
      const { hanas, yousefs, channel } = await decided(q);
      const quotes = [{ messageId: hanas, words: DECIDED }];
      for (const wrong of [{ quotes, fields: { ...DECISION, reason: 'Dr Farouk failed the audit last week' } }, { quotes: [...quotes, { messageId: yousefs, words: BECAUSE, reason: true }], fields: { ...DECISION, reason: 'Dr Farouk is careless' } }])
        expect(await refusal(q, 'select * from app.save_proposals($1, $2)', [channel, JSON.stringify([{ kind: 'decision', ...wrong }])])).toBe('a reason is the words of a message');
    });
  });

  it('taken back, a card whose message was removed, or whose words were edited out of it since, is gone and does not wait', async () => {
    await inChannel(async (q) => {
      const removed = await yousefsCard(q);
      const task = await taskMade(q);
      await q(...settle({ proposal: removed.proposal }, 'commitment', task, true));
      await actAs(q, U.yousef.id);
      await q('select app.remove_message($1)', [removed.message]);
      await actAs(q, U.layla.id);
      // The words the record was made from are the managers' to keep; what the card would have saved is not.
      expect(await card(q, removed.proposal)).toMatchObject({ state: 'recorded', quotes: [expect.objectContaining({ words: PROMISE })], fields: null });
      await undo(q, removed.proposal);
      expect([await visible(q), await count(q, 'select count(*) as n from plan_task where id = $1', [task])]).toEqual([[], 0]);

      const edited = await yousefsCard(q);
      await q(...settle({ proposal: edited.proposal }, 'commitment', await taskMade(q), true));
      await actAs(q, U.yousef.id);
      await edit(q, edited.message, 'Never mind.');
      await actAs(q, U.layla.id);
      await undo(q, edited.proposal);
      expect(await visible(q)).toEqual([]);
    });
  });

  it('a photo left with no words takes the card that rested on them', async () => {
    await inChannel(async (q) => {
      await actAs(q, U.yousef.id);
      const [file, id] = [uuidv7(), uuidv7()];
      await q('select app.add_message_file($1, null, $2, $3, $4, $5, $6, $7, $8)', [P, file, 'photo', `${ORG}/${'c'.repeat(64)}`, 'c'.repeat(64), 'list.png', 9, 'image/png']);
      const [row] = await q('select * from app.post_message($1, null, $2, $3, null, $4, null, null)', [P, id, PROMISE, [file]]);
      const byYousef = await propose(q, id, 'risk', { title: 'The interface list may come late', description: null });
      await actAs(q, U.layla.id);
      await save(q, row!.channel_id as string, [{ kind: 'commitment', quotes: [{ messageId: id, words: PROMISE }] }]);
      await actAs(q, U.yousef.id);
      await edit(q, id, null);
      await actAs(q, U.layla.id);
      expect(await visible(q)).toEqual([]);
      expect(byYousef).toEqual(expect.any(String));
    });
  });

  it('what a colleague proposed follows the message: it holds the words as they are now and says that they changed, and goes when it says what the writer took out', async () => {
    await inChannel(async (q) => {
      const m = await post(q, U.hana, 'The penalty clause costs us 400,000 riyals. We should ask for a review.');
      await actAs(q, U.yousef.id);
      const figure = await propose(q, m.id, 'risk', { title: 'The penalty clause costs us 400,000 riyals', description: null });
      const review = await propose(q, m.id, 'task', { title: 'Ask for a review', place: { in: 'plan' } });
      await actAs(q, U.hana.id);
      await edit(q, m.id, 'We should ask for a review.');
      for (const who of [U.yousef, U.layla]) {
        await actAs(q, who.id);
        expect((await visible(q)).map((r) => r[0])).toEqual([review]);
        expect(await card(q, review)).toMatchObject({ changed: true, quotes: [{ messageId: m.id, words: 'We should ask for a review.', personId: PEOPLE.hana, on: DAY }] });
      }
      expect(figure).toEqual(expect.any(String));
      // Recorded and taken back, it follows what the message says by then.
      await actAs(q, U.layla.id);
      await q(...settle({ proposal: review }, 'task', planId('sdd')));
      await actAs(q, U.hana.id);
      await edit(q, m.id, 'We should ask for a review of the clause.');
      await actAs(q, U.layla.id);
      expect(await card(q, review)).toMatchObject({ state: 'recorded', quotes: [expect.objectContaining({ words: 'We should ask for a review.' })] });
      await undo(q, review);
      expect(await card(q, review)).toMatchObject({ state: 'waiting', changed: true, quotes: [expect.objectContaining({ words: 'We should ask for a review of the clause.' })] });
    });
  });

  it('Deputy’s card stands while every sentence it quotes is still one of its message’s, and says that the message was edited; nobody’s “that’s right” outlives an edit; else it goes, and what it said is read again', async () => {
    for (const [said, promise, around, inside] of [
      ['Hello. I will send the plan on Thursday, 18 March.', 'I will send the plan on Thursday, 18 March.', ['Hello all. I will send the plan on Thursday,  18 March!', 'I will send the plan on Thursday, 18 March\nSorry, make that Sunday.'], 'Hello. I will send the plan on Thursday, 25 March.'],
      ['مرحبًا. سأرسل الخطة يوم الخميس ١٨ مارس.', 'سأرسل الخطة يوم الخميس ١٨ مارس.', ['مرحبًا بالجميع. سأرسل الخطة يوم الخميس ١٨ مارس.', 'سأرسل الخطة يوم الخميس ١٨ مارس. أقصد الأحد.'], 'مرحبًا. قد أرسل الخطة يوم الخميس ١٨ مارس.'],
    ] as const)
      await inChannel(async (q) => {
        const m = await post(q, U.yousef, said);
        await actAs(q, U.layla.id);
        const fields = { ...COMMITMENT, title: promise, due: '2027-03-18', dateWords: 'on Thursday, 18 March' };
        const [saved] = await save(q, m.channel, [{ kind: 'commitment', quotes: [{ messageId: m.id, words: promise }], fields }]);
        const id = saved!.id as string;
        const quotes = [{ messageId: m.id, words: promise, personId: PEOPLE.yousef, on: DAY, records: [] }];
        expect(await card(q, id)).toMatchObject({ changed: false, quotes });
        for (const words of around) {
          await actAs(q, U.yousef.id);
          await q('select app.say_right($1)', [id]);
          await edit(q, m.id, words);
          // What else the message says is the message's to show, and no part of the card.
          expect([words, await card(q, id)]).toMatchObject([words, { state: 'waiting', changed: true, speaker_agreed: false, quotes, fields }]);
        }
        await edit(q, m.id, inside);
        await actAs(q, U.layla.id);
        expect([await visible(q), await toReadAgain(q, m.channel)]).toEqual([[], [[m.id, []]]]);
      });
  });

  it('an edit of the request takes the card of who agreed to it only with the sentence that asked: theirs is read again beside it', async () => {
    await inChannel(async (q) => {
      const ask = await post(q, U.hana, 'Mariam is away. Can you prepare the slides for the steering meeting?');
      const yes = await post(q, U.yousef, 'I am on it, you will have them tomorrow.', ask.id);
      await actAs(q, U.layla.id);
      const [saved] = await save(q, ask.channel, [{ kind: 'commitment', quotes: [{ messageId: ask.id, words: 'Can you prepare the slides for the steering meeting?', asked: true }, { messageId: yes.id, words: 'I am on it, you will have them tomorrow.' }] }]);
      await actAs(q, U.hana.id);
      await edit(q, ask.id, 'Can you prepare the slides for the steering meeting?');
      expect(await card(q, saved!.id as string)).toMatchObject({ state: 'waiting', changed: true });
      await edit(q, ask.id, 'Can you prepare something for the meeting?');
      await actAs(q, U.layla.id);
      expect([await visible(q), await toReadAgain(q, ask.channel)]).toEqual([[], [[ask.id, [yes.id]], [yes.id, [ask.id]]]]);
    });
  });

  it('a name that a colleague put on a card of their own takes it, with its capital, once it is edited out', async () => {
    await inChannel(async (q) => {
      const m = await post(q, U.hana, 'Will is off sick, so nobody will take the call list. We should find someone.');
      await actAs(q, U.yousef.id);
      const [named, plain] = [await propose(q, m.id, 'task', { title: 'Take over the call list from Will' }), await propose(q, m.id, 'risk', { title: 'Nobody will take the call list', description: null })];
      await actAs(q, U.hana.id);
      await edit(q, m.id, 'A colleague is off, so nobody will take the call list. Someone should.');
      await actAs(q, U.layla.id);
      expect((await visible(q)).map((r) => r[0])).toEqual([plain]);
      expect(named).toEqual(expect.any(String));
    });
  });

  it('taken back, a card says that its message was edited while it was recorded; one whose sentence went does not wait, and is read again', async () => {
    await inChannel(async (q) => {
      const { message, channel, proposal } = await yousefsCard(q);
      await q(...settle({ proposal }, 'commitment', await taskMade(q), true));
      await actAs(q, U.yousef.id);
      await edit(q, message, `${SAYS} My mother has surgery on that day.`);
      await actAs(q, U.layla.id);
      const quotes = [{ messageId: message, words: PROMISE, personId: PEOPLE.yousef, on: DAY, records: [] }];
      expect(await card(q, proposal)).toMatchObject({ state: 'recorded', quotes });
      await undo(q, proposal);
      expect(await card(q, proposal)).toMatchObject({ state: 'waiting', changed: true, fields: COMMITMENT, quotes });
      expect(await toReadAgain(q, channel)).toEqual([]);

      await q(...settle({ proposal }, 'commitment', await taskMade(q), true));
      await actAs(q, U.yousef.id);
      await edit(q, message, 'I will send the list of interfaces by Thursday.');
      await actAs(q, U.layla.id);
      // The managers keep the words it was made from.
      expect(await card(q, proposal)).toMatchObject({ state: 'recorded', quotes, fields: null });
      expect(await toReadAgain(q, channel)).toEqual([]);
      await undo(q, proposal);
      expect([await visible(q), await toReadAgain(q, channel)]).toEqual([[], [[message, []]]]);
    });
  });

  it('the words taken off a record are off the whole row, and do not come back when the record is taken back', async () => {
    await inChannel(async (q) => {
      const { channel, proposal } = await yousefsCard(q);
      const task = await taskMade(q);
      await q(...settle({ proposal }, 'commitment', task, true));
      await q('select app.drop_quotes($1)', [proposal]);
      const row = await card(q, proposal);
      expect(row).toMatchObject({ state: 'recorded', record_id: task, quotes: [], fields: null, waited_as: null });
      expect(JSON.stringify(row)).not.toMatch(/interface|Thursday/);
      await undo(q, proposal);
      expect(await visible(q)).toEqual([]);
      // Nor do they come back by being read again, which a manager who took them off did not ask for.
      expect(await toReadAgain(q, channel)).toEqual([]);
    });
  });
});

describe('a sentence that names a record', () => {
  const MARK = '\uFFFC';
  const [DESIGN, BUILD] = [planId('sdd'), planId('ux')];
  const edit = (q: Query, message: string, words: string, names: string[]) => q('select app.edit_message($1, $2, null, $3)', [message, words, tasks(names)]);
  const kept = async (q: Query, proposal: string) => (await q('select state, quotes, changed from message_proposal where id = $1', [proposal]))[0];
  const named = (id: string) => ({ type: 'plan_task', id });
  const SAID = [
    { words: `I will finish ${MARK} by Thursday.`, title: 'Finish the design document', around: 'Hello. ' },
    { words: `سأنهي ${MARK} يوم الخميس.`, title: 'إنهاء وثيقة التصميم', around: 'مرحبًا. ' },
  ];

  it('keeps which it was, on a card and on a record, however either was made', async () => {
    for (const { words, title } of SAID)
      await inChannel(async (q) => {
        const said = `${MARK}: ${words.slice(0, -1)}، ${MARK}.`;
        const m = await post(q, U.yousef, `${MARK} ${MARK}\n${said}`, null, uuidv7(), [BUILD, BUILD, BUILD, DESIGN, BUILD]);
        const whole = `${MARK} ${MARK}\n${said}`;
        const his = await propose(q, m.id, 'risk', { title });
        await actAs(q, U.layla.id);
        const [saved] = await save(q, m.channel, [{ kind: 'commitment', quotes: [{ messageId: m.id, words: said, before: 2 }] }]);
        const [byHand] = await q(...settle({ message: m.id }, 'decision', FIXTURE.sponsorDecision));
        const quote = { messageId: m.id, personId: PEOPLE.yousef, on: DAY };
        expect((await kept(q, saved!.id as string))!.quotes).toEqual([{ ...quote, words: said, records: [BUILD, DESIGN, BUILD].map(named) }]);
        for (const id of [his, byHand!.id as string]) expect((await kept(q, id))!.quotes).toEqual([{ ...quote, words: whole, records: [BUILD, BUILD, BUILD, DESIGN, BUILD].map(named) }]);
      });
  });

  it('names its records to who reads the channel, and to nobody else', async () => {
    await inChannel(async (q) => {
      const m = await post(q, U.yousef, SAID[0]!.words, null, uuidv7(), [DESIGN]);
      const seen = async (who: { id: string }) => (await actAs(q, who.id), (await q('select app.message_records($1) as r', [m.id]))[0]!.r);
      for (const who of [U.layla, U.hana, U.yousef]) expect(await seen(who)).toEqual([named(DESIGN)]);
      for (const who of OUTSIDE) expect([who.name, await seen(who)]).toEqual([who.name, []]);
    });
  });

  it('is another sentence once the task it names is another: what waits on it goes, and a record keeps the one it was made from', async () => {
    for (const { words, title } of SAID)
      await inChannel(async (q) => {
        const m = await post(q, U.yousef, words, null, uuidv7(), [DESIGN]);
        await actAs(q, U.hana.id);
        await propose(q, m.id, 'risk', { title });
        await actAs(q, U.layla.id);
        const quotes = [{ messageId: m.id, words }];
        await save(q, m.channel, [{ kind: 'commitment', quotes }]);
        const [byHand] = await q(...settle({ message: m.id }, 'decision', FIXTURE.sponsorDecision));
        const before = await kept(q, byHand!.id as string);
        expect((await visible(q)).map((r) => r[1]).sort()).toEqual(['recorded', 'waiting', 'waiting']);

        await actAs(q, U.yousef.id);
        await edit(q, m.id, words, [BUILD]);
        await actAs(q, U.layla.id);
        expect((await visible(q)).map((r) => r[0])).toEqual([byHand!.id]);
        expect(await kept(q, byHand!.id as string)).toEqual(before);
        expect(await toReadAgain(q, m.channel)).toEqual([[m.id, []]]);
        // It is another promise, and is put forward as one.
        const [again] = await save(q, m.channel, [{ kind: 'commitment', quotes }]);
        expect((await kept(q, again!.id as string))!.quotes).toMatchObject([{ records: [named(BUILD)] }]);
      });
  });

  it('stands while its message still names what it did, whatever is named besides; taken back after that changed, its card does not wait', async () => {
    for (const { words, title, around } of SAID)
      await inChannel(async (q) => {
        const m = await post(q, U.yousef, words, null, uuidv7(), [DESIGN]);
        await actAs(q, U.hana.id);
        const hers = await propose(q, m.id, 'risk', { title });
        await actAs(q, U.layla.id);
        const [saved] = await save(q, m.channel, [{ kind: 'commitment', quotes: [{ messageId: m.id, words }] }]);
        const deputys = saved!.id as string;
        await actAs(q, U.yousef.id);
        await edit(q, m.id, `${around}${words} ${MARK}`, [DESIGN, BUILD]);
        await actAs(q, U.layla.id);
        expect(await kept(q, deputys)).toMatchObject({ state: 'waiting', changed: true, quotes: [{ words, records: [named(DESIGN)] }] });
        expect(await kept(q, hers)).toMatchObject({ state: 'waiting', changed: true, quotes: [{ words: `${around}${words} ${MARK}`, records: [named(DESIGN), named(BUILD)] }] });

        await q(...settle({ proposal: deputys }, 'commitment', await taskMade(q), true));
        await q(...settle({ proposal: hers }, 'decision', FIXTURE.sponsorDecision));
        await actAs(q, U.yousef.id);
        await edit(q, m.id, `${around}${words} ${MARK}`, [BUILD, DESIGN]);
        await actAs(q, U.layla.id);
        for (const id of [deputys, hers]) {
          expect(await kept(q, id)).toMatchObject({ state: 'recorded' });
          await undo(q, id);
        }
        expect(await visible(q)).toEqual([]);
      });
  });

  it('is two promises where two sentences differ in nothing but the task they name, each recorded on its own, the first of them first', async () => {
    for (const { words } of SAID)
      await inChannel(async (q) => {
        const m = await post(q, U.yousef, `${words} ${words}`, null, uuidv7(), [DESIGN, BUILD]);
        await actAs(q, U.layla.id);
        const read = [1, 0].map((before): Read => ({ kind: 'commitment', quotes: [{ messageId: m.id, words, before }] }));
        const saved = await save(q, m.channel, read);
        expect(saved).toHaveLength(2);
        const [second, first] = saved.map((x) => x.id as string) as [string, string];
        for (const [id, task] of [[first, DESIGN], [second, BUILD]] as const) expect((await kept(q, id))!.quotes).toMatchObject([{ words, records: [named(task)] }]);
        expect(await q("select app.card_on($1, 'commitment') as id", [m.id])).toEqual([{ id: first }]);
        await q(...settle({ proposal: first }, 'commitment', await taskMade(q), true));
        expect(await q("select app.card_on($1, 'commitment') as id", [m.id])).toEqual([{ id: second }]);
        // One on record is not put forward again, and is not the other.
        expect(await save(q, m.channel, read)).toEqual([]);
        await q('select app.dismiss_proposal($1)', [second]);
        expect(await save(q, m.channel, read)).toEqual([]);
        await q(...settle({ message: m.id }, 'commitment', await taskMade(q), true, { again: true }));
      });
  });
});

describe('“Undo”', () => {
  it('deletes the task and keeps no copy of it, as deleting one on the plan does for a day; one changed since is refused', async () => {
    for (const [said, promise] of [[SAYS, PROMISE], ['القسم الخامس نصفه مكتوب. سأرسل قائمة الواجهات يوم الخميس.', 'سأرسل قائمة الواجهات يوم الخميس.']] as const)
      // As the owner, who alone reads what is deleted.
      await owner.as(U.layla.id, ORG, async (q) => {
        const m = await post(q, U.yousef, said);
        await actAs(q, U.layla.id);
        const [saved] = await save(q, m.channel, [{ kind: 'commitment', quotes: [{ messageId: m.id, words: promise }] }]);
        const id = saved!.id as string;
        const task = await taskMade(q, promise);
        await q(...settle({ proposal: id }, 'commitment', task, true));
        for (const version of [null, 2]) expect(await refusal(q, 'select app.undo_record($1, $2, $3)', [P, id, version])).toBe('version_conflict');
        const trashed = () => count(q, "select count(*) as n from plan_trash where saved::text like '%' || $1 || '%'", [promise]);
        await undo(q, id);
        expect([await count(q, 'select count(*) as n from plan_task where id = $1', [task]), await trashed()]).toEqual([0, 0]);
        expect(await q('select state, record_id from message_proposal where id = $1', [id])).toEqual([{ state: 'waiting', record_id: null }]);
        await q('select app.delete_tasks($1, $2)', [P, JSON.stringify([{ id: await taskMade(q, promise), version: 1 }])]);
        expect(await trashed()).toBe(1);
      });
  });
});

describe('what Deputy reads again', () => {
  const edit = (q: Query, message: string, words: string) => q('select app.edit_message($1, $2, null, null)', [message, words]);

  it('is told to the managers alone, once the change is as old as the wait, and never of what was written before its switch was turned on again; nobody reads it on the message', async () => {
    await inChannel(async (q) => {
      const { message, channel } = await yousefsCard(q);
      await actAs(q, U.yousef.id);
      await edit(q, message, 'I will send the list of interfaces by Thursday.');
      const told = async (who: { id: string }, wait = 0) => (await actAs(q, who.id), await toReadAgain(q, channel, wait));
      for (const who of [U.layla, U.hana]) expect([who.name, await told(who), await told(who, 5)]).toEqual([who.name, [[message, []]], []]);
      for (const who of [U.yousef, ...OUTSIDE]) expect([who.name, await told(who)]).toEqual([who.name, []]);
      for (const who of [U.layla, U.yousef]) {
        await actAs(q, who.id);
        expect(await refusal(q, 'select deputy_reads_again from message')).toMatch(/permission denied/);
        expect(await refusal(q, 'update message set deputy_reads_again = null')).toMatch(/permission denied/);
        expect(await refusal(q, 'select app.read_again($1, $2, $2)', [channel, [message]])).toMatch(/permission denied/);
      }
      await actAs(q, U.layla.id);
      for (const on of [false, true]) {
        await q('select app.set_channel($1, $2, $3)', [P, channel, JSON.stringify({ deputyReads: on })]);
        expect([on, await toReadAgain(q, channel)]).toEqual([on, []]);
      }
    });
    // Changed while the switch is off, it is not marked at all.
    for (const [on, marked] of [[true, []], [false, null]] as const)
      await owner.as(U.layla.id, ORG, async (q) => {
        const { message, channel } = await yousefsCard(q);
        await q('select app.set_channel($1, $2, $3)', [P, channel, JSON.stringify({ deputyReads: on })]);
        await actAs(q, U.yousef.id);
        await edit(q, message, 'Never mind.');
        expect([on, await q('select deputy_reads_again from message where id = $1', [message])]).toEqual([on, [{ deputy_reads_again: marked }]]);
      });
  });

  it('is what a change took a card of, whoever made it: another’s message removed, and not one whose own message is gone', async () => {
    await inChannel(async (q) => {
      const ask = await post(q, U.hana, 'Can you send the interface list?');
      const yes = await post(q, U.yousef, 'Yes, I will send it by Thursday.', ask.id);
      const agreed = () => save(q, ask.channel, [{ kind: 'commitment', quotes: [{ messageId: ask.id, words: 'Can you send the interface list?', asked: true }, { messageId: yes.id, words: 'Yes, I will send it by Thursday.' }] }]);
      await actAs(q, U.layla.id);
      expect(await agreed()).toHaveLength(1);
      await q('select app.remove_message($1)', [ask.id]);
      expect(await toReadAgain(q, ask.channel)).toEqual([[yes.id, [ask.id]]]);
      await q('select app.remove_message($1)', [yes.id]);
      expect(await toReadAgain(q, ask.channel)).toEqual([]);
    });
  });

  it('is done once Deputy answered of the message as it is; what it answered of a message changed meanwhile is not kept, and is asked again', async () => {
    await inChannel(async (q) => {
      const { message, channel } = await yousefsCard(q);
      const say = async (who: { id: string }, words: string) => (await actAs(q, who.id), await edit(q, message, words), await actAs(q, U.layla.id));
      const read = (words: string, how: object) => save(q, channel, [{ kind: 'commitment', quotes: [{ messageId: message, words }] }], how);
      await say(U.yousef, 'I will send the list of interfaces by Thursday.');
      const first = await marks(q, [message]);
      // The sentence it quotes is still there, and "next week" was added while it read.
      await say(U.yousef, 'I will send the list of interfaces by Thursday. Of next week.');
      expect(await read('I will send the list of interfaces by Thursday.', { sent: first, again: [message] })).toEqual([]);
      expect(await toReadAgain(q, channel)).toEqual([[message, []]]);
      expect(await read('I will send the list of interfaces by Thursday.', { sent: await marks(q, [message]), again: [message] })).toHaveLength(1);
      expect(await toReadAgain(q, channel)).toEqual([]);

      // So is what is new, and changed while it is read for the first time, another's words that it answers included.
      const hers = await post(q, U.hana, 'The slides are late.');
      const his = await post(q, U.yousef, 'I am on it.');
      const sent = await marks(q, [hers.id, his.id]);
      await actAs(q, U.hana.id);
      await edit(q, hers.id, 'The slides are very late.');
      await actAs(q, U.layla.id);
      const slides: Read = { kind: 'commitment', quotes: [{ messageId: hers.id, words: 'The slides are late.', asked: true }, { messageId: his.id, words: 'I am on it.' }] };
      expect(await save(q, channel, [slides], { sent })).toEqual([]);
      expect(await toReadAgain(q, channel)).toEqual([[hers.id, [his.id]], [his.id, [hers.id]]]);
      // Nothing answered of them, they are read all the same; and a manager marks no message of another channel.
      expect(await save(q, channel, [], { sent: await marks(q, [hers.id, his.id]), again: [hers.id, his.id, uuidv7()] })).toEqual([]);
      expect(await toReadAgain(q, channel)).toEqual([]);
    });
  });

  it('is every message changed while Deputy read it, though it had nothing to say of it, with those that answer it: it may hold a promise by now', async () => {
    await inChannel(async (q) => {
      const plan = await post(q, U.yousef, 'The load test plan is nearly there.');
      const ask = await post(q, U.hana, 'How is the vendor?');
      const yes = await post(q, U.yousef, 'Yes.', ask.id);
      const gone = await post(q, U.hana, 'Never mind this one.');
      await actAs(q, U.layla.id);
      const sent = await marks(q, [plan.id, ask.id, yes.id, gone.id]);
      const read = () => save(q, plan.channel, [], { sent });
      expect([await read(), await toReadAgain(q, plan.channel)]).toEqual([[], []]);
      await actAs(q, U.yousef.id);
      await edit(q, plan.id, 'I will send the load test plan by Thursday.');
      await actAs(q, U.hana.id);
      await edit(q, ask.id, 'Will you call the vendor by Thursday?');
      await q('select app.remove_message($1)', [gone.id]);
      await actAs(q, U.layla.id);
      expect([await read(), await toReadAgain(q, plan.channel)]).toEqual([[], [[plan.id, [ask.id]], [ask.id, [plan.id]], [yes.id, [plan.id, ask.id].sort()]]]);
      // Read again as they stand, they are done.
      expect(await save(q, plan.channel, [], { sent: await marks(q, [plan.id, ask.id, yes.id]), again: [plan.id, ask.id, yes.id] })).toEqual([]);
      expect(await toReadAgain(q, plan.channel)).toEqual([]);
    });
  });
});

describe('one thing never gets two records', () => {
  const links = async (q: Query, record: string) => (await q("select from_id from record_link where from_type = 'message' and to_id = $1 order by from_id", [record])).map((r) => r.from_id);

  it('a card that waits is settled by its own id alone, whoever put it forward: pressed on the message, which it was not shown with, the record is refused by name', async () => {
    await inChannel(async (q) => {
      const deputys = await yousefsCard(q);
      for (const kind of ['commitment', 'task'])
        for (const made of [true, false]) expect([kind, made, await refusal(q, ...settle({ message: deputys.message }, kind, planId('his'), made))]).toEqual([kind, made, 'cardWaits']);
      expect(await visible(q)).toEqual([[deputys.proposal, 'waiting', 'commitment']]);
      // Another kind of thing is not what waits.
      expect(await refusal(q, ...settle({ message: deputys.message }, 'risk', FIXTURE.risk('testing')))).toBeNull();
      const [settled] = await q(...settle({ proposal: deputys.proposal }, 'commitment', planId('his'), true));
      expect(settled!.id).toBe(deputys.proposal);

      const m = await post(q, U.yousef, 'I will call the vendor by Thursday.');
      const mine = await propose(q, m.id, 'commitment', COMMITMENT);
      // A person’s stands for the whole message, and a commitment and a task are one thing.
      for (const again of [false, true]) expect(await refusal(q, ...proposing(m.id, 'task', {}, { again }))).toBe('alreadyProposed');
      await actAs(q, U.layla.id);
      expect(await refusal(q, ...settle({ message: m.id }, 'task', planId('sdd'), true))).toBe('cardWaits');
      await q(...settle({ proposal: mine }, 'task', planId('sdd'), true));
      // Taken back, it waits as what it was put forward as.
      await undo(q, mine);
      expect((await visible(q)).filter((r) => r[0] === mine)).toEqual([[mine, 'waiting', 'commitment']]);
    });
  });

  it('two promises in one message, and Deputy read one: said to be another, the second is recorded or put forward with the message’s own words, and the card goes on waiting', async () => {
    const words = 'I will send the test plan by Thursday. I will book the hall by Sunday.';
    await inChannel(async (q) => {
      const ask = await post(q, U.hana, 'Who sends the test plan?');
      const m = await post(q, U.yousef, words, ask.id);
      await actAs(q, U.layla.id);
      const [plan] = await save(q, m.channel, [{ kind: 'commitment', quotes: [{ messageId: ask.id, words: 'Who sends the test plan?', asked: true }, { messageId: m.id, words: 'I will send the test plan by Thursday.' }] }]);
      const [{ mark }] = (await q('select app.words_mark(messages) as mark from message_proposal where id = $1', [plan!.id])) as [{ mark: string }];
      const [hall] = await q(...settle({ message: m.id }, 'commitment', planId('his'), true, { again: true }));
      expect((await q('select origin, messages, quotes, waited_as from message_proposal where id = $1', [hall!.id]))[0]).toMatchObject({ origin: 'person', messages: [m.id], quotes: [{ messageId: m.id, words }], waited_as: null });
      expect((await visible(q)).sort()).toEqual([[plan!.id, 'waiting', 'commitment'], [hall!.id, 'recorded', 'commitment']].sort());
      await undo(q, hall!.id as string);
      expect(await visible(q)).toEqual([[plan!.id, 'waiting', 'commitment']]);
      // The sheet that showed the card sends the card's mark, of both its messages: as good, while neither changed.
      expect(await refusal(q, ...settle({ message: m.id }, 'task', planId('sdd'), false, { again: true, mark }))).toBeNull();
      await actAs(q, U.yousef.id);
      expect(await refusal(q, ...proposing(m.id, 'task'))).toBe('alreadyProposed');
      expect(await refusal(q, ...proposing(m.id, 'task', { title: 'Book the hall' }, { again: true, mark }))).toBeNull();
      await actAs(q, U.hana.id);
      await q('select app.edit_message($1, $2, null, null)', [ask.id, 'Who sends the test plan? Yousef?']);
      expect(await refusal(q, ...settle({ message: m.id }, 'risk', FIXTURE.risk('testing'), false, { again: true, mark }))).toBe('messageChanged');
    });
  });

  it('a message recorded once is refused by name a second time, to the managers and to who would propose it, unless they say it is another', async () => {
    await inChannel(async (q) => {
      const m = await post(q, U.yousef, 'I will book the room by Thursday, and print the handouts.');
      await actAs(q, U.layla.id);
      await q(...settle({ message: m.id }, 'commitment', planId('his'), true));
      await actAs(q, U.hana.id);
      for (const kind of ['commitment', 'task']) expect([kind, await refusal(q, ...settle({ message: m.id }, kind, planId('sdd'), true))]).toEqual([kind, 'alreadyRecorded']);
      // Another kind of record is another thing; so is a link to what the project holds, which makes nothing.
      expect(await refusal(q, ...settle({ message: m.id }, 'risk', FIXTURE.risk('testing'), true))).toBeNull();
      await actAs(q, U.yousef.id);
      for (const kind of ['commitment', 'task']) expect(await refusal(q, ...proposing(m.id, kind))).toBe('alreadyRecorded');
      // Yousef cannot open the risk, so nothing tells him that there is one.
      expect(await refusal(q, ...proposing(m.id, 'issue', { title: 'The room may be taken' }))).toBeNull();
      await actAs(q, U.hana.id);
      expect(await refusal(q, ...settle({ message: m.id }, 'commitment', planId('sdd'), true, { again: true }))).toBeNull();
    });
  });

  it('a record deleted on its own page is one no more: its message is recorded, or put forward, again', async () => {
    await inChannel(async (q) => {
      const { message, proposal } = await yousefsCard(q);
      const [first] = await q("insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values (app.uuidv7(), $1, $2, 1024, 'Send the interface list', 5, $3) returning id", [ORG, P, U.layla.id]);
      await q(...settle({ proposal }, 'commitment', first!.id as string, true));
      expect(await refusal(q, ...settle({ message }, 'commitment', planId('sdd'), true))).toBe('alreadyRecorded');
      await q("select app.delete_tasks($1, (select jsonb_agg(jsonb_build_object('id', id, 'version', version)) from plan_task where id = $2))", [P, first!.id]);
      const [second] = await q(...settle({ message }, 'commitment', await taskMade(q), true));
      await undo(q, second!.id as string);
      await actAs(q, U.yousef.id);
      const his = await propose(q, message, 'commitment');
      await actAs(q, U.layla.id);
      expect(await refusal(q, ...settle({ proposal: his }, 'commitment', planId('sdd'), true))).toBeNull();
    });
    // The managers read every record, so for them the message is that record until the task is gone; then they put it forward again too.
    for (const who of [U.layla, U.hana])
      await inChannel(async (q) => {
        const { message, proposal } = await yousefsCard(q);
        const [task] = await q("insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values (app.uuidv7(), $1, $2, 1024, 'Send the interface list', 5, $3) returning id", [ORG, P, U.layla.id]);
        await q(...settle({ proposal }, 'commitment', task!.id as string, true));
        await actAs(q, who.id);
        expect([who.name, await refusal(q, ...proposing(message, 'commitment'))]).toEqual([who.name, 'alreadyRecorded']);
        await q("select app.delete_tasks($1, (select jsonb_agg(jsonb_build_object('id', id, 'version', version)) from plan_task where id = $2))", [P, task!.id]);
        expect([who.name, await refusal(q, ...proposing(message, 'commitment'))]).toEqual([who.name, null]);
      });
  });

  it('two promises in two sentences of a message are two cards, and recording one leaves the other; in one sentence they are one', async () => {
    await inChannel(async (q) => {
      const m = await post(q, U.yousef, 'I will book the room by Thursday. I will print the handouts.');
      await actAs(q, U.layla.id);
      const [room, print] = await save(q, m.channel, ['I will book the room by Thursday.', 'I will print the handouts.'].map((words) => ({ kind: 'commitment' as const, quotes: [{ messageId: m.id, words }] })));
      await q(...settle({ proposal: room!.id as string }, 'commitment', planId('his'), true));
      expect((await visible(q)).sort()).toEqual([[room!.id, 'recorded', 'commitment'], [print!.id, 'waiting', 'commitment']].sort());
      expect(await refusal(q, ...settle({ proposal: print!.id as string }, 'commitment', planId('sdd'), true))).toBeNull();

      const ask = await post(q, U.hana, 'Can you send the minutes and book the hall?');
      const yes = await post(q, U.yousef, 'Yes, both.', ask.id);
      await actAs(q, U.layla.id);
      const of = (stop: string): Read => ({ kind: 'commitment', quotes: [{ messageId: ask.id, words: 'Can you send the minutes and book the hall?', asked: true }, { messageId: yes.id, words: `Yes, both${stop}` }] });
      const both = await save(q, ask.channel, [of('.'), of('.')]);
      expect(both).toHaveLength(1);
      await q(...settle({ proposal: both[0]!.id as string }, 'commitment', planId('his'), true));
      // A full stop makes no other promise of one.
      expect(await save(q, ask.channel, [of('.'), of('')])).toEqual([]);
    });
  });

  it('a record is linked to every message its card rests on, and undone or read without its words it stays one with them', async () => {
    await inChannel(async (q) => {
      const why = await post(q, U.hana, 'They open early.');
      const m = await post(q, U.yousef, 'Decided: the tablets come on Sunday.');
      await actAs(q, U.layla.id);
      const [saved] = await save(q, m.channel, [{ kind: 'decision', quotes: [{ messageId: m.id, words: 'Decided: the tablets come on Sunday.' }, { messageId: why.id, words: 'They open early.', reason: true }], fields: { ...DECISION, reason: 'They open early.' } }]);
      const id = saved!.id as string;
      await q(...settle({ proposal: id }, 'task', planId('his')));
      expect(await links(q, planId('his'))).toEqual([why.id, m.id].sort());
      await q('select app.drop_quotes($1)', [id]);
      expect((await q('select messages from message_proposal where id = $1', [id]))[0]!.messages).toEqual([why.id, m.id]);
      await undo(q, id);
      expect(await links(q, planId('his'))).toEqual([]);
    });
  });

  it('a card can be recorded as another kind, the same words having given a card of that kind too, waiting or set aside; and those words then give no second record', async () => {
    for (const dismissed of [false, true])
      await inChannel(async (q) => {
        const m = await post(q, U.yousef, 'I will move the review to Thursday.');
        await actAs(q, U.layla.id);
        const quotes = [{ messageId: m.id, words: 'I will move the review to Thursday.' }];
        const [promise, choice] = await save(q, m.channel, [{ kind: 'commitment', quotes }, { kind: 'decision', quotes }]);
        if (dismissed) await q('select app.dismiss_proposal($1)', [choice!.id]);
        expect(await refusal(q, ...settle({ proposal: promise!.id as string }, 'decision', FIXTURE.sponsorDecision, true))).toBeNull();
        expect(await visible(q)).toEqual([[promise!.id, 'recorded', 'decision']]);
        await undo(q, promise!.id as string).catch(() => undefined);
      });
  });

  it('undone, a link goes alone: a record another manager made from one of the same messages keeps its link, its words and its own undoing', async () => {
    await inChannel(async (q) => {
      const ask = await post(q, U.hana, 'Can you print the booking flow?');
      const yes = await post(q, U.yousef, 'Yes, by Thursday.', ask.id);
      await actAs(q, U.layla.id);
      const [card] = await save(q, ask.channel, [{ kind: 'decision', quotes: [{ messageId: ask.id, words: 'Can you print the booking flow?' }, { messageId: yes.id, words: 'Yes, by Thursday.' }] }]);
      const task = await taskMade(q);
      const [laylas] = await q(...settle({ message: ask.id }, 'task', task, true));
      await actAs(q, U.hana.id);
      await q(...settle({ proposal: card!.id as string }, 'commitment', task));
      expect(await links(q, task)).toEqual([ask.id, yes.id].sort());
      // Made from the message, and since linked to by someone else: it is not taken away under them.
      await actAs(q, U.layla.id);
      expect(await refusal(q, ...undoing(laylas!.id as string))).toBe('changedElsewhere');
      await actAs(q, U.hana.id);
      await undo(q, card!.id as string);
      expect(await links(q, task)).toEqual([ask.id]);
      await actAs(q, U.layla.id);
      expect((await q('select state, quotes from message_proposal where id = $1', [laylas!.id]))[0]).toEqual({ state: 'recorded', quotes: [expect.objectContaining({ words: 'Can you print the booking flow?' })] });
      await undo(q, laylas!.id as string);
      expect(await links(q, task)).toEqual([]);
    });
  });

  it('a press sent again is the same press: no second record and no second proposal, and its id is the presser’s alone', async () => {
    await inChannel(async (q) => {
      const m = await post(q, U.yousef, 'We should record this.');
      const press = uuidv7();
      const first = (await q(...proposing(m.id, 'lesson', { title: 'x' }, { press })))[0]!.id;
      expect((await q(...proposing(m.id, 'lesson', { title: 'x' }, { press })))[0]!.id).toBe(first);
      await actAs(q, U.hana.id);
      expect(await refusal(q, ...proposing(m.id, 'risk', { title: 'x' }, { press }))).toMatch(/message_proposal_press_idx/);
      const recording = uuidv7();
      await q(...settle({ message: m.id }, 'commitment', planId('his'), true, { press: recording }));
      expect(await refusal(q, ...settle({ message: m.id }, 'commitment', planId('sdd'), true, { press: recording, again: true }))).toMatch(/message_proposal_press_idx/);
    });
  });

  it('a message changed since the sheet was filled from it is refused by name, however little of it changed; what is recorded is what was read', async () => {
    await inChannel(async (q) => {
      const { message, proposal } = await yousefsCard(q);
      const mark = (await q('select app.words_mark(array[$1::uuid]) as mark', [message]))[0]!.mark as string;
      expect(mark).toMatch(/^[0-9a-f]{64}$/);
      await actAs(q, U.yousef.id);
      await q('select app.edit_message($1, $2, null, null)', [message, `${SAYS} Or not.`]);
      expect(await refusal(q, ...proposing(message, 'lesson', {}, { mark }))).toBe('messageChanged');
      await actAs(q, U.layla.id);
      for (const from of [{ message }, { proposal }]) expect([from, await refusal(q, ...settle(from, 'commitment', planId('his'), true, { again: true, mark }))]).toEqual([from, 'messageChanged']);
      expect(await refusal(q, ...settle({ proposal }, 'commitment', planId('his'), true))).toBeNull();
      // Nobody outside the channel gets a mark that says anything of it: theirs is the mark of no message at all.
      for (const who of OUTSIDE) {
        await actAs(q, who.id);
        expect([who.name, (await q('select app.words_mark(array[$1::uuid]) = app.words_mark($2) as same', [message, []]))[0]!.same]).toEqual([who.name, true]);
      }
    });
  });

  it('a card keeps its messages in the channel’s order, whatever the devices’ clocks said', async () => {
    await inChannel(async (q) => {
      const ask = await post(q, U.hana, 'Can you print the booking flow?', null, uuidv7(Date.now() + 60_000));
      const yes = await post(q, U.yousef, 'Yes, by Thursday.', ask.id);
      expect(ask.id > yes.id).toBe(true);
      await actAs(q, U.layla.id);
      const [card] = await save(q, ask.channel, [{ kind: 'commitment', quotes: [{ messageId: yes.id, words: 'Yes, by Thursday.' }, { messageId: ask.id, words: 'Can you print the booking flow?' }] }]);
      expect((await q('select messages from message_proposal where id = $1', [card!.id]))[0]!.messages).toEqual([ask.id, yes.id]);
    });
  });
});

describe('Deputy’s runs', () => {
  it('are about a channel, one for the same messages, and read only by who reads the channel: a guest made a co-manager reads none of them', async () => {
    await inChannel(async (q) => {
      const { channel } = await yousefsCard(q);
      const job = (key: string) =>
        refusal(q, "insert into job (id, org_id, kind, subject_id, requested_by, payload) values (app.uuidv7(), $1, 'propose_from_conversation', $2, $3, $4)", [ORG, channel, U.layla.id, JSON.stringify({ key, from: 1, to: 1 })]);
      expect(await job('1:1')).toBeNull();
      expect(await job('1:1')).toMatch(/job_propose_from_conversation_key_idx/);
      expect(await job('1:2')).toBeNull();
      // What a run did is written by its own function alone: nobody writes such a row by hand, or puts another task's on a channel.
      const log = (task: string, type: string, id: string, by: string | null) =>
        refusal(q, "insert into assistant_action (id, org_id, project_id, task, subject_type, subject_id, requested_by, model, prompt_version, input_key, status, proposal, kept, dropped) values (app.uuidv7(), $1, $2, $3, $4, $5, $6, 'hand-written', 'v1', repeat('a', 64), 'succeeded', '{\"upto\": 1}', 2, 1)", [ORG, P, task, type, id, by]);
      for (const by of [U.layla.id, null]) expect(await log('propose_from_conversation', 'conversation_channel', channel, by)).toMatch(/row-level security/);
      expect(await log('draft_registers', 'conversation_channel', channel, U.layla.id)).toMatch(/assistant_action_3ga/);
      const [run] = await q("select id from job where kind = 'propose_from_conversation' and payload->>'key' = '1:1'");
      const RUN = JSON.stringify({ status: 'succeeded', model: 'hand-written', promptVersion: 'v1', inputKey: 'a'.repeat(64), kept: 2, dropped: 1, usage: { inputTokens: 10 }, proposal: { upto: 1 } });
      const wrote = (who: { id: string }) => actAs(q, who.id).then(() => refusal(q, 'select app.log_conversation_run($1, $2)', [run!.id, RUN]));
      // The person it ran as, and nobody else; and once, however often the run was tried.
      for (const who of [U.hana, U.yousef, GUESTS.coManager, GUESTS.manager, U.omar, U.faris]) expect([who.name, await wrote(who)]).toEqual([who.name, 'job not found']);
      for (let i = 0; i < 2; i++) expect(await wrote(U.layla)).toBeNull();
      const actions = () => count(q, "select count(*) as n from assistant_action where task = 'propose_from_conversation'");
      const runs = async () => (await q('select payload from app.conversation_runs($1)', [channel])).length;
      for (const [who, sees] of [[U.layla, [1, 2]], [U.hana, [1, 2]], [U.yousef, [0, 0]], [GUESTS.coManager, [0, 0]], [GUESTS.manager, [0, 0]], [U.omar, [0, 0]], [U.faris, [0, 0]]] as const) {
        await actAs(q, who.id);
        expect([who.name, [await actions(), await runs()]]).toEqual([who.name, sees]);
      }
    });
  });

  it('say neither who opened the page nor when: a run’s row holds the project’s day and no person, and so do its id and those of the cards it saved', async () => {
    await inChannel(async (q) => {
      const { channel, proposal } = await yousefsCard(q);
      await q("insert into job (id, org_id, kind, subject_id, requested_by, payload) values ($1, $2, 'propose_from_conversation', $3, $4, $5)", [uuidv7(), ORG, channel, U.layla.id, JSON.stringify({ key: '1:1', from: 1, to: 1, language: 'ar' })]);
      await q("select app.log_conversation_run((select id from job where kind = 'propose_from_conversation'), $1)", [JSON.stringify({ status: 'succeeded', kept: 1, dropped: 0, model: 'a-model', promptVersion: 'a-prompt', inputKey: 'c'.repeat(64) })]);
      await actAs(q, U.hana.id);
      const [{ row, day }] = (await q("select to_jsonb(a) as row, date_trunc('day', now(), p.time_zone) as day from assistant_action a join project p on p.id = a.project_id where a.task = 'propose_from_conversation'")) as [{ row: Record<string, unknown>; day: Date }];
      expect(row).toMatchObject({ requested_by: null, status: 'succeeded', kept: 1 });
      expect(new Date(row.created_at as string)).toEqual(new Date(day));
      expect(uuidv7Time(row.id as string)).toBe(new Date(day).getTime());
      // The job itself is Layla's alone, as every job is; its runs, for either manager, are their state and what they read.
      expect(await count(q, "select count(*) as n from job where kind = 'propose_from_conversation'")).toBe(0);
      expect(await q('select * from app.conversation_runs($1)', [channel])).toEqual([{ status: 'queued', payload: { key: '1:1', from: 1, to: 1 } }]);
      // A card's id is random: its first digits are no time.
      await actAs(q, U.yousef.id);
      expect(await q("select id from message_proposal where substring(id::text from 15 for 1) = '4'")).toEqual([{ id: proposal }]);
    });
  });

  it('every kind a message becomes is known to the database', async () => {
    await owner.as(null, null, async (q) => {
      const [{ d }] = (await q("select pg_get_constraintdef(oid) as d from pg_constraint where conname = 'message_proposal_kind_check'")) as [{ d: string }];
      expect([...d.matchAll(/'([a-z]+)'::text/g)].map((m) => m[1])).toEqual([...RECORD_KINDS]);
    });
  });
});

describe('what goes with what', () => {
  it('a message removed takes what waits on it, and leaves a record with the words it was made from; an edit takes Deputy’s card when its words are gone', async () => {
    await inChannel(async (q) => {
      const { message, channel, proposal } = await yousefsCard(q);
      await actAs(q, U.hana.id);
      const byHana = await propose(q, message, 'risk');
      const [recorded] = await q(...settle({ message }, 'decision', FIXTURE.sponsorDecision, true));
      await actAs(q, U.yousef.id);
      const edit = (words: string) => q('select app.edit_message($1, $2, null, null)', [message, words]);
      await edit(`${SAYS} Or before.`);
      await actAs(q, U.layla.id);
      expect((await visible(q)).map((r) => r[0]).sort()).toEqual([proposal, byHana, recorded!.id].sort());
      await actAs(q, U.yousef.id);
      await edit('I will send the interface list on Sunday.');
      await actAs(q, U.layla.id);
      expect((await visible(q)).map((r) => r[0]).sort()).toEqual([byHana, recorded!.id].sort());
      // Edited, a sentence is new words, and can be read again.
      expect(await save(q, channel, [{ kind: 'commitment', quotes: [{ messageId: message, words: 'I will send the interface list on Sunday.' }] }])).toEqual([{ id: expect.any(String), kind: 'commitment' }]);
      await actAs(q, U.yousef.id);
      await q('select app.remove_message($1)', [message]);
      await actAs(q, U.hana.id);
      expect(await q('select id, state, quotes from message_proposal')).toEqual([{ id: recorded!.id, state: 'recorded', quotes: [{ messageId: message, words: SAYS, personId: PEOPLE.yousef, on: DAY, records: [] }] }]);
      expect(await count(q, "select count(*) as n from record_link where from_type = 'message' and from_id = $1", [message])).toBe(1);
      expect(await refusal(q, ...proposing(message, 'task'))).toBe('messageRemoved');
    });
  });

  it('a link from a message is taken off only by who reads the message: a guest given the managers’ role deletes none, with a condition or without one', async () => {
    await inChannel(async (q) => {
      const { message } = await yousefsCard(q);
      const risk = FIXTURE.risk('testing');
      const [kept] = await q(...settle({ message }, 'risk', risk));
      for (const who of [GUESTS.manager, GUESTS.coManager]) {
        await actAs(q, who.id);
        expect([who.name, (await q('with gone as (delete from record_link returning from_type) select from_type from gone')).filter((r) => r.from_type === 'message')]).toEqual([who.name, []]);
        await q('savepoint blind');
        await q('delete from record_link');
        await actAs(q, U.layla.id);
        expect((await q('select state, quotes from message_proposal where id = $1', [kept!.id]))[0]).toMatchObject({ state: 'recorded', quotes: [{ messageId: message }] });
        expect(await count(q, "select count(*) as n from record_link where from_type = 'message' and to_id = $1", [risk])).toBe(1);
        await q('rollback to savepoint blind');
      }
    });
  });

  it('a link taken off by hand takes the kept words with it; a task deleted keeps them while its deletion can be undone, and no longer', async () => {
    await inChannel(async (q) => {
      const { message, proposal } = await yousefsCard(q);
      await q(...settle({ message }, 'risk', FIXTURE.risk('testing')));
      expect((await visible(q)).length).toBe(2);
      await q("delete from record_link where from_type = 'message' and to_id = $1", [FIXTURE.risk('testing')]);
      expect(await visible(q)).toEqual([[proposal, 'waiting', 'commitment']]);

      const task = uuidv7();
      await q("insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values ($1, $2, $3, 999999, 'Send the interface list', 1, $4)", [task, ORG, P, U.layla.id]);
      await q(...settle({ proposal }, 'commitment', task, true));
      const [{ trash }] = (await q('select app.delete_tasks($1, $2) as trash', [P, JSON.stringify([{ id: task, version: 1 }])])) as [{ trash: string }];
      expect(await count(q, "select count(*) as n from record_link where from_type = 'message'")).toBe(0);
      expect(await visible(q)).toEqual([[proposal, 'recorded', 'commitment']]);
      await q('select * from app.restore_tasks($1)', [trash]);
      expect(await count(q, "select count(*) as n from record_link where from_type = 'message' and to_id = $1", [task])).toBe(1);
      expect(await visible(q)).toEqual([[proposal, 'recorded', 'commitment']]);
    });
    // The trash is emptied a day later, by the next deletion in the organisation.
    await owner.as(U.layla.id, ORG, async (q) => {
      const { proposal } = await yousefsCard(q);
      const task = uuidv7();
      await q("insert into plan_task (id, org_id, project_id, position, name, duration, created_by) values ($1, $2, $3, 999999, 'Send the interface list', 1, $4)", [task, ORG, P, U.layla.id]);
      await q(...settle({ proposal }, 'commitment', task, true));
      await q('select app.delete_tasks($1, $2)', [P, JSON.stringify([{ id: task, version: 1 }])]);
      await q("update plan_trash set deleted_at = now() - interval '2 days' where project_id = $1", [P]);
      await q('delete from plan_trash where project_id = $1', [P]);
      expect((await q('select state, quotes, messages from message_proposal where id = $1', [proposal]))[0]).toEqual({ state: 'dismissed', quotes: [], messages: [] });
    });
  });

  it('live updates say that what waits changed, by ids alone', async () => {
    const listener = new pg.Client({ connectionString: roleUrl('app', TEST_DB) });
    await listener.connect();
    const heard: string[] = [];
    listener.on('notification', (n) => heard.push(n.payload ?? ''));
    await listener.query('listen almodeer_talk');
    try {
      let card = { message: '', channel: '', proposal: '' };
      await app.commitAs(U.layla.id, ORG, async (q) => void (card = await yousefsCard(q)));
      await listener.query('select 1');
      const event = { org: ORG, project: P, channel: card.channel };
      expect(heard.map((h) => talkEvent(h))).toEqual([event, { ...event, proposal: true }]);
      heard.length = 0;
      await app.commitAs(U.yousef.id, ORG, (q) => q('select app.not_a_commitment($1)', [card.proposal]));
      await listener.query('select 1');
      expect(heard.map((h) => JSON.parse(h))).toEqual([{ ...event, proposal: true }]);
    } finally {
      await listener.end();
      await owner.commitAs(null, null, (q) => q('delete from conversation_channel where project_id = $1', [P]));
    }
  });

  it('an archived project takes no proposal, record, mark or undoing from anyone; deleted, it takes every row', async () => {
    let card = { message: '', channel: '', proposal: '' };
    let recorded = '';
    await app.commitAs(U.layla.id, ORG, async (q) => {
      await q("select set_config('app.today', $1, true)", [DAY]);
      card = await yousefsCard(q);
      recorded = (await q(...settle({ message: card.message }, 'risk', FIXTURE.risk('testing'))))[0]!.id as string;
    });
    await owner.commitAs(null, null, (q) => q("update project set phase = 'closing' where id = $1", [P]));
    await app.commitAs(U.layla.id, ORG, (q) => q("select set_config('app.today', $2, true), app.archive_project($1, 'Closed for the test.', '{}'::jsonb)", [P, DAY]));
    const writes: [{ id: string; name: string }, [string, unknown[]][]][] = [
      [U.layla, [
        proposing(card.message, 'task'), ['select * from app.save_proposals($1, $2)', [card.channel, '[]']], ['select app.dismiss_proposal($1)', [card.proposal]],
        settle({ message: card.message }, 'task', planId('sdd')), settle({ proposal: card.proposal }, 'commitment', planId('sdd')), undoing(recorded), ['select app.drop_quotes($1)', [recorded]],
      ]],
      [U.yousef, [['select app.say_right($1)', [card.proposal]], ['select app.not_a_commitment($1)', [card.proposal]], proposing(card.message, 'task')]],
    ];
    for (const [who, calls] of writes)
      await app.as(who.id, ORG, async (q) => {
        for (const [sql, params] of calls) expect([who.name, sql, await refusal(q, sql, params)]).toEqual([who.name, sql, 'projectArchived']);
        expect([who.name, (await visible(q)).length]).toEqual([who.name, who === U.layla ? 2 : 1]);
      });
    await owner.as(null, null, async (q) => expect(await refusal(q, 'update message_proposal set project_id = project_id where project_id = $1', [P])).toBe('projectArchived'));
    await app.commitAs(U.faris.id, ORG, (q) => q("select set_config('app.today', '2034-03-11', true), app.request_project_deletion($1, 'Past its keeping period.')", [P]));
    await app.commitAs(null, null, (q) => q("select file_key from app.delete_project($1, '2034-04-10')", [P]));
    await owner.as(null, null, async (q) => {
      expect(await count(q, 'select count(*) as n from message_proposal where project_id = $1', [P])).toBe(0);
      expect(await count(q, 'select count(*) as n from record_link where project_id = $1', [P])).toBe(0);
    });
  });
});
