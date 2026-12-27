import type { RefObject } from 'react';
import type { TargetNode } from '../Target';

export interface FlowsProps {
  /** The bar whose dark place it is. */
  bar: RefObject<TargetNode | null>;
  /** The tab the person is in. */
  on: string | null;
  /** The bar is only a round of that tab. */
  small: boolean;
  still: boolean;
}

/** In the apps the dark place is at once where it belongs. A browser shows it flow there (`Flows.web.tsx`). */
export function Flows(_: FlowsProps) {
  return null;
}
