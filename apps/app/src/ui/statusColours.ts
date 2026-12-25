/**
 * The status colours of a commitment (docs/design-system.md, 3.2), so a colour means one thing everywhere (UX-46):
 * red for what will miss, amber for at risk, green for sure and kept, and grey or ink for a neutral state.
 */
import type { Confidence } from '@almodeer/domain';

export type StatusTone = 'green' | 'amber' | 'red' | 'grey' | 'ink';

/** An owner's confidence in a commitment; no check-in yet is grey. */
export const CONFIDENCE_TONE = { sure: 'green', likely: 'ink', at_risk: 'amber', will_miss: 'red' } as const satisfies Record<Confidence, StatusTone>;

/** A commitment done. */
export const KEPT_TONE: StatusTone = 'green';
