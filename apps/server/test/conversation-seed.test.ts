/**
 * The demo's conversations as `pnpm db:seed` and the journeys play them (docs/conversation.md section 14),
 * through the server's routes on the demo with its other two projects: each message on its day and as its
 * writer, the figures the design works out by hand from them, and no figure of an earlier step moved.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RECORD_MARK } from '@almodeer/domain';
import { saidElsewhereLine } from '@almodeer/i18n';
import { CONVERSATIONS, playConversation, type Conversation, type ConversationIds } from '../scripts/conversation';
import { playedPortfolio, PORTFOLIO_TODAY, type PlayedPortfolio, type Who } from './portfolio-setup';

let p: PlayedPortfolio;
let before: string;
const played = {} as Record<'qpp' | 'wgr' | 'qlr', ConversationIds>;

/** What the demo's projects count, as Noura Al-Faisal and Layla Haddad read it on Wednesday 10 March 2027. */
async function figures(): Promise<string> {
  p.day(PORTFOLIO_TODAY);
  const layla = p.api('layla');
  const read = [
    await p.api('noura').portfolio.list.query(),
    ...(await Promise.all([p.ids.qpp, p.ids.wgr].flatMap((projectId) => [layla.commitments.list.query({ projectId }), layla.status.read.query({ projectId }), layla.people.prompts.query({ projectId })]))),
    // Its archive, without what the conversation adds beside it, which the last test here reads.
    { ...(await p.api('hana').archive.items.query({ projectId: p.ids.qlr })), conversationFiles: null },
  ];
  return JSON.stringify(read, (_, v: unknown) => (typeof v === 'bigint' ? String(v) : v));
}

beforeAll(async () => {
  p = await playedPortfolio();
  before = await figures();
  for (const which of ['qpp', 'wgr', 'qlr'] as const) played[which] = await playConversation({ app: p.built.app, env: p.env }, which);
}, 600_000);
afterAll(async () => p?.close());

const page = (who: Who, projectId: string) => p.api(who).conversation.page.query({ projectId });
/** Every message of a channel in the order written, replies among them. */
const written = async (who: Who, projectId: string) => (await page(who, projectId)).messages.flatMap((m) => [m, ...m.replies.shown]).sort((a, b) => a.number - b.number);

