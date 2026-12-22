/**
 * What is said in the project conversation, on its way to a record, through the server's routes
 * (docs/conversation.md sections 6, 8, 9 and 12; gate items 2, 4 to 11 and 18): on the Qamar patient portal's
 * ten messages of 7 to 10 March 2027, the sheet of "Turn into…" and each record it makes with its link, in one
 * step; who records and who proposes; the link shown to those who read both ends alone; and Deputy's run,
 * which answers from the HAND-WRITTEN end-to-end fixture (apps/e2e/fixtures/demo-conversation.ts), never a
 * model. All but the last part runs with Deputy off.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AiError, FixtureProvider, type AiRequest, type AiSetup } from '@almodeer/ai';
import { DEMO } from '@almodeer/db';
import { uuidv7, type RecordKind } from '@almodeer/domain';
import { fixtures } from '../../e2e/fixtures';
import { playConversation, type ConversationIds } from '../scripts/conversation';
import { createApp } from '../src/app';
import { appRouter } from '../src/router';
import { client, code, message } from './helpers';
import { OTHERS, P, READERS, startConversation, USER, type Conversation, type Who } from './conversation-setup';
import { playedWadiGhaim, type Played } from './wadi-ghaim-setup';

const PEOPLE = DEMO.people;
const WEDNESDAY = '2027-03-10';
const THURSDAY = '2027-03-11';

/** Every route of the router but `prepare`, which refuses nobody: it asks nothing for those who may not ask. */
const ROUTES = Object.keys((appRouter as unknown as { _def: { procedures: object } })._def.procedures)
  .flatMap((path) => (path.startsWith('conversationRecords.') && !path.endsWith('.prepare') ? [path.slice('conversationRecords.'.length)] : []))
  .sort();

/** What Deputy is sent, in order, and how it answers. */
const sent: AiRequest<unknown>[] = [];
let answer: 'fixture' | 'refuse' = 'fixture';
const written = new FixtureProvider(fixtures);
const on: AiSetup = {
  available: true,
  effort: 'high',
  provider: {
    name: 'fixture',
    model: written.model,
    complete: (request) => {
      sent.push(request);
      return answer === 'refuse' ? Promise.reject(new AiError('refused')) : written.complete(request);
    },
  },
};
const off: AiSetup = { available: false, reason: 'off', effort: 'high' };
let ai: AiSetup = off;

let c: Conversation;
let built: ReturnType<typeof createApp>;
let played: ConversationIds;

const api = (who: Who) => client(built.app, c.cookies[who]);
const records = (who: Who) => api(who).conversationRecords;
/** The demo's messages, numbered as docs/conversation.md section 14.2 numbers them. */
const M = (n: number) => played.messages[n - 1]!;
const count = async (table: string, where = 'true', params: unknown[] = []) => Number((await c.owner.query(`select count(*)::int as n from ${table} where ${where}`, params)).rows[0]!.n);
const refused = (what: Promise<unknown>) => what.then(() => null, (e: unknown) => [code(e), message(e)] as const);
const sheet = (who: Who, messageId: string, kind: RecordKind, proposalId: string | null = null) =>
  records(who).prefill.query({ projectId: P, messageId: proposalId ? null : messageId, proposalId, kind });
type Sheet = Awaited<ReturnType<typeof sheet>>;
/** The sheet's fields as the person leaves them, with what they changed. */
const filled = (s: Sheet, changes: object = {}) => ({ kind: s.draft.kind, fields: { ...s.draft.fields, ...changes } }) as never;
const post = async (who: Who, words: string, replyTo: string | null = null) =>
  (await api(who).conversation.post.mutate({ projectId: P, channelId: null, id: uuidv7(), words, replyTo, files: [], records: [] })).id;
const openCommitments = async () => (await api('layla').commitments.list.query({ projectId: P })).commitments.filter((x) => !x.kept).length;
/** What Today's work bar counts and the workload shows of Yousef, this week and the next: the figures one more task of his could move. */
const figures = async () => {
  const layla = api('layla');
  const { commitments, today } = await layla.commitments.list.query({ projectId: P });
  const starts = new Map((await layla.plan.get.query({ projectId: P })).tasks.map((x) => [x.id, x.start]));
  const started = commitments.filter((c) => c.kept || c.percentComplete > 0 || starts.get(c.taskId)! <= today);
  const cells = (await layla.tasks.workload.query({ projectId: P, weeks: 2 })).people.find((x) => x.personId === PEOPLE.yousef)!.cells;
  return { started: started.length, stuck: started.filter((c) => !c.kept && c.reasons.length > 0).length, yousef: cells.map((c) => [c.assignedDays, c.percent, c.peakPercent]) };
};
/** Every table a record, or a message's link, could be written to. */
const made = async () => ({
  tasks: await count('plan_task'),
  entries: await count('register_entry'),
  decisions: await count('decision'),
  requests: await count('change_request'),
  links: await count('record_link'),
  messages: await count('message'),
  proposals: await count('message_proposal'),
});

async function start(which: 'qpp' | 'arabic') {
  ai = off;
  answer = 'fixture';
  sent.length = 0;
  c = await startConversation();
  (c.env as { ALMODEER_DEPUTY_WAIT_MINUTES: number }).ALMODEER_DEPUTY_WAIT_MINUTES = 0;
  built = createApp(c.env, c.pools, { ai: () => ai });
  played = await playConversation({ app: built.app, env: c.env }, which);
  await c.owner.query("delete from job where kind <> 'message_thumbnail'");
}
async function stop() {
  await built?.pdf.stop();
  await c?.close();
}

