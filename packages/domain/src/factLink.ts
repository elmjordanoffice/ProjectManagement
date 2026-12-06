/**
 * A link from something Almodeer computes (a contract date, a payment request) to a confirmed fact
 * it relies on (docs/living-plans.md 4.4). The link keeps the fact's id, its key (which survives a
 * new reading) and a fingerprint of its fields, so a correction or a new reading is noticed instead
 * of leaving a quietly stale date or amount behind. The server computes keys and fingerprints; the
 * domain only compares the strings.
 */
import { z } from 'zod';

export const FactLinkSchema = z.strictObject({
  id: z.uuid(),
  key: z.string().min(1).max(1000),
  hash: z.string().regex(/^[0-9a-f]{64}$/),
  /** How the fact reads in a list, kept so the link still says what it was after the fact is gone. */
  label: z.string().min(1).max(200),
});
export type FactLink = z.infer<typeof FactLinkSchema>;

/** A confirmed fact as it stands now. */
export interface CurrentFact {
  id: string;
  key: string;
  hash: string;
}

/**
 * - current: the same fact, unchanged;
 * - changed: the same fact, or one found again by key after a new reading, whose fields differ;
 * - gone: no confirmed fact has its id or its key.
 */
export const FACT_LINK_STATES = ['current', 'changed', 'gone'] as const;
export type FactLinkState = (typeof FACT_LINK_STATES)[number];

/**
 * Finds the fact a link points to. A correction keeps the fact's id and changes its fields, so the
 * id is tried first; a new reading gives every fact a new id, so the key is tried next. Among facts
 * sharing a key, an unchanged one is preferred.
 */
export function resolveFactLink<F extends CurrentFact>(link: FactLink, facts: readonly F[]): { state: FactLinkState; fact: F | null } {
  const byId = facts.find((f) => f.id === link.id);
  if (byId) return { state: byId.hash === link.hash ? 'current' : 'changed', fact: byId };
  const byKey = facts.filter((f) => f.key === link.key);
  const same = byKey.find((f) => f.hash === link.hash);
  if (same) return { state: 'current', fact: same };
  if (byKey[0]) return { state: 'changed', fact: byKey[0] };
  return { state: 'gone', fact: null };
}

/** The most serious of several states: anything gone outweighs anything changed. No links at all is current. */
export function worstState(states: readonly FactLinkState[]): FactLinkState {
  if (states.includes('gone')) return 'gone';
  if (states.includes('changed')) return 'changed';
  return 'current';
}
