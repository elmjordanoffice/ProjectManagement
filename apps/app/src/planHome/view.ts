/**
 * What Plan's own page opens with, as plain data: what its title says of go-live, how that stands to the contract, and the one
 * thing to do first. A date is never said without what it rests on.
 */
import { withOff, type Finish, type NoDateReason } from '@almodeer/domain';
import type { PlanHead } from '@almodeer/i18n';

export interface Stands {
  head: PlanHead;
  /** How far go-live lands from the contract's date, and at which of the two that is; null where the contract gives it none. */
  days: { n: number; basis: 'pace' | 'plan' } | null;
  /** Once live: how far from the contract's date that was; null where no day was recorded or there was none to be late for. */
  met: number | null;
  /** Why there is no date at the pace so far. */
  why: NoDateReason | null;
}

const NOTHING = { days: null, met: null, why: null } as const;

/** `written`: the contract's date as the project was started with it, for as long as no milestone carries one. */
export function standsOf(finish: Finish | null, written: string | null = null): Stands {
  if (!finish) return { head: { is: 'plain' }, ...NOTHING };
  const { key, contract, finished, delivered, restToPlan: plan, atPace: pace, noDate: why } = finish;
  if (finished) return finished.on ? { ...NOTHING, head: { is: 'done', on: finished.on }, met: finished.days } : { ...NOTHING, head: { is: 'doneNoDay' } };
  if (delivered) return { ...NOTHING, head: { is: 'delivered' } };
  if (why === 'unlinked') return { ...NOTHING, head: { is: 'unlinked', workEnds: finish.unlinked?.workEnds ?? null } };
  const none: PlanHead = written ? { is: 'written', on: written } : { is: 'none' };
  if (!key) return { ...NOTHING, head: plan ? { is: 'end', on: plan.on } : none, why };
  const at = (basis: 'pace' | 'plan', { on, days }: { on: string; days: number | null }): Stands => ({ ...NOTHING, head: { is: basis, on }, days: days === null ? null : { n: days, basis }, why });
  if (pace) return at('pace', pace);
  if (plan) return at('plan', plan);
  return { ...NOTHING, head: contract ? { is: 'asked', on: contract.date, ...withOff(contract) } : none, why };
}

export type FirstAct = 'contract' | 'facts' | 'schedule' | 'order' | 'task' | 'try';

/**
 * The page's one action: what the plan waits for while there is no plan yet, then what comes before go-live while no work leads to
 * it, or the work itself where the plan holds milestones alone, then trying a change. Nothing for whoever only reads it, or once
 * the project is over.
 */
export function firstAct({ manages, over, tasks, unlinked, contract, toCheck }: { manages: boolean; /** Finished, or in the archive. */ over: boolean; tasks: number; /** No work leads to go-live yet; `work`: the plan holds some. */ unlinked: { work: boolean } | null; /** It is among the documents; null where they couldn't be read. */ contract: boolean | null; toCheck: number }): FirstAct | null {
  if (!manages || over) return null;
  if (unlinked) return unlinked.work ? 'order' : 'task';
  if (tasks) return 'try';
  if (contract === false) return 'contract';
  return toCheck ? 'facts' : 'schedule';
}