describe('“Turn into…”, with Deputy off', () => {
  beforeAll(() => start('qpp'), 240_000);
  afterAll(stop);

  describe('the sheet', () => {
    it('opens filled from the message’s own words: a commitment by Yousef Karim, due Thursday 11 March 2027, in Design, that Layla Haddad waits on', async () => {
      const s = await sheet('layla', M(2), 'commitment');
      expect(s.draft).toEqual({
        kind: 'commitment',
        fields: {
          title: 'I will send the interface list by Thursday',
          ownerPersonId: PEOPLE.yousef,
          due: THURSDAY,
          dateWords: 'by Thursday',
          place: { in: 'plan', afterTaskId: null, parentId: expect.any(String) },
          waits: { who: 'manager' },
        },
      });
      expect(s).toMatchObject({
        does: 'record',
        speaker: { name: 'Yousef Karim', side: 'internal' },
        on: '2027-03-08',
        date: { on: THURSDAY, words: 'by Thursday' },
        place: { in: 'plan', phase: 'Design', beside: null },
        manager: { name: 'Layla Haddad' },
        gap: null,
        alike: [],
        kinds: ['commitment', 'task', 'decision', 'risk', 'issue', 'lesson'],
      });
      expect(s.parties.map((p) => p.name)).toEqual(['Qamar Health Cluster', 'Bayan Hosting']);
      expect(s.message.id).toBe(M(2));
    });

    it('is the same for the co-manager, and reads "Propose it" for a team member', async () => {
      expect((await sheet('hana', M(2), 'commitment')).does).toBe('record');
      const s = await sheet('yousef', M(9), 'lesson');
      expect([s.does, s.draft.kind === 'lesson' && s.draft.fields.title]).toEqual(['propose', 'Cleaning the workshop notes took a day because every clinic used its own form']);
    });

    it('goes beside the task the message names, and shows what the project already has', async () => {
      const task = await sheet('layla', M(7), 'task');
      expect(task.place).toEqual({ in: 'plan', phase: 'Build and integrate', beside: 'Set up development and test environments' });
      expect(task.draft.fields).toMatchObject({ title: 'This is what holds messaging up: Set up development and test environments', due: null });
      const alike = async (n: number, kind: RecordKind) =>
        (await sheet('layla', M(n), kind)).alike.map((a) => [a.kind, !a.record.open ? null : 'name' in a.record ? a.record.name : 'question' in a.record ? a.record.question : 'title' in a.record ? a.record.title : null]);
      expect((await alike(7, 'task'))[0]).toEqual(['task', 'Set up development and test environments']);
      expect((await alike(4, 'commitment')).sort()).toEqual([['commitment', 'Anonymised test data from the client'], ['commitment', 'Set up development and test environments']]);
      expect(await alike(6, 'decision')).toEqual([['decision', 'How do we run the client’s design review?']]);
      expect(await alike(4, 'risk')).toEqual([['risk', 'Integration slips while test environments are unavailable.']]);
    });

    it('asks for a date when the words name none, or two, and refuses a commitment with none', async () => {
      for (const words of ['I will call the hosting company next week.', 'I will send it soon.', 'I will send the first half on Sunday and the rest on Tuesday.']) {
        const id = await post('yousef', words);
        const s = await sheet('layla', id, 'commitment');
        expect([words, s.date, s.gap]).toEqual([words, null, 'dueNeeded']);
        const before = await made();
        expect(await refused(records('layla').record.mutate({ projectId: P, messageId: id, proposalId: null, draft: filled(s), language: 'en' }))).toEqual(['BAD_REQUEST', 'dueNeeded']);
        expect(await made()).toEqual(before);
        await api('yousef').conversation.remove.mutate({ messageId: id });
      }
    });

    it('offers a client request for a client’s words alone', async () => {
      expect(await refused(sheet('layla', M(2), 'request'))).toEqual(['BAD_REQUEST', 'notFromClient']);
    });
  });

  it('answers everyone who does not read the channel as if there were none, on every route', async () => {
    const s = await sheet('layla', M(2), 'commitment');
    const before = await made();
    for (const who of OTHERS) {
      const r = records(who);
      const card = { projectId: P, proposalId: uuidv7() };
      const every: Record<string, () => Promise<unknown>> = {
        waiting: () => r.waiting.query({ projectId: P }),
        recorded: () => r.recorded.query({ projectId: P }),
        became: () => r.became.query({ projectId: P, messageIds: [M(2)] }),
        fromChannel: () => r.fromChannel.query({ projectId: P, type: 'plan_task', recordId: uuidv7() }),
        prefill: () => sheet(who, M(2), 'commitment'),
        record: () => r.record.mutate({ projectId: P, messageId: M(2), proposalId: null, draft: filled(s), language: 'en' }),
        link: () => r.link.mutate({ projectId: P, messageId: M(2), proposalId: null, kind: 'task', recordId: uuidv7() }),
        undo: () => r.undo.mutate({ ...card, version: 1 }),
        propose: () => r.propose.mutate({ projectId: P, messageId: M(2), draft: filled(s) }),
        sayRight: () => r.sayRight.mutate(card),
        notACommitment: () => r.notACommitment.mutate(card),
        dismiss: () => r.dismiss.mutate(card),
        dropQuotes: () => r.dropQuotes.mutate(card),
      };
      expect(Object.keys(every).sort()).toEqual(ROUTES);
      for (const [route, call] of Object.entries(every)) expect([who, route, await refused(call())]).toEqual([who, route, ['NOT_FOUND', 'notFound']]);
      expect(await r.prepare.mutate({ projectId: P, language: 'en' })).toEqual({ asked: false });
    }
    expect(await made()).toEqual(before);
  });

  it('adds the commitment to the plan with its link in one step, and takes both back with Undo', async () => {
    const before = await made();
    const open = await openCommitments();
    expect(open).toBe(24);
    // Yousef's weeks of 7 and 14 March, as days given, percent of the week and of the fullest day.
    expect(await figures()).toEqual({ started: 12, stuck: 8, yousef: [[5, 100, 100], [5, 100, 100]] });
    const s = await sheet('layla', M(2), 'commitment');
    const done = await records('layla').record.mutate({ projectId: P, messageId: M(2), proposalId: null, draft: filled(s, { title: 'Send the interface list' }), language: 'en' });
    expect(done).toMatchObject({ kind: 'commitment', record: { open: true, type: 'plan_task', name: 'Send the interface list', owners: ['Yousef Karim'], due: THURSDAY, overdue: false } });
    expect(await made()).toEqual({ ...before, tasks: before.tasks + 1, links: before.links + 1, proposals: before.proposals + 1 });
    expect(await openCommitments()).toBe(25);
    // One more started, no more stuck, and one day of Yousef's holds two things.
    expect(await figures()).toEqual({ started: 13, stuck: 8, yousef: [[6, 120, 200], [5, 100, 100]] });

    // The task: under Design, Yousef's, with the day as its agreed date, planned from today.
    const id = done.record.open ? done.record.id : '';
    const plan = await api('yousef').plan.get.query({ projectId: P });
    const task = plan.tasks.find((x) => x.id === id)!;
    expect(plan.tasks.find((x) => x.id === task.parentId)!.name).toBe('Design');
    expect([task.deadline, task.start, task.assignees.map((a) => a.personId)]).toEqual([THURSDAY, WEDNESDAY, [PEOPLE.yousef]]);
    expect((await api('yousef').commitments.list.query({ projectId: P })).commitments.find((x) => x.taskId === id)).toMatchObject({ name: 'Send the interface list', owners: [{ personId: PEOPLE.yousef }], due: THURSDAY, dueSource: 'deadline', waitingSource: 'manager' });

    // Both ways, for the three who read both ends.
    for (const who of READERS) {
      const r = records(who);
      expect((await r.became.query({ projectId: P, messageIds: [M(2), M(3)] })).records).toMatchObject([{ messageId: M(2), kind: 'commitment', due: THURSDAY, record: { id } }]);
      const { from } = await r.fromChannel.query({ projectId: P, type: 'plan_task', recordId: id });
      expect(from!.messages).toEqual([{ id: M(2), channelId: played.channel, on: '2027-03-08' }]);
      // The words it was made from are the managers'.
      expect(from!.kept.flatMap((k) => k.quotes.map((q) => q.words))).toEqual(who === 'yousef' ? [] : ['Section 5 is half written. I will send the interface list by Thursday.']);
      const list = await r.recorded.query({ projectId: P });
      expect([list.records.map((x) => [x.kind, x.due]), list.counts]).toEqual([[['commitment', THURSDAY]], { tasks: 1, decisions: 0, risksAndIssues: 0, lessons: 0, requests: 0 }]);
      expect((await r.waiting.query({ projectId: P })).recorded).toBe(1);
    }

    // Changed since it was made, it is not taken back.
    const undo = { projectId: P, ...done.undo! };
    expect(await refused(records('layla').undo.mutate({ ...undo, version: undo.version! + 1 }))).toEqual(['CONFLICT', 'changedElsewhere']);
    expect(await refused(records('layla').undo.mutate({ ...undo, version: null }))).toEqual(['CONFLICT', 'changedElsewhere']);
    expect(await refused(records('yousef').undo.mutate(undo))).toEqual(['FORBIDDEN', 'notAllowed']);
    expect(await openCommitments()).toBe(25);
    await records('layla').undo.mutate(undo);
    expect(await made()).toEqual(before);
    expect(await openCommitments()).toBe(24);
    expect((await records('layla').recorded.query({ projectId: P })).records).toEqual([]);
  });

  it('takes who waits from the sheet: a party outside is owed to, and a task that needs it follows it', async () => {
    const s = await sheet('layla', M(2), 'commitment');
    const plan = await api('layla').plan.get.query({ projectId: P });
    const messaging = plan.tasks.find((x) => x.name === 'Set up development and test environments')!;
    const make = async (waits: object) => {
      const done = await records('layla').record.mutate({ projectId: P, messageId: M(2), proposalId: null, draft: filled(s, { waits }), language: 'en' });
      return { undo: done.undo!, id: done.record.open ? done.record.id : '' };
    };
    const owed = await make({ who: 'party', partyId: DEMO.partyClient });
    const after = await api('layla').plan.get.query({ projectId: P });
    expect(after.tasks.find((x) => x.id === owed.id)!.owedToPartyId).toBe(DEMO.partyClient);
    await records('layla').undo.mutate({ projectId: P, ...owed.undo });
    const needed = await make({ who: 'task', taskId: messaging.id });
    expect((await api('layla').plan.get.query({ projectId: P })).links).toContainEqual(expect.objectContaining({ predecessorId: needed.id, successorId: messaging.id, type: 'FS' }));
    await records('layla').undo.mutate({ projectId: P, ...needed.undo });

    // Anything the plan refuses leaves nothing behind: no task without its message.
    const before = await made();
    for (const waits of [{ who: 'task', taskId: uuidv7() }, { who: 'party', partyId: DEMO.partyUs }]) {
      expect(await refused(make(waits))).not.toBeNull();
      expect(await made()).toEqual(before);
    }
  });

  it('records a decision as decided by the project manager alone, with its reason; from the co-manager it is saved open', async () => {
    const s = await sheet('layla', M(6), 'decision');
    expect(s.draft.fields).toMatchObject({ question: 'Decided: the clinicians see the booking flow before the design review, not after it', involved: [PEOPLE.layla], decided: false });
    const decided = { question: 'When do the clinicians see the booking flow?', chosen: 'Before the design review', decided: true };
    expect(await refused(records('layla').record.mutate({ projectId: P, messageId: M(6), proposalId: null, draft: filled(s, decided), language: 'en' }))).toEqual(['BAD_REQUEST', 'reasonNeeded']);
    const reason = 'Their remarks change the screens the review reads.';
    const done = await records('layla').record.mutate({ projectId: P, messageId: M(6), proposalId: null, draft: filled(s, { ...decided, reason }), language: 'en' });
    expect(done).toMatchObject({ kind: 'decision', undo: null, record: { type: 'decision', question: decided.question, decided: true } });
    const read = async (id: string) => api('layla').decisions.get.query({ projectId: P, id });
    const first = await read(done.record.open ? done.record.id : '');
    expect(first).toMatchObject({ decision: { status: 'decided', reason }, options: [{ label: 'Before the design review' }] });

    const again = await post('hana', 'We will show them the paper version first.');
    const byHana = await records('hana').record.mutate({ projectId: P, messageId: again, proposalId: null, draft: filled(await sheet('hana', again, 'decision'), { ...decided, question: 'Which version do they see first?', chosen: 'The paper version', reason }), language: 'en' });
    const second = await read(byHana.record.open ? byHana.record.id : '');
    expect(second).toMatchObject({ decision: { status: 'open', reason: null, context: reason }, options: [{ label: 'The paper version' }] });
  });

  it('makes a risk from what Sami Odeh said, whose link shows only to those who read both ends', async () => {
    const s = await sheet('hana', M(4), 'risk');
    expect([s.speaker, s.on]).toEqual([{ id: expect.any(String), name: 'Sami Odeh', side: 'internal' }, '2027-03-08']);
    const title = 'Messaging cannot be tested with real data';
    const done = await records('hana').record.mutate({ projectId: P, messageId: M(4), proposalId: null, draft: filled(s, { title, namedPersonIds: [PEOPLE.yousef] }), language: 'en' });
    expect(done).toMatchObject({ kind: 'risk', undo: null, record: { type: 'register_entry', entryKind: 'risk', title, state: 'confirmed', owner: 'Sami Odeh' } });
    const id = done.record.open ? done.record.id : '';
    const entry = async (who: Who) => api(who).registers.entry.query({ entryId: id });
    const from = async (who: Who) => (await records(who).fromChannel.query({ projectId: P, type: 'register_entry', recordId: id })).from;
    // Omar reads the risk as he reads every confirmed one, with nothing to say where it came from.
    const omar = await entry('omar');
    expect([omar.entry.title, omar.links]).toEqual([title, []]);
    expect(JSON.stringify(omar)).not.toMatch(/message|conversation|channel/i);
    // Its own page's list of links leaves the message to "From the team channel", which Yousef, named in it, reads.
    expect([(await entry('yousef')).links, (await entry('hana')).links]).toEqual([[], []]);
    expect(await from('yousef')).toMatchObject({ messages: [{ id: M(4), on: '2027-03-08' }], kept: [], mayDropQuotes: false });
    const kept = (await from('layla'))!.kept;
    expect(kept).toMatchObject([{ origin: 'person', proposedBy: 'Hana Aziz', made: true, quotes: [{ by: { name: 'Sami Odeh' }, on: '2027-03-08', words: expect.stringContaining('test messaging with real data') }] }]);
    // A manager takes the words off it; the record and its link stay.
    expect(await refused(records('yousef').dropQuotes.mutate({ projectId: P, proposalId: kept[0]!.proposalId }))).toEqual(['NOT_FOUND', 'notFound']);
    await records('layla').dropQuotes.mutate({ projectId: P, proposalId: kept[0]!.proposalId });
    expect(await from('layla')).toMatchObject({ messages: [{ id: M(4) }], kept: [{ quotes: [] }], mayDropQuotes: true });
  });

  it('links a message to what the project already holds, and makes nothing', async () => {
    const existing = (await sheet('layla', M(7), 'task')).alike[0]!;
    const recordId = existing.record.open ? existing.record.id : '';
    const before = await made();
    const link = { projectId: P, messageId: M(7), proposalId: null, kind: existing.kind, recordId };
    expect(await refused(records('yousef').link.mutate(link))).toEqual(['FORBIDDEN', 'notAllowed']);
    const done = await records('layla').link.mutate(link);
    expect(await made()).toEqual({ ...before, links: before.links + 1, proposals: before.proposals + 1 });
    expect(await refused(records('hana').link.mutate(link))).toEqual(['BAD_REQUEST', 'alreadyLinked']);
    // What it became says what the task is now: Tariq Habib's, with its agreed date.
    expect((await records('yousef').became.query({ projectId: P, messageIds: [M(7)] })).records).toMatchObject([{ kind: 'commitment', due: '2027-02-21', record: { name: 'Set up development and test environments' } }]);
    expect((await records('layla').fromChannel.query({ projectId: P, type: 'plan_task', recordId })).from!.kept).toMatchObject([{ made: false }]);
    await records('layla').undo.mutate({ projectId: P, ...done.undo! });
    expect(await made()).toEqual(before);
    // A kind the record is not, and a record of nowhere, are refused.
    expect(await refused(records('layla').link.mutate({ ...link, kind: 'risk' }))).toEqual(['BAD_REQUEST', 'recordUnfit']);
    expect(await refused(records('layla').link.mutate({ ...link, recordId: uuidv7() }))).toEqual(['BAD_REQUEST', 'recordUnfit']);
  });

  it('lets a team member propose, and nothing is on the register until a manager records it', async () => {
    const s = await sheet('yousef', M(9), 'lesson');
    const draft = filled(s, { title: 'One form for every clinic’s workshop notes', fields: { whatHappened: null, learned: null, nextTime: 'Send every clinic the same form.' } });
    const before = await made();
    expect(await refused(records('yousef').record.mutate({ projectId: P, messageId: M(9), proposalId: null, draft, language: 'en' }))).toEqual(['FORBIDDEN', 'notAllowed']);
    expect(await made()).toEqual(before);
    const { id } = await records('yousef').propose.mutate({ projectId: P, messageId: M(9), draft });
    expect(await made()).toEqual({ ...before, proposals: before.proposals + 1 });
    expect(await refused(records('hana').propose.mutate({ projectId: P, messageId: M(9), draft }))).toEqual(['BAD_REQUEST', 'alreadyProposed']);

    const cards = async (who: Who) => (await records(who).waiting.query({ projectId: P })).cards;
    const card = { id, origin: 'person', proposedBy: 'Yousef Karim', title: 'One form for every clinic’s workshop notes', owner: { name: 'Yousef Karim' }, gap: null, speaker: null, why: null };
    expect(await cards('layla')).toMatchObject([{ ...card, may: { record: true, dismiss: true, say: false } }]);
    expect(await cards('yousef')).toMatchObject([{ ...card, may: { record: false, dismiss: true, say: false } }]);

    // The sheet opens as Yousef left it; another kind is filled from the words again.
    const opened = await sheet('hana', M(9), 'lesson', id);
    expect([opened.draft, opened.proposal, opened.message.id]).toEqual([draft, { id, kind: 'lesson', origin: 'person' }, M(9)]);
    expect((await sheet('hana', M(9), 'issue', id)).draft.fields).toMatchObject({ title: 'Cleaning the workshop notes took a day because every clinic used its own form' });
    const done = await records('hana').record.mutate({ projectId: P, messageId: null, proposalId: id, draft, language: 'en' });
    expect(done).toMatchObject({ kind: 'lesson', record: { state: 'confirmed', entryKind: 'lesson' } });
    expect([await cards('layla'), await cards('yousef')]).toEqual([[], []]);
    expect(await refused(records('hana').record.mutate({ projectId: P, messageId: null, proposalId: id, draft, language: 'en' }))).toEqual(['BAD_REQUEST', 'proposalSettled']);
    expect((await records('yousef').recorded.query({ projectId: P })).records[0]).toMatchObject({ kind: 'lesson', kept: [{ proposedBy: 'Yousef Karim', origin: 'person', made: true }] });

    // His message removed, its words are gone, and the lesson stays with the words the managers keep.
    await api('yousef').conversation.remove.mutate({ messageId: M(9) });
    const lesson = done.record.open ? done.record.id : '';
    expect((await records('hana').fromChannel.query({ projectId: P, type: 'register_entry', recordId: lesson })).from).toMatchObject({ messages: [{ id: M(9) }], kept: [{ quotes: [{ words: expect.stringContaining('One form for all of them next time.') }] }] });
    expect(await refused(sheet('hana', M(9), 'lesson'))).toEqual(['BAD_REQUEST', 'messageRemoved']);
  });

  it('dismisses a card for a manager, or for the person who proposed it, and keeps nothing of it', async () => {
    const s = await sheet('yousef', M(10), 'task');
    const { id } = await records('yousef').propose.mutate({ projectId: P, messageId: M(10), draft: filled(s) });
    await records('yousef').dismiss.mutate({ projectId: P, proposalId: id });
    expect((await records('layla').waiting.query({ projectId: P })).cards).toEqual([]);
    const row = (await c.owner.query('select state, proposed_by, quotes, fields, messages from message_proposal where id = $1', [id])).rows[0];
    expect(row).toEqual({ state: 'dismissed', proposed_by: null, quotes: [], fields: null, messages: [] });
    expect(await refused(records('hana').dismiss.mutate({ projectId: P, proposalId: id }))).toEqual(['BAD_REQUEST', 'proposalSettled']);
  });

  it('turns what Khalid Mansour asked by phone into a client request, with Khalid as who asked', async () => {
    const words = 'Could the portal show whether the pharmacy has a medicine in stock?';
    const said = (await api('layla').conversation.addSaid.mutate({ projectId: P, id: uuidv7(), words, personId: PEOPLE.khalid, where: 'phone', on: WEDNESDAY, records: [] })).id;
    const s = await sheet('layla', said, 'request');
    expect([s.kinds.at(-1), s.draft]).toEqual(['request', { kind: 'request', fields: { request: words, receivedOn: WEDNESDAY, fromPersonId: PEOPLE.khalid } }]);
    // The words of a person of ours are no client's request, whoever the sheet names.
    for (const [messageId, fromPersonId] of [[M(2), PEOPLE.khalid], [said, PEOPLE.salma]] as const)
      expect(await refused(records('layla').record.mutate({ projectId: P, messageId, proposalId: null, draft: { kind: 'request', fields: { request: words, receivedOn: WEDNESDAY, fromPersonId } }, language: 'en' }))).toEqual(['BAD_REQUEST', 'notFromClient']);
    const done = await records('layla').record.mutate({ projectId: P, messageId: said, proposalId: null, draft: filled(s), language: 'en' });
    expect(done).toMatchObject({ kind: 'request', undo: null, record: { type: 'change_request', request: words, from: 'Khalid Mansour', receivedOn: WEDNESDAY, decided: false } });
    const id = done.record.open ? done.record.id : '';
    const log = await api('layla').changes.get.query({ projectId: P, id });
    expect(log.request).toMatchObject({ request: words, from: { name: 'Khalid Mansour' }, origin: 'client', receivedOn: WEDNESDAY });
    expect(log.decisions).toMatchObject([{ status: 'open' }]);
    // Yousef does not read the change log, so the message says nothing of it to him.
    expect((await records('yousef').became.query({ projectId: P, messageIds: [said] })).records).toEqual([]);
    expect((await records('layla').recorded.query({ projectId: P })).counts).toEqual({ tasks: 0, decisions: 2, risksAndIssues: 1, lessons: 1, requests: 1 });
    expect((await records('yousef').recorded.query({ projectId: P })).counts).toMatchObject({ requests: 0, lessons: 1 });
  });

  it('asks nothing of Deputy, whoever opens the page', async () => {
    for (const who of READERS) expect(await records(who).prepare.mutate({ projectId: P, language: 'en' })).toEqual({ asked: false });
    expect(await count('job', "kind = 'propose_from_conversation'")).toBe(0);
    expect((await records('layla').waiting.query({ projectId: P })).deputy).toEqual({ available: false, reads: true, handWritten: false, reading: { running: false, failed: false, readUpTo: null, kept: 0, dropped: 0 } });
    expect(sent).toEqual([]);
  });

  it('is read by its readers and refused to everyone once the project is archived', async () => {
    const s = await sheet('layla', M(3), 'task');
    const { id } = await records('yousef').propose.mutate({ projectId: P, messageId: M(3), draft: filled(s) });
    await c.owner.query("update project set phase = 'closing' where id = $1", [P]);
    await c.owner.query('begin');
    await c.owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [USER.layla, DEMO.org]);
    await c.owner.query("select app.archive_project($1, 'Closed for the test.', '{}'::jsonb)", [P]);
    await c.owner.query('commit');
    const before = await made();
    const card = { projectId: P, proposalId: id };
    for (const who of READERS) {
      const r = records(who);
      const waiting = await r.waiting.query({ projectId: P });
      expect([waiting.archived, waiting.does, waiting.cards.map((x) => x.may)]).toEqual([true, null, [{ record: false, dismiss: false, say: false }]]);
      expect((await r.recorded.query({ projectId: P })).records.length).toBeGreaterThan(0);
      for (const call of [
        () => sheet(who, M(3), 'task'),
        () => r.record.mutate({ projectId: P, messageId: M(3), proposalId: null, draft: filled(s), language: 'en' }),
        () => r.record.mutate({ projectId: P, messageId: null, proposalId: id, draft: filled(s), language: 'en' }),
        () => r.propose.mutate({ projectId: P, messageId: M(3), draft: filled(s) }),
        () => r.link.mutate({ projectId: P, messageId: M(3), proposalId: null, kind: 'task', recordId: uuidv7() }),
        () => r.dismiss.mutate(card),
      ])
        expect((await refused(call()))![1]).toMatch(/projectArchived|project_archived/);
    }
    ai = on;
    expect(await records('layla').prepare.mutate({ projectId: P, language: 'en' })).toEqual({ asked: false });
    ai = off;
    expect(await made()).toEqual(before);
  });
});

