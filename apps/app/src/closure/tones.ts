import type { PackState } from '@almodeer/domain';
import type { StoneTone } from '../ui/Bits';

/**
 * A pack's state as a stone beside its word (docs/design-system.md section 14.5): calm throughout; green once
 * the party accepted or signed it, amber when it came back with comments, ink while it waits for an answer.
 * Every stone has its word beside it.
 */
export const PACK_STATE_TONE: Record<PackState, StoneTone> = {
  draft: 'grey',
  approved: 'grey',
  sent: 'ink',
  accepted: 'green',
  signed: 'green',
  returned: 'amber',
  cancelled: 'grey',
};
