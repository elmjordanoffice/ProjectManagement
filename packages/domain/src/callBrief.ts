/**
 * The brief for a call with the client (docs/ui/house-style.md sections 19 and 20): the questions still
 * open, each asked once, what was answered today, and what each side owes the other. It is read where
 * someone else may be looking, so it carries no colleague's name, no share done, no risk and no forecast
 * of ours, and it counts nobody's lateness: a date is the contract's, the Schedule's own, or a register's,
 * and says which.
 *
 * What the client is likely to ask is worked out apart (`callTopics`) and read apart, only when the
 * manager opens it. Every date in it stands with what it rests on.
 */
import type { Commitment } from './commitments';
import type { OpenQuestion, QuestionFor, QuestionQuote } from './matters';
import type { Delivered } from './trouble';
import type { TwoDates } from './whatIf';

/** A question as the brief for a call holds it: what is asked, what it stands on, and what an answer closes. */
export interface CallQuestion {
  key: string;
  /** The question in the reading's words; for an issue nobody has put as a question, the issue's title. */
  text: string;
  /** What hangs on it, in the reading's words. */
  why: string | null;
  question: { id: string; version: number } | null;
  findings: { id: string; version: number }[];
  dependencies: { id: string; version: number; label: string | null; title: string; neededBy: string | null }[];
  neededBy: string | null;
  quotes: QuestionQuote[];
  options: OpenQuestion['options'];
  dated: OpenQuestion['dated'];
}

/** A question answered today, with the answer recorded. */
export interface CallAnswer {
  questionId: string;
  text: string;
  answer: string;
  clauses: { clause: string | null; documentTitle: string }[];
}

/** One thing one side owes the other. */
export interface CallOwed {
  kind: 'task' | 'entry';
  id: string;
  name: string;
  /** A register entry's label, "D1". */
  label: string | null;
  on: string;
  /** The contract's other date, while an issue leaves both open. */
  other: { on: string; source: string | null } | null;
  /** Where the date comes from: the contract, with its clause; the Schedule; or the register that says when it is needed. */
  from: { kind: 'contract'; source: string | null } | { kind: 'schedule' } | { kind: 'register' };
  /** There when what we owe them was delivered and waits to be accepted (`isDelivered`, trouble.ts): it is said in place of its date. */
  delivered?: Delivered;
}

export interface CallBrief {
  today: string;
  for: QuestionFor | null;
  /** The last day anything was recorded from the client, an answer recorded today among them; null when nothing was. */
  lastHeardOn: string | null;
  questions: CallQuestion[];
  answered: CallAnswer[];
  weOwe: CallOwed[];
  theyOwe: CallOwed[];
}

export const callQuestion = (q: OpenQuestion): CallQuestion => ({
  key: q.key,
  text: q.question?.text ?? q.findings[0]?.title ?? '',
  why: q.question?.why ?? q.findings[0]?.explanation ?? null,
  question: q.question ? { id: q.question.id, version: q.question.version } : null,
  findings: q.findings.map((f) => ({ id: f.id, version: f.version })),
  dependencies: q.entries.filter((e) => e.kind === 'dependency').map((e) => ({ id: e.id, version: e.version, label: e.label, title: e.title, neededBy: e.dueOn })),
  neededBy: q.neededBy,
  quotes: q.quotes,
  options: q.options,
  dated: q.dated,
});

/** What a thing owed is read from. */
export type OwedCommitment = Pick<Commitment, 'taskId' | 'name' | 'due' | 'overdue' | 'heldUp' | 'kept' | 'owners' | 'owedToPartyId' | 'delivered'>;
/** Each task's dates in the contract, the earlier first (`contractDatesOf`). */
export type ContractDates = ReadonlyMap<string, readonly { date: string; source: string | null }[]>;

export interface OwedInput {
  /** The companies that what we owe is owed to. */
  owedTo: ReadonlySet<string>;
  /** Whose own work and answers we wait for: a company, and the person records of its people. */
  parties: ReadonlySet<string>;
  people: ReadonlySet<string>;
  commitments: readonly OwedCommitment[];
  contractDates: ContractDates;
  /** The open dependencies we wait for someone else on, dated. */
  dependencies: readonly { id: string; label: string | null; title: string; neededBy: string; partyId: string | null; personId: string | null }[];
}

const isTheirs = (c: Pick<Commitment, 'owners'>, people: ReadonlySet<string>) => c.owners.some((o) => people.has(o.personId));

export const byOwedDay = (a: CallOwed, b: CallOwed): number => a.on.localeCompare(b.on) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);

/** A piece of work as something owed: the contract's day or days where the contract sets it, and the Schedule's own otherwise. */
export function owedTask(c: OwedCommitment, contractDates: ContractDates): CallOwed {
  const [first, second] = contractDates.get(c.taskId) ?? [];
  const contract = first !== undefined && (first.date === c.due || second?.date === c.due);
  return {
    kind: 'task',
    id: c.taskId,
    name: c.name,
    label: null,
    on: contract ? first.date : c.due,
    other: contract && second ? { on: second.date, source: second.source } : null,
    from: contract ? { kind: 'contract', source: first.source } : { kind: 'schedule' },
    ...(c.delivered ? { delivered: c.delivered } : {}),
  };
}

