import type { ReactNode } from 'react';
import { corners } from '@almodeer/tokens';
import { Ground } from '../Ground';
import { useLook } from '../look';

/** What stands at the foot of a paper on a phone where that isn't its one action: a field, or that nothing is left. */
export function OnFoot({ children, field = false }: { children: ReactNode; /** It has an edge of its own. */ field?: boolean }) {
  const { float } = useLook();
  return (
    <Ground of="raised" style={{ minHeight: 50, justifyContent: 'center', borderRadius: field ? corners.field : corners.full, paddingHorizontal: field ? 0 : 20, boxShadow: float }}>
      {children}
    </Ground>
  );
}
