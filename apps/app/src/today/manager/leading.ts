import { calendarDaysBetween, type Matter } from '@almodeer/domain';
import type { DateMet } from '../chain';
import type { ProjectDeliveries } from '../../living/data';

/** A decision or a request due this soon is the day's one large thing. */
const SOON = 7;

/** What the page's one dark tile is about. Null when nothing is: the line at the head says that by itself. */
export type Lead =
  | { kind: 'chain' | 'late'; key: string }
  /** Another matter whose day has passed, or is near, by its own words. */
  | { kind: 'aside'; key: string }
  | { kind: 'facts'; key: string; count: number }
  | { kind: 'met'; met: DateMet }
  | { kind: 'contract' }
  /** Nothing is in the Schedule yet, so nothing can come due. */
  | { kind: 'plan' };

/** Matters with a tile of their own form, whatever their day. */
const OWN_TILE: readonly Matter['kind'][] = ['chain', 'late', 'questions', 'facts', 'replan', 'look_back'];
/** What someone here has to decide or answer by a day. */
const ANSWERED: readonly Matter['kind'][] = ['decision', 'request'];

/** What someone here has to decide or answer within the week, or should have by now, the soonest first. */
export const pressing = (matters: readonly Matter[], today: string): Matter[] =>
  matters.filter((m) => ANSWERED.includes(m.kind) && m.on !== null && calendarDaysBetween(today, m.on) <= SOON).sort((a, b) => a.on!.localeCompare(b.on!));

export function leadOf({ matters, today, met, hasContract, hasPlan }: { matters: readonly Matter[]; today: string; met: DateMet | null; /** Null while it isn't known, and 'unread' where the papers can't be read: neither is taken for none. */ hasContract: boolean | 'unread' | null; /** Null while it isn't known. */ hasPlan: boolean | null }): Lead | null {
  const late = matters.find((m) => m.kind === 'chain') ?? matters.find((m) => m.kind === 'late');
  if (late) return { kind: late.kind === 'chain' ? 'chain' : 'late', key: late.key };
  const passed = matters.find((m) => m.state === 'late' && !OWN_TILE.includes(m.kind));
  if (passed) return { kind: 'aside', key: passed.key };
  const [near] = pressing(matters, today);
  if (near) return { kind: 'aside', key: near.key };
  const facts = matters.find((m) => m.kind === 'facts');
  if (facts) return { kind: 'facts', key: facts.key, count: facts.count };
  if (met) return { kind: 'met', met };
  if (hasContract === false) return { kind: 'contract' };
  return hasContract && hasPlan === false ? { kind: 'plan' } : null;
}

/** The matter the dark tile is about, which has no second tile further down. */
export const leads = (lead: Lead | null, matter: Matter): boolean => lead !== null && 'key' in lead && lead.key === matter.key;

/**
 * Where the payment that a milestone releases is asked for: its own request while that is a draft, or its own panel, where one is
 * begun because it couldn't be drafted. Null when nothing of it is left to prepare, whatever else of the project is a draft.
 */
export function paymentOf(taskId: string, of: Pick<ProjectDeliveries, 'deliveries' | 'toPrepare'> | undefined): { draft: string } | { begin: true; sum: boolean } | null {
  const request = of?.deliveries.find((d) => d.task.id === taskId)?.request;
  if (request) return request.status === 'draft' ? { draft: request.id } : null;
  const waits = of?.toPrepare.find((r) => r.taskId === taskId);
  return waits ? { begin: true, sum: waits.sum } : null;
}
