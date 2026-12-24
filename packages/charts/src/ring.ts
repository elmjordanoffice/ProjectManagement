/** A week's assigned days against the days there are (docs/design-system.md section 14.4, workload). */
import { clamp } from './geometry';

/** How full a person's planned week is, as a ring (docs/design-system.md section 14.4, workload). */
export interface WorkloadRing {
  /** Assigned days against capacity, 0 to 1. */
  share: number;
  /** The part past capacity, as a share of capacity, 0 to 1: drawn red over the start of the ring. */
  over: number;
  /** `full` is exactly the working days (neutral, with the word "Full"); `over` has the word "Over". */
  state: 'none' | 'room' | 'full' | 'over';
}

export function workloadRing(assigned: number, capacity: number): WorkloadRing {
  const days = Math.max(0, assigned);
  if (capacity <= 0) return days > 0 ? { share: 1, over: 1, state: 'over' } : { share: 0, over: 0, state: 'none' };
  if (days === 0) return { share: 0, over: 0, state: 'none' };
  if (Math.abs(days - capacity) < 1e-9) return { share: 1, over: 0, state: 'full' };
  if (days > capacity) return { share: 1, over: clamp((days - capacity) / capacity, 0, 1), state: 'over' };
  return { share: days / capacity, over: 0, state: 'room' };
}
