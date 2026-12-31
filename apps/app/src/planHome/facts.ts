/**
 * What the plan rests on, as plain data: for each page of Plan, the one thing to know about it, the first of its kind that is
 * true. Each comes from what the page itself says at its head, and in that order, so that the two never differ. `needs`:
 * something there is missing or waits, so its line is in full ink. A page with nothing to say has no line, and so has one whose
 * reader can't read what it would be about.
 */
import { decisionCounts, type LoggedDecision } from '@almodeer/domain';
import type { StoneState } from '@almodeer/charts';
import { contractAsks, type ContractStage } from '../contract/reading';
import type { Day } from '../kit/hand';
import type { PlansStand } from '../plans/stands';
import type { Entry } from '../registers/data';
import { openCounts, stoneOf } from '../registers/log/view';
import { heldIn, type Section } from '../shell/navOrder';
import { crewOf, headWaits, type Party } from '../team/view';
import type { Workload } from '../tasks/weeks';

export type PlanFact =
  | { is: 'toCheck' | 'toDate' | 'toSettle' | 'requests' | 'criteria' | 'backlog' | 'unreached' | 'shut' | 'tooMuch' | 'open' | 'toConfirm' | 'lookBack' | 'pastDay' | 'files' | 'toRead' | 'readable' | 'unwritten' | 'unapproved' | 'newer'; n: number }
  | { is: 'missing'; names: readonly string[] }
  | { is: 'noContract' | 'read' | 'noTasks' | 'noBudget' | 'noCosts' | 'notRehearsed' | 'alone' | 'noPlans' | 'plansWait' | 'plansApproved' }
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
  /** The view of the page that says it, where that isn't the one the page opens at. */
  at?: string;
}

/** What the person's own reads gave. One that isn't there says nothing: it can't be read, or it isn't asked for. */
export interface PlanReads {
  today: Day;
  manages: boolean;
  gaps?: readonly { check: string }[];
  contract?: { stage: ContractStage; proposed: number; points: number; undated: number };
  requests?: number;
  plans?: PlansStand;
  missing?: readonly { name: string }[];
  documents?: readonly { kind: string }[];
  /** The files that Deputy hasn't read yet, and whether the contract is one of them: then nothing is known yet of what it names. */
  toRead?: { n: number; contract: boolean };
  /** For whoever doesn't keep them: how many files they can open. */
  files?: number;
  tasks?: { tasks: number; done: number; late: number };
  notInSprint?: number;
  budget?: { money: { currency: string; digits: number }; forecast: { case: string; spentMinor: bigint | string; overMinor: bigint | string | null } };
  crew?: { parties: readonly Party[]; invites: boolean; weeks: Workload | null };
  entries?: { entries: readonly Entry[]; drafts: readonly Entry[] };
  rehearsal?: { ways: readonly { answer: unknown }[]; waiting: boolean } | null;
  decisions?: readonly LoggedDecision[];
}

const say = (fact: PlanFact, needs = false): PageFact => ({ fact, needs });
const some = (is: Extract<PlanFact, { n: number }>['is'], n: number | undefined): PageFact | null => (n ? say({ is, n } as PlanFact, true) : null);

const FACTS: Partial<Record<Section, (r: PlanReads) => PageFact | null>> = {
  contract: ({ contract }) => {
    if (!contract) return null;
    const asks = contractAsks(contract.stage, contract);
    return asks ? some(asks.is === 'settle' ? 'toSettle' : 'toCheck', asks.n) : some('toDate', contract.undated);
  },
  scope: (r) => {
    const requests = some('requests', r.requests);
    return some('criteria', r.gaps?.filter(({ check }) => check === 'deliverable_without_criteria').length) ?? (requests && { ...requests, at: '/plan/scope?view=changes' });
  },
  plans: ({ plans }) => {
    if (!plans) return null;
    if ('n' in plans) return say(plans, plans.is !== 'readable');
    return plans.is === 'none' ? say({ is: 'noPlans' }) : plans.is === 'waits' ? say({ is: 'plansWait' }, true) : say({ is: 'plansApproved' });
  },
  documents: ({ missing, documents, toRead, files, contract, manages }) => {
    if (!manages) return files ? say({ is: 'files', n: files }) : null;
    if (documents && !documents.some(({ kind }) => kind === 'contract')) return say({ is: 'noContract' }, true);
    if (missing?.length && !toRead?.contract) return say({ is: 'missing', names: missing.map(({ name }) => name) }, true);
    return some('toRead', toRead?.n) ?? (contract?.stage === 'read' ? say({ is: 'read' }) : documents?.length ? say({ is: 'files', n: documents.length }) : null);
  },
  schedule: ({ tasks }) => (!tasks ? null : tasks.tasks ? say({ is: 'tasks', all: tasks.tasks, done: tasks.done, late: tasks.late }, tasks.late > 0) : say({ is: 'noTasks' })),
  backlog: ({ notInSprint }) => (notInSprint ? say({ is: 'backlog', n: notInSprint }) : null),
  budget: ({ budget }) => {
    if (!budget) return null;
    const { forecast: f, money } = budget;
    if (f.case === 'no_lines') return say({ is: 'noBudget' });
    if (BigInt(f.overMinor ?? 0) > 0n) return say({ is: 'over', minor: f.overMinor!.toString(), ...money }, true);
    return BigInt(f.spentMinor) > 0n ? say({ is: 'spent', minor: f.spentMinor.toString(), ...money }) : say({ is: 'noCosts' }, true);
  },
  team: ({ crew }) => {
    if (!crew) return null;
    const { shut, over } = headWaits(crew);
    const { people, parties } = crewOf(crew.parties);
    if (people < 2) return say({ is: 'alone' });
    return some('shut', shut.length) ?? some('tooMuch', over.length) ?? say({ is: 'team', people, parties });
  },
  stakeholders: ({ gaps }) => some('unreached', gaps?.filter(({ check }) => check === 'party_not_reached').length),
  risks: ({ entries }) => {
    if (!entries) return null;
    const open = entries.entries.filter((entry) => entry.open);
    const { all, attention, drafts } = openCounts('all', entries);
    if (!all) return some('toConfirm', drafts);
    // Its stones stand with what is late first, as the drawing of any list of states does.
    const order: readonly StoneState[] = ['late', 'risk', 'open'];
    const stones = open.map(stoneOf).sort((a, b) => order.indexOf(a) - order.indexOf(b));
    return { ...(attention ? say({ is: 'attention', n: attention, of: all }, true) : say({ is: 'open', n: all })), stones };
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
};

export const factOf = (page: string, reads: PlanReads): PageFact | null => FACTS[page as Section]?.(reads) ?? null;

/**
 * What there is to say on a line of Plan: what needs somebody on its page and on those that stand in it, each with the way to
 * the view that says it, or where nothing does the page's own fact. A page that a link in its head opens is counted beside that
 * link, so it leads to the head.
 */
export function saidOn<P extends { key: string; href: string }>(line: P, pages: readonly P[], reads: PlanReads): (PageFact & { href: string })[] {
  const keys = pages.map(({ key }) => key);
  const own = factOf(line.key, reads);
  const all = pages.flatMap((page) => {
    const held = page.key === line.key ? null : heldIn(page.key as Section, keys);
    const said = page.key === line.key ? own : held?.in === line.key ? factOf(page.key, reads) : null;
    return said?.needs ? [{ ...said, href: said.at ?? (held?.as === 'opens' ? line.href : page.href) }] : [];
  });
  return all.length ? all : own ? [{ ...own, href: line.href }] : [];
}
