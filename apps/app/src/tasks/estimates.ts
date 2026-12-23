/**
 * The confidence a task's card shows (docs/redesign.md section 3, Tasks): a stone and its word. On
 * My tasks it is the viewer's own last word on the work they owe; on the Board it is the
 * commitment's, the lowest of its owners', as the Commitments list says it. Work that is kept, or
 * that nobody has checked in on, shows none: the card's other facts say enough.
 */
import { interpolate, type Locale, type Messages } from '@almodeer/i18n';
import type { Confidence } from '@almodeer/domain';
import { estimateStatus } from '../commitments/estimateWords';
import { day } from '../plan/format';
import { CONFIDENCE_TONE, type StatusTone } from '../ui/statusColours';

export interface CardEstimate {
  tone: StatusTone;
  label: string;
}

interface OwnerWord {
  personId: string;
  confidence: Confidence | null;
  expectedOn: string | null;
  stale: boolean;
}

export interface EstimateSource {
  taskId: string;
  kept: boolean;
  doneOn: string | null;
  confidence: Confidence | null;
  confidenceOn: string | null;
  expectedOn: string | null;
  stale: boolean;
  owners: readonly OwnerWord[];
}

/** The viewer's own word on each task they owe and have not yet kept. */
export function ownEstimates(locale: Locale, m: Messages, list: readonly EstimateSource[], me: string | null): Map<string, CardEstimate> {
  const out = new Map<string, CardEstimate>();
  if (!me) return out;
  for (const c of list) {
    const own = c.owners.find((o) => o.personId === me);
    if (!own || c.kept) continue;
    if (own.expectedOn) out.set(c.taskId, { tone: 'red', label: interpolate(m.commitments.expected, { date: day(locale, own.expectedOn, 'short') }) });
    else if (own.confidence)
      out.set(c.taskId, own.stale ? { tone: 'grey', label: `${m.confidence[own.confidence]} · ${m.commitments.outOfDate}` } : { tone: CONFIDENCE_TONE[own.confidence], label: m.confidence[own.confidence] });
  }
  return out;
}

/** Each open commitment's confidence, in the words of the Commitments list, where an owner has given one. */
export function commitmentEstimates(locale: Locale, m: Messages, list: readonly EstimateSource[]): Map<string, CardEstimate> {
  const out = new Map<string, CardEstimate>();
  for (const c of list) {
    if (c.kept || (!c.confidence && !c.expectedOn)) continue;
    out.set(c.taskId, estimateStatus(locale, m, c));
  }
  return out;
}
