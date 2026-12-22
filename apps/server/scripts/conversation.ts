/**
 * The demo's conversations (docs/conversation.md section 14.2): demo data, fictional and written by us,
 * played through the server's own routes with the project's day pinned to each day it plays, so every
 * message carries the day it would have had.
 *
 * - `qpp`: the Qamar patient portal's team channel, ten messages from Sunday 7 to Wednesday 10 March 2027:
 *   Layla Haddad's announcement, a promise, a reply that mentions her, Sami Odeh's words added from Teams,
 *   a photo of the whiteboard (drawn by us), a decision, a message naming a task, and three more.
 * - `wgr`: one message by Lina Farouk on Wadi Ghaim refill app, so a second project has a channel.
 * - `qlr`: four messages with one file on Qamar lab results app, one of them a promise its writer proposes as
 *   a commitment and nobody has recorded.
 *   Played by the archive's tests and journeys alone: its file joins QLR's archive, whose figures
 *   earlier steps state, so `pnpm db:seed` leaves it out.
 * - `arabic`: four messages of the same week in Arabic on the Qamar patient portal, played by the Arabic
 *   journeys alone.
 *
 * It makes no record: what a message becomes is made in the journeys, so the counts of the demo's projects
 * stay as they are.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO } from '@almodeer/db';
import { RECORD_MARK, RecordDraftSchema, uuidv7, type SaidWhere } from '@almodeer/domain';
import { ORG_HEADER, type createApp } from '../src/app';
import { conversationPaths } from '../src/conversation/paths';
import { clientOf, signInDev } from './wadi-ghaim';

type App = ReturnType<typeof createApp>['app'];

/** The files the conversations carry, in apps/e2e/fixtures/conversation, drawn by us. */
const FILES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../e2e/fixtures/conversation');

interface Said {
  /** The day it is written on. */
  on: string;
  by: 'layla' | 'hana' | 'yousef' | 'lina';
  words: string;
  /** The message it answers, by its place in the list, from 1. */
  replyTo?: number;
  /** An announcement's last day. */
  until?: string;
  /** Words said elsewhere and added by `by`. */
  said?: { name: string; where: SaidWhere; on: string };
  file?: string;
  /** The task `RECORD_MARK` stands for in the words. */
  task?: string;
  /** Proposed by its writer as a commitment, as the sheet fills it, so it waits for the managers. */
  proposed?: true;
}

export const CONVERSATIONS = {
  qpp: {
    code: 'QPP',
    messages: [
      { on: '2027-03-07', by: 'layla', until: '2027-03-14', words: 'The design review has not started. Until the solution design document is complete, please send no draft of it to Qamar.' },
      { on: '2027-03-08', by: 'yousef', words: 'Section 5 is half written. I will send the interface list by Thursday.' },
      { on: '2027-03-08', by: 'hana', replyTo: 2, words: 'Thanks. @Layla Haddad the clinicians can see the booking flow on Thursday too.' },
      {
        on: '2027-03-08',
        by: 'hana',
        said: { name: 'Sami Odeh', where: 'teams', on: '2027-03-08' },
        words: 'If the test environments are not open by the end of the month, we cannot test messaging with real data.',
      },
      { on: '2027-03-09', by: 'hana', file: 'qpp-booking-flow-whiteboard.png', words: 'The whiteboard from this morning, with the booking flow.' },
      { on: '2027-03-09', by: 'layla', words: 'Decided: the clinicians see the booking flow before the design review, not after it.' },
      { on: '2027-03-09', by: 'layla', task: 'Set up development and test environments', words: `This is what holds messaging up: ${RECORD_MARK}` },
      { on: '2027-03-10', by: 'hana', words: 'Yousef will finish section 5 on Sunday.' },
      { on: '2027-03-10', by: 'yousef', words: 'Cleaning the workshop notes took a day because every clinic used its own form. One form for all of them next time.' },
      { on: '2027-03-10', by: 'yousef', words: 'Does anyone have the list of clinics?' },
    ],
  },
  wgr: {
    code: 'WGR',
    messages: [{ on: '2027-03-10', by: 'lina', words: 'The four items done in this sprint passed their tests. They wait for Reem now.' }],
  },
  qlr: {
    code: 'QLR',
    messages: [
      { on: '2027-03-08', by: 'hana', words: 'Qamar asked for the notice we made for the lab desks. Does anyone still have it?' },
      { on: '2027-03-08', by: 'yousef', replyTo: 1, file: 'qlr-lab-desk-notice.png', words: 'Here it is, as the clinics printed it.' },
      { on: '2027-03-09', by: 'yousef', proposed: true, words: 'I will send the list of questions the clinics still ask by Sunday.' },
      { on: '2027-03-09', by: 'hana', words: 'Good. After that there is nothing left to hand over.' },
    ],
  },
  arabic: {
    code: 'QPP',
    messages: [
      { on: '2027-03-08', by: 'yousef', words: 'القسم الخامس نصفه مكتوب. سأرسل قائمة الواجهات يوم الخميس.' },
      { on: '2027-03-08', by: 'hana', replyTo: 1, words: 'شكرًا. @Layla Haddad يمكن أن يرى الأطباء مسار الحجز يوم الخميس أيضًا.' },
      { on: '2027-03-09', by: 'layla', words: 'تقرر أن يرى الأطباء مسار الحجز قبل مراجعة التصميم، لا بعدها.' },
      { on: '2027-03-10', by: 'hana', words: 'سينتهي يوسف من القسم الخامس يوم الأحد.' },
    ],
  },
} as const satisfies Record<string, { code: string; messages: readonly Said[] }>;

