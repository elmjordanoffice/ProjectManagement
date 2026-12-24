/**
 * What the plan rests on, as plain data: for each page of Plan, the one thing to know about it, the first of its kind that is
 * true. `needs`: something there is missing or waits, so its line is in full ink. A page with nothing to say has no line, and
 * so has one whose reader can't read what it would be about.
 */
import { decisionCounts, entryNeedsAttention, type LoggedDecision } from '@almodeer/domain';
import type { StoneState } from '@almodeer/charts';
import type { Day } from '../kit/hand';
import type { Entry } from '../registers/data';
import { stoneOf } from '../registers/log/view';
import type { Rowless, Section } from '../shell/navOrder';
import { stillOn } from '../team/view';

export type PlanFact =
  | { is: 'toCheck' | 'toDate' | 'toSettle' | 'requests' | 'criteria' | 'backlog' | 'unreached' | 'invited' | 'open' | 'toConfirm' | 'lookBack' | 'pastDay' | 'kept' | 'files' | 'newer'; n: number }
  | { is: 'plans'; all: number; approved: number; /** Nothing to write them from is confirmed yet. */ waits: boolean }
  | { is: 'missing'; names: readonly string[] }
  | { is: 'noContract' | 'read' | 'noTasks' | 'noBudget' | 'notRehearsed' | 'needsSchedule' }
  | { is: 'tasks'; all: number; done: number; late: number }
  | { is: 'over' | 'spent'; minor: string; digits: number; currency: string }
  | { is: 'team'; people: number; parties: number }
  | { is: 'attention'; n: number; of: number }
  | { is: 'ways'; n: number; open: number }
  | { is: 'due'; on: readonly Day[] };

export interface PageFact {
  fact: PlanFact;
  needs: boolean;
  /** Its entries, one stone each. */
  stones?: readonly StoneState[];
}

/** What the person's own reads gave. One that isn't there says nothing: it can't be read, or it isn't asked for. */
export interface PlanReads {
  today: Day;
  manages: boolean;
  gaps?: readonly { check: string }[];
  reading?: { counts: { proposed: number } | null; stands: boolean };
  datesToSet?: number;
  toSettle?: number;
  requests?: number;
  plans?: { factCount: number; plans: readonly { approved: unknown; status: string }[] };
  missing?: readonly { name: string }[];
  documents?: readonly { kind: string }[];
  tasks?: { tasks: number; done: number; late: number };
  notInSprint?: number;
  budget?: { money: { currency: string; digits: number }; forecast: { case: string; plannedMinor: bigint | string; spentMinor: bigint | string; atRateMinor: bigint | string | null } };
  invited?: number;
  people?: readonly { people: readonly { onProject: boolean }[] }[];
  entries?: { entries: readonly Entry[]; drafts: readonly Entry[] };
  rehearsal?: { ways: readonly { answer: unknown }[]; waiting: boolean } | null;
  decisions?: readonly LoggedDecision[];
  kept?: number;
}

const say = (fact: PlanFact, needs = false): PageFact => ({ fact, needs });
const some = (is: Extract<PlanFact, { n: number }>['is'], n: number | undefined): PageFact | null => (n ? say({ is, n } as PlanFact, true) : null);

