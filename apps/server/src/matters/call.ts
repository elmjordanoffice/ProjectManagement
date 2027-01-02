/**
 * The brief for a call with the client (docs/ui/house-style.md sections 19 and 20; the rule is
 * packages/domain/src/callBrief.ts), for the managers. Unlike a meeting brief it is kept nowhere: it is
 * the questions open now and what each side owes now, read again as each answer is recorded. Composed
 * through the routes the pages read, called as the person, as `composeMatters` is. A meeting brief's
 * sheet is read the same way (`composeMeeting`), so both say the same of what is owed.
 */
import { type AskedDelivery, callOwed, callQuestion, callTopics, contractDatesOf, isLateOrAtRisk, meetingSheet, withOff, type CallAnswer, type CallBrief, type CallOwed, type CallQuestion, type CallTopics, type RegisterEntryView, type BriefObligation } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import type { BriefTopic, ComposedBrief } from '../commitments/brief';
import { loadNotHeard } from '../foresight/notHeard';
import { clauseOf, currentFacts } from '../living/load';
import { asPerson, callerFor, type DigestContext } from '../today/digest';
import { withSharedLoads } from '../today/shared';
import { clientOf, openQuestions } from './questions';

type Caller = Awaited<ReturnType<typeof callerFor>>;

/** The day a piece of work that is late or at risk ends at the earliest, by the plan with its unfinished work moved to start from today. Null for what is done or delivered, for theirs, and for the key date, whose forecast is said with what it rests on. */
async function earliestOf(call: Caller, projectId: string, { content, data }: ComposedBrief, topic: BriefTopic): Promise<string | null> {
  const ref = topic && 'ref' in topic ? topic.ref : null;
  const item = [...content.sections.waiting, ...content.sections.owe].find((i) => i.ref === ref);
  const c = item?.source === 'commitment' ? data.commitments.find((one) => one.taskId === item.taskId) : undefined;
  if (!c || c.kept || c.key || !isLateOrAtRisk(c)) return null;
  const { result } = await call.whatIf.get({ projectId, id: null });
  return result.tasks.find((t) => t.taskId === c.taskId)?.finish ?? null;
}

/** One that a side owes, with whose it is where the meeting is the team's own. */
type OnTheTable = CallOwed & { owners: string[] };
type AskedByContract = Pick<BriefObligation, 'id' | 'description' | 'dueRule' | 'clause'>;

/** What a meeting's brief is made of beside its lists. Its type is said, since the routes it reads are read through its own router. */
export interface MeetingParts {
  sheet: { weOwe: OnTheTable[]; theyOwe: OnTheTable[]; asks: { ours: AskedByContract[]; theirs: AskedByContract[] }; until: string | null };
  bringBack: BringBack;
  earliest: string | null;
}

/** The answers to bring back from a meeting: what the contract leaves open, from the client, and what waits for the sponsor's decision, from them. */
export interface BringBack {
  questions: CallQuestion[];
  decisions: { id: string; question: string; decideBy: string | null }[];
}
async function toBringBack(ctx: DigestContext, call: Caller, { row }: ComposedBrief, raid: readonly RegisterEntryView[]): Promise<BringBack> {
  const projectId = row.project_id;
  const questions = row.with_kind === 'client' ? (await openQuestions(ctx, call, projectId, raid)).map(callQuestion) : [];
  const { decisions } = row.with_kind === 'sponsor' ? await call.decisions.list({ projectId }) : { decisions: [] };
  return { questions, decisions: decisions.filter((d) => d.status === 'open' && d.askedOfSponsor).map((d) => ({ id: d.id, question: d.question, decideBy: d.decideBy })) };
}

/** The client's people on the project, by person id. */
const peopleOf = (list: Awaited<ReturnType<Caller['commitments']['list']>>, partyId: string): Set<string> => new Set(list.people.filter((p) => p.partyId === partyId).map((p) => p.id));

/** An open dependency we wait for someone else on, with the day it is needed. */
function waitedFor(e: RegisterEntryView): { id: string; label: string | null; title: string; neededBy: string; partyId: string | null; personId: string | null } | null {
  if (e.kind !== 'dependency' || !e.open || !e.dueOn) return null;
  const f = e.fields as { direction?: string; onPartyId?: string | null; onPersonId?: string | null };
  if (f.direction !== 'we_wait') return null;
  return { id: e.id, label: e.label, title: e.title, neededBy: e.dueOn, partyId: f.onPartyId ?? null, personId: f.onPersonId ?? null };
}

/** What the lists of a brief stand on, beside the commitments: each task's dates in the contract, and what we wait for someone else on. `keys` are the tasks that carry the contract's finish date. */
async function owedFrom(call: Caller, projectId: string, keys: ReadonlySet<string>, raid: readonly RegisterEntryView[]) {
  const plan = await call.plan.get({ projectId });
  return {
    contractDates: new Map(plan.tasks.map((t) => [t.id, contractDatesOf({ ...t, altDeadline: t.altDeadline?.date ?? null, altDeadlineSource: t.altDeadline?.source ?? null }, keys.has(t.id))])),
    dependencies: raid.map(waitedFor).filter((d) => d !== null),
  };
}
/** The deliveries the client was asked in the app to answer, by task, as their own page gives them. */
async function askedOf(call: Caller, projectId: string): Promise<ReadonlyMap<string, AskedDelivery>> {
  const { deliveries } = await call.acceptance.forProject({ projectId });
  return new Map(deliveries.flatMap((d) => (d.shared && d.status === 'delivered' ? [[d.task.id, { on: d.deliveredOn, answerBy: d.reviewDue }] as const] : [])));
}
const keysOf = (commitments: readonly { key: boolean; taskId: string }[]): ReadonlySet<string> => new Set(commitments.filter((c) => c.key).map((c) => c.taskId));

