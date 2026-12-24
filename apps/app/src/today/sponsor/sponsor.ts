import type { Matter } from '@almodeer/domain';
import type { ContractDay } from '../../drawings/chain/contract';
import type { Landings, Lane, Milestone } from '../../drawings/slip/contract';
import type { SponsorHome } from '../../status/data';

export type DecideMatter = Extract<Matter, { kind: 'decide' }>;
export type ValueMatter = Extract<Matter, { kind: 'value' }>;

/** A value due that didn't come among the matters: an archived project has none, and a manager's own aren't the sponsor's. It has nothing that could be put off. */
export const valueDue = (value: ValueMatter['value']): ValueMatter => ({ kind: 'value', key: `value:${value.benefitId}`, parts: [], state: 'open', on: value.since, value });

/** Questions asked one at a time: which one that is, which others wait, and what was answered on this visit. */
export interface InTurn<T> {
  /** The one that is asked about, or the last that was answered. */
  one: T;
  waits: boolean;
  others: T[];
  told: T[];
}

export function inTurn<T extends { key: string }>(of: readonly T[], answered: (key: string) => boolean, picked: string | null): InTurn<T> | null {
  const waiting = of.filter((q) => !answered(q.key));
  const told = of.filter((q) => answered(q.key));
  const current = waiting.find((q) => q.key === picked) ?? waiting[0];
  const one = current ?? told.at(-1);
  return one ? { one, waits: current !== undefined, others: waiting.filter((q) => q !== current), told } : null;
}

/** What the page knows of how the project stands. The sponsor's own read holds all of it; whoever only follows the project reads the status. */
export type Stood = Pick<SponsorHome, 'status' | 'milestones' | 'budget' | 'today'> & { /** Whether the plan is in, where the milestones can't tell. */ planned?: boolean };

/** The same from the status alone, for someone who isn't given the milestones or the money. */
export const stoodOf = (status: SponsorHome['status'], today: string): Stood => ({ status, today, milestones: [], budget: null, planned: status.forecast?.case !== 'no_schedule' });

/** How the status is said large: a project whose plan isn't in yet has only begun. */
export function statusSaid({ status, milestones, planned = milestones.length > 0 }: Pick<Stood, 'status' | 'milestones' | 'planned'>, start: string | null): { kind: 'began'; on: string } | { kind: 'live'; on: string } | { kind: 'track'; on: string } | { kind: 'trouble'; status: 'risk' | 'off'; on: string } {
  if (status.shown === 'finished') return { kind: 'live', on: status.forecast?.done?.on ?? milestones.find((m) => m.key)?.doneOn ?? status.since };
  if (status.shown !== 'on_track') return { kind: 'trouble', status: status.shown === 'at_risk' ? 'risk' : 'off', on: status.since };
  return start && !planned ? { kind: 'began', on: start } : { kind: 'track', on: status.since };
}

const due = (m: SponsorHome['milestones'][number]) => ({ on: m.due!, ...(m.other ? { or: m.other.date } : {}) });

/** What was promised, a lane each: the contract's date for go-live, and the budget. A lane whose promise nobody has given isn't drawn. */
export function lanesOf({ status, milestones, budget, today }: Stood, start: string | null): Lane[] {
  const key = milestones.find((m) => m.key);
  const { forecast } = status;
  const promised = key?.due ? due(key) : forecast?.contract ? { on: forecast.contract.date } : null;
  const lands = key ? { plan: key.restToPlan, pace: key.atPace } : { plan: forecast?.earliest ?? null, pace: forecast?.likely ?? null };
  const money = budget && budget.forecast.case !== 'no_lines' && budget.forecast.costsTo ? { ...budget.money, ...budget.forecast, costsTo: budget.forecast.costsTo } : null;
  return [
    ...(start && promised && status.shown !== 'finished' && !goLiveDelivered({ status, milestones }) ? [{ kind: 'time' as const, start, today, due: promised, lands }] : []),
    ...(money
      ? [
          {
            kind: 'money' as const,
            currency: money.currency,
            digits: money.digits,
            budget: String(money.plannedMinor),
            spent: String(money.spentMinor),
            spentTo: money.costsTo,
            lands: { plan: String(money.asBudgetedMinor), pace: money.atRateMinor === null ? null : String(money.atRateMinor) },
          },
        ]
      : []),
  ];
}

/** Go-live's own delivery, while it waits to be accepted: what is said of it then stands in place of its lane and its forecast. */
export const goLiveDelivered = ({ status, milestones }: Pick<Stood, 'status' | 'milestones'>) => status.forecast?.delivered ?? milestones.find((m) => m.key)?.delivered ?? null;

/** Each date of the contract but go-live, soonest first, with where it lands. One that rests on the pace alone says so, since the others rest on the plan. */
export function otherDates(milestones: SponsorHome['milestones'], paceWords: string): ContractDay[] {
  return milestones
    .filter((m) => !m.key && m.due)
    .sort((a, b) => a.due!.localeCompare(b.due!) || a.name.localeCompare(b.name))
    .map((m) => ({ id: m.id, name: m.name, due: due(m), lands: m.restToPlan ?? m.atPace, met: m.done, metOn: m.doneOn, delivered: m.delivered ?? null, note: !m.done && !m.delivered && !m.restToPlan && m.atPace ? paceWords : null }));
}

/** The dates that stand on the page: the next ones that aren't met, and beside them the last that were while there is room. */
export function nextDates(dates: readonly ContractDay[], room: number): ContractDay[] {
  const open = dates.filter((d) => !d.met).slice(0, room);
  const met = dates.filter((d) => d.met);
  return [...met.slice(met.length - Math.min(met.length, room - open.length)), ...open];
}

/** Every milestone as the list of dates takes them: what was met without a date in the contract stands by the day it was met, and go-live is the last. */
export function everyDate(milestones: SponsorHome['milestones']): { milestones: Milestone[]; lands: Landings } | null {
  const dated = milestones.filter((m) => m.due ?? m.doneOn).sort((a, b) => Number(a.key) - Number(b.key) || (a.due ?? a.doneOn)!.localeCompare((b.due ?? b.doneOn)!));
  if (!dated.length) return null;
  return {
    milestones: dated.map((m) => ({ id: m.id, name: m.name, due: { ...due(m), on: (m.due ?? m.doneOn)! }, metOn: m.done ? (m.doneOn ?? m.due) : null, delivered: m.delivered ?? null })),
    lands: Object.fromEntries(dated.map((m) => [m.id, { plan: m.restToPlan, pace: m.atPace }])),
  };
}