const FACTS: Partial<Record<Section | Rowless, (r: PlanReads) => PageFact | null>> = {
  contract: (r) => some('toCheck', r.reading?.counts?.proposed) ?? some('toDate', r.datesToSet) ?? some('toSettle', r.toSettle),
  scope: (r) => some('requests', r.requests) ?? some('criteria', r.gaps?.filter(({ check }) => check === 'deliverable_without_criteria').length),
  plans: ({ plans, manages }) => {
    if (!plans?.plans.length) return null;
    const all = plans.plans.length;
    const approved = plans.plans.filter((plan) => plan.approved).length;
    if (!manages) return approved ? say({ is: 'plans', all, approved, waits: false }) : null;
    if (approved < all) return say({ is: 'plans', all, approved, waits: !plans.factCount && !approved && plans.plans.every(({ status }) => status === 'none') }, true);
    return some('newer', plans.plans.filter(({ status }) => status === 'changes').length) ?? say({ is: 'plans', all, approved, waits: false });
  },
  documents: ({ missing, documents, reading, manages }) => {
    if (missing?.length) return say({ is: 'missing', names: missing.map(({ name }) => name) }, true);
    if (manages && documents && !documents.some(({ kind }) => kind === 'contract')) return say({ is: 'noContract' }, true);
    if (reading?.stands) return say({ is: 'read' });
    return documents?.length ? say({ is: 'files', n: documents.length }) : null;
  },
  schedule: ({ tasks }) => (!tasks ? null : tasks.tasks ? say({ is: 'tasks', all: tasks.tasks, done: tasks.done, late: tasks.late }, tasks.late > 0) : say({ is: 'noTasks' })),
  backlog: ({ notInSprint }) => (notInSprint ? say({ is: 'backlog', n: notInSprint }) : null),
  budget: ({ budget }) => {
    if (!budget) return null;
    const { forecast: f, money } = budget;
    if (f.case === 'no_lines') return say({ is: 'noBudget' });
    const over = f.case === 'forecast' && f.atRateMinor !== null ? BigInt(f.atRateMinor) - BigInt(f.plannedMinor) : 0n;
    if (over > 0n) return say({ is: 'over', minor: over.toString(), ...money }, true);
    return BigInt(f.spentMinor) > 0n ? say({ is: 'spent', minor: f.spentMinor.toString(), ...money }) : null;
  },
  stakeholders: ({ gaps }) => some('unreached', gaps?.filter(({ check }) => check === 'party_not_reached').length),
  team: ({ invited, people }) => {
    const here = people?.map(stillOn).filter((on) => on.length > 0) ?? [];
    return some('invited', invited) ?? (here.length ? say({ is: 'team', people: here.flat().length, parties: here.length }) : null);
  },
  risks: ({ entries }) => {
    if (!entries) return null;
    const open = entries.entries.filter((entry) => entry.open);
    if (!open.length) return some('toConfirm', entries.drafts.length);
    const attention = open.filter(entryNeedsAttention).length;
    // Its stones stand with what is late first, as the drawing of any list of states does.
    const order: readonly StoneState[] = ['late', 'risk', 'open'];
    const stones = open.map(stoneOf).sort((a, b) => order.indexOf(a) - order.indexOf(b));
    return { ...(attention ? say({ is: 'attention', n: attention, of: open.length }, true) : say({ is: 'open', n: open.length })), stones };
  },
  rehearsal: ({ rehearsal }) => {
    if (rehearsal === undefined || rehearsal?.waiting) return null;
    if (!rehearsal) return say({ is: 'notRehearsed' });
    const { ways } = rehearsal;
    const open = ways.filter(({ answer }) => !answer).length;
    return ways.length ? say({ is: 'ways', n: ways.length, open }, open > 0) : null;
  },
  decisions: ({ decisions, today, manages }) => {
    if (!decisions) return null;
    const days = decisions.flatMap((d) => (d.status === 'open' && d.decideBy ? [d.decideBy] : [])).sort();
    const past = days.filter((day) => day < today).length;
    return some('pastDay', past) ?? (days.length ? say({ is: 'due', on: days }, true) : manages ? some('lookBack', decisionCounts(decisions, today).toLookBack) : null);
  },
  whatIf: ({ kept, tasks }) => (tasks?.tasks === 0 ? say({ is: 'needsSchedule' }) : kept ? say({ is: 'kept', n: kept }) : null),
};

export const factOf = (page: string, reads: PlanReads): PageFact | null => FACTS[page as Section | Rowless]?.(reads) ?? null;
