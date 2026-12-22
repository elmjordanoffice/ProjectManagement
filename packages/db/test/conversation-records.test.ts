/**
 * What is said in the project conversation becomes a record (migration 0113; docs/conversation.md sections 6,
 * 8, 9, 12 and 13), at the database, by direct SQL as the app role, for every role:
 *
 * - who reads a proposal, and that every write of one is a function that decides who may;
 * - what Deputy read is saved only when its words stand in the message, a commitment only when the person who
 *   said it owes it, and the same words once;
 * - a record's link to its message is written by one function, read by whoever reads both ends, and by nobody
 *   else, with nothing said about there being more;
 * - what goes when a message, a link, a task or the project goes.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RECORD_KINDS, RECORD_LIMITS, talkEvent, uuidv7, uuidv7Time } from '@almodeer/domain';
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

async function post(q: Query, who: { id: string }, words: string, replyTo: string | null = null, id = uuidv7()): Promise<{ id: string; channel: string }> {
  await actAs(q, who.id);
  const [row] = await q('select * from app.post_message($1, null, $2, $3, $4, null, null, null)', [P, id, words, replyTo]);
  return { id, channel: row!.channel_id as string };
}

const COMMITMENT = { title: 'Send the interface list', ownerPersonId: PEOPLE.yousef, due: '2027-03-11', dateWords: 'by Thursday', waits: { who: 'manager' }, place: null };
const DECISION = { question: 'When do the clinicians see the booking flow?', context: null, decideBy: null, taskId: null, involved: [], chosen: 'Before the design review', reason: null, decided: true };

interface Read {
  kind: 'commitment' | 'decision';
  quotes: { messageId: string; words: string }[];
  /** The words a decision's reason was taken from, and their message. */
  reason?: { messageId: string; words: string };
  /** The words of other messages that Deputy's wording holds, and which of them its title took. */
  drawn?: { messageId: string; words: string; took?: string[] }[];
  /** What people made of the same message that is about something else. */
  beside?: string[];
  /** Digests of what this one is called by that another in the same words is not. */
  apart?: string[];
  /** Digests of the words of Deputy's own title, where it gave way. */
  titleKey?: string[];
  fields?: object;
  why?: string;
}
/** What Deputy read, saved by its job as the person acting: with the marks of the messages as they were sent, and those that were read again. */
const save = (q: Query, channel: string, read: Read[], { sent = {}, again = [] }: { sent?: Record<string, string>; again?: string[] } = {}) =>
  q('select id, kind from app.save_proposals($1, $2, $3, $4)', [
    channel,
    JSON.stringify(read.map((r) => ({ fields: r.kind === 'commitment' ? COMMITMENT : DECISION, why: 'Yousef says what they will send and when.', ...r }))),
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
        { kind: 'commitment', quotes: [{ messageId: hanas.id, words: 'Decided' }], fields: { ...COMMITMENT, ownerPersonId: PEOPLE.hana } },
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
        ['undo', ['select * from app.undo_record($1, $2)', [P, proposal]]],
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
      for (const sql of ["update message_proposal set state = 'dismissed'", 'delete from message_proposal', `insert into message_proposal (id, org_id, project_id, channel_id, kind, state, words_key) values (app.uuidv7(), '${ORG}', '${P}', '${channel}', 'task', 'dismissed', repeat('a', 64))`])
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
      expect(await q('select kind, state, origin, proposed_by, proposed_on::text as proposed_on, messages, quotes, fields, why, speaker_person_id from message_proposal order by id')).toEqual([
        {
          kind: 'lesson', state: 'waiting', origin: 'person', proposed_by: U.yousef.id, proposed_on: DAY, messages: [m.id],
          quotes: [{ messageId: m.id, words: 'The booking form should have been tested with clinicians earlier.', personId: PEOPLE.hana, on: DAY }],
          fields: { title: 'Test the booking form with clinicians earlier' }, why: null, speaker_person_id: null,
        },
        // What was said elsewhere is said by the person quoted, on the day they said it.
        expect.objectContaining({ kind: 'request', quotes: [{ messageId: '01a2309f-0000-7000-8000-00000000f001', words: 'Could the portal show it?', personId: PEOPLE.khalid, on: '2027-03-08' }] }),
      ]);
      expect(await refusal(q, ...proposing(m.id, 'risk', { description: 'x'.repeat(RECORD_LIMITS.fieldsLength) }))).toBe('proposalTooLong');
      // Set aside by a manager, it holds a key and nothing else, and nobody reads it; its proposer may set aside their own.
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

  it('set aside, a row holds its project, its kind and the key of its words, and no word, person, message or day', async () => {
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
          id: expect.any(String), org_id: ORG, project_id: P, channel_id: channel, kind: 'commitment', state: 'dismissed', words_key: expect.stringMatching(/^[0-9a-f]{64}$/),
          origin: null, proposed_by: null, proposed_on: null, messages: [], quotes: [], fields: null, why: null, title_key: null, speaker_person_id: null, speaker_agreed: false,
          record_type: null, record_id: null, record_made: false, waited_as: null, changed: false, press_id: null,
        });
        expect(await refusal(q, "update message_proposal set why = 'x' where project_id = $1", [P])).toMatch(/message_proposal_emptied/);
      });
      expect(await audit()).toBe(before);
    } finally {
      await owner.commitAs(null, null, (q) => q('delete from conversation_channel where project_id = $1', [P]));
    }
  });
});