describe('Deputy, reading the team channel', () => {
  beforeAll(() => start('qpp'), 240_000);
  afterAll(stop);
  beforeEach(() => {
    ai = on;
    answer = 'fixture';
    sent.length = 0;
  });
  const prepare = (who: Who = 'layla', language: 'en' | 'ar' = 'en') => records(who).prepare.mutate({ projectId: P, language });
  const waiting = async (who: Who) => records(who).waiting.query({ projectId: P });
  const cards = async (who: Who) => (await waiting(who)).cards;
  const turn = (deputyReads: boolean) => api('layla').conversation.setDetails.mutate({ projectId: P, channelId: played.channel, changes: { deputyReads } });

  it('reads nothing of the last five minutes, and is asked by the managers alone, once', async () => {
    const env = c.env as { ALMODEER_DEPUTY_WAIT_MINUTES: number };
    env.ALMODEER_DEPUTY_WAIT_MINUTES = 5;
    expect(await prepare()).toEqual({ asked: false });
    env.ALMODEER_DEPUTY_WAIT_MINUTES = 0;
    expect(await prepare('yousef')).toEqual({ asked: false });
    expect(await count('job', "kind = 'propose_from_conversation'")).toBe(0);
    expect(await prepare('hana')).toEqual({ asked: true });
    expect(await prepare('layla')).toEqual({ asked: false });
    expect((await waiting('layla')).deputy.reading).toMatchObject({ running: true, readUpTo: null });
  });

  it('puts forward Yousef’s commitment and Layla’s decision, drops what Hana said of Yousef, and writes nothing else', async () => {
    const before = await made();
    const others = async () => (await c.owner.query("select (select count(*) from audit_event)::int as audit, (select count(*) from job)::int as jobs, (select count(*) from assistant_action)::int as actions")).rows[0] as Record<string, number>;
    const rest = await others();
    await built.worker.drain();
    expect(await made()).toEqual({ ...before, proposals: before.proposals + 2 });
    expect(await others()).toEqual({ ...rest, actions: rest.actions! + 1 });

    // One call, as a manager, from the channel alone: names and words, and no id.
    expect(sent.map((r) => r.task)).toEqual(['propose_from_conversation']);
    const { documents, instruction } = sent[0]!;
    expect(documents).toContain('This is what holds messaging up: Set up development and test environments');
    expect(documents).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/);
    expect(instruction).toContain('every "why" in English');

    for (const who of ['layla', 'hana'] as const) {
      const view = await waiting(who);
      expect(view.cards).toMatchObject([
        {
          draft: { kind: 'commitment' }, origin: 'deputy', proposedBy: null, proposedOn: WEDNESDAY, title: 'Send the interface list', owner: { name: 'Yousef Karim' }, due: THURSDAY, dateWords: 'by Thursday',
          messageIds: [M(2)], quotes: [{ words: 'I will send the interface list by Thursday.', by: { name: 'Yousef Karim' }, on: '2027-03-08' }], speaker: { name: 'Yousef Karim' }, speakerAgreed: false, gap: null,
          may: { record: true, dismiss: true, say: false },
        },
        { draft: { kind: 'decision' }, title: 'When do the clinicians see the booking flow?', messageIds: [M(6)], owner: null, gap: who === 'layla' ? 'reasonNeeded' : null, may: { record: true, dismiss: true, say: false } },
      ]);
      expect(view.deputy).toEqual({ available: true, reads: true, handWritten: true, reading: { running: false, failed: false, readUpTo: WEDNESDAY, kept: 2, dropped: 1 } });
    }
    // Yousef reads the one drawn from his own words, and nothing of what Deputy did.
    const his = await waiting('yousef');
    expect(his.cards).toMatchObject([{ title: 'Send the interface list', may: { record: false, dismiss: false, say: true } }]);
    expect(his.deputy).toEqual({ available: true, reads: true, handWritten: true, reading: null });
  });

  it('keeps ids, numbers and codes of its run, never a word', async () => {
    const action = (await c.owner.query("select * from assistant_action where task = 'propose_from_conversation'")).rows[0] as { proposal: object };
    expect(action).toMatchObject({ kept: 2, dropped: 1, status: 'succeeded', model: written.model, subject_type: 'conversation_channel', subject_id: played.channel });
    expect(action.proposal).toEqual({ from: 1, to: 10, cards: [{ id: expect.any(String), kind: 'commitment' }, { id: expect.any(String), kind: 'decision' }], dropped: ['owner'] });
    const job = (await c.owner.query("select * from job where kind = 'propose_from_conversation'")).rows[0];
    for (const text of [JSON.stringify(action), JSON.stringify(job), c.logs.join('\n')]) expect(text).not.toMatch(/interface list|booking flow|section 5/i);
  });

  it('gives the person whose words they are the first say, and the managers read it', async () => {
    const [card, decision] = await cards('layla');
    const at = { projectId: P, proposalId: card!.id };
    for (const who of ['layla', 'hana'] as const) for (const route of ['sayRight', 'notACommitment'] as const) expect((await refused(records(who)[route].mutate(at)))![0]).toMatch(/FORBIDDEN|NOT_FOUND/);
    expect(await refused(records('yousef').sayRight.mutate({ projectId: P, proposalId: decision!.id }))).toEqual(['NOT_FOUND', 'notFound']);
    expect(await refused(records('yousef').dismiss.mutate(at))).toEqual(['FORBIDDEN', 'notAllowed']);
    await records('yousef').sayRight.mutate(at);
    expect((await cards('hana'))[0]).toMatchObject({ speakerAgreed: true });
  });

  it('is recorded from its card with one press, and waits again after Undo', async () => {
    const [card] = await cards('layla');
    const done = await records('layla').record.mutate({ projectId: P, messageId: null, proposalId: card!.id, draft: card!.draft, language: 'en' });
    expect(done).toMatchObject({ kind: 'commitment', record: { name: 'Send the interface list', owners: ['Yousef Karim'], due: THURSDAY }, undo: { proposalId: card!.id } });
    const id = done.record.open ? done.record.id : '';
    const plan = await api('layla').plan.get.query({ projectId: P });
    expect(plan.tasks.find((x) => x.id === plan.tasks.find((y) => y.id === id)!.parentId)!.name).toBe('Design');
    expect([(await cards('layla')).map((x) => x.draft.kind), await cards('yousef'), (await waiting('layla')).recorded]).toEqual([['decision'], [], 1]);
    await records('layla').undo.mutate({ projectId: P, ...done.undo! });
    expect((await cards('yousef')).map((x) => x.id)).toEqual([card!.id]);
  });

  it('answers with what was said and what it became: nobody’s messages are counted, and nothing says who has read', async () => {
    const r = records('layla');
    const [card] = await cards('layla');
    const opened = await sheet('layla', M(2), 'commitment', card!.id);
    const recorded = await r.record.mutate({ projectId: P, messageId: null, proposalId: card!.id, draft: card!.draft, language: 'en' });
    const answers = {
      waiting: await waiting('layla'),
      prefill: opened,
      record: recorded,
      recorded: await r.recorded.query({ projectId: P }),
      became: await r.became.query({ projectId: P, messageIds: played.messages }),
      fromChannel: await r.fromChannel.query({ projectId: P, type: 'plan_task', recordId: recorded.record.open ? recorded.record.id : '' }),
    };
    await r.undo.mutate({ projectId: P, ...recorded.undo! });
    const found = new Set<string>();
    const walk = (x: unknown): void => {
      if (Array.isArray(x)) x.forEach(walk);
      else if (x && typeof x === 'object')
        for (const [k, v] of Object.entries(x)) {
          found.add(k);
          walk(v);
        }
    };
    walk(answers);
    // Every field there is. A new one has to be read against section 10 of the design before it is added here.
    expect([...found].sort()).toEqual(
      [
        // The message, as the channel itself shows it.
        'message', 'id', 'number', 'replyTo', 'author', 'authorId', 'authorPersonId', 'words', 'origin', 'said', 'saidBy', 'onDay', 'at', 'edited', 'removed', 'pinned', 'announcement', 'people', 'records', 'files', 'edit', 'remove',
        // A card that waits, its words with who said them, and what this reader may do with it.
        'cards', 'proposedBy', 'proposedOn', 'title', 'draft', 'owner', 'due', 'dateWords', 'messageIds', 'quotes', 'messageId', 'by', 'on', 'name', 'why', 'speaker', 'speakerAgreed', 'gap', 'may', 'record', 'dismiss', 'say',
        // The sheet's fields.
        'kind', 'kinds', 'fields', 'ownerPersonId', 'place', 'in', 'phase', 'beside', 'parentId', 'afterTaskId', 'waits', 'who', 'manager', 'taskId', 'question', 'chosen', 'context', 'decided', 'decideBy', 'reason', 'involved', 'parties', 'side', 'date', 'proposal', 'alike',
        // What it became.
        'open', 'type', 'status', 'summary', 'milestone', 'overdue', 'owners', 'messages', 'channelId', 'kept', 'made', 'proposalId', 'mayDropQuotes', 'from', 'undo', 'version',
        // Counts, of records by their kind and of Deputy's suggestions: none is of messages, and none is by person.
        'counts', 'tasks', 'decisions', 'risksAndIssues', 'lessons', 'requests', 'dropped',
        // The channel, and what Deputy did with it.
        'today', 'archived', 'does', 'deputy', 'available', 'reads', 'handWritten', 'reading', 'running', 'failed', 'readUpTo',
        // The names of the answers themselves, above.
        ...Object.keys(answers),
      ]
        .filter((k, i, all) => all.indexOf(k) === i)
        .sort(),
    );
  });

  it('is dropped by "Not a commitment" from every list, and by Layla’s record of the decision; then nothing waits, and the same words are not put forward again', async () => {
    const [card, decision] = await cards('layla');
    await records('yousef').notACommitment.mutate({ projectId: P, proposalId: card!.id });
    const opened = await sheet('layla', M(6), 'decision', decision!.id);
    expect(opened.draft.fields).toMatchObject({ question: 'When do the clinicians see the booking flow?', chosen: 'Before the design review', decided: true, involved: [PEOPLE.layla] });
    await records('layla').record.mutate({ projectId: P, messageId: null, proposalId: decision!.id, draft: filled(opened, { reason: 'It saves a second round.' }), language: 'en' });
    // The decision involves Layla alone, so Yousef is told of no record he cannot open.
    for (const who of READERS) expect([who, (await waiting(who)).cards, (await waiting(who)).recorded]).toEqual([who, [], who === 'yousef' ? 0 : 1]);

    // Read again from the start, as if nothing had been: the same words change nothing.
    await c.owner.query("delete from job where kind = 'propose_from_conversation'");
    await c.owner.query("alter table assistant_action disable trigger user");
    await c.owner.query("delete from assistant_action where task = 'propose_from_conversation'");
    await c.owner.query("alter table assistant_action enable trigger user");
    expect(await prepare()).toEqual({ asked: true });
    await built.worker.drain();
    expect(sent).toHaveLength(1);
    expect((await waiting('layla')).cards).toEqual([]);
    expect((await waiting('layla')).deputy.reading).toMatchObject({ kept: 0, dropped: 3 });
  });

  it('reads on from the last message it read, with what a new one answers', async () => {
    expect(await prepare()).toEqual({ asked: false });
    const asked = await post('hana', 'Yousef, can you print the booking flow for the clinicians?');
    expect(await prepare()).toEqual({ asked: true });
    await built.worker.drain();
    await post('yousef', 'Yes, I will do it on Sunday.', asked);
    expect(await prepare()).toEqual({ asked: true });
    await built.worker.drain();
    const last = sent.at(-1)!.documents;
    expect(last.match(/^M\d+, .*$/gm)).toEqual([expect.stringMatching(/^M1, said by T\d+, on Wednesday, read before:$/), expect.stringMatching(/^M2, said by T\d+, on Wednesday, answering M1:$/)]);
    expect(last).not.toContain('interface list');
  });

  it('asks nothing while the channel’s switch is off, and never reads what was written meanwhile', async () => {
    await turn(false);
    await post('hana', 'Between us: the budget talk is on Monday.');
    expect(await prepare()).toEqual({ asked: false });
    expect((await waiting('layla')).deputy.reads).toBe(false);
    // Asked for, then switched off before it ran: it ends with nothing sent and nothing in its log.
    await turn(true);
    await post('hana', 'The room is booked.');
    expect(await prepare()).toEqual({ asked: true });
    await turn(false);
    const actions = await count('assistant_action');
    await built.worker.drain();
    expect([sent, await count('assistant_action'), await count('job', "kind = 'propose_from_conversation' and status <> 'done'")]).toEqual([[], actions, 0]);
    await turn(true);
    await post('hana', 'The agenda is out.');
    expect(await prepare()).toEqual({ asked: true });
    await built.worker.drain();
    expect(sent).toHaveLength(1);
    expect(sent[0]!.documents).toContain('The agenda is out.');
    expect(sent[0]!.documents).not.toMatch(/budget talk|room is booked/);
  });

  it('reads the messages as they are when it runs: a removed one is not sent', async () => {
    const gone = await post('yousef', 'I will send the interface list by Thursday.');
    await post('yousef', 'Never mind that one.');
    expect(await prepare()).toEqual({ asked: true });
    await api('yousef').conversation.remove.mutate({ messageId: gone });
    await built.worker.drain();
    expect(sent[0]!.documents).toContain('Never mind that one.');
    expect(sent[0]!.documents).not.toContain('interface list');
  });

  it('says when a run stopped, and is asked again at the next opening; for someone no longer a manager it reads nothing', async () => {
    await post('hana', 'The room changed.');
    answer = 'refuse';
    expect(await prepare()).toEqual({ asked: true });
    await built.worker.drain();
    expect((await waiting('layla')).deputy.reading).toMatchObject({ failed: true, running: false });
    answer = 'fixture';
    sent.length = 0;
    expect(await prepare('hana')).toEqual({ asked: true });
    await c.owner.query("update project_member set role = 'team' where project_id = $1 and user_id = $2", [P, USER.hana]);
    await built.worker.drain();
    expect(sent).toEqual([]);
    await c.owner.query("update project_member set role = 'co_manager' where project_id = $1 and user_id = $2", [P, USER.hana]);
    expect(await prepare()).toEqual({ asked: true });
    await built.worker.drain();
    expect((await waiting('layla')).deputy.reading).toMatchObject({ failed: false });
  });
});

