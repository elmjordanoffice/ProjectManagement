/**
 * The brief for a call with the client (docs/ui/house-style.md sections 19 and 20; the rule is
 * packages/domain/src/callBrief.ts), for the managers. Unlike a meeting brief it is kept nowhere: it is
 * the questions open now and what each side owes now, read again as each answer is recorded. Composed
 * through the routes the pages read, called as the person, as `composeMatters` is.
 */
import { callOwed, callQuestion, callTopics, contractDatesOf, type CallAnswer, type CallBrief, type CallTopics, type RegisterEntryView } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { loadNotHeard } from '../foresight/notHeard';
import { clauseOf, currentFacts } from '../living/load';
import { asPerson, callerFor, type DigestContext } from '../today/digest';
import { withSharedLoads } from '../today/shared';
import { clientOf, openQuestions } from './questions';

type Caller = Awaited<ReturnType<typeof callerFor>>;

/** The client's people on the project, by person id. */
const peopleOf = (list: Awaited<ReturnType<Caller['commitments']['list']>>, partyId: string): Set<string> => new Set(list.people.filter((p) => p.partyId === partyId).map((p) => p.id));

/** An open dependency we wait for someone else on, with the day it is needed. */
function waitedFor(e: RegisterEntryView): { id: string; label: string | null; title: string; neededBy: string; partyId: string | null; personId: string | null } | null {
  if (e.kind !== 'dependency' || !e.open || !e.dueOn) return null;
  const f = e.fields as { direction?: string; onPartyId?: string | null; onPersonId?: string | null };
  if (f.direction !== 'we_wait') return null;
  return { id: e.id, label: e.label, title: e.title, neededBy: e.dueOn, partyId: f.onPartyId ?? null, personId: f.onPersonId ?? null };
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
    const plan = await call.plan.get({ projectId });
    const keys = new Set(list.commitments.filter((c) => c.key).map((c) => c.taskId));
    const owed = client
      ? callOwed({
          clientPartyId: client.partyId,
          clientPeople: peopleOf(list, client.partyId),
          commitments: list.commitments,
          contractDates: new Map(plan.tasks.map((t) => [t.id, contractDatesOf({ ...t, altDeadline: t.altDeadline?.date ?? null, altDeadlineSource: t.altDeadline?.source ?? null }, keys.has(t.id))])),
          dependencies: raid.map(waitedFor).filter((d) => d !== null),
        })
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
      commitments: list.commitments,
      planned: new Map(result.tasks.map((t) => [t.taskId, { start: t.start, finish: t.finish, workingDays: days.get(t.taskId) ?? 0 }])),
      reviewPeriods: facts.flatMap((f) => {
        if (f.item.kind !== 'obligation' || f.item.fields.kind !== 'approval' || f.item.fields.owedBy === 'supplier') return [];
        return [{ days: f.item.fields.noticeDays, clause: clauseOf(f) }];
      }),
      sponsorAsks: decisions.filter((d) => d.status === 'open' && d.askedOfSponsor).map((d) => ({ decisionId: d.id, question: d.question, decideBy: d.decideBy })),
      keyDate: result.key.taskId ? { name: result.key.name, contract: result.key.contract, source: result.key.source, dates: result.key.dates, ...(delivered ? { delivered } : {}) } : null,
      kept: kept.map((k) => ({ id: k.id, name: k.name, dates: k.dates.key.dates })),
    });
  });
}