describe('what Deputy read', () => {
  it('is saved only when its words stand in a message of the channel, word for word, and a commitment only when the person who said them owes it', async () => {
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
          { kind: 'decision', quotes: [{ messageId: y.id, words: 'Section 5 is half written.' }, { messageId: h.id, words: 'before Sunday' }] },
        ]),
      ).toEqual([]);
      expect(await visible(q)).toEqual([]);
      // Agreed in a reply, both messages are its words, and the person who agreed owes it.
      const ask = await post(q, U.layla, 'Can we see the list by Sunday?');
      const yes = await post(q, U.yousef, 'Yes, on Sunday.', ask.id);
      await actAs(q, U.layla.id);
      const saved = await save(q, y.channel, [one(y.id, PROMISE), { kind: 'commitment', quotes: [{ messageId: yes.id, words: 'Yes, on Sunday.' }, { messageId: ask.id, words: 'Can we see the list by Sunday?' }] }]);
      expect(saved.map((r) => r.kind)).toEqual(['commitment', 'commitment']);
      const [agreed] = await q('select quotes, speaker_person_id, speaker_agreed, why, messages from message_proposal where id = $1', [saved[1]!.id]);
      expect(agreed).toEqual({
        quotes: [
          { messageId: ask.id, words: 'Can we see the list by Sunday?', personId: PEOPLE.layla, on: DAY },
          { messageId: yes.id, words: 'Yes, on Sunday.', personId: PEOPLE.yousef, on: DAY },
        ],
        speaker_person_id: PEOPLE.yousef, speaker_agreed: false, why: 'Yousef says what they will send and when.', messages: expect.arrayContaining([ask.id, yes.id]),
      });
      // Only the two kinds, from one message or two, five at most.
      for (const wrong of [[{ ...one(y.id, PROMISE), kind: 'risk' }], [{ ...one(y.id, PROMISE), quotes: [] }], Array.from({ length: 6 }, () => one(y.id, PROMISE))])
        expect(await refusal(q, 'select * from app.save_proposals($1, $2)', [y.channel, JSON.stringify(wrong)])).toMatch(/^(Deputy proposes commitments and decisions|five proposals at most)/);
    });
  });

  it('is not saved for the same words again, waiting, recorded, set aside or put forward by a person; nor when the channel’s switch is off', async () => {
    await inChannel(async (q) => {
      const { message, channel, proposal } = await yousefsCard(q);
      const again = (kind: Read['kind'] = 'commitment', words = PROMISE) => save(q, channel, [{ kind, quotes: [{ messageId: message, words }] }]);
      expect(await again()).toEqual([]);
      // Spaces and accents aside, the same words are the same words; another sentence is another reading.
      await q('select app.dismiss_proposal($1)', [proposal]);
      expect(await again()).toEqual([]);
      const [other] = await again('commitment', 'I will send the interface list');
      await q(...settle({ proposal: other!.id as string }, 'task', planId('his')));
      expect([await again('commitment', 'I will send the interface list'), await again('decision', 'I will send the interface list')]).toEqual([[], []]);
      // A person's card, waiting or set aside, stands for the whole message.
      const said = await post(q, U.hana, 'I will book the room, and I will print the handouts.');
      const byHana = await propose(q, said.id, 'commitment');
      const hanas = (words: string) => save(q, channel, [{ kind: 'commitment', quotes: [{ messageId: said.id, words }], fields: { ...COMMITMENT, ownerPersonId: PEOPLE.hana } }]);
      await actAs(q, U.layla.id);
      expect(await hanas('I will book the room')).toEqual([]);
      await q('select app.dismiss_proposal($1)', [byHana]);
      expect(await hanas('I will book the room')).toEqual([]);
      const third = await post(q, U.yousef, 'I will call the vendor today.');
      await actAs(q, U.layla.id);
      await q(`select app.set_channel($1, $2, '{"deputyReads": false}')`, [P, channel]);
      expect(await save(q, channel, [{ kind: 'commitment', quotes: [{ messageId: third.id, words: 'I will call the vendor today.' }] }])).toEqual([]);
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
      const audit = () => q('select action, subject_type, details from audit_event where project_id = $1 order by id', [P]);
      const before = (await audit()).length;
      const [settled] = await q(...settle({ proposal }, 'commitment', planId('his'), true));
      expect(settled!.id).toBe(proposal);
      const [link] = await q("select id, from_type, from_id, to_type, to_id, relation, created_by from record_link where from_type = 'message' and project_id = $1", [P]);
      expect(link).toEqual({ id: expect.any(String), from_type: 'message', from_id: message, to_type: 'plan_task', to_id: planId('his'), relation: 'became', created_by: U.layla.id });
      const written = (await audit()).slice(before);
      expect(written.map((r) => r.action)).toEqual(['record_link.link']);
      expect(JSON.stringify(written)).not.toMatch(/interface list|Thursday/);
      expect((await q('select state, record_type, record_id, record_made, waited_as, quotes from message_proposal where id = $1', [proposal]))[0]).toEqual({
        state: 'recorded', record_type: 'plan_task', record_id: planId('his'), record_made: true, waited_as: 'commitment', quotes: [{ messageId: message, words: PROMISE, personId: PEOPLE.yousef, on: DAY }],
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
      await q(...settle({ proposal }, 'task', planId('his'), true));
      expect(await q('select * from app.undo_record($1, $2)', [P, proposal])).toEqual([{ record_id: planId('his'), made: true }]);
      expect((await q('select state, kind, record_id, waited_as, fields from message_proposal where id = $1', [proposal]))[0]).toEqual({ state: 'waiting', kind: 'commitment', record_id: null, waited_as: null, fields: COMMITMENT });
      expect(await count(q, "select count(*) as n from record_link where from_type = 'message'")).toBe(0);
      expect(await refusal(q, 'select * from app.undo_record($1, $2)', [P, proposal])).toBe('proposalSettled');
      const [direct] = await q(...settle({ message }, 'risk', FIXTURE.risk('testing')));
      expect(await q('select * from app.undo_record($1, $2)', [P, direct!.id])).toEqual([{ record_id: FIXTURE.risk('testing'), made: false }]);
      expect(await visible(q)).toEqual([[proposal, 'waiting', 'commitment']]);
      const [made] = await q(...settle({ message }, 'risk', FIXTURE.risk('testing'), true));
      expect(await refusal(q, 'select * from app.undo_record($1, $2)', [P, made!.id])).toBe('recordUnfit');
      // Put forward again by a person while it was recorded, one card is enough.
      const m = await post(q, U.hana, 'We should record this.');
      const first = await propose(q, m.id, 'task');
      await q(...settle({ proposal: first }, 'task', planId('sdd')));
      const second = (await q(...proposing(m.id, 'task', { title: 'x' }, { again: true })))[0]!.id;
      await q('select * from app.undo_record($1, $2)', [P, first]);
      expect((await visible(q)).filter((r) => r[2] === 'task')).toEqual([[second, 'waiting', 'task']]);
    });
  });
});

