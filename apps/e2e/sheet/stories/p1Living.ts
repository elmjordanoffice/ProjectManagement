import type { Matter } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import captured from '../answers/p1-today.json';
import type { Answers } from '../served';
import { afterAsking } from './p1Asks';

type Matters = AppRouterOutputs['matters']['list'];
type Decision = AppRouterOutputs['decisions']['get'];

/** The decision the demo looks back on, as its manager reads it. */
const decided = (captured as unknown as { 'decisions.get': Decision })['decisions.get'];

/** What there is to choose from, by the decision, and what each leads to as whoever wrote it said. */
const CHOICES: Record<string, readonly (readonly [string, string | null])[]> = {
  host: [
    ['Bayan Hosting', 'The environment can be ready on 13 May, as in the contract. SAR 96,000 a year.'],
    ['The hospital’s own data centre', 'No yearly cost. Rami expects the environment on 3 June, 21 days after the contract’s date.'],
  ],
  train: [['On site, in each branch', null], ['Online', null]],
  sla: [['The clinic’s own reception', null], ['A call centre', null]],
};

/** An open decision by its question, as whoever makes it reads it. */
const toMake = (id: string, question: string, decideBy: string | null): Decision => ({
  ...decided,
  readers: ['Yousef Karim'],
  canDecide: true,
  decision: { ...decided.decision, id, question, status: 'open', decideBy, chosen: null, reason: null, decidedOn: null, decidedBy: null, lookBackOn: null, toLookBack: false, taskId: null, taskName: null, involved: ['Layla Haddad', 'Rami Aoun', 'Sami Odeh'].map((name) => ({ id: name, name, onProject: true })) },
  options: (CHOICES[id] ?? CHOICES.host!).map(([label, consequence]) => ({ id: label, label, consequence, origin: 'manager', coded: false })),
  task: null,
  changed: [],
});

/** The day as it goes: what is asked, answered, decided or put off leaves the list the next time it is read. */
export function living(start: Matters): Answers {
  let open = start.matters;
  let asked: readonly string[] = [];
  const settle = (gone: (m: Matter) => boolean) => {
    open = open.filter((m) => !gone(m));
  };
  /** Put back where they stood. */
  const back = (these: (m: Matter) => boolean) => {
    open = start.matters.filter((m) => these(m) || open.some((one) => one.key === m.key));
  };
  return {
    'matters.list': () => ({ ...start, matters: open }),
    'notHeard.askForDate': ({ taskIds }: { taskIds: string[] }) => {
      asked = [...asked, ...taskIds];
      open = afterAsking(open, asked, start.today);
      return { asked: taskIds, answerIds: taskIds, notReached: [], yours: [] };
    },
    'notHeard.askedForDate': () => asked.map((taskId) => ({ taskId, askedOn: start.today, answerId: taskId })),
    'notHeard.takeBack': ({ answerIds }: { answerIds: string[] }) => {
      asked = asked.filter((id) => !answerIds.includes(id));
      back((m) => m.kind === 'chain' || m.kind === 'late');
      open = afterAsking(open, asked, start.today);
      return { takenBack: answerIds };
    },
    'matters.putOff': ({ parts, until }: { parts: string[]; until: string | null }) => {
      const these = (m: Matter) => m.parts.length > 0 && m.parts.every((p) => parts.includes(p));
      if (until) settle(these);
      else back(these);
      return { ok: true };
    },
    'matters.answer': ({ key }: { key: string }) => {
      open = open.flatMap((m): Matter[] => (m.kind !== 'questions' ? [m] : m.questions.length > 1 ? [{ ...m, questions: m.questions.filter((q) => q.key !== key) }] : []));
      return { sourceId: 's', documentId: 'd', findingsSettled: 1, dependenciesMet: 0, dated: null };
    },
    'tasks.updateProgress': ({ status, version }: { status: string; version: number }) => {
      if (status === 'done') settle((m) => m.kind === 'accepted');
      else open = start.matters.filter((m) => open.includes(m) || m.kind === 'accepted').map((m) => (m.kind === 'accepted' ? { ...m, milestone: { ...m.milestone, version: version + 1 } } : m));
      return { version: version + 1 };
    },
    'decisions.get': ({ id }: { id: string }) => {
      const one = start.matters.find((m) => m.kind === 'decision' && m.decision.decisionId === id);
      return one?.kind === 'decision' ? toMake(id, one.decision.question, one.decision.decideBy) : decided;
    },
    'decisions.decide': ({ id }: { id: string }) => {
      settle((m) => m.kind === 'decision' && m.decision.decisionId === id);
      return { version: 2 };
    },
    'decisions.recordOutcome': () => {
      settle((m) => m.kind === 'look_back');
      return { ok: true };
    },
    'decisions.remind': () => ({ ok: true }),
    'plan.moveUnfinished': () => {
      settle((m) => m.kind === 'replan');
      return { moved: 24, restore: [], applied: [], versions: [] };
    },
    'plan.restoreMovedWork': () => {
      back((m) => m.kind === 'replan');
      return { versions: [] };
    },
  };
}