/** Whether these people still owe it, and can do it: what they delivered waits for someone else, and so does what is held up past its day. */
export const stillTheirs = (c: OwedCommitment, people: ReadonlySet<string>): boolean => !c.kept && isTheirs(c, people) && !c.delivered && !(c.heldUp && c.overdue);

/**
 * What each side owes the other, the soonest first. Work of the client's that cannot start until late
 * work of ours is done is not owed now: it is in `callTopics`, with the days it would run. Nor is what they
 * have delivered and wait to have accepted. What we delivered stays in what we owe, since it is not done, with
 * the day it was delivered.
 */
export function callOwed(input: OwedInput): { weOwe: CallOwed[]; theyOwe: CallOwed[] } {
  const { commitments, contractDates, owedTo, parties, people } = input;
  return {
    weOwe: commitments
      .filter((c) => !c.kept && c.owedToPartyId !== null && owedTo.has(c.owedToPartyId) && !isTheirs(c, people))
      .map((c) => owedTask(c, contractDates))
      .sort(byOwedDay),
    theyOwe: [
      ...commitments.filter((c) => stillTheirs(c, people)).map((c) => owedTask(c, contractDates)),
      ...input.dependencies
        .filter((d) => (d.partyId !== null && parties.has(d.partyId)) || (d.personId !== null && people.has(d.personId)))
        .map((d): CallOwed => ({ kind: 'entry', id: d.id, name: d.title, label: d.label, on: d.neededBy, other: null, from: { kind: 'register' } })),
    ].sort(byOwedDay),
  };
}

/** The client's own work that waits for late work of ours, and the days it would run if that work finishes as planned from today. */
export interface CallReview {
  taskId: string;
  name: string;
  start: string;
  finish: string;
  workingDays: number;
  /** The clause that gives them those days, when the contract's review period is as long. */
  clause: string | null;
  /** The late work it waits for, with the day each would finish. */
  after: { taskId: string; name: string; finish: string }[];
}

/** What the client is likely to raise, for the manager's eyes: read apart from the brief, when it is opened. */
export interface CallTopics {
  reviews: CallReview[];
  /** Decisions the sponsor has been asked for that name the client. */
  decisions: { decisionId: string; question: string; decideBy: string | null }[];
  /** The key date: in the contract, if the rest goes to plan, and at the pace so far. `delivered` is there once what it dates was delivered and waits to be accepted: it is said in place of the forecast. */
  keyDate: { name: string | null; contract: string | null; source: string | null; dates: TwoDates; delivered?: Delivered } | null;
  /** The kept changes that bring it back to the contract's date if the rest goes to plan. */
  bringsBack: { scenarioId: string; name: string; dates: TwoDates }[];
}

export interface TopicsInput {
  clientName: string;
  clientPeople: ReadonlySet<string>;
  commitments: readonly Pick<Commitment, 'taskId' | 'name' | 'overdue' | 'heldUp' | 'heldUpBy' | 'kept' | 'owners'>[];
  /** Every task's dates with the unfinished work moved to start from today (`workOutPlanAsIs`), and its working days. */
  planned: ReadonlyMap<string, { start: string; finish: string; workingDays: number }>;
  /** What the contract gives the client to review or approve, in working days, with its clause. */
  reviewPeriods: readonly { days: number | null; clause: string | null }[];
  sponsorAsks: readonly { decisionId: string; question: string; decideBy: string | null }[];
  keyDate: CallTopics['keyDate'];
  kept: readonly { id: string; name: string; dates: TwoDates }[];
}

export function callTopics(input: TopicsInput): CallTopics {
  // A party is named by its first word as people say it: "Ask Qamar for…" is about Qamar Health Cluster.
  const name = input.clientName.trim().split(/\s+/)[0]?.toLocaleLowerCase() ?? '';
  const words = (text: string) => text.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u);
  const contract = input.keyDate?.contract ?? null;
  return {
    reviews: input.commitments
      .filter((c) => !c.kept && c.overdue && c.heldUp && isTheirs(c, input.clientPeople) && input.planned.has(c.taskId))
      .map((c): CallReview => {
        const p = input.planned.get(c.taskId)!;
        return {
          taskId: c.taskId,
          name: c.name,
          start: p.start,
          finish: p.finish,
          workingDays: p.workingDays,
          clause: input.reviewPeriods.find((r) => r.days === p.workingDays)?.clause ?? null,
          after: c.heldUpBy.flatMap((h) => (input.planned.has(h.taskId) ? [{ taskId: h.taskId, name: h.name, finish: input.planned.get(h.taskId)!.finish }] : [])).sort((a, b) => a.finish.localeCompare(b.finish)),
        };
      }),
    decisions: name === '' ? [] : input.sponsorAsks.filter((d) => words(d.question).includes(name)),
    keyDate: input.keyDate,
    bringsBack:
      contract === null || !input.keyDate || input.keyDate.delivered || input.keyDate.dates.earliest <= contract
        ? []
        : input.kept.filter((k) => k.dates.earliest <= contract).sort((a, b) => a.dates.earliest.localeCompare(b.dates.earliest)).map((k) => ({ scenarioId: k.id, name: k.name, dates: k.dates })),
  };
}