/**
 * What of a meeting's brief may lie on the table, and the rest of what is the manager's own: the answers to bring back, and
 * the day the difficult topic ends at the earliest. The sheet names whose each piece is only where the meeting is the team's own.
 */
export function composeMeeting(ctx: DigestContext, composed: ComposedBrief, topic: BriefTopic): Promise<MeetingParts> {
  const { row, input, data } = composed;
  return withSharedLoads(ctx, async () => {
    const call = await callerFor(ctx);
    const raid = (await call.registers.entries({ projectId: row.project_id, view: 'raid' })).entries;
    const sheet = meetingSheet({ ...input, ...(await owedFrom(call, row.project_id, keysOf(data.commitments), raid)), asked: await askedOf(call, row.project_id) });
    const owners = new Map(row.with_kind === 'team' ? data.commitments.map((c) => [c.taskId, c.owners.map((o) => o.personId)]) : []);
    const nameOf = new Map(data.snapshot.people.map((p) => [p.id, p.name]));
    const named = (o: CallOwed): OnTheTable => ({ ...o, owners: (owners.get(o.id) ?? []).flatMap((id) => nameOf.get(id) ?? []) });
    const asked = ({ id, description, dueRule, clause }: BriefObligation): AskedByContract => ({ id, description, dueRule, clause });
    return {
      sheet: { weOwe: sheet.weOwe.map(named), theyOwe: sheet.theyOwe.map(named), asks: { ours: sheet.asks.ours.map(asked), theirs: sheet.asks.theirs.map(asked) }, until: sheet.until },
      bringBack: await toBringBack(ctx, call, composed, raid),
      earliest: await earliestOf(call, row.project_id, composed, topic),
    };
  });
}

export function composeCall(ctx: DigestContext, projectId: string): Promise<CallBrief> {
  return withSharedLoads(ctx, async () => {
    const call = await callerFor(ctx);
    const client = await clientOf(ctx, projectId);
    const list = await call.commitments.list({ projectId });
    const raid = (await call.registers.entries({ projectId, view: 'raid' })).entries;
    const questions = await openQuestions(ctx, call, projectId, raid);
    const answered = (await call.reading.questions({ projectId })).flatMap((q): CallAnswer[] =>
      q.status === 'answered' && q.answer && q.answeredOn === list.today
        ? [{ questionId: q.id, text: q.text, answer: q.answer, clauses: q.citations.map((c) => ({ clause: c.clauseRef, documentTitle: c.documentTitle })) }]
        : [],
    );
    const lastHeardOn = client ? await asPerson(ctx, async (tx) => (await loadNotHeard(tx, projectId, ctx.userId, ctx.config.ALMODEER_TODAY)).lastWords.get(client.partyId) ?? null) : null;
    const theirs = new Set(client ? [client.partyId] : []);
    const owed = client
      ? callOwed({ owedTo: theirs, parties: theirs, people: peopleOf(list, client.partyId), commitments: list.commitments, ...(await owedFrom(call, projectId, keysOf(list.commitments), raid)), asked: await askedOf(call, projectId) })
      : { weOwe: [], theyOwe: [] };
    return { today: list.today, for: client, lastHeardOn, questions: questions.map(callQuestion), answered, ...owed };
  });
}

export function composeTopics(ctx: DigestContext, projectId: string): Promise<CallTopics> {
  return withSharedLoads(ctx, async () => {
    const call = await callerFor(ctx);
    const client = await clientOf(ctx, projectId);
    if (!client) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
    const list = await call.commitments.list({ projectId });
    const { result, plan } = await call.whatIf.get({ projectId, id: null });
    const { kept } = await call.whatIf.dates({ projectId });
    const { decisions } = await call.decisions.list({ projectId });
    const facts = await asPerson(ctx, (tx) => currentFacts(tx, projectId));
    const days = new Map(plan.schedule.tasks.map((t) => [t.id, t.duration]));
    const delivered = list.commitments.find((c) => c.taskId === result.key.taskId)?.delivered;
    return callTopics({
      clientName: client.partyName,
      clientPeople: peopleOf(list, client.partyId),
      clientPartyId: client.partyId,
      commitments: list.commitments,
      asked: await askedOf(call, projectId),
      planned: new Map(result.tasks.map((t) => [t.taskId, { start: t.start, finish: t.finish, workingDays: days.get(t.taskId) ?? 0 }])),
      reviewPeriods: facts.flatMap((f) => {
        if (f.item.kind !== 'obligation' || f.item.fields.kind !== 'approval' || f.item.fields.owedBy === 'supplier') return [];
        return [{ days: f.item.fields.noticeDays, clause: clauseOf(f) }];
      }),
      sponsorAsks: decisions.filter((d) => d.status === 'open' && d.askedOfSponsor).map((d) => ({ decisionId: d.id, question: d.question, decideBy: d.decideBy })),
      keyDate: result.key.taskId ? { name: result.key.name, contract: result.key.contract, ...withOff({ off: plan.off?.[result.key.taskId] }), source: result.key.source, dates: result.key.dates, ...(delivered ? { delivered } : {}) } : null,
      kept: kept.map((k) => ({ id: k.id, name: k.name, dates: k.dates.key.dates })),
    });
  });
}