describe('the same in Arabic', () => {
  beforeAll(() => start('arabic'), 240_000);
  afterAll(stop);

  it('fills the sheet from Arabic words, and Deputy puts forward the same two', async () => {
    const s = await sheet('layla', M(1), 'commitment');
    expect([s.draft.fields, s.date]).toMatchObject([{ title: 'سأرسل قائمة الواجهات يوم الخميس', ownerPersonId: PEOPLE.yousef, due: THURSDAY }, { on: THURSDAY, words: 'يوم الخميس' }]);
    ai = on;
    expect(await records('layla').prepare.mutate({ projectId: P, language: 'ar' })).toEqual({ asked: true });
    await built.worker.drain();
    const view = await records('layla').waiting.query({ projectId: P });
    expect(view.cards.map((x) => [x.draft.kind, x.title, x.due, x.why])).toEqual([
      ['commitment', 'إرسال قائمة الواجهات', THURSDAY, 'تذكر الرسالة عملًا محددًا سيُرسَل وموعده.'],
      ['decision', 'متى يرى الأطباء مسار الحجز؟', null, 'تذكر الرسالة اختيارًا محسومًا لترتيب العمل.'],
    ]);
    expect(view.deputy.reading).toMatchObject({ kept: 2, dropped: 1 });
  });
});

