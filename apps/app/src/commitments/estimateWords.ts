/**
 * The words of a commitment's status, kept apart from the components that show them so lists, cards
 * and printed copies can share them and they can be tested without a renderer.
 */
import { interpolate, type Locale, type Messages } from '@almodeer/i18n';
import type { Confidence } from '@almodeer/domain';
import { day } from '../plan/format';
import { CONFIDENCE_TONE, KEPT_TONE } from '../ui/statusColours';

export interface Estimate {
  kept: boolean;
  confidence: Confidence | null;
  /** The date of the check-in that gave the confidence. */
  confidenceOn: string | null;
  expectedOn: string | null;
  stale: boolean;
}

/** The words and colour of a commitment's status, also used where it is printed or copied as text. */
export function estimateStatus(locale: Locale, m: Messages, c: Estimate): { tone: 'green' | 'amber' | 'red' | 'grey' | 'ink'; label: string } {
  // Kept is done, so it is green like every other finished thing (UX-46).
  if (c.kept) return { tone: KEPT_TONE, label: m.commitments.kept };
  if (c.expectedOn) return { tone: 'red', label: interpolate(m.commitments.expected, { date: day(locale, c.expectedOn, 'short') }) };
  if (!c.confidence) return { tone: 'grey', label: m.commitments.noCheckin };
  const says = ownerSays(locale, m, c.confidence, c.confidenceOn);
  return c.stale ? { tone: 'grey', label: `${says} · ${m.commitments.outOfDate}` } : { tone: CONFIDENCE_TONE[c.confidence], label: says };
}

/** "Owner says: Sure · 17 Feb". Every confidence comes from a dated check-in, so the date is there. */
export function ownerSays(locale: Locale, m: Messages, confidence: Confidence, on: string | null): string {
  return on ? interpolate(m.commitments.ownerSays, { level: m.confidence[confidence], date: day(locale, on, 'short') }) : m.confidence[confidence];
}
