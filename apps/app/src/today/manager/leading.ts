import { calendarDaysBetween, type Matter } from '@almodeer/domain';
import type { DateMet } from '../chain';

/** A deadline this near is the day's large thing. */
const SOON = 7;

/** What the page opens with: the first of these that is true (docs/ui/house-style.md section 7). */
export type Lead =
  | { kind: 'chain'; key: string }
  | { kind: 'late'; key: string }
  /** Another matter whose day has passed, by its own words. */
  | { kind: 'aside'; key: string }
  | { kind: 'due'; on: string; days: number }
  | { kind: 'facts'; key: string; count: number }
  | { kind: 'met'; met: DateMet }
  | { kind: 'contract' }
  | { kind: 'open'; n: number }
  | { kind: 'clear' };

/** Matters with a part of their own on the page. Late ones are the page's large thing by another form, or none. */
const OWN_PART: readonly Matter['kind'][] = ['chain', 'late', 'questions', 'facts', 'replan', 'look_back'];
/** What someone has to decide or answer by a day. */
const ANSWERED: readonly Matter['kind'][] = ['questions', 'decision', 'request'];

export function leadOf({ matters, today, met, hasContract }: { matters: readonly Matter[]; today: string; met: DateMet | null; /** Null while it isn't known, which is never taken for none. */ hasContract: boolean | null }): Lead {
  const chain = matters.find((m) => m.kind === 'chain') ?? matters.find((m) => m.kind === 'late');
  if (chain) return { kind: chain.kind === 'chain' ? 'chain' : 'late', key: chain.key };
  const passed = matters.find((m) => m.state === 'late' && !OWN_PART.includes(m.kind));
  if (passed) return { kind: 'aside', key: passed.key };
  const [on] = matters.flatMap((m) => (ANSWERED.includes(m.kind) && m.on !== null && m.on >= today && calendarDaysBetween(today, m.on) <= SOON ? [m.on] : [])).sort();
  if (on) return { kind: 'due', on, days: calendarDaysBetween(today, on) };
  const facts = matters.find((m) => m.kind === 'facts');
  if (facts) return { kind: 'facts', key: facts.key, count: facts.count };
  if (met) return { kind: 'met', met };
  if (hasContract === false) return { kind: 'contract' };
  return matters.length > 0 ? { kind: 'open', n: matters.length } : { kind: 'clear' };
}

/** The matter the large thing is about, which has no second part further down. */
export const leads = (lead: Lead, matter: Matter): boolean => 'key' in lead && lead.key === matter.key;