describe('a card never outlives the words it rests on', () => {
  const DECIDED = 'Decided: the clinicians see the booking flow before the design review.';
  const BECAUSE = 'Because Dr Farouk failed the audit last week.';
  const card = async (q: Query, proposal: string) => (await q('select to_jsonb(p) as row from message_proposal p where id = $1', [proposal]))[0]?.row;
  const undo = (q: Query, proposal: string) => q('select * from app.undo_record($1, $2)', [P, proposal]);
  const edit = (q: Query, message: string, words: string | null) => q('select app.edit_message($1, $2, null, null)', [message, words]);

  /** Hana's decision with the reason Deputy took from Yousef's message. */
  async function decided(q: Query): Promise<{ hanas: string; yousefs: string; channel: string; save: () => Promise<string | undefined> }> {
    const yousefs = await post(q, U.yousef, BECAUSE);
    const hanas = await post(q, U.hana, DECIDED);
    await actAs(q, U.layla.id);
    const read = { kind: 'decision' as const, quotes: [{ messageId: hanas.id, words: DECIDED }], reason: { messageId: yousefs.id, words: 'Dr Farouk failed the audit last week' }, fields: { ...DECISION, reason: 'Dr Farouk failed the audit last week' } };
    return { hanas: hanas.id, yousefs: yousefs.id, channel: hanas.channel, save: async () => (await save(q, hanas.channel, [read]))[0]?.id as string | undefined };
  }

  it('a decision’s reason is one of the messages its card rests on, named as the reason with who said it: removed or edited out, before or after it is saved, the card goes', async () => {
    await inChannel(async (q) => {
      const { hanas, yousefs, save: read } = await decided(q);
      const saved = (await read())!;
      expect(await card(q, saved)).toMatchObject({
        messages: [yousefs, hanas],
        quotes: [
          { messageId: hanas, words: DECIDED, personId: PEOPLE.hana, on: DAY },
          { messageId: yousefs, words: 'Dr Farouk failed the audit last week', personId: PEOPLE.yousef, on: DAY, reason: true },
        ],
      });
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

  it('the messages Deputy’s wording took a word from are ones its card rests on, named as such with who said them: any of them removed or edited out, before or after it is saved, the card goes', async () => {
    const asked = 'Shall we drop the Jeddah clinic, since Mariam is in hospital and Dr Farouk failed the audit?';
    for (const take of ['his, removed', 'his, edited', 'hers, removed'] as const)
      await inChannel(async (q) => {
        const his = await post(q, U.yousef, `Morning all. ${asked}`);
        const hers = await post(q, U.hana, 'Mariam called from the hospital.');
        const yes = await post(q, U.layla, 'Yes, decided: we do that today.', his.id);
        const read: Read = {
          kind: 'decision', quotes: [{ messageId: yes.id, words: 'Yes, decided: we do that today.' }], fields: { ...DECISION, question: 'Does the Jeddah clinic go, with Mariam in hospital?', chosen: 'Drop it' },
          drawn: [{ messageId: his.id, words: asked }, { messageId: hers.id, words: 'Mariam called from the hospital.' }],
        };
        const [saved] = await save(q, yes.channel, [read]);
        expect(await card(q, saved!.id as string)).toMatchObject({
          messages: [his.id, hers.id, yes.id],
          quotes: [
            { messageId: yes.id, words: 'Yes, decided: we do that today.', personId: PEOPLE.layla, on: DAY },
            { messageId: his.id, words: asked, personId: PEOPLE.yousef, on: DAY, drawn: true },
            { messageId: hers.id, words: 'Mariam called from the hospital.', personId: PEOPLE.hana, on: DAY, drawn: true },
          ],
        });
        // A message that lent it a word does not say the thing, so it does not open as the card.
        expect(await q("select app.card_on($1, 'decision') as his, app.card_on($2, 'decision') as hers, app.card_on($3, 'decision') as yes", [his.id, hers.id, yes.id])).toEqual([{ his: null, hers: null, yes: saved!.id }]);
        if (take === 'his, edited') {
          await actAs(q, U.yousef.id);
          await edit(q, his.id, 'Morning all. Shall we drop the Jeddah clinic?');
          await actAs(q, U.layla.id);
        } else await q('select app.remove_message($1)', [take === 'his, removed' ? his.id : hers.id]);
        expect([take, await visible(q)]).toEqual([take, []]);
        expect([take, await save(q, yes.channel, [read])]).toEqual([take, []]);
        // Without those words, it is the card of what Layla said, and set aside its key is that of her words alone.
        const [plain] = await save(q, yes.channel, [{ ...read, drawn: [] }]);
        await q('select app.dismiss_proposal($1)', [plain!.id]);
        expect(await save(q, yes.channel, [read])).toEqual([]);
      });
  });

  it('a reason is saved only with the message that holds it, and says no more than its words there', async () => {
    await inChannel(async (q) => {
      const { hanas, yousefs, channel } = await decided(q);
      const one = { kind: 'decision', quotes: [{ messageId: hanas, words: DECIDED }], why: 'It is stated as decided.' };
      const reason = { messageId: yousefs, words: 'Dr Farouk failed the audit last week' };
      for (const wrong of [{ ...one, fields: { ...DECISION, reason: reason.words } }, { ...one, reason, fields: DECISION }, { ...one, reason, fields: { ...DECISION, reason: 'Dr Farouk is careless' } }])
        expect(await refusal(q, 'select * from app.save_proposals($1, $2)', [channel, JSON.stringify([wrong])])).toBe('a reason is the words of a message');
    });
  });

  it('taken back, a card whose message was removed, or whose words were edited out of it since, is gone and does not wait', async () => {
    await inChannel(async (q) => {
      const removed = await yousefsCard(q);
      await q(...settle({ proposal: removed.proposal }, 'commitment', planId('his'), true));
      await actAs(q, U.yousef.id);
      await q('select app.remove_message($1)', [removed.message]);
      await actAs(q, U.layla.id);
      // The words the record was made from are the managers' to keep; what the card would have saved is not.
      expect(await card(q, removed.proposal)).toMatchObject({ state: 'recorded', quotes: [expect.objectContaining({ words: PROMISE })], fields: null, why: null });
      expect(await undo(q, removed.proposal)).toEqual([{ record_id: planId('his'), made: true }]);
      expect(await visible(q)).toEqual([]);

      const edited = await yousefsCard(q);
      await q(...settle({ proposal: edited.proposal }, 'commitment', planId('his'), true));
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

  it('Deputy’s card stands while its promise is still said, holds the message’s words of now, and says that they changed: the words of a day that are gone go, and nobody’s “that’s right” outlives what it was said of', async () => {
    for (const [said, promise, dateWords, more, moved, gone] of [
      ['Hello. I will send the plan on Thursday, 18 March.', 'I will send the plan on Thursday', 'on Thursday, 18 March', 'Hello all. I will send the plan on Thursday,  18 March.', 'Hello all. I will send the plan on Thursday, 25 March.', 'I may send the plan on Thursday.'],
      ['مرحبًا. سأرسل الخطة يوم الخميس ١٨ مارس.', 'سأرسل الخطة يوم الخميس', 'يوم الخميس ١٨ مارس', 'مرحبًا بالجميع. سأرسل الخطة يوم الخميس 18 مارس.', 'مرحبًا بالجميع. سأرسل الخطة يوم الخميس ٢٥ مارس.', 'قد أرسل الخطة يوم الخميس.'],
    ] as const)
      await inChannel(async (q) => {
        const m = await post(q, U.yousef, said);
        await actAs(q, U.layla.id);
        const fields = { ...COMMITMENT, title: promise, due: '2027-03-18', dateWords };
        const [saved] = await save(q, m.channel, [{ kind: 'commitment', quotes: [{ messageId: m.id, words: promise }], fields }]);
        const id = saved!.id as string;
        const now = (words: string) => [{ messageId: m.id, words, quoted: promise, personId: PEOPLE.yousef, on: DAY }];
        await actAs(q, U.yousef.id);
        await q('select app.say_right($1)', [id]);
        await edit(q, m.id, more);
        expect(await card(q, id)).toMatchObject({ changed: true, speaker_agreed: false, quotes: now(more), fields });
        await edit(q, m.id, moved);
        expect(await card(q, id)).toMatchObject({ changed: true, quotes: now(moved), fields: { ...fields, due: null, dateWords: null } });
        expect(JSON.stringify(await card(q, id))).not.toMatch(/18 March|١٨ مارس|2027-03-18/);
        // It goes with the promise itself, and the message is read again.
        await edit(q, m.id, gone);
        await actAs(q, U.layla.id);
        expect([await visible(q), await toReadAgain(q, m.channel)]).toEqual([[], [[m.id, []]]]);
      });
  });

  it('a colleague’s edit takes the card that has a word of theirs only with that word: a letter put right leaves it, with their words of now', async () => {
    for (const { hers, mended, without, whyGone, his, title, took, why } of [
      {
        hers: 'Mariam is away. The slides for the steering meeting are still misssing.', mended: 'Mariam is away. The slides for the steering meeting are still missing.', without: 'Something for the meeting is still missing.',
        whyGone: 'The slides for the steering meeting are still missing.', his: 'I am on it, you will have them tomorrow.', title: 'Prepare the slides for the steering meeting', took: ['slides', 'steering', 'meeting'], why: 'Mariam is away.',
      },
      {
        hers: 'مريم في إجازة. شرائح اجتماع اللجنة ما زالت ناقصةة.', mended: 'مريم في إجازة. شرائح اجتماع اللجنة ما زالت ناقصة.', without: 'ما زال شيء ناقصًا في الاجتماع.', whyGone: 'شرائح اجتماع اللجنة ما زالت ناقصة.',
        his: 'سأتولى ذلك وتصلكم غدًا.', title: 'إعداد شرائح اجتماع اللجنة', took: ['شرائح', 'اجتماع', 'اللجنة'], why: 'مريم في إجازة.',
      },
    ])
      await inChannel(async (q) => {
        const hanas = await post(q, U.hana, hers);
        const yousefs = await post(q, U.yousef, his);
        await actAs(q, U.layla.id);
        const [saved] = await save(q, hanas.channel, [
          { kind: 'commitment', quotes: [{ messageId: yousefs.id, words: his }], drawn: [{ messageId: hanas.id, words: hers, took }], fields: { ...COMMITMENT, title, due: null, dateWords: null }, why },
        ]);
        const id = saved!.id as string;
        await actAs(q, U.yousef.id);
        await q('select app.say_right($1)', [id]);
        await actAs(q, U.hana.id);
        await edit(q, hanas.id, mended);
        // Why Deputy suggested it may say in words of its own what she took out, so it goes with any edit of hers.
        expect(await card(q, id)).toMatchObject({ changed: true, speaker_agreed: true, why: null, fields: { title }, messages: [hanas.id, yousefs.id], quotes: [{ messageId: yousefs.id, words: his }, { messageId: hanas.id, words: mended, drawn: true, took }] });
        await edit(q, hanas.id, whyGone);
        expect(await card(q, id)).toMatchObject({ fields: { title }, quotes: [{ words: his }, { words: whyGone }] });
        await edit(q, hanas.id, without);
        await actAs(q, U.layla.id);
        // His promise is read again, with hers beside it: hers is not read again for what else it says.
        expect([await visible(q), await toReadAgain(q, hanas.channel)]).toEqual([[], [[yousefs.id, [hanas.id]]]]);
      });
  });

  it('a name edited out of a colleague’s message takes the card that has it, though the same letters still stand there as another word', async () => {
    for (const { hers, took, title, without, mended } of [
      { hers: 'Said will not work on the ministry list any more, HR said so today.', took: 'Said', title: 'Take over the ministry list from Said', without: 'He will not work on the ministry list any more, HR said so today.', mended: 'Said will not work on the ministry list any longer, HR said so today.' },
      { hers: 'Will is off sick, so nobody will take the call list.', took: 'Will', title: 'Take over the call list from Will', without: 'A colleague is away, so nobody will take the call list.', mended: 'Hello, Will is off sick today, so nobody will take the call list.' },
      { hers: 'حسن مريض، والأداء حسن رغم ذلك.', took: 'حسن', title: 'أخذ القائمة من حسن', without: 'زميلنا غائب، والأداء حسن رغم ذلك.', mended: 'حسن مريض اليوم، والأداء حسن رغم ذلك.' },
      // Moved to where it is another word, though it is there as often as before.
      { hers: 'حسن مريض، فمن يأخذ القائمة؟', took: 'حسن', title: 'أخذ القائمة من حسن', without: 'زميلنا مريض، والأداء حسن. فمن يأخذ القائمة؟', mended: 'السلام عليكم، حسن مريض، فمن يأخذ القائمة؟' },
      // Written without a capital by Deputy, it is a word like another, whatever begins the sentence.
      { hers: 'Slides for the meeting are late.', took: 'slides', title: 'Finish the slides', without: 'Something for the meeting is late.', mended: 'The slides for the meeting are late.' },
    ])
      await inChannel(async (q) => {
        const hanas = await post(q, U.hana, hers);
        const yousefs = await post(q, U.yousef, 'I will do it.');
        await actAs(q, U.layla.id);
        const [saved] = await save(q, hanas.channel, [
          { kind: 'commitment', quotes: [{ messageId: yousefs.id, words: 'I will do it.' }], drawn: [{ messageId: hanas.id, words: hers, took: [took] }], fields: { ...COMMITMENT, title, due: null, dateWords: null } },
        ]);
        await actAs(q, U.hana.id);
        await edit(q, hanas.id, mended);
        expect([hers, await card(q, saved!.id as string)]).toMatchObject([hers, { state: 'waiting', fields: { title } }]);
        await edit(q, hanas.id, without);
        await actAs(q, U.layla.id);
        expect([hers, await visible(q), await toReadAgain(q, hanas.channel)]).toEqual([hers, [], [[yousefs.id, [hanas.id]]]]);
      });
  });

  it('so does a name that a colleague put on a card of their own, with its capital', async () => {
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

  it('a record keeps of a message changed since Deputy read it the sentences that hold what it quoted or took, and no other', async () => {
    for (const { promise, says, more, whole, lends, took, gave, kept, title } of [
      {
        promise: 'I will send the plan on Thursday', says: 'I will send the plan on Thursday.', more: 'Morning. I will send the plan on Thursday, as asked. My mother has surgery on that day, so call me late.', whole: 'I will send the plan on Thursday, as asked.',
        lends: 'The vendor is waiting.', took: ['vendor'], gave: 'I am at the hospital with my son until noon. The vendor is waiting for it. Call me later', kept: 'The vendor is waiting for it.', title: 'Send the plan to the vendor',
      },
      {
        promise: 'سأرسل الخطة يوم الخميس', says: 'سأرسل الخطة يوم الخميس.', more: 'صباح الخير. سأرسل الخطة يوم الخميس، كما طلبتم. عند أمي عملية في ذلك اليوم، فاتصلوا بي لاحقًا.', whole: 'سأرسل الخطة يوم الخميس، كما طلبتم.',
        lends: 'المورد ينتظر الخطة.', took: ['المورد'], gave: 'أنا مع ابني في المستشفى حتى الظهر.\nالمورد ينتظر الخطة اليوم.\nاتصلوا بي لاحقًا', kept: 'المورد ينتظر الخطة اليوم.', title: 'إرسال الخطة إلى المورد',
      },
    ])
      await inChannel(async (q) => {
        const hanas = await post(q, U.hana, lends);
        const yousefs = await post(q, U.yousef, says);
        await actAs(q, U.layla.id);
        const [saved] = await save(q, hanas.channel, [
          { kind: 'commitment', quotes: [{ messageId: yousefs.id, words: promise }], drawn: [{ messageId: hanas.id, words: lends, took }], fields: { ...COMMITMENT, title, due: null, dateWords: null } },
        ]);
        const id = saved!.id as string;
        await actAs(q, U.yousef.id);
        await edit(q, yousefs.id, more);
        await actAs(q, U.hana.id);
        await edit(q, hanas.id, gave);
        await actAs(q, U.layla.id);
        // While it waits, the card shows what each message says by now.
        expect(await card(q, id)).toMatchObject({ quotes: [{ words: more }, { words: gave }] });
        await q(...settle({ proposal: id }, 'commitment', planId('his'), true));
        expect(await card(q, id)).toMatchObject({ state: 'recorded', quotes: [{ messageId: yousefs.id, words: whole }, { messageId: hanas.id, words: kept }] });
        // Taken back, it waits with what his message says by now; recorded, it stays as it was though both are gone.
        await undo(q, id);
        expect(await card(q, id)).toMatchObject({ state: 'waiting', changed: true, quotes: [{ words: more }, { words: kept }] });
        await q(...settle({ proposal: id }, 'commitment', planId('his'), true));
        for (const m of [yousefs, hanas]) await q('select app.remove_message($1)', [m.id]);
        expect(JSON.stringify(await card(q, id))).not.toMatch(/surgery|hospital|my son|عملية|المستشفى|ابني/);
        expect(await card(q, id)).toMatchObject({ quotes: [{ words: whole }, { words: kept }] });
      });
  });

  it('a record keeps of a message that lent it several words a sentence for each, told apart where they stood apart, and the card is not told as changed when it waits again', async () => {
    await inChannel(async (q) => {
      const lends = 'The slides are late. My son is ill. The steering meeting is on Sunday. Slides are not my job.';
      const hanas = await post(q, U.hana, lends);
      const yousefs = await post(q, U.yousef, 'I am on it.');
      await actAs(q, U.layla.id);
      const [saved] = await save(q, hanas.channel, [
        { kind: 'commitment', quotes: [{ messageId: yousefs.id, words: 'I am on it.' }], drawn: [{ messageId: hanas.id, words: lends, took: ['slides', 'steering', 'meeting'] }], fields: { ...COMMITMENT, title: 'Prepare the slides for the steering meeting', due: null, dateWords: null } },
      ]);
      const id = saved!.id as string;
      await q(...settle({ proposal: id }, 'commitment', planId('his'), true));
      const kept = 'The slides are late. … The steering meeting is on Sunday.';
      expect(await card(q, id)).toMatchObject({ quotes: [{ words: 'I am on it.' }, { words: kept }] });
      await undo(q, id);
      expect(await card(q, id)).toMatchObject({ state: 'waiting', changed: false, quotes: [{ words: 'I am on it.' }, { words: kept }] });
      await actAs(q, U.hana.id);
      await edit(q, hanas.id, `${lends} Thanks.`);
      expect(await card(q, id)).toMatchObject({ state: 'waiting', changed: false, quotes: [{ words: 'I am on it.' }, { words: kept }] });
      const later = lends.replace('are late', 'are very late');
      await edit(q, hanas.id, later);
      expect(await card(q, id)).toMatchObject({ state: 'waiting', changed: true, quotes: [{ words: 'I am on it.' }, { words: later }] });
    });
  });

  it('a card made of nothing the message names stands by all that was quoted of it', async () => {
    await inChannel(async (q) => {
      const hanas = await post(q, U.hana, 'The slides are late.');
      const yousefs = await post(q, U.yousef, 'I am on it.');
      await actAs(q, U.layla.id);
      const [saved] = await save(q, hanas.channel, [{ kind: 'commitment', quotes: [{ messageId: yousefs.id, words: 'I am on it.' }], drawn: [{ messageId: hanas.id, words: 'The slides are late.', took: ['deck'] }] }]);
      expect(((await card(q, saved!.id as string)) as { quotes: unknown[] }).quotes[1]).toEqual({ messageId: hanas.id, words: 'The slides are late.', personId: PEOPLE.hana, on: DAY, drawn: true });
      await actAs(q, U.hana.id);
      await edit(q, hanas.id, 'The slides are very late.');
      await actAs(q, U.layla.id);
      expect(await visible(q)).toEqual([]);
    });
  });

  it('taken back, a card waits with its messages’ words of now; one whose words went while it was recorded does not wait, and is read again', async () => {
    await inChannel(async (q) => {
      const { message, channel, proposal } = await yousefsCard(q);
      await q(...settle({ proposal }, 'commitment', planId('his'), true));
      await actAs(q, U.yousef.id);
      await edit(q, message, `${SAYS} Or before.`);
      await actAs(q, U.layla.id);
      expect(await card(q, proposal)).toMatchObject({ state: 'recorded', changed: false, quotes: [{ words: PROMISE }] });
      await undo(q, proposal);
      expect(await card(q, proposal)).toMatchObject({ state: 'waiting', changed: true, fields: COMMITMENT, quotes: [{ words: `${SAYS} Or before.`, quoted: PROMISE }] });
      expect(await toReadAgain(q, channel)).toEqual([]);

      await q(...settle({ proposal }, 'commitment', planId('his'), true));
      await actAs(q, U.yousef.id);
      await edit(q, message, 'I will send the list of interfaces by Thursday.');
      await actAs(q, U.layla.id);
      expect(await toReadAgain(q, channel)).toEqual([]);
      await undo(q, proposal);
      expect([await visible(q), await toReadAgain(q, channel)]).toEqual([[], [[message, []]]]);
    });
  });

  it('the words taken off a record are off the whole row, and do not come back when the record is taken back', async () => {
    await inChannel(async (q) => {
      const m = await post(q, U.yousef, SAYS);
      await actAs(q, U.layla.id);
      const [{ id: proposal }] = (await save(q, m.channel, [{ kind: 'commitment', quotes: [{ messageId: m.id, words: PROMISE }], titleKey: ['a'.repeat(64), `#${'b'.repeat(64)}`] }])) as [{ id: string }];
      expect(await card(q, proposal)).toMatchObject({ title_key: ['a'.repeat(64), `#${'b'.repeat(64)}`] });
      await q(...settle({ proposal }, 'commitment', planId('his'), true));
      await q('select app.drop_quotes($1)', [proposal]);
      const row = await card(q, proposal);
      expect(row).toMatchObject({ state: 'recorded', record_id: planId('his'), quotes: [], fields: null, why: null, title_key: null, waited_as: null });
      expect(JSON.stringify(row)).not.toMatch(/interface|Thursday|Yousef says/);
      expect(await undo(q, proposal)).toEqual([{ record_id: planId('his'), made: true }]);
      expect(await visible(q)).toEqual([]);
      // Nor do they come back by being read again, which a manager who took them off did not ask for; and nothing but digests is kept of a title.
      expect(await toReadAgain(q, m.channel)).toEqual([]);
      const read = [{ kind: 'commitment', quotes: [{ messageId: m.id, words: PROMISE }], fields: COMMITMENT, why: 'x', titleKey: ['Mariam'] }];
      expect(await refusal(q, 'select * from app.save_proposals($1, $2)', [m.channel, JSON.stringify(read)])).toMatch(/title_key/);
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
      const agreed = () => save(q, ask.channel, [{ kind: 'commitment', quotes: [{ messageId: ask.id, words: 'Can you send the interface list?' }, { messageId: yes.id, words: 'Yes, I will send it by Thursday.' }] }]);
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
      // The words it quotes are still there, and "next week" was added while it read.
      await say(U.yousef, 'I will send the list of interfaces by Thursday next week.');
      expect(await read('I will send the list of interfaces by Thursday', { sent: first, again: [message] })).toEqual([]);
      expect(await toReadAgain(q, channel)).toEqual([[message, []]]);
      expect(await read('I will send the list of interfaces by Thursday next week.', { sent: await marks(q, [message]), again: [message] })).toHaveLength(1);
      expect(await toReadAgain(q, channel)).toEqual([]);

      // So is what is new, and changed while it is read for the first time, another's words that it took one from included.
      const hers = await post(q, U.hana, 'The slides are late.');
      const his = await post(q, U.yousef, 'I am on it.');
      const sent = await marks(q, [hers.id, his.id]);
      await actAs(q, U.hana.id);
      await edit(q, hers.id, 'The slides are very late.');
      await actAs(q, U.layla.id);
      const slides: Read = { kind: 'commitment', quotes: [{ messageId: his.id, words: 'I am on it.' }], drawn: [{ messageId: hers.id, words: 'The slides are', took: ['slides'] }] };
      expect(await save(q, channel, [slides], { sent })).toEqual([]);
      expect(await toReadAgain(q, channel)).toEqual([[hers.id, []], [his.id, [hers.id]]]);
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
  const undo = (q: Query, proposal: string) => q('select * from app.undo_record($1, $2)', [P, proposal]);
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
      const [plan] = await save(q, m.channel, [{ kind: 'commitment', quotes: [{ messageId: ask.id, words: 'Who sends the test plan?' }, { messageId: m.id, words: 'I will send the test plan by Thursday.' }] }]);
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
      const [second] = await q(...settle({ message }, 'commitment', planId('sdd'), true));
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

  it('two promises in one message are two cards: recording one leaves the other', async () => {
    await inChannel(async (q) => {
      const m = await post(q, U.yousef, 'I will book the room by Thursday, and print the handouts.');
      await actAs(q, U.layla.id);
      const [room, print] = await save(q, m.channel, ['I will book the room by Thursday', 'print the handouts'].map((words) => ({ kind: 'commitment' as const, quotes: [{ messageId: m.id, words }] })));
      await q(...settle({ proposal: room!.id as string }, 'commitment', planId('his'), true));
      expect((await visible(q)).sort()).toEqual([[room!.id, 'recorded', 'commitment'], [print!.id, 'waiting', 'commitment']].sort());
      expect(await refusal(q, ...settle({ proposal: print!.id as string }, 'commitment', planId('sdd'), true))).toBeNull();
    });
  });

  it('two promises made in the very same words are two cards, each with a key of what it alone is called by; and a quote is the same with its full stop or without', async () => {
    await inChannel(async (q) => {
      const ask = await post(q, U.hana, 'Can you send the minutes and book the hall?');
      const yes = await post(q, U.yousef, 'Yes, both.', ask.id);
      await actAs(q, U.layla.id);
      const [minutes, hall] = ['a', 'b'].map((x) => [x.repeat(64)]);
      const of = (apart: string[], stop = '.'): Read => ({ kind: 'commitment', quotes: [{ messageId: ask.id, words: 'Can you send the minutes and book the hall?' }, { messageId: yes.id, words: `Yes, both${stop}` }], apart });
      const both = await save(q, ask.channel, [of(minutes!), of(hall!)]);
      expect(both).toHaveLength(2);
      await q(...settle({ proposal: both[0]!.id as string }, 'commitment', planId('his'), true));
      await q('select app.dismiss_proposal($1)', [both[1]!.id]);
      // Recorded or set aside, neither comes again, and a full stop makes no other promise of one.
      expect(await save(q, ask.channel, [of(minutes!), of(hall!), of(minutes!, ''), of(hall!, '')])).toEqual([]);
      const m = await post(q, U.yousef, PROMISE);
      await actAs(q, U.layla.id);
      const list = (words: string): Read => ({ kind: 'commitment', quotes: [{ messageId: m.id, words }] });
      const [saved] = await save(q, m.channel, [list(PROMISE)]);
      await q(...settle({ proposal: saved!.id as string }, 'commitment', planId('sdd'), true));
      expect(await save(q, m.channel, [list(PROMISE.replace(/\.$/, ''))])).toEqual([]);
    });
  });

  it('Deputy proposes nothing that people already made of the message, a task no more than a commitment', async () => {
    await inChannel(async (q) => {
      const m = await post(q, U.yousef, PROMISE);
      await actAs(q, U.layla.id);
      await q(...settle({ message: m.id }, 'task', planId('his'), true));
      expect(await save(q, m.channel, [{ kind: 'commitment', quotes: [{ messageId: m.id, words: PROMISE }] }])).toEqual([]);
    });
  });

  it('what people made of another promise of the same message does not stand in Deputy’s way, nor does a record deleted since; which it is, its job asks, as a manager and under the channel’s lock', async () => {
    await inChannel(async (q) => {
      const m = await post(q, U.yousef, 'I will send the interface list by Thursday. I will book the training hall by Sunday.');
      const other = await post(q, U.hana, 'I will print the handouts.');
      const forward = await propose(q, other.id, 'task', { title: 'Print the handouts', due: null });
      await actAs(q, U.layla.id);
      const [task] = await q("insert into plan_task (id, org_id, project_id, position, name, duration, deadline, created_by) values (app.uuidv7(), $1, $2, 1024, 'Book the training hall', 5, '2027-03-14', $3) returning id", [ORG, P, U.layla.id]);
      const hall = (await q(...settle({ message: m.id }, 'commitment', task!.id as string, true)))[0]!.id as string;
      const made = (q: Query) => q('select id, kind, origin, messages, title, due::text, owners, card from app.made_of($1, $2) order by title', [m.channel, [m.id, other.id]]);
      const both = [
        { id: hall, kind: 'commitment', origin: 'person', messages: [m.id], title: 'Book the training hall', due: '2027-03-14', owners: null, card: null },
        { id: forward, kind: 'task', origin: 'person', messages: [other.id], title: 'Print the handouts', due: null, owners: [null], card: null },
      ];
      for (const who of [U.layla, U.hana]) {
        await actAs(q, who.id);
        expect([who.name, await made(q)]).toEqual([who.name, both]);
      }
      for (const who of [U.yousef, ...OUTSIDE]) {
        await actAs(q, who.id);
        expect([who.name, await refusal(q, 'select * from app.made_of($1, $2)', [m.channel, [m.id]])]).toEqual([who.name, who === U.yousef ? "Deputy proposes for the project's managers" : 'channel not found']);
      }
      await actAs(q, U.layla.id);
      const list: Read = { kind: 'commitment', quotes: [{ messageId: m.id, words: 'I will send the interface list by Thursday.' }] };
      expect(await save(q, m.channel, [list])).toEqual([]);
      const [kept] = await save(q, m.channel, [{ ...list, beside: [hall] }]);
      expect((await visible(q)).filter((r) => r[0] !== forward).sort()).toEqual([[hall, 'recorded', 'commitment'], [kept!.id, 'waiting', 'commitment']].sort());
      await q('select app.dismiss_proposal($1)', [kept!.id]);

      await q("select app.delete_tasks($1, (select jsonb_agg(jsonb_build_object('id', id, 'version', version)) from plan_task where id = $2))", [P, task!.id]);
      expect(await made(q)).toEqual([both[1]]);
      expect(await save(q, m.channel, [{ ...list, quotes: [{ messageId: m.id, words: 'I will send the interface list' }] }])).toHaveLength(1);
    });
  });

  it('a record is linked to the messages that say it, and not to one that only lent its card a word', async () => {
    await inChannel(async (q) => {
      const closed = await post(q, U.hana, 'The clinics are closed on Friday.');
      const why = await post(q, U.hana, 'They open early.');
      const m = await post(q, U.yousef, 'Decided: the tablets come on Sunday.');
      await actAs(q, U.layla.id);
      const [saved] = await save(q, m.channel, [
        {
          kind: 'decision', quotes: [{ messageId: m.id, words: 'the tablets come on Sunday' }], reason: { messageId: why.id, words: 'They open early.' }, fields: { ...DECISION, reason: 'They open early.' },
          drawn: [{ messageId: closed.id, words: 'The clinics are closed on Friday.', took: ['clinics'] }],
        },
      ]);
      const id = saved!.id as string;
      await q(...settle({ proposal: id }, 'task', planId('his')));
      expect(await links(q, planId('his'))).toEqual([why.id, m.id].sort());
      // Another record of the message that lent the word is its own, and taking off its link leaves the words of this one.
      await q(...settle({ message: closed.id }, 'task', planId('his')));
      await q("delete from record_link where from_type = 'message' and from_id = $1", [closed.id]);
      expect((await q('select state, quotes from message_proposal where id = $1', [id]))[0]).toMatchObject({ state: 'recorded', quotes: [{ messageId: m.id }, { messageId: why.id }, { messageId: closed.id }] });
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
      const [laylas] = await q(...settle({ message: ask.id }, 'task', planId('his'), true));
      await actAs(q, U.hana.id);
      await q(...settle({ proposal: card!.id as string }, 'commitment', planId('his')));
      expect(await links(q, planId('his'))).toEqual([ask.id, yes.id].sort());
      // Made from the message, and since linked to by someone else: it is not taken away under them.
      await actAs(q, U.layla.id);
      expect(await refusal(q, 'select * from app.undo_record($1, $2)', [P, laylas!.id])).toBe('changedElsewhere');
      await actAs(q, U.hana.id);
      await undo(q, card!.id as string);
      expect(await links(q, planId('his'))).toEqual([ask.id]);
      await actAs(q, U.layla.id);
      expect((await q('select state, quotes from message_proposal where id = $1', [laylas!.id]))[0]).toEqual({ state: 'recorded', quotes: [expect.objectContaining({ words: 'Can you print the booking flow?' })] });
      expect(await undo(q, laylas!.id as string)).toEqual([{ record_id: planId('his'), made: true }]);
      expect(await links(q, planId('his'))).toEqual([]);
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
      expect(await q('select id, state, quotes from message_proposal')).toEqual([{ id: recorded!.id, state: 'recorded', quotes: [{ messageId: message, words: SAYS, personId: PEOPLE.yousef, on: DAY }] }]);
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
        settle({ message: card.message }, 'task', planId('sdd')), settle({ proposal: card.proposal }, 'commitment', planId('sdd')), ['select * from app.undo_record($1, $2)', [P, recorded]], ['select app.drop_quotes($1)', [recorded]],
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
