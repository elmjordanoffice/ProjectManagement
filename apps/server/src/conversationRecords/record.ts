/**
 * Turning what was said into a record (docs/conversation.md sections 6.1 to 6.4; decisions E148 and E149).
 * Each record is made by the code its own page uses, in one transaction with its link from the message, so
 * there is never a record without its message or a link without its record.
 *
 * Managers record; the database refuses anyone else, whichever way they ask. Only the project manager
 * decides, so a decision the co-manager records is saved open.
 *
 * One thing never gets two records: a press sent twice gives back what its first sending made; a message that is
 * such a record already, or that a card waits on which the press does not name, is refused by name unless the
 * manager says this is another; and so is one whose words changed since the sheet was filled from them
 * (`app.settle_proposal`, under the channel's lock).
 */
import { sql, type Tx } from '@almodeer/db';
import { draftGap, RECORD_TABLE, type ConversationRecordRefusal, type RecordDraft, type RecordKind, type RecordPlace } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { requireManager } from '../access';
import { addBacklogItem } from '../agile/addItem';
import type { Reader } from '../conversation/reader';
import { createDecision, decide, type Acting } from '../decisions/record';
import { recordRequest } from '../decisions/requests';
import { addTask, addTaskLink, requireOwedParty, taskFacts } from '../plan/addTask';
import { addEntry } from '../registers/addEntry';
import { recordViews, type RecordView } from './load';
import { readOutline, usualPlace } from './place';
import { sourceOf, type Source } from './prefill';

const refuse = (name: ConversationRecordRefusal) => new TRPCError({ code: 'BAD_REQUEST', message: name });

type About = { messageId: string | null; proposalId: string | null };
/** What each press sends: its own id, and the mark of the words the sheet was filled from. */
type Press = { pressId: string; mark: string };

export interface Recorded {
  kind: RecordKind;
  record: RecordView;
  /** What "Undo" sends back: for a task made here, the version it was made at. Null for a record that is changed on its own page. */
  undo: { proposalId: string; version: number | null } | null;
}

/** Makes the record a sheet or a card describes, and links it to the message it came from. */
export async function recordMessage(tx: Tx, who: Reader, act: Acting & { deputy: boolean }, input: About & Press & { again: boolean; draft: RecordDraft; language: 'en' | 'ar' }): Promise<Recorded> {
  const before = await pressedBefore(tx, who, input.pressId);
  if (before) return before;
  const s = await sourceOf(tx, who, input);
  await requireManager(tx, who.projectId);
  const { draft } = input;
  const place = draft.kind === 'commitment' || draft.kind === 'task' ? (draft.fields.place ?? usualPlace(await readOutline(tx, who.projectId), named(s))) : null;
  const gap = draftGap(draft, { place: place?.in ?? 'plan', decides: who.projectRole === 'manager' });
  if (gap) throw refuse(gap);
  const id = await make(tx, who, act, s, draft, place, input.language);
  return settle(tx, who, input, draft.kind, id, { made: true, again: input.again });
}

/** "Link to this instead": joins the message to a record the project already holds, and makes nothing. */
export async function linkMessage(tx: Tx, who: Reader, input: About & Press & { again: boolean; kind: RecordKind; recordId: string }): Promise<Recorded> {
  const before = await pressedBefore(tx, who, input.pressId);
  if (before) return before;
  await sourceOf(tx, who, input);
  await requireManager(tx, who.projectId);
  return settle(tx, who, input, input.kind, input.recordId, { made: false, again: input.again });
}

/** "Propose it": puts what a message says before the managers, as the sheet holds it. */
export async function proposeRecord(tx: Tx, who: Reader, input: Press & { messageId: string; again: boolean; draft: RecordDraft }): Promise<{ id: string }> {
  const s = await sourceOf(tx, who, { messageId: input.messageId, proposalId: null });
  requireAsked(s, input.draft);
  if (input.draft.kind === 'decision' && input.draft.fields.question === null) throw refuse('questionNeeded');
  return (
    await tx.execute<{ id: string }>(
      sql`select app.propose_record(${who.projectId}, ${input.messageId}, ${input.draft.kind}, ${JSON.stringify(input.draft.fields)}::jsonb, ${input.pressId}, ${input.again}, ${input.mark}) as id`,
    )
  ).rows[0]!;
}

/**
 * "Undo", for a commitment, a task, or a link to a record the project held: the task and the link go together,
 * and a card that was waiting waits again. A task changed since it was made is refused, as deleting it from
 * the plan would be.
 */
export async function undoRecord(tx: Tx, who: Reader, input: { proposalId: string; version: number | null }): Promise<void> {
  const row = (await tx.execute<{ record_id: string; made: boolean }>(sql`select record_id, made from app.undo_record(${who.projectId}, ${input.proposalId})`)).rows[0]!;
  if (!row.made) return;
  if (input.version === null) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
  await tx.execute(sql`select app.delete_tasks(${who.projectId}, ${JSON.stringify([{ id: row.record_id, version: input.version }])}::jsonb)`);
}

const named = (s: Source): string[] => s.message.records.flatMap((r) => (r.open && r.type === 'plan_task' ? [r.id] : []));

/** A client request is the words of a client's or a vendor's person, and of the one who said them. */
function requireAsked(s: Source, draft: RecordDraft): void {
  if (draft.kind !== 'request') return;
  const outside = s.speaker?.side === 'client' || s.speaker?.side === 'vendor';
  if (!outside || s.speaker?.id !== draft.fields.fromPersonId) throw refuse('notFromClient');
}

/**
 * What a press made when it was first sent, for the same press sent again because its answer was lost: null the
 * first time. Two sendings that meet wait for one another here.
 */
