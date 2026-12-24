/**
 * What a value can be recorded for (docs/closure-and-portfolio.md section 5.3): the periods that have ended since measuring
 * started, the ones before it for the value from before, and which of them hold a value already. A period that holds one is
 * corrected, with a reason.
 */
import { addDays, dueSince, firstPeriodEnd, nextPeriodEnd, periodEnd, periodStart, valueToCorrect, type BenefitValue } from '@almodeer/domain';
import type { BenefitItem } from './data';

export type Kind = 'value' | 'starting';
type Benefit = Pick<BenefitItem, 'measure' | 'measureReady' | 'startedOn' | 'measured' | 'baseline'>;

/** The periods offered for the value from before, and the most there can be since measuring started. */
const BEFORE = 12;
const SINCE = 120;

/** A typed number as the server takes it: at most two decimals, with Eastern Arabic digits and grouping read. */
export function typedNumber(text: string): string | null {
  const typed = text
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[٬,\s]/g, '')
    .replace(/٫/g, '.');
  return /^-?\d{1,12}(\.\d{1,2})?$/.test(typed) ? typed : null;
}

/** The periods a value can be for, newest first. A benefit measured when someone records it takes a day instead. */
export function periodsFor(b: Benefit, kind: Kind, today: string): string[] {
  const every = b.measure.every;
  if (!every || every === 'recorded') return [];
  const before = (end: string) => periodEnd(every, addDays(periodStart(every, end), -1));
  if (kind === 'value') {
    if (!b.startedOn || !b.measureReady) return [];
    const out: string[] = [];
    for (let end = firstPeriodEnd(every, b.startedOn); end < today && out.length < SINCE; end = nextPeriodEnd(every, end)) out.push(end);
    return out.reverse();
  }
  const limit = b.startedOn && b.startedOn < today ? b.startedOn : today;
  let end = periodEnd(every, addDays(limit, -1));
  while (end >= limit) end = before(end);
  const out: string[] = [];
  for (let i = 0; i < BEFORE; i++, end = before(end)) out.push(end);
  return out;
}

const heldValues = (b: Benefit): BenefitValue[] => {
  const fact = (id: string, kind: Kind, value: { for: string; value: string }): BenefitValue => ({ id, kind, for: value.for, value: value.value, source: 'typed', importId: null, replacesId: null, withdrawn: false });
  return [...b.measured.map((value) => fact(value.id, 'value', value)), ...(b.baseline ? [fact('starting', 'starting', b.baseline)] : [])];
};

/** The value a period holds, which a new one for it corrects. */
export const heldFor = (b: Benefit, kind: Kind, on: string) => valueToCorrect(heldValues(b), kind, on);

/** The periods that have ended since measuring started and hold no value, newest first. */
export const freePeriods = (b: Benefit, today: string): string[] => periodsFor(b, 'value', today).filter((on) => !heldFor(b, 'value', on));

const measuring = (b: Benefit) => b.startedOn !== null && b.measureReady;

/** What can be recorded, or corrected. */
export function kindsOffered(b: Benefit, today: string, correcting: boolean): Kind[] {
  const value = correcting ? b.measured.length > 0 : measuring(b) && (b.measure.every === 'recorded' || freePeriods(b, today).length > 0);
  const starting = correcting ? b.baseline !== null : b.baseline === null;
  return [...(value ? (['value'] as const) : []), ...(starting ? (['starting'] as const) : [])];
}

/** The periods to choose from. A correction offers those that hold a value, and the others the value from before may have been for. */
export function periodsOffered(b: Benefit, kind: Kind, today: string, correcting: boolean): string[] {
  if (kind === 'value') return correcting ? [...b.measured].reverse().map((value) => value.for) : freePeriods(b, today);
  const before = periodsFor(b, 'starting', today);
  return correcting && b.baseline && !before.includes(b.baseline.for) ? [b.baseline.for, ...before] : before;
}

/** The one chosen first: the oldest that waits for its value, or the newest that can be corrected. */
export function periodFirst(b: Benefit, kind: Kind, today: string, correcting: boolean): string | null {
  const offered = periodsOffered(b, kind, today, correcting);
  if (kind === 'starting') return correcting ? (b.baseline?.for ?? null) : null;
  return (correcting ? offered[0] : offered.at(-1)) ?? null;
}

/** A period as a values file names it: "2027-02", "2027-Q1", or the day itself. */
export function periodInFile(every: BenefitItem['measure']['every'], on: string): string {
  if (every === 'month') return on.slice(0, 7);
  return every === 'quarter' ? `${on.slice(0, 4)}-Q${Math.ceil(Number(on.slice(5, 7)) / 3)}` : on;
}

/** The running period, and the day its value can be recorded from; null while nothing is measured by the month or the quarter. */
export function nextUp(b: Benefit, today: string): { for: string; from: string } | null {
  const every = b.measure.every;
  if (!measuring(b) || !every || every === 'recorded') return null;
  const on = periodEnd(every, today);
  return { for: on, from: dueSince(on) };
}
