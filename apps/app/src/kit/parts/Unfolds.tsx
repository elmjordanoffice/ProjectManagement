import { useCallback, useLayoutEffect, useState, type RefObject } from 'react';
import { LayoutAnimation, View } from 'react-native';
import { movement } from '@almodeer/tokens';
import { folds } from '../frame/smooth';
import { useLook } from '../look';
import type { TargetNode } from '../Target';
import type { UnfoldsProps } from './contract';

/** The system moves what stands round a change of the page by itself, once it is told before the change. */
function next(opens: boolean, still: boolean): void {
  if (still) return;
  const { Types, Properties } = LayoutAnimation;
  LayoutAnimation.configureNext({
    duration: (opens ? folds.opens : folds.closes) * 1000,
    create: { type: Types.easeOut, property: Properties.opacity, delay: movement.press, duration: movement.quick },
    update: { type: Types.easeOut },
    delete: { type: Types.easeOut, property: Properties.opacity, duration: movement.press },
  });
}

/**
 * What opens under a row or a button and shuts again, without a jump: what stands under it moves, and what is in it comes and
 * goes in its place. `open` says which; whoever holds it does nothing else.
 */
export function Unfolds({ open, shutsAtOnce = false, id, role, style, testID, 'aria-label': label, children }: UnfoldsProps) {
  const { still } = useLook();
  const [shown, setShown] = useState(open);
  useLayoutEffect(() => {
    if (shown === open) return;
    if (open || !shutsAtOnce) next(open, still);
    setShown(open);
  }, [open, shown, shutsAtOnce, still]);
  return shown ? (
    <View id={id} role={role} aria-label={label} style={style} testID={testID}>
      {children}
    </View>
  ) : null;
}

/** Puts more into the list whose button was pressed, and what stands under it moves out of the way. */
export function useGrows(): (change: () => void) => void {
  const { still } = useLook();
  return useCallback(
    (change) => {
      next(true, still);
      change();
    },
    [still],
  );
}

/** The press that shows all of a part that is cut, `box`, and puts it back: what is under it moves, and nothing jumps. */
export function useTurns(_box: RefObject<TargetNode | null>, open: boolean, setOpen: (open: boolean) => void): () => void {
  const { still } = useLook();
  return useCallback(() => {
    next(!open, still);
    setOpen(!open);
  }, [open, setOpen, still]);
}