describe('the demo’s conversations', () => {
  it('hold every message on its day, as its writer', async () => {
    const readers = { qpp: 'yousef', wgr: 'layla', qlr: 'yousef' } as const;
    const names = { layla: 'Layla Haddad', hana: 'Hana Aziz', yousef: 'Yousef Karim', lina: 'Lina Farouk' };
    for (const which of ['qpp', 'wgr', 'qlr'] as const) {
      const messages = await written(readers[which], p.ids[which]);
      expect(messages.map((m) => m.id)).toEqual(played[which].messages);
      expect(messages.map((m) => [m.onDay, m.author, m.words])).toEqual(CONVERSATIONS[which].messages.map((m) => [m.on, names[m.by], m.words]));
    }
  });

  it('on the patient portal: the announcement, the words added from Teams, the photo and the task named', async () => {
    const messages = await written('yousef', p.ids.qpp);
    expect(messages[0]!.announcement).toEqual({ until: '2027-03-14', ended: false });
    expect(messages[2]).toMatchObject({ replyTo: messages[1]!.id, people: [{ name: 'Layla Haddad' }] });
    expect(messages[3]).toMatchObject({ author: 'Hana Aziz', saidBy: 'Sami Odeh', origin: 'added', said: { where: 'teams', on: '2027-03-08' } });
    expect(saidElsewhereLine('en', { name: messages[3]!.saidBy, where: messages[3]!.said!.where, on: messages[3]!.said!.on, by: messages[3]!.author })).toBe('Sami Odeh, in Teams on 8 March 2027 · added by Hana Aziz');
    expect(messages[4]!.files).toMatchObject([{ name: 'qpp-booking-flow-whiteboard.png', kind: 'photo' }]);
    expect(messages[6]!.words).toContain(RECORD_MARK);
    expect(messages[6]!.records).toMatchObject([{ open: true, type: 'plan_task', name: 'Set up development and test environments', owners: ['Tariq Habib'] }]);
  });

  it('wait for each reader as worked out by hand: one mention for Layla, one answer for Yousef, and the announcement for Yousef and Hana until 14 March', async () => {
    const waits = async (day: string) => {
      p.day(day);
      const all = await Promise.all((['layla', 'hana', 'yousef'] as const).map(async (who) => [who, await p.api(who).conversation.marks.query({ projectId: p.ids.qpp })] as const));
      return Object.fromEntries(all.map(([who, m]) => [who, { mentions: m.mentions.count, first: m.mentions.first === played.qpp.messages[2], announcements: m.announcements.length }]));
    };
    const theirs = { layla: { mentions: 1, first: true, announcements: 0 }, hana: { mentions: 0, first: false, announcements: 1 }, yousef: { mentions: 1, first: true, announcements: 1 } };
    expect(await waits(PORTFOLIO_TODAY)).toEqual(theirs);
    expect(await waits('2027-03-14')).toEqual(theirs);
    expect(await waits('2027-03-15')).toEqual({ layla: theirs.layla, hana: { ...theirs.hana, announcements: 0 }, yousef: { ...theirs.yousef, announcements: 0 } });
    p.day(PORTFOLIO_TODAY);
  });

  it('show a task named on its own exactly as the Schedule has it, for every row of the two plans that have phases', async () => {
    const seen = { alone: 0, phases: { not_started: 0, in_progress: 0, done: 0 }, noDate: 0 };
    for (const [which, who] of [['qpp', 'yousef'], ['wgr', 'layla']] as const) {
      const projectId = p.ids[which];
      const tasks = (await p.owner.query<{ id: string }>('select id from plan_task where project_id = $1 order by id', [projectId])).rows;
      const cards = async (ids: string[]) => (await p.api(who).conversation.previews.query({ projectId, records: ids.map((id) => ({ type: 'plan_task' as const, id })) })).records;
      const plan = await p.api(who).plan.get.query({ projectId });
      const onSchedule = new Map(plan.tasks.map((t) => [t.id, t]));
      const names = new Map(plan.people.map((x) => [x.id, x.name]));
      for (let i = 0; i < tasks.length; i += 20) {
        const some = tasks.slice(i, i + 20);
        const together = await cards(some.map((t) => t.id));
        for (const [n, t] of some.entries()) {
          const alone = (await cards([t.id]))[0]!;
          expect([which, alone]).toEqual([which, together[n]]);
          const row = onSchedule.get(t.id);
          if (row) expect(alone).toMatchObject({ name: row.name, status: row.status, summary: row.summary, milestone: row.milestone, due: row.deadline ?? row.baseline?.finish ?? row.finish, owners: row.assignees.map((a) => names.get(a.personId)) });
          if (alone.open && alone.type === 'plan_task') {
            seen.alone++;
            if (alone.summary) seen.phases[alone.status]++;
            if (alone.due === null) seen.noDate++;
          }
        }
      }
    }
    // Every kind was met: tasks with a date of their own, phases at each stage, and items of a backlog that have no date at all.
    // An epic whose items in sprints are all done is still in progress while others of its items wait in the backlog.
    expect(seen).toEqual({ alone: 85, phases: { not_started: 5, in_progress: 5, done: 2 }, noDate: 18 });
  });

  it('move no figure of the demo’s projects', async () => {
    expect(await figures()).toBe(before);
  });

  it('play in Arabic after them, for the Arabic journeys', async () => {
    const which: Conversation = 'arabic';
    const { messages } = await playConversation({ app: p.built.app, env: p.env }, which);
    const arabic = (await written('hana', p.ids.qpp)).slice(-CONVERSATIONS.arabic.messages.length);
    expect(arabic.map((m) => [m.id, m.onDay, m.words])).toEqual(CONVERSATIONS.arabic.messages.map((m, i) => [messages[i], m.on, m.words]));
    expect(arabic[1]).toMatchObject({ replyTo: messages[0], people: [{ name: 'Layla Haddad' }] });
  });
});