async function pressedBefore(tx: Tx, who: Reader, pressId: string): Promise<Recorded | null> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${pressId} || ':press', 0))`);
  const row = (
    await tx.execute<{ id: string; kind: RecordKind; record_id: string; record_made: boolean }>(
      sql`select id, kind, record_id, record_made from message_proposal where project_id = ${who.projectId} and press_id = ${pressId} and state = 'recorded'`,
    )
  ).rows[0];
  return row ? answer(tx, who, row.id, row.kind, row.record_id, row.record_made) : null;
}

/** Joins the record and the message. */
async function settle(tx: Tx, who: Reader, about: About & Press, kind: RecordKind, id: string, { made, again }: { made: boolean; again: boolean }): Promise<Recorded> {
  const proposalId = (
    await tx.execute<{ id: string }>(
      sql`select app.settle_proposal(${who.projectId}, ${about.messageId}::uuid, ${about.proposalId}::uuid, ${kind}, ${id}, ${made}, ${about.pressId}, ${again}, ${about.mark}) as id`,
    )
  ).rows[0]!.id;
  return answer(tx, who, proposalId, kind, id, made);
}

/** What the person sees next: the record, and what "Undo" sends back. */
async function answer(tx: Tx, who: Reader, proposalId: string, kind: RecordKind, id: string, made: boolean): Promise<Recorded> {
  const type = RECORD_TABLE[kind];
  const record = (await recordViews(tx, who, [{ type, id }])).get(`${type}:${id}`);
  // Deleted since, by whoever pressed or someone else.
  if (!record) throw refuse('recordUnfit');
  const undo = !made ? { proposalId, version: null } : type === 'plan_task' ? { proposalId, version: (await taskFacts(tx, id)).version } : null;
  return { kind, record, undo };
}

/** Makes one record by its own page's code. */
async function make(tx: Tx, who: Reader, act: Acting & { deputy: boolean }, s: Source, draft: RecordDraft, place: RecordPlace | null, language: 'en' | 'ar'): Promise<string> {
  const { projectId } = who;
  switch (draft.kind) {
    case 'commitment':
    case 'task':
      return makeTask(tx, who, act, draft, place!);
    case 'decision': {
      const f = draft.fields;
      const deciding = f.decided && who.projectRole === 'manager';
      const made = await createDecision(tx, act, {
        projectId,
        // A draft without one is refused by name before this (draftGap).
        question: f.question!,
        // A decision left open has no reason yet, so the one given is kept as its background.
        context: f.context ?? (deciding ? null : f.reason),
        decideBy: f.decideBy,
        taskId: f.taskId,
        involved: f.involved,
        options: f.chosen ? [{ label: f.chosen, consequence: null }] : [],
        ask: null,
      });
      if (deciding) await decide(tx, act, { ...made, optionId: 'manager-1', reason: f.reason!, agreedWith: [], lookBackOn: null, language });
      return made.id;
    }
    case 'risk':
    case 'issue':
    case 'lesson': {
      const { title, description, ownerPersonId, namedPersonIds, fields } = draft.fields;
      const entry = { title, description, ownerPersonId, namedPersonIds, reviewOn: null, sharing: 'internal' as const };
      return (await addEntry(tx, act, { projectId, kind: draft.kind, entry, fields, tags: [], scope: 'project' })).id;
    }
    case 'request':
      requireAsked(s, draft);
      return (await recordRequest(tx, act, { projectId, ...draft.fields, origin: 'client', language })).id;
  }
}

/** A commitment or a task, on the Schedule or in the backlog, with who does it, its date, and who waits on it. */
async function makeTask(tx: Tx, who: Reader, act: Acting, draft: Extract<RecordDraft, { kind: 'commitment' | 'task' }>, place: RecordPlace): Promise<string> {
  const { projectId } = who;
  const f = draft.fields;
  const waits = draft.kind === 'commitment' ? draft.fields.waits : null;
  const owedTo = waits?.who === 'party' ? waits.partyId : null;
  let id: string;
  if (place.in === 'backlog') {
    // An item outside any sprint: the sprint it is later taken into sets its date.
    id = (await addBacklogItem(tx, act.pinned, { projectId, kind: 'task', name: f.title, parentId: null, criteria: [] })).id;
    if (f.ownerPersonId) {
      await tx.execute(sql`insert into task_assignment (id, org_id, project_id, task_id, person_id, allocation)
                           values (app.uuidv7(), ${act.orgId}, ${projectId}, ${id}, ${f.ownerPersonId}, 100)`);
    }
    if (owedTo) {
      await requireOwedParty(tx, projectId, owedTo);
      await tx.execute(sql`update plan_task set owed_to_party_id = ${owedTo}, version = version + 1, updated_at = now() where id = ${id}`);
    }
  } else {
    // Planned from today: nothing said today starts before it, as a task added with no date otherwise would.
    const start = (await tx.execute<{ on: string }>(sql`select greatest(starts_on, ${who.today}::date)::text as on from project where id = ${projectId}`)).rows[0]!.on;
    const task = await addTask(tx, act, {
      projectId,
      name: f.title,
      afterTaskId: place.afterTaskId,
      parentId: place.parentId,
      start,
      deadline: f.due ?? undefined,
      owedToPartyId: owedTo ?? undefined,
      assignees: f.ownerPersonId ? [{ personId: f.ownerPersonId, allocation: 100 }] : [],
    });
    id = task.id;
  }
  if (waits?.who === 'task') await addTaskLink(tx, act, { predecessorId: id, successorId: waits.taskId, type: 'FS', lag: 0, lagUnit: 'd' });
  return id;
}
