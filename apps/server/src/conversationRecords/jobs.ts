/**
 * Deputy's propose_from_conversation (docs/conversation.md section 12; decision E155). When a manager opens
 * the conversation or Today and there is something new, one run is queued as that manager; it reads the
 * messages after the last one read, one part of them at a time, and its commitments and decisions wait as
 * cards once they pass code's checks (packages/ai/src/conversation.ts) and the database's own, on the
 * messages as they stand when they are saved. It writes nothing else: no message, task, entry, decision or link.
 *
 * It reads nothing while the channel's switch is off, nothing written while it was off, and nothing of the
 * last minutes, so that an exchange in progress is not cut. It reads a message again only where a card it made of
 * it went because one was changed or removed (`app.messages_to_read_again`), so that nobody's edit loses a
 * promise. The job and the row in What Deputy did hold ids,
 * numbers, counts and a fingerprint, never a word; and the row names nobody and no time, since a run says that a
 * manager opened a page (section 10).
 */
import { createHash } from 'node:crypto';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import {
  AiError,
  canonicalJson,
  CONVERSATION_PART,
  CONVERSATION_PROMPT_VERSION,
  NO_USAGE,
  proposeFromConversation,
  recordsNear,
  type AiProvider,
  type AiSetup,
  type CheckedConversationProposal,
  type ConversationMessage,
  type ConversationRecord,
  type ProposeFromConversationInput,
  type Usage,
} from '@almodeer/ai';
import { RECORD_FIELDS, type RecordFields } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import { deputyDayDone } from '../deputyDay';
import { inputKey, type Sent } from '../living/actions';
import { projectCalendar } from '../living/load';
import { log } from '../logger';
import { backoff, MAX_ATTEMPTS, type ClaimedJob, type JobOutcome } from '../pipeline';
import { conversationRuns, deputyRead, teamChannel, type ConversationRun } from './load';

/** `from` and `to`: the numbers of what is new, `to` before `from` when nothing is. `again`: the messages read again, and `beside` them the others of the cards they had. */
type JobPayload = ConversationRun['payload'] & { language: Locale; again: string[]; beside: string[] };
const asJob = (job: ClaimedJob) => ({ userId: job.requested_by, orgId: job.org_id });

type MessageRow = { id: string; number: number; reply_to: string | null; person_id: string | null; words: string; on_day: string; edited_on: string | null };

/** Words said elsewhere count from the day they were said, whenever they were added or put right. */
const MESSAGES = sql`select m.id, m.number, m.reply_to, coalesce(m.said_by_person_id, m.author_person_id) as person_id, m.words, coalesce(m.said_on, m.on_day)::text as on_day,
  case when m.said_on is null then m.edited_on::text end as edited_on from message m`;

type Part = { messages: MessageRow[]; again: { id: string; beside: string[] }[] };

/** The messages of the next part: those to read again, and those after a number, older than the wait, up to what one run reads. */
async function nextPart(tx: Tx, channelId: string, after: number, waitMinutes: number): Promise<Part> {
  const again = (await tx.execute<{ id: string; beside: string[] }>(sql`select id, beside from app.messages_to_read_again(${channelId}, ${waitMinutes})`)).rows;
  const rows = (
    await tx.execute<MessageRow>(
      sql`${MESSAGES} where m.channel_id = ${channelId} and m.removed_at is null and m.words is not null
            and (m.id = any(${sql.param(again.map((m) => m.id))}::uuid[]) or (m.number > ${after} and m.saved_at <= now() - make_interval(mins => ${waitMinutes}))) order by m.number limit ${CONVERSATION_PART.messages}`,
    )
  ).rows;
  let characters = 0;
  const fits = rows.findIndex((m) => (characters += m.words.length) > CONVERSATION_PART.characters);
  const messages = fits < 0 ? rows : rows.slice(0, Math.max(1, fits));
  const ids = new Set(messages.map((m) => m.id));
  return { messages, again: again.filter((m) => ids.has(m.id)) };
}

/** One for the same messages, and for each time one is read again: `changed`, when it or those beside it last were. */
const fingerprint = (channelId: string, part: Part, changed: string | null) =>
  createHash('sha256').update(canonicalJson({ channelId, last: part.messages.at(-1)!.number, messages: part.messages.map((m) => [m.id, m.words]), changed })).digest('hex');

