/**
 * The project conversation for the database tests (migration 0112; docs/conversation.md section 13).
 * Not part of the demo seed: the demo's own conversation is played through the routes by a fixture module.
 */
import type pg from 'pg';
import { DEMO } from '../seed/demo';

/** Rows of the other organisation, so another organisation's conversation has rows to miss. */
export const OTHER_TALK = {
  channel: '01a2309f-0000-7000-8000-0000000003a1',
  announcement: '01a2309f-0000-7000-8000-0000000003a2',
  reply: '01a2309f-0000-7000-8000-0000000003a3',
  file: '01a2309f-0000-7000-8000-0000000003a4',
  proposal: '01a2309f-0000-7000-8000-0000000003a5',
} as const;

export const CONVERSATION_TABLES = [
  'conversation_channel',
  'message',
  'message_mention',
  'message_ref',
  'message_file',
  'announcement_read',
  'channel_place',
] as const;

/**
 * One of each row for the other organisation, as the table owner writes them past row-level security: its
 * channel, an announcement its manager has pressed "Got it" on, a reply naming a person and a task, with a
 * file, the manager's place, and a commitment Deputy read in the announcement (migration 0113).
 */
export async function insertOtherConversation(c: pg.Client, other: { org: string; project: string; person: string; task: string; userId: string }): Promise<void> {
  const base = [other.org, other.project];
  await c.query("insert into conversation_channel (id, org_id, project_id, kind, deputy_reads, last_number) values ($1, $2, $3, 'team', true, 2)", [OTHER_TALK.channel, ...base]);
  await c.query(
    `insert into message (id, org_id, project_id, channel_id, number, author_id, author_person_id, words, origin, on_day, announced_until)
     values ($1, $2, $3, $4, 1, $5, $6, 'Other announcement, a secret', 'app', '2027-03-10', '2027-03-17')`,
    [OTHER_TALK.announcement, ...base, OTHER_TALK.channel, other.userId, other.person],
  );
  await c.query(
    `insert into message (id, org_id, project_id, channel_id, number, reply_to, author_id, words, origin, on_day)
     values ($1, $2, $3, $4, 2, $5, $6, 'Other reply, a secret', 'app', '2027-03-10')`,
    [OTHER_TALK.reply, ...base, OTHER_TALK.channel, OTHER_TALK.announcement, other.userId],
  );
  await c.query('insert into message_mention (org_id, project_id, channel_id, message_id, person_id) values ($1, $2, $3, $4, $5)', [...base, OTHER_TALK.channel, OTHER_TALK.reply, other.person]);
  await c.query("insert into message_ref (org_id, project_id, channel_id, message_id, place, record_type, record_id) values ($1, $2, $3, $4, 0, 'plan_task', $5)", [
    ...base, OTHER_TALK.channel, OTHER_TALK.reply, other.task,
  ]);
  await c.query(
    `insert into message_file (id, org_id, project_id, channel_id, message_id, place, kind, file_key, sha256, file_name, file_size, content_type, uploaded_by)
     values ($1, $2, $3, $4, $5, 0, 'file', $6, $7, 'other-secret.pdf', 9, 'application/pdf', $8)`,
    [OTHER_TALK.file, ...base, OTHER_TALK.channel, OTHER_TALK.reply, `${other.org}/${'b'.repeat(64)}`, 'b'.repeat(64), other.userId],
  );
  await c.query('insert into announcement_read (org_id, project_id, channel_id, message_id, user_id) values ($1, $2, $3, $4, $5)', [...base, OTHER_TALK.channel, OTHER_TALK.announcement, other.userId]);
  await c.query('insert into channel_place (org_id, project_id, channel_id, user_id, last_number) values ($1, $2, $3, $4, 2)', [...base, OTHER_TALK.channel, other.userId]);
  await c.query(
    `insert into message_proposal (id, org_id, project_id, channel_id, kind, state, words_key, origin, proposed_on, messages, quotes, fields, why, speaker_person_id)
     values ($1, $2, $3, $4, 'commitment', 'waiting', repeat('d', 64), 'deputy', '2027-03-10', array[$5::uuid], $6, '{"title": "Other proposal, a secret"}', 'Other reason, a secret.', $7)`,
    [OTHER_TALK.proposal, ...base, OTHER_TALK.channel, OTHER_TALK.announcement, JSON.stringify([{ messageId: OTHER_TALK.announcement, words: 'a secret', personId: other.person, on: '2027-03-10' }]), other.person],
  );
}

/**
 * Guests given a role of our own side on the demo's project: a team member's, the co-manager's and the
 * project manager's. An invitation can make each, and none of them reads the team channel (E147).
 */
export const GUESTS = {
  team: { id: '01a230a2-0000-7000-8000-0000000003b1', name: 'Guest on the team', role: 'team' },
  coManager: { id: '01a230a2-0000-7000-8000-0000000003b2', name: 'Guest co-manager', role: 'co_manager' },
  manager: { id: '01a230a2-0000-7000-8000-0000000003b3', name: 'Guest manager', role: 'manager' },
} as const;

/** Adds the guests to the demo organisation and project, each with a person on our side. */
export async function addGuests(c: pg.Client): Promise<void> {
  for (const [key, g] of Object.entries(GUESTS)) {
    const email = `${key.toLowerCase()}@guest.example`;
    await c.query('insert into auth."user" (id, name, email, email_verified) values ($1, $2, $3, true)', [g.id, g.name, email]);
    await c.query('insert into app_user (id, email, name, email_verified) values ($1, $2, $3, true)', [g.id, email, g.name]);
    await c.query("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'guest')", [DEMO.org, g.id]);
    const person = (
      await c.query('insert into person (id, org_id, project_id, party_id, name, email, user_id) values (app.uuidv7(), $1, $2, $3, $4, $5, $6) returning id', [
        DEMO.org, DEMO.project, DEMO.partyUs, g.name, email, g.id,
      ])
    ).rows[0].id as string;
    await c.query('insert into project_member (id, org_id, project_id, user_id, role, party_id, person_id) values (app.uuidv7(), $1, $2, $3, $4, $5, $6)', [
      DEMO.org, DEMO.project, g.id, g.role, DEMO.partyUs, person,
    ]);
  }
}
