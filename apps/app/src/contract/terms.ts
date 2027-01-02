/** The contract's line and the fee under it, from what the server gives. No screen here, so it is tested alone. */
import type { TermsDate, TermsShare } from '../drawings';
import type { CalendarRowView, DatesView } from '../living/data';
import type { ContractShare, ContractView } from './useContract';

/** How many dates stand on the line beside each other before their names are no help. The list has them all. */
export const ON_THE_LINE = 9;

const isDone = (row: CalendarRowView): boolean => row.occurrence?.mark?.status === 'done';

/** The Schedule's milestone that a row dates: in a row of its own, or in the rule's that gives the same day of the same clause. */
export const milestoneOf = ({ source, occurrence, label, standsFor }: CalendarRowView): { id: string; name: string } | null =>
  source === 'plan' && occurrence?.subject?.kind === 'task' ? { id: occurrence.subject.id, name: label } : standsFor;

/** The dates that stand on the line: the plan's own milestones with a date in the contract, those that release a share kept first. */
export function datesOnTheLine(view: DatesView, shares: readonly ContractShare[]): { shown: CalendarRowView[]; rest: number } {
  const all = (['earlier', 'passed', 'coming_up', 'later'] as const)
    .flatMap((group) => view.groups[group])
    .filter((row) => row.occurrence?.on && milestoneOf(row))
    .sort((a, b) => a.occurrence!.on!.localeCompare(b.occurrence!.on!));
  if (all.length <= ON_THE_LINE) return { shown: all, rest: 0 };
  const releases = (row: CalendarRowView) => shares.some((s) => s.taskId === milestoneOf(row)!.id);
  const weight = (row: CalendarRowView) => (releases(row) ? 0 : row.occurrence!.state === 'passed' ? 1 : isDone(row) ? 3 : 2);
  const kept = new Set([...all].sort((a, b) => weight(a) - weight(b)).slice(0, ON_THE_LINE));
  return { shown: all.filter((row) => kept.has(row)), rest: all.length - kept.size };
}

export interface ShareSaid {
  notRequested: string;
  requested: string;
  paid: string;
}

/** A date kept from the contract that no milestone of the Schedule stands for yet. */
export interface KeptDate {
  factId: string;
  name: string;
  date: string;
}

/**
 * The line and the bar, for the drawing. A share whose day a manager gave, such as the signature, stands on that day, and a date
 * that was only kept on the contract's: the line has room for those that the Schedule leaves it, the next of them first.
 */
export function termsOf(view: DatesView, contract: ContractView, w: ShareSaid, kept: readonly KeptDate[] = []): { today: string; dates: TermsDate[]; shares: TermsShare[]; rest: number } {
  const { shown, rest } = datesOnTheLine(view, contract.shares);
  const ahead = [...kept].sort((a, b) => Number(a.date < view.today) - Number(b.date < view.today) || a.date.localeCompare(b.date)).slice(0, ON_THE_LINE - shown.length);
  const after = (s: ContractShare | undefined, met: boolean) => (!s ? null : s.request?.paid ? w.paid : s.request?.status === 'sent' ? w.requested : met ? w.notRequested : null);
  const dates = shown.map((row): TermsDate => {
    const { on, candidates, delivered, off } = row.occurrence!;
    const { id, name } = milestoneOf(row)!;
    const other = candidates && candidates.length > 1 ? (candidates.find((c) => c.date !== on)?.date ?? null) : null;
    const met = isDone(row);
    // Delivered and waiting for its party, it stands on the day it was delivered, open.
    if (delivered) return { id, name, due: { on: delivered.on }, met: false, delivered: true };
    return { id, name, due: { on: off?.by ?? on!, or: other, off }, met, metOn: met ? (row.occurrence!.mark!.on ?? null) : null, after: after(contract.shares.find((s) => s.taskId === id), met) };
  });
  const own = contract.shares.flatMap((s): TermsDate[] => (s.taskId === null && s.happenedOn ? [{ id: s.id, name: s.trigger, due: { on: s.happenedOn }, met: true, after: after(s, true) }] : []));
  return {
    today: view.today,
    rest: rest + kept.length - ahead.length,
    dates: [...own, ...dates, ...ahead.map((k): TermsDate => ({ id: k.factId, name: k.name, due: { on: k.date }, met: false }))].sort((a, b) => a.due.on.localeCompare(b.due.on)),
    shares: contract.shares
      .filter((s) => s.percentage !== null)
      .map((s) => ({ id: s.id, percent: s.percentage!, trigger: s.trigger, date: s.taskId ?? (s.happenedOn ? s.id : null), after: after(s, false) })),
  };
}