/**
 * Asks Deputy to read what is new in the team channel, as the manager who opened a page. Safe to repeat: the
 * same messages are asked about once, and one run works at a time. Nothing is asked with Deputy off, once it has done all
 * it may in a day (they are read the next), with the channel's switch off, on an archived project, or for anyone but a manager who reads the channel.
 */
export async function prepareConversation(
  tx: Tx,
  ctx: { orgId: string; ai: () => AiSetup; waitMinutes: number; dayLimit: number },
  projectId: string,
  language: Locale,
): Promise<{ asked: boolean }> {
  const may = (
    await tx.execute<{ ok: boolean }>(sql`select app.manages_project(${projectId}) and app.reads_team_channel(${projectId}) and not app.project_archived(${projectId}) as ok`)
  ).rows[0]?.ok;
  if (!may || !ctx.ai().available || (await deputyDayDone(tx, ctx.dayLimit))) return { asked: false };
  const channel = await teamChannel(tx, projectId);
  if (!channel?.reads) return { asked: false };
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${channel.id} || ':conversation', 0))`);
  const runs = await conversationRuns(tx, channel.id);
  if (runs.some((r) => r.status === 'queued' || r.status === 'running')) return { asked: false };
  const read = (await deputyRead(tx, channel.id))?.to ?? 0;
  const after = Math.max(read, channel.readsAfter);
  const part = await nextPart(tx, channel.id, after, ctx.waitMinutes);
  if (part.messages.length === 0) return { asked: false };
  const again = part.again.map((m) => m.id);
  const beside = [...new Set(part.again.flatMap((m) => m.beside))].filter((id) => !again.includes(id));
  const changed = (
    await tx.execute<{ at: string | null }>(sql`select max(coalesce(m.removed_at, m.edited_at))::text as at from message m where m.channel_id = ${channel.id} and m.id = any(${sql.param([...again, ...beside])}::uuid[])`)
  ).rows[0]!.at;
  const fresh = part.messages.filter((m) => m.number > after);
  const payload: JobPayload = { key: fingerprint(channel.id, part, changed), from: fresh[0]?.number ?? after + 1, to: fresh.at(-1)?.number ?? after, language, again, beside };
  const queued = (
    await tx.execute<{ id: string }>(
      sql`insert into job (id, org_id, kind, subject_id, requested_by, payload)
          values (gen_random_uuid(), ${ctx.orgId}, 'propose_from_conversation', ${channel.id}, app.user_id(), ${JSON.stringify(payload)}::jsonb)
          on conflict (subject_id, (payload->>'key')) where kind = 'propose_from_conversation' and status <> 'failed' do nothing
          returning id`,
    )
  ).rows[0];
  return { asked: !!queued };
}

/** The channel a job is about, for whoever asked while they still manage the project and read it. */
async function channelOf(tx: Tx, job: ClaimedJob): Promise<{ id: string; projectId: string; reads: boolean; readsAfter: number } | null> {
  const row = (
    await tx.execute<{ project_id: string; deputy_reads: boolean; deputy_reads_after: number }>(
      sql`select project_id, deputy_reads, deputy_reads_after from conversation_channel where id = ${job.subject_id} and app.manages_project(project_id)`,
    )
  ).rows[0];
  return row ? { id: job.subject_id, projectId: row.project_id, reads: row.deputy_reads, readsAfter: row.deputy_reads_after } : null;
}

/** What Deputy is given: the part's messages as they are now, those they answer or were read with when they were read before, their people, and the open records near them. */
async function conversationInput(tx: Tx, channel: { id: string; projectId: string; readsAfter: number }, { from, to, language, again, beside }: JobPayload): Promise<ProposeFromConversationInput | null> {
  const fresh = (await tx.execute<MessageRow>(sql`${MESSAGES} where m.channel_id = ${channel.id} and (m.number between ${from} and ${to} or m.id = any(${sql.param(again)}::uuid[])) and m.removed_at is null and m.words is not null order by m.number`)).rows;
  if (fresh.length === 0) return null;
  const isNew = new Set(fresh.map((m) => m.id));
  const parents = [...new Set([...fresh.flatMap((m) => (m.reply_to ? [m.reply_to] : [])), ...beside])].filter((id) => !isNew.has(id));
  const before = (
    await tx.execute<MessageRow>(
      sql`${MESSAGES} where m.channel_id = ${channel.id} and m.id = any(${sql.param(parents)}::uuid[]) and m.number > ${channel.readsAfter} and m.removed_at is null and m.words is not null order by m.number`,
    )
  ).rows;
  const rows = [...before, ...fresh].sort((a, b) => a.number - b.number);
  const ids = sql`${sql.param(rows.map((m) => m.id))}::uuid[]`;

  // A task is named, as everyone on the plan reads it; any other record a message names stays unnamed.
  const marks = (
    await tx.execute<{ message_id: string; name: string | null }>(
      sql`select r.message_id, (select t.name from plan_task t where r.record_type = 'plan_task' and t.id = r.record_id) as name from message_ref r where r.message_id = any(${ids}) order by r.message_id, r.place`,
    )
  ).rows;
  const people = (
    await tx.execute<{ id: string; name: string; party: string }>(
      sql`select pe.id, pe.name, pa.name as party from person pe join party pa on pa.id = pe.party_id
          where pe.project_id = ${channel.projectId}
            and (pe.id = any(${sql.param(rows.flatMap((m) => (m.person_id ? [m.person_id] : [])))}::uuid[]) or pe.id in (select mm.person_id from message_mention mm where mm.message_id = any(${ids})))
          order by pe.name, pe.id`,
    )
  ).rows;
  // What it writes of someone's words is shown to them, so no decision is sent that one of them may not read: it is its
  // managers' and of those it involves.
  const readers = (
    await tx.execute<{ id: string }>(
      sql`select r.person_id as id from app.channel_readers(${channel.projectId}, ${channel.id}) r join project_member pm on pm.project_id = ${channel.projectId} and pm.user_id = r.user_id
          where pm.role = 'team' and r.person_id = any(${sql.param(rows.flatMap((m) => (m.person_id ? [m.person_id] : [])))}::uuid[])`,
    )
  ).rows.map((r) => r.id);
  const read = async (query: ReturnType<typeof sql>) => (await tx.execute<ConversationRecord & Record<string, unknown>>(query)).rows;
  const commitments = await read(
    sql`select t.id, t.name as title, (select array_agg(a.person_id::text) from task_assignment a where a.task_id = t.id) as owners, t.deadline::text as due from plan_task t where t.project_id = ${channel.projectId} and t.status <> 'done' and exists (select 1 from task_assignment a where a.task_id = t.id)
          and not exists (select 1 from plan_task c where c.parent_id = t.id) order by t.position, t.id`,
  );
  const decisions = await read(
    sql`select id, question as title from decision where project_id = ${channel.projectId} and kind = 'general' and status = 'open'
          and involved_person_ids || agreed_with_person_ids @> ${sql.param(readers)}::uuid[] order by raised_on, id`,
  );
  return {
    language,
    people,
    messages: rows.map(
      (m): ConversationMessage => ({
        id: m.id,
        personId: m.person_id,
        on: m.on_day,
        replyTo: m.reply_to,
        words: m.words,
        named: marks.filter((r) => r.message_id === m.id).map((r) => r.name),
        readBefore: !isNew.has(m.id),
        editedOn: m.edited_on,
      }),
    ),
    commitments: recordsNear(rows, commitments),
    decisions: recordsNear(rows, decisions),
    calendar: await projectCalendar(tx, channel.projectId),
  };
}

/** A checked proposal as its card keeps it: the sentences it rests on, and what the sheet would save. */
function cardOf(p: CheckedConversationProposal, involved: readonly string[]) {
  const fields: RecordFields =
    p.kind === 'commitment'
      ? RECORD_FIELDS.commitment.parse({ title: p.title, ownerPersonId: p.ownerPersonId, due: p.due, dateWords: p.dateWords, waits: { who: 'manager' }, place: null })
      : RECORD_FIELDS.decision.parse({ question: p.question, context: null, decideBy: null, taskId: null, involved, chosen: p.chosen, reason: p.reason, decided: true });
  return { kind: p.kind, quotes: p.quotes, alone: p.alone, needsTitle: p.asSaid, fields };
}

/**
 * Whom a decision's card offers as involved: the people on our side, still on the project, who said its words, or whom they
 * answer. Who is involved reads the decision and its reason, so one who does not read the channel, such as a sponsor
 * quoted in it, is offered only when every message the card rests on is their own (section 9).
 */
function involvedIn(p: CheckedConversationProposal, messages: readonly ConversationMessage[], people: { ourSide: ReadonlySet<string>; readers: ReadonlySet<string> }): string[] {
  const said = new Map(messages.map((m) => [m.id, m.personId]));
  const says = new Set(p.quotes.filter((q) => !q.reason).map((q) => q.messageId));
  const talked = messages.filter((m) => says.has(m.id) || (m.replyTo !== null && says.has(m.replyTo))).flatMap((m) => (m.personId ? [m.personId] : []));
  return [...new Set(talked)].filter((id) => people.ourSide.has(id) && (people.readers.has(id) || p.quotes.every((q) => said.get(q.messageId) === id)));
}

/**
 * Saves the cards of a run, each on its own: one that code or the database refuses, whatever for, is left out and costs no
 * other. First the messages: what was changed since it was sent is to be read again, and what was read again is done with.
 */
async function saveCards(tx: Tx, channelId: string, cards: readonly (() => ReturnType<typeof cardOf>)[], marks: Record<string, string>, again: readonly string[]): Promise<{ id: string; kind: string }[]> {
  const save = async (on: Tx, card: readonly ReturnType<typeof cardOf>[], readAgain: readonly string[]) =>
    (await on.execute<{ id: string; kind: string }>(sql`select id, kind from app.save_proposals(${channelId}, ${JSON.stringify(card)}::jsonb, ${JSON.stringify(marks)}::jsonb, ${sql.param([...readAgain])}::uuid[])`)).rows;
  await save(tx, [], again);
  const saved: { id: string; kind: string }[] = [];
  for (const card of cards) {
    try {
      saved.push(...(await tx.transaction((one) => save(one, [card()], []))));
    } catch (error) {
      log('warn', 'conversation.card_failed', { error: error instanceof Error ? error.name : 'unknown' });
    }
  }
  return saved;
}

type Outcome = { status: 'succeeded' | 'failed'; error: string | null; kept: number; dropped: number; usage: Usage; proposal?: unknown };

/** Writes what a run did, naming nobody and no time (`app.log_conversation_run`). */
async function logRun(tx: Tx, job: ClaimedJob, sent: Sent, outcome: Outcome): Promise<void> {
  const row = { ...outcome, model: sent.model ?? null, promptVersion: CONVERSATION_PROMPT_VERSION, inputKey: sent.input === undefined ? null : inputKey(sent.input) };
  await tx.execute(sql`select app.log_conversation_run(${job.id}, ${JSON.stringify(row)}::jsonb)`);
}

/** Records a run that stopped, with what it sent if it had asked. */
export async function failConversationJob(db: Db, job: ClaimedJob, code: string, sent: Sent = {}): Promise<void> {
  await withContext(db, asJob(job), async (tx) => {
    if (!(await channelOf(tx, job))) return;
    await logRun(tx, job, sent, { status: 'failed', error: code, kept: 0, dropped: 0, usage: sent.usage ?? NO_USAGE });
  });
}

/** Runs one of Deputy's readings of a channel. `pinned` is the pinned date in development and tests, which the cards' day follows. */
export async function runConversationJob(db: Db, ai: AiSetup, job: ClaimedJob, pinned: string | undefined): Promise<JobOutcome> {
  const sent: Sent = {};
  /** Set once Deputy has answered: marks the messages as read, with nothing kept of them. */
  const answered: { keepNothing?: () => Promise<void> } = {};
  try {
    if (!ai.available) {
      await failConversationJob(db, job, 'not_configured');
      return { outcome: 'failed', error: 'run.not_configured' };
    }
    const loaded = await withContext(db, asJob(job), async (tx) => {
      const channel = await channelOf(tx, job);
      const payload = (await tx.execute<{ payload: JobPayload }>(sql`select payload from job where id = ${job.id}`)).rows[0]?.payload;
      if (!channel || !payload) return 'gone' as const;
      // Switched off since it was asked for, or every message removed: there is nothing to read.
      const input = channel.reads && payload.from > channel.readsAfter ? await conversationInput(tx, channel, payload) : null;
      if (!input) return 'nothing' as const;
      const marks = await tx.execute<{ id: string; mark: string }>(sql`select m.id, app.words_mark(array[m.id]) as mark from message m where m.id = any(${sql.param(input.messages.map((m) => m.id))}::uuid[])`);
      return { channel, payload, input, marks: Object.fromEntries(marks.rows.map((m) => [m.id, m.mark])) };
    });
    if (loaded === 'gone') return { outcome: 'failed', error: 'run.not_found' };
    if (loaded === 'nothing') return { outcome: 'done' };
    const { channel, payload, input, marks } = loaded;
    // Fingerprinted by the ids of what was sent, never its words.
    const logged = { messages: input.messages.map((m) => m.id), commitments: input.commitments.map((r) => r.id), decisions: input.decisions.map((r) => r.id), language: input.language };
    const { provider } = ai;
    Object.assign(sent, { input: logged, model: provider.model });
    const read = { from: payload.from, to: payload.to };
    const answering: AiProvider = {
      name: provider.name,
      model: provider.model,
      complete: async (request) => {
        const answer = await provider.complete(request);
        Object.assign(sent, { usage: answer.usage, model: answer.model });
        answered.keepNothing = () =>
          withContext(db, asJob(job), async (tx) => {
            // Where it is the saving that fails, the run is logged all the same: that is what counts its messages as read.
            await tx.transaction((one) => saveCards(one, channel.id, [], marks, payload.again)).catch(() => undefined);
            await logRun(tx, job, sent, { status: 'succeeded', error: null, kept: 0, dropped: 0, usage: answer.usage, proposal: { ...read, cards: [], dropped: [] } });
          });
        return answer;
      },
    };
    const { proposals, usage } = await proposeFromConversation(answering, input, { effort: ai.effort });
    await withContext(db, asJob(job), async (tx) => {
      const ids = async (query: ReturnType<typeof sql>) => new Set((await tx.execute<{ id: string }>(query)).rows.map((r) => r.id));
      const people = {
        ourSide: await ids(sql`select pe.id from person pe join party pa on pa.id = pe.party_id where pe.project_id = ${channel.projectId} and pa.kind in ('internal', 'sponsor') and (pe.user_id is null or app.has_account(pe.id))`),
        readers: await ids(sql`select person_id as id from app.channel_readers(${channel.projectId}, ${channel.id}) where person_id is not null`),
      };
      const { kept } = proposals;
      if (pinned) await tx.execute(sql`select set_config('app.today', ${pinned}, true)`);
      const saved = await saveCards(tx, channel.id, kept.map((p) => () => cardOf(p, involvedIn(p, input.messages, people))), marks, payload.again);
      await logRun(tx, job, sent, {
        status: 'succeeded', error: null, kept: saved.length, dropped: proposals.dropped.length + kept.length - saved.length, usage,
        proposal: { ...read, cards: saved, dropped: proposals.dropped },
      });
    });
    return { outcome: 'done' };
  } catch (error) {
    if (error instanceof AiError) {
      if (error.retryable && job.attempts < MAX_ATTEMPTS) return { outcome: 'retry', error: `ai.${error.code}`, delaySeconds: backoff(job.attempts) };
      await failConversationJob(db, job, error.code, sent);
      return { outcome: 'failed', error: `ai.${error.code}` };
    }
    // An answer that cannot be read or saved, however often it is asked for: the messages are read all the same, or every opening of the page would ask about them again.
    if (answered.keepNothing && job.attempts >= MAX_ATTEMPTS) {
      log('error', 'conversation.answer_failed', { job: job.id, error: error instanceof Error ? error.name : 'unknown' });
      await answered.keepNothing();
      return { outcome: 'done' };
    }
    throw error;
  }
}
