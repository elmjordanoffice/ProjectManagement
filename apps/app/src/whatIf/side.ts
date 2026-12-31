/**
 * Side by side, apart from React (docs/ui/pages/workbench.md section 7): every contract date and sum the options don't
 * agree on, a cell for each, and what is alike in all of them as sentences. Facts alone: none is called the best.
 */
import { calendarDaysBetween, type WhatIfBase, type WhatIfMilestone, type WhatIfPlan, type WhatIfResult } from '@almodeer/domain';
import { slipDue, unlinkedItsWords, unlinkedLine, type Locale, type Messages, type WhatIfPageWords } from '@almodeer/i18n';
import { amountOf } from './changes';

export interface SideCell {
  words: string;
  /** How it stands to the contract's date. */
  under?: string;
  late?: boolean;
  /** The change brings it onto its date. */
  met?: boolean;
  /** As in the plan as it is. */
  same: boolean;
}

export interface SideRow {
  key: string;
  name: string;
  /** The contract's own name for it, not the app's. */
  record: boolean;
  due: string;
  /** The contract's own day alone, where that is a day off, and what follows from it: a line each in a column. */
  off?: { on: string; by: string } | null;
  cells: SideCell[];
}

export interface SideOption {
  milestones: readonly WhatIfMilestone[];
  /** Those that no work leads to with this one, which land on no day (`ChangeDates.unlinked`). */
  unlinked?: readonly WhatIfMilestone[];
  money: WhatIfResult['money'];
}

interface At {
  w: WhatIfPageWords;
  m: Messages;
  locale: Locale;
  base: WhatIfBase;
  today: string;
  plan: Pick<WhatIfPlan, 'money' | 'off'>;
}

const on = (dates: WhatIfMilestone['dates'], base: WhatIfBase) => (base === 'pace' ? (dates.likely ?? dates.earliest) : dates.earliest);

/** The first option is the plan as it is; the others are told against it. */
export function setApart(at: At, [asIs, ...others]: readonly SideOption[]): { rows: SideRow[]; alike: string[] } {
  if (!asIs) return { rows: [], alike: [] };
  const { w, m, locale, base, today, plan } = at;
  const cell = (of: WhatIfMilestone, now: string, was: string): SideCell => {
    const late = calendarDaysBetween(of.deadline, now);
    return { words: w.day(now), under: w.stands(late, of.other ? calendarDaysBetween(of.other.date, now) : undefined), late: late > 0, met: late <= 0 && now !== was, same: now === was };
  };
  const dates = asIs.milestones.map((of): SideRow => {
    const was = on(of.dates, base);
    const off = plan.off?.[of.taskId];
    return {
      key: of.taskId,
      name: of.name,
      record: true,
      due: slipDue({ locale, today }, { on: of.deadline, or: of.other?.date, off }, true),
      off: off && { on: w.day(off.on), by: w.schedule.workingBy(off) },
      cells: [{ ...cell(of, was, was), same: false }, ...others.map((o): SideCell => (o.unlinked?.some((x) => x.taskId === of.taskId) ? { words: unlinkedItsWords(locale).title, same: false } : cell(of, on(o.milestones.find((x) => x.taskId === of.taskId)?.dates ?? of.dates, base), was)))],
    };
  });
  const c = m.whatIf.compare;
  const sum = (minor: string) => amountOf(locale, plan, minor);
  const line = (key: string, name: string, of: (money: SideOption['money']) => string): SideRow => {
    const words = [asIs, ...others].map(({ money }) => of(money));
    return { key, name, record: false, due: '', cells: words.map((text, i) => ({ words: text, same: i > 0 && text === words[0] })) };
  };
  const reading = base === 'pace' ? 'likely' : 'earliest';
  const penalty = (minor: 'fullMinor' | 'partMinor') => (money: SideOption['money']) => {
    const p = money.penalties.find((x) => x.anchor);
    if (!p) return money.unread?.penalties ? c.penaltyUnread[money.unread.penalties] : c.penaltyNotAsked;
    const read = p.readings[reading];
    return read ? sum(read[minor]) : w.side.noDelay;
  };
  const payments = line('payments', w.side.payments, ({ payments: moved, unread }) =>
    unread?.payments ? c.paymentsUnread[unread.payments] : moved.length ? w.count(w.side.movesPayments, moved.length) : unread && !unread.instalments.length ? w.side.none : c.noneCompared,
  );
  const costs = line('costs', w.side.costs, ({ costs: added }) => (added.length ? sum(String(added.reduce((total, x) => total + BigInt(x.amountMinor), 0n))) : w.side.none));
  const [full, part] = [line('full', w.side.penaltyFull, penalty('fullMinor')), line('part', w.side.penaltyPart, penalty('partMinor'))];
  const agree = (row: SideRow) => row.cells.slice(1).every(({ same }) => same);

  // What is alike in every one is said once: the dates, the forecast cost, and why a sum has no figure.
  const forecast = asIs.money.forecastMinor;
  const same = [...dates.filter(agree).map((row) => w.named(w.side.sameOf, row.name, { date: row.cells[0]!.words })), ...(forecast && agree(costs) ? [w.fill(w.side.sameCost, { amount: sum(forecast) })] : [])];
  // "No delay penalty is confirmed" already names what it is about; the other reasons go on after its name.
  const why = (name: string, reason: string, whole: boolean) => (whole ? `${reason}.` : `${name}: ${locale === 'en' ? reason.charAt(0).toLowerCase() + reason.slice(1) : reason}.`);
  const { unread } = asIs.money;
  const missing = [
    unread?.payments && agree(payments) ? why(payments.name, payments.cells[0]!.words, unread.payments === 'terms') : null,
    !asIs.money.penalties.some((p) => p.anchor) && agree(full) ? why(m.whatIf.results.penalty, full.cells[0]!.words, unread?.penalties === 'none') : null,
  ].filter((x) => x !== null);
  // Of a milestone that no work leads to, no change says a day.
  const apart = asIs.unlinked?.length ? [`${unlinkedLine(locale, asIs.unlinked.map(({ name }) => name))}.`] : [];
  return { rows: [...dates, payments, costs, full, part].filter((row) => !agree(row)), alike: [...apart, ...(same.length ? [w.fill(w.side.same, { list: same.join(w.comma) })] : []), ...missing] };
}