export type Conversation = keyof typeof CONVERSATIONS;

export interface ConversationOptions {
  app: App;
  /** The server's settings, whose pinned day the play moves. */
  env: { ALMODEER_TODAY?: string; APP_ORIGIN: string };
}

export interface ConversationIds {
  project: string;
  channel: string;
  /** Each message's id, in the order written. */
  messages: string[];
  /** The cards that wait to be recorded. */
  proposals: string[];
}

/** Plays one of the conversations, each message as the person who writes it, and leaves the day at its last. */
export async function playConversation(o: ConversationOptions, which: Conversation): Promise<ConversationIds> {
  const { code, messages }: { code: string; messages: readonly Said[] } = CONVERSATIONS[which];
  const cookies = new Map<Said['by'], string>();
  for (const { by } of messages) if (!cookies.has(by)) cookies.set(by, await signInDev(o.app, DEMO.users[by].email, o.env.APP_ORIGIN));
  const first = clientOf(o.app, cookies.get(messages[0]!.by)!);
  const project = (await first.projects.list.query()).find((p) => p.code === code)!.id;
  const people = new Map((await first.projects.people.query({ projectId: project })).parties.flatMap((pa) => pa.people.map((pe) => [pe.name, pe.id] as const)));

  const ids: string[] = [];
  const proposals: string[] = [];
  let channel = '';
  for (const m of messages) {
    o.env.ALMODEER_TODAY = m.on;
    const cookie = cookies.get(m.by)!;
    const { conversation, conversationRecords, plan } = clientOf(o.app, cookie);
    const task = m.task ? (await plan.get.query({ projectId: project })).tasks.find((t) => t.name === m.task)! : null;
    const files = m.file ? [await send(o, project, cookie, m.file)] : [];
    const base = { projectId: project, id: uuidv7(), words: m.words, records: task ? [{ type: 'plan_task' as const, id: task.id }] : [] };
    const posted = m.until
      ? await conversation.announce.mutate({ ...base, until: m.until, files })
      : m.said
        ? await conversation.addSaid.mutate({ ...base, personId: people.get(m.said.name)!, where: m.said.where, on: m.said.on })
        : await conversation.post.mutate({ ...base, channelId: null, replyTo: m.replyTo ? ids[m.replyTo - 1]! : null, files });
    ids.push(posted.id);
    channel = posted.channelId;
    if (m.proposed) {
      const { draft, mark } = await conversationRecords.prefill.query({ projectId: project, messageId: posted.id, kind: 'commitment' });
      proposals.push((await conversationRecords.propose.mutate({ projectId: project, messageId: posted.id, pressId: uuidv7(), mark, draft: RecordDraftSchema.parse(draft) })).id);
    }
  }
  return { project, channel, messages: ids, proposals };
}

/** Sends a file as the writing box does, before the message that carries it. */
async function send(o: ConversationOptions, project: string, cookie: string, name: string): Promise<string> {
  const form = new FormData();
  form.set('file', new Blob([new Uint8Array(readFileSync(path.join(FILES, name)))]), name);
  const res = await o.app.fetch(new Request(`http://localhost${conversationPaths.upload(project)}`, { method: 'POST', headers: { cookie, [ORG_HEADER]: DEMO.org, origin: o.env.APP_ORIGIN }, body: form }));
  if (res.status !== 201) throw new Error(`Sending ${name} failed: ${res.status}`);
  return ((await res.json()) as { id: string }).id;
}
