/**
 * Recording a general decision, and the project manager deciding one, with the evidence kept as it stood: the
 * one place each is done, whoever asks for it. Run → Decisions calls them (routers/decisions.ts),
 * the sponsor's answer keeps the same evidence (routers/sponsor.ts), and a message of the project conversation
 * turned into a decision is recorded, and decided at once when the project manager says so, by the same code
 * (conversationRecords/record.ts; docs/conversation.md section 6.2).
 */
import { askOptions, slipLookBack, type DecisionEvidence, type DecisionOption, type SponsorAsk } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { requireManager, requireProjectManager } from '../access';
import { draftMomentLessons } from '../knowledge/moments';
import { currentFacts, todayOf } from '../living/load';
import { peopleOf } from '../registers/load';
import { composeChangeDocument, mustReadChange } from './changes';
import { mustReadDecision, optionsOf, ruleDatesNow, scheduleNow, type DecisionRow } from './load';

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

/**
 * The evidence kept when the project manager decides (section 10.5): the facts the options cite
 * (and, for a request, the confirmed scope facts it was read against), the contract dates they cite
 * and a request's assessment date, and the dates of the decision's task and the tasks cited.
 */
export async function evidenceFor(tx: Tx, row: DecisionRow, userId: string, today: string, pinned: string | undefined): Promise<DecisionEvidence> {
  const options = optionsOf(row);
  const cites = options.flatMap((o) => o.cites ?? []);
  const facts = await currentFacts(tx, row.project_id);
  const factIds = new Set(cites.filter((c) => c.kind === 'fact').map((c) => c.id));
  if (row.kind === 'request') for (const f of facts) if (f.item.kind === 'scope') factIds.add(f.id);
  const dueIds = [...new Set(cites.filter((c) => c.kind === 'due').map((c) => c.id))];
  const dueNow = await ruleDatesNow(tx, row.project_id, userId, pinned, dueIds);
  const dueDates = dueIds.flatMap((id) => (dueNow.has(id) ? [{ ruleId: id, on: dueNow.get(id)! }] : []));
  if (row.kind === 'request' && row.change_request_id) {
    const cr = await mustReadChange(tx, row.change_request_id);
    if (cr.assess_rule_id && cr.assess_by) dueDates.push({ ruleId: cr.assess_rule_id, on: cr.assess_by });
  }
  const schedule = await scheduleNow(tx, row.project_id, userId, today);
  const taskIds = [...new Set([...(row.task_id ? [row.task_id] : []), ...cites.filter((c) => c.kind === 'task').map((c) => c.id)])];
  return {
    facts: facts.filter((f) => factIds.has(f.id)).slice(0, 50).map((f) => f.link),
    dueDates: dueDates.slice(0, 50),
    tasks: taskIds.flatMap((id) => {
      const t = schedule.get(id);
      return t ? [{ id, start: t.start, finish: t.finish, deadline: t.deadline }] : [];
    }).slice(0, 50),
  };
}

/** Who acts, in which organisation, and the day a server under test is pinned to. */
export interface Acting {
  orgId: string;
  userId: string;
  pinned: string | undefined;
}

export interface NewDecision {
  projectId: string;
  question: string;
  context: string | null;
  decideBy: string | null;
  taskId: string | null;
  involved: readonly string[];
  options: readonly { label: string; consequence: string | null }[];
  /** Addressed to the sponsor as it is recorded: prepared, for the project manager to ask from its page. */
  ask: { personId: string; asks: SponsorAsk } | null;
}

/** A manager records a general decision, open, with its options if they have any yet. */
export async function createDecision(tx: Tx, who: Acting, input: NewDecision): Promise<{ id: string; version: number }> {
  await requireManager(tx, input.projectId);
  const today = await todayOf(tx, input.projectId, who.pinned);
  const own: DecisionOption[] = input.options.map((o, i) => ({ id: `manager-${i + 1}`, label: o.label, origin: 'manager', consequence: o.consequence || null }));
  const asked = input.ask ? askOptions(input.ask.asks, own) : { options: own };
  if ('refused' in asked) throw bad(asked.refused);
  return (
    await tx.execute<{ id: string; version: number }>(
      sql`insert into decision (id, org_id, project_id, kind, question, context, task_id, involved_person_ids, decide_by, options, raised_on, created_by,
                                addressed_to_person_id, asks)
          values (app.uuidv7(), ${who.orgId}, ${input.projectId}, 'general', ${input.question}, ${input.context || null}, ${input.taskId},
                  ${sql.param(input.involved)}::uuid[], ${input.decideBy}, ${JSON.stringify(asked.options)}::jsonb, ${today}, app.user_id(),
                  ${input.ask?.personId ?? null}, ${input.ask?.asks ?? null})
          returning id, version`,
    )
  ).rows[0]!;
}

export interface Deciding {
  id: string;
  version: number;
  optionId: string;
  reason: string;
  agreedWith: readonly string[];
  lookBackOn: string | null;
  newDueOn?: string | null | undefined;
  /** The day it was decided, when that was before today: said on a call and recorded after. */
  decidedOn?: string | null | undefined;
  language: 'en' | 'ar';
}

/** The project manager decides an open decision: one of its options, with a reason, keeping the evidence as it stands. */
export async function decide(tx: Tx, who: Acting, input: Deciding): Promise<{ version: number; documentId: string | null }> {
  const row = await mustReadDecision(tx, input.id);
  await requireProjectManager(tx, row.project_id);
  // A question asked of the sponsor is theirs to answer (sponsor.answer).
  if (row.asked_at) throw bad('askedOfSponsor');
  if (row.status === 'closed') throw bad('workDone');
  const today = await todayOf(tx, row.project_id, who.pinned);
  if (input.lookBackOn && input.lookBackOn < today) throw bad('lookBackPast');
  const decidedOn = input.decidedOn ?? today;
  if (decidedOn > today) throw bad('decidedAhead');
  if (decidedOn < row.raised_on) throw bad('decidedBeforeRaised');
  // Moving a slip's date takes the new date, and its look-back defaults to the day after (section 10.6).
  const moving = row.kind === 'slip' && input.optionId === 'move_date';
  const newDueOn = moving ? (input.newDueOn ?? null) : null;
  if (moving && !newDueOn) throw bad('newDueNeeded');
  const lookBackOn = input.lookBackOn ?? (newDueOn ? slipLookBack(newDueOn) : null);
  const evidence = await evidenceFor(tx, row, who.userId, today, who.pinned);
  const version = (
    await tx.execute<{ v: number }>(
      sql`select app.decide_decision(${row.id}, ${input.version}, ${input.optionId}, ${input.reason}, ${sql.param(input.agreedWith)}::uuid[], ${lookBackOn}::date,
                                     ${newDueOn}::date, ${JSON.stringify(evidence)}::jsonb, ${decidedOn}::date) as v`,
    )
  ).rows[0]!.v;
  // A slip decided drafts a lesson for the managers (docs/knowledge-and-archive.md section 13.3).
  if (row.kind === 'slip') {
    await draftMomentLessons(tx, who, row.project_id, today, { moment: 'slip', id: row.id });
  }
  let documentId: string | null = null;
  if (row.kind === 'request' && input.optionId === 'change' && row.change_request_id) {
    const decided = await mustReadDecision(tx, row.id);
    const doc = await composeChangeDocument(tx, { orgId: who.orgId }, await mustReadChange(tx, row.change_request_id), { ...decided, reason: decided.reason! }, input.language, await peopleOf(tx, row.project_id));
    documentId = doc.id;
  }
  return { version, documentId };
}
