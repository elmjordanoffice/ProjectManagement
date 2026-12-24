import { calendarDaysBetween, type Matter } from '@almodeer/domain';
import type { DateMet } from '../chain';

/** A decision or a request due this soon is the day's one large thing. */
const SOON = 7;

/** What the page's one dark tile is about. Null when nothing is: the line at the head says that by itself. */
export type Lead =
  | { kind: 'chain' | 'late'; key: string }
  /** Another matter whose day has passed, or is near, by its own words. */
  | { kind: 'aside'; key: string }
  | { kind: 'facts'; key: string; count: number }
  | { kind: 'met'; met: DateMet }
  | { kind: 'contract' };

/** Matters with a tile of their own form, whatever their day. */
const OWN_TILE: readonly Matter['kind'][] = ['chain', 'late', 'questions', 'facts', 'replan', 'look_back'];
/** What someone here has to decide or answer by a day. */
const ANSWERED: readonly Matter['kind'][] = ['decision', 'request'];

/** Whether someone here has to decide or answer it within the week. */
export const isNear = (m: Matter, today: string): boolean => ANSWERED.includes(m.kind) && m.on !== null && m.on >= today && calendarDaysBetween(today, m.on) <= SOON;

export function leadOf({ matters, today, met, hasContract }: { matters: readonly Matter[]; today: string; met: DateMet | null; /** Null while it isn't known, which is never taken for none. */ hasContract: boolean | null }): Lead | null {
  const late = matters.find((m) => m.kind === 'chain') ?? matters.find((m) => m.kind === 'late');
  if (late) return { kind: late.kind === 'chain' ? 'chain' : 'late', key: late.key };
  const passed = matters.find((m) => m.state === 'late' && !OWN_TILE.includes(m.kind));
  if (passed) return { kind: 'aside', key: passed.key };
  const [near] = matters.filter((m) => isNear(m, today)).sort((a, b) => a.on!.localeCompare(b.on!));
  if (near) return { kind: 'aside', key: near.key };
  const facts = matters.find((m) => m.kind === 'facts');
  if (facts) return { kind: 'facts', key: facts.key, count: facts.count };
  if (met) return { kind: 'met', met };
  return hasContract === false ? { kind: 'contract' } : null;
}

/** The matter the dark tile is about, which has no second tile further down. */
export const leads = (lead: Lead | null, matter: Matter): boolean => lead !== null && 'key' in lead && lead.key === matter.key;
