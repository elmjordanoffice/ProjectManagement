import { calendarDaysBetween, type Matter } from '@almodeer/domain';
import type { DateMet } from '../chain';

/** A decision or a request due this soon comes before what has the time. */
const SOON = 7;

/** Matters with a tile of their own form, whatever their day. */
const OWN_TILE: readonly Matter['kind'][] = ['chain', 'late', 'questions', 'facts', 'replan', 'look_back'];
/** What someone here has to decide or answer by a day. */
const ANSWERED: readonly Matter['kind'][] = ['decision', 'request'];

/** What someone here has to decide or answer within the week, or should have by now, the soonest first. */
const pressing = (matters: readonly Matter[], today: string): Matter[] =>
  matters.filter((m) => ANSWERED.includes(m.kind) && m.on !== null && calendarDaysBetween(today, m.on) <= SOON).sort((a, b) => a.on!.localeCompare(b.on!));

/**
 * What can't wait, in the order it comes into hand: late work first, since others wait on it, then what else is past its day, then
 * what someone here has to decide or answer within the week, and then what was read in the contract and nobody has checked.
 */
export const pushing = (matters: readonly Matter[], today: string): Matter[] => [
  ...new Set([
    ...matters.filter((m) => m.kind === 'chain'),
    ...matters.filter((m) => m.kind === 'late'),
    ...matters.filter((m) => m.state === 'late' && !OWN_TILE.includes(m.kind)),
    ...pressing(matters, today),
    ...matters.filter((m) => m.kind === 'facts'),
  ]),
];

/** What the page says of itself where nothing pushes: a contract date just met, or what a project needs before anything can come due. */
export type Opening = { kind: 'met'; met: DateMet } | { kind: 'contract' } | { kind: 'plan' };

export function openingOf({ matters, today, met, hasContract, hasPlan }: { matters: readonly Matter[]; today: string; met: DateMet | null; /** Null while it isn't known, and 'unread' where the papers can't be read: neither is taken for none. */ hasContract: boolean | 'unread' | null; /** Null while it isn't known. */ hasPlan: boolean | null }): Opening | null {
  if (pushing(matters, today).length) return null;
  if (met) return { kind: 'met', met };
  if (hasContract === false) return { kind: 'contract' };
  return hasContract && hasPlan === false ? { kind: 'plan' } : null;
}
