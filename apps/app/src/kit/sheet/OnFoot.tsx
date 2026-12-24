import type { ReactNode } from 'react';
import { corners } from '@almodeer/tokens';
import { Ground } from '../Ground';
import { useLook } from '../look';

interface OnFootProps {
  children: ReactNode;
  /** It has an edge of its own. */
  field?: boolean;
  /** Lines over the action, such as why it failed. */
  message?: boolean;
}

/** What stands at the foot of a paper on a phone where that isn't its one action: a field, who it waits for, or that nothing is left. */
export function OnFoot({ children, field = false, message = false }: OnFootProps) {
  const { float } = useLook();
  return (
    <Ground of="raised" style={{ minHeight: 50, justifyContent: 'center', borderRadius: message ? corners.choice : field ? corners.field : corners.full, paddingHorizontal: field ? 0 : 20, paddingBottom: message ? 16 : 0, boxShadow: float }}>
      {children}
    </Ground>
  );
}
