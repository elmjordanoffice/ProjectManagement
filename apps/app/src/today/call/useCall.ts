import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { CallBrief, CallQuestion, Matter, OpenQuestion } from '@almodeer/domain';
import { useTRPC } from '../../lib/trpc';
import { usePlanLive } from '../../plan/data';
import type { ProjectSummary } from '../../state/session';
import { useDay, type Day } from '../dayData';

/** A question of the brief, as Today asks and answers it. */
export function openOf(q: CallQuestion): OpenQuestion {
  const why = q.why ?? '';
  return {
    key: q.key,
    // What was said of it last stays out: someone of the other side may be looking on.
    question: q.question && { ...q.question, text: q.text, why, said: null },
    findings: q.findings.map((f) => ({ ...f, title: q.text, explanation: why })),
    entries: q.dependencies.map(({ neededBy, ...d }) => ({ ...d, kind: 'dependency', dueOn: neededBy, owner: null, hasOwner: false })),
    ways: [],
    taskIds: [],
    neededBy: q.neededBy,
    quotes: q.quotes,
    options: q.options,
    dated: q.dated,
    decisionId: null,
  };
}

/** The questions as the one matter of the page, so they are answered, kept in place and written back as they are on Today. */
export function askedOn(call: CallBrief): Matter[] {
  if (!call.questions.length) return [];
  return [{ kind: 'questions', key: 'questions', state: 'open', on: null, parts: call.questions.map((q) => q.key), for: call.for, questions: call.questions.map(openOf) }];
}

export interface CallDay {
  call: CallBrief | undefined;
  day: Day;
}

/**
 * What the brief for a call reads: the questions open now and what each side owes, and nothing else. No plan, no work and no
 * colleague is read with it, since someone else may be looking (packages/domain/src/callBrief.ts).
 */
export function useCall(project: ProjectSummary): CallDay {
  const trpc = useTRPC();
  usePlanLive();
  const rest = useDay(project.id, { plan: false, matters: false });
  const call = useQuery(trpc.briefs.forCall.queryOptions({ projectId: project.id }));
  const of = call.data;
  const list = useMemo<Day['list']>(
    () => of && { project: { id: project.id, name: project.name, code: project.code, identity: project.identity, finishesOn: project.finishesOn }, role: project.myRole!, today: of.today, matters: askedOn(of), later: [], comingUp: [], people: 0 },
    [of, project],
  );
  const nameOf = (taskId: string) => [...(of?.weOwe ?? []), ...(of?.theyOwe ?? [])].find((o) => o.kind === 'task' && o.id === taskId)?.name ?? null;
  return { call: of, day: { ...rest, call, list, nameOf } };
}
