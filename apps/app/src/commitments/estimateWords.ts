/**
 * The words of a commitment's status, kept apart from the components that show them so lists, cards
 * and printed copies can share them and they can be tested without a renderer.
 */
import { deliveredDayText, doneText, interpolate, troubleReason, type Locale, type Messages } from '@almodeer/i18n';
import { hasSameOwners, isOwnCause, type Confidence, type Delivered, type HeldUpBy, type RiskReason } from '@almodeer/domain';
import { day } from '../plan/format';
import { CONFIDENCE_TONE, KEPT_TONE } from '../ui/statusColours';

export interface Estimate {
  kept: boolean;
  /** The day it was done; null when no day is recorded. */
  doneOn: string | null;
  /** Delivered and waiting for its party (E168): nothing its owner said of when it would land counts any more. */
  delivered?: Delivered | null;
  confidence: Confidence | null;
  /** The date of the check-in that gave the confidence. */
  confidenceOn: string | null;
  expectedOn: string | null;
  stale: boolean;
  /** Whether any of its owners has an account to check in with; true when it is left out. */
  canCheckIn?: boolean;
}

/** The words and colour of a commitment's status, also used where it is printed or copied as text. */
export function estimateStatus(locale: Locale, m: Messages, c: Estimate): { tone: 'green' | 'amber' | 'red' | 'grey' | 'ink'; label: string } {
  // Done is green like every other finished thing (UX-46), and says the day: work finished late was not kept to its date.
  if (c.kept) return { tone: KEPT_TONE, label: doneText(locale, c.doneOn, 'medium') };
  if (c.delivered) return { tone: 'grey', label: deliveredDayText(locale, c.delivered.on, 'medium') };
  if (c.expectedOn) return { tone: 'red', label: interpolate(m.commitments.expected, { date: day(locale, c.expectedOn, 'short') }) };
  if (!c.confidence) return { tone: 'grey', label: c.canCheckIn === false ? m.commitments.noAccount : m.commitments.noCheckin };
  const says = ownerSays(locale, m, c.confidence, c.confidenceOn);
  return c.stale ? { tone: 'grey', label: `${says} · ${m.commitments.outOfDate}` } : { tone: CONFIDENCE_TONE[c.confidence], label: says };
}

/** "Likely, said on 2 March": the owner's answer and the day it was given, never read as the day the work lands. Every confidence comes from a dated check-in, so the date is there. */
export function ownerSays(locale: Locale, m: Messages, confidence: Confidence, on: string | null): string {
  return on ? interpolate(m.commitments.ownerSays, { level: m.confidence[confidence], date: day(locale, on, 'dayMonth') }) : m.confidence[confidence];
}

export interface Reasoned {
  kept: boolean;
  /** It cannot start until earlier work is done (`troubleOf`, packages/domain). */
  heldUp: boolean;
  reasons: readonly RiskReason[];
  /** The pieces that hold it up; `owners` as ids, or as names where they are already found. */
  heldUpBy: readonly HeldUpBy[];
  /** Its own owners, by which the reader's own earlier work is told apart from somebody else's. */
  owners?: readonly { personId: string }[];
}

/**
 * The one reason a row shows, worded once for every page and file (`troubleReason`, packages/i18n). When
 * earlier work holds it up, that is the reason and it names every piece: "Held up by two late pieces: UX
 * design and clickable prototype (Dana Yassin, 28 days) and Write the solution design document (Yousef
 * Karim, 24 days)". Nobody is said to hold themselves up: with the same owners it waits for the earlier
 * work, and `me`, the reader, is told "Waits for your own ...".
 */
export function reasonText(locale: Locale, c: Reasoned, nameOf: (personId: string) => string, me: string | null = null): string | null {
  const owners = (c.owners ?? []).map((o) => o.personId);
  return troubleReason(locale, {
    ...c,
    heldUpBy: c.heldUpBy.map((h) => ({ name: h.name, owners: h.owners.map(nameOf).filter(Boolean), daysLate: h.daysLate, yours: isOwnCause(h, owners, me), sameOwners: hasSameOwners(h, owners) })),
  });
}