describe('on work in sprints', () => {
  let wg: Played;
  beforeAll(async () => {
    wg = await playedWadiGhaim();
  }, 240_000);
  afterAll(async () => wg?.close());

  it('Lina Farouk’s message on Wadi Ghaim refill app becomes a backlog item outside any sprint', async () => {
    const { project, messages } = await playConversation({ app: wg.built.app, env: wg.env }, 'wgr');
    const r = wg.api('layla').conversationRecords;
    const s = await r.prefill.query({ projectId: project, messageId: messages[0]!, proposalId: null, kind: 'commitment' });
    // In the backlog the sprint sets the date, so none is asked for.
    expect([s.place, s.gap, s.speaker?.name]).toEqual([{ in: 'backlog', phase: null, beside: null }, null, 'Lina Farouk']);
    const done = await r.record.mutate({ projectId: project, messageId: messages[0]!, proposalId: null, draft: filled(s as never, { title: 'Ask Reem to accept the four items' }), language: 'en' });
    const id = done.record.open ? done.record.id : '';
    const item = (await wg.owner.query('select sprint_id, backlog_rank is not null as in_backlog, deadline, (select array_agg(p.name) from task_assignment a join person p on p.id = a.person_id where a.task_id = t.id) as owners from plan_task t where id = $1', [id])).rows[0];
    expect(item).toEqual({ sprint_id: null, in_backlog: true, deadline: null, owners: ['Lina Farouk'] });
    expect((await wg.api('layla').backlog.item.query({ projectId: project, taskId: id })).item).toMatchObject({ name: 'Ask Reem to accept the four items' });
    expect((await r.fromChannel.query({ projectId: project, type: 'plan_task', recordId: id })).from!.messages).toMatchObject([{ id: messages[0], on: WEDNESDAY }]);
    await r.undo.mutate({ projectId: project, ...done.undo! });
    expect((await wg.owner.query('select 1 from plan_task where id = $1', [id])).rows).toEqual([]);
  });
});
